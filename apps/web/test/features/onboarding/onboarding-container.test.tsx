import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Route, Router, Switch } from 'wouter';
import { memoryLocation } from 'wouter/memory-location';

import { RequireSession } from '../../../src/app/route-guard';
import { OnboardingContainer } from '../../../src/features/onboarding/onboarding-container';
import { createApiClient } from '../../../src/shared/api/client';
import { CodedError } from '../../../src/shared/errors/coded-error';
import { CODES } from '../../../src/shared/errors/codes';
import { AppIntlProvider } from '../../../src/shared/i18n/app-intl-provider';
import type { ReportHandledError } from '../../../src/shared/observability/report-errors';
import { createSession } from '../../../src/shared/session/session';
import { SessionProvider } from '../../../src/shared/session/session-provider';
import { ScreenFocus } from '../../../src/shared/ui/screen/screen-focus';
import { fakeIdentity, fakeUser, settle } from '../../shared/session/fake-identity';

/**
 * Every ref that `useOnScreen` gave on this page. React drops the state update of a screen that
 * unmounted, so the only way to see whether 17a still changes its state once the person left is to
 * keep it mounted and tell it, through these refs, that they left.
 */
const onScreenRefs = vi.hoisted(() => new Set<{ current: boolean }>());

vi.mock('../../../src/shared/ui/screen/use-on-screen', async (importOriginal) => {
  const actual =
    await importOriginal<typeof import('../../../src/shared/ui/screen/use-on-screen')>();
  return {
    useOnScreen: () => {
      const onScreen = actual.useOnScreen();
      onScreenRefs.add(onScreen);
      return onScreen;
    },
  };
});

/** What `useOnScreen` says once the person has left, while the screen stays mounted. */
function leaveWithoutUnmounting(): void {
  for (const onScreen of onScreenRefs) onScreen.current = false;
}

const DAILY = 'Cocino a diario o de forma profesional';
const UNANSWERED = 'Error: elige una opción para continuar.';
const OFFLINE =
  'Error: sin conexión. Lo que has escrito sigue aquí: vuelve a intentarlo cuando tengas conexión.';
const SERVER = 'Error: algo ha fallado por nuestra parte. Vuelve a intentarlo en un rato.';

/** The account after the change, as `PATCH /me` gives it (ADR-0011). */
const SAVED = {
  alias: 'nueva',
  emailVerified: true,
  timeZone: 'Europe/Madrid',
  pendingTimeZone: null,
  onboardingAnswer: 'diario',
  aliasChange: { allowed: false, firstAllowedOn: '2027-01-03' },
  accessibility: null,
  avatar: { kind: 'initial' },
};

/** An answer that the test gives when it says, with `resolve`. */
function later() {
  let resolve: (response: Response) => void = () => undefined;
  const promise = new Promise<Response>((onResolve) => {
    resolve = onResolve;
  });
  return { promise, resolve };
}

/**
 * 17a at its address, as the app has it: behind `RequireSession`, with the session of a person
 * whose email is verified, and an API that answers `PATCH /me` as the test says.
 */
async function openOnboarding(
  answer: () => Promise<Response> = () => Promise.resolve(Response.json(SAVED)),
) {
  const fetch = vi.fn<(request: Request) => Promise<Response>>(answer);
  vi.stubGlobal('fetch', fetch);
  const identity = fakeIdentity();
  const session = createSession(() => Promise.resolve(identity.auth));
  const client = createApiClient('http://api.test', session);
  const reportError = vi.fn<ReportHandledError>();
  const location = memoryLocation({ path: '/onboarding', record: true });
  render(
    <AppIntlProvider>
      <SessionProvider session={session}>
        <Router hook={location.hook}>
          <ScreenFocus>
            <Switch>
              <Route path="/onboarding">
                <RequireSession>
                  <OnboardingContainer client={client} reportError={reportError} />
                </RequireSession>
              </Route>
              <Route path="/">
                <p>Home</p>
              </Route>
            </Switch>
          </ScreenFocus>
        </Router>
      </SessionProvider>
    </AppIntlProvider>,
  );
  await act(settle);
  act(() => {
    identity.emit(fakeUser({ emailVerified: true }));
  });
  return { fetch, location, reportError };
}

function continueButton() {
  return screen.getByRole('button', { name: 'Continuar' });
}

/** The text of every live region of the page that holds a message. */
function messages(): string[] {
  return [...screen.getAllByRole('status'), ...screen.getAllByRole('alert')]
    .map((region) => region.textContent)
    .filter((text) => text !== '');
}

// G2 § 4, 17a and 17b: the question cannot be skipped, and «Continuar» saves the answer with `PATCH
// /me` and goes home until M5 brings 17c (D-ONBOARDINGNEXT).
describe('OnboardingContainer', () => {
  beforeEach(() => {
    vi.stubGlobal('scrollTo', vi.fn());
    onScreenRefs.clear();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('asks the question with no option chosen, and asks the API nothing', async () => {
    const { fetch } = await openOnboarding();

    expect(screen.getByRole('heading', { level: 1, name: '¿Cómo sueles cocinar?' })).toBeDefined();
    expect(screen.getAllByRole('radio').map((radio) => radio.getAttribute('aria-checked'))).toEqual(
      ['false', 'false'],
    );
    expect(messages()).toEqual([]);
    expect(fetch).not.toHaveBeenCalled();
  });

  // G2 § 4, 17a: the error in the footer, announced, and no step forward.
  it('says that an option is needed when «Continuar» is pressed unanswered, and stays', async () => {
    const { fetch, location } = await openOnboarding();
    continueButton().focus();

    fireEvent.click(continueButton());

    expect(messages()).toEqual([UNANSWERED]);
    expect(document.activeElement).toBe(continueButton());
    expect(fetch).not.toHaveBeenCalled();
    expect(location.history).toEqual(['/onboarding']);
  });

  it('chooses an option, which makes «Continuar» active and takes the error away (17b)', async () => {
    await openOnboarding();
    fireEvent.click(continueButton());

    fireEvent.click(screen.getByRole('radio', { name: DAILY }));

    expect(screen.getByRole('radio', { name: DAILY }).getAttribute('aria-checked')).toBe('true');
    expect(continueButton().getAttribute('aria-disabled')).toBeNull();
    expect(messages()).toEqual([]);
  });

  // D-ONBOARDINGNEXT: home, until M5 brings 17c.
  it('saves the answer and goes home, in place of 17a in the history', async () => {
    const { fetch, location, reportError } = await openOnboarding();
    fireEvent.click(screen.getByRole('radio', { name: DAILY }));

    fireEvent.click(continueButton());

    await screen.findByText('Home');
    expect(fetch).toHaveBeenCalledOnce();
    const [request] = fetch.mock.calls[0] ?? [];
    expect(request?.method).toBe('PATCH');
    await expect(request?.json()).resolves.toEqual({ onboardingAnswer: 'diario' });
    expect(location.history).toEqual(['/']);
    expect(reportError).not.toHaveBeenCalled();
  });

  it('makes «Continuar» inactive while it saves, and saves once on a second press', async () => {
    const answer = later();
    const { fetch } = await openOnboarding(() => answer.promise);
    fireEvent.click(screen.getByRole('radio', { name: DAILY }));

    fireEvent.click(continueButton());
    fireEvent.click(continueButton());
    await act(settle);

    expect(continueButton().getAttribute('aria-disabled')).toBe('true');
    expect(messages()).toEqual([]);
    expect(fetch).toHaveBeenCalledOnce();
    await act(async () => {
      answer.resolve(Response.json(SAVED));
      await settle();
    });
    await screen.findByText('Home');
  });

  it.each([
    ['without connection', () => Promise.reject(new TypeError('Failed to fetch')), OFFLINE],
    [
      'when the API fails',
      () =>
        Promise.resolve(
          Response.json({ statusCode: 500, code: 'INTERNAL_ERROR' }, { status: 500 }),
        ),
      SERVER,
    ],
  ])(
    'stays %s, with the option still chosen and the error in the footer',
    async (_, answer, text) => {
      const { location } = await openOnboarding(answer);
      fireEvent.click(screen.getByRole('radio', { name: DAILY }));

      fireEvent.click(continueButton());

      await screen.findByText(text.slice('Error: '.length));
      expect(messages()).toEqual([text]);
      expect(screen.getByRole('radio', { name: DAILY }).getAttribute('aria-checked')).toBe('true');
      expect(continueButton().getAttribute('aria-disabled')).toBeNull();
      expect(location.history).toEqual(['/onboarding']);
    },
  );

  it('lets the person try again after an error, and then goes home', async () => {
    let calls = 0;
    const { fetch } = await openOnboarding(() => {
      calls += 1;
      return calls === 1
        ? Promise.reject(new TypeError('Failed to fetch'))
        : Promise.resolve(Response.json(SAVED));
    });
    fireEvent.click(screen.getByRole('radio', { name: DAILY }));
    fireEvent.click(continueButton());
    await screen.findByText(OFFLINE.slice('Error: '.length));

    fireEvent.click(continueButton());

    await screen.findByText('Home');
    expect(fetch).toHaveBeenCalledTimes(2);
  });

  it('reports an answer outside the contract with its code alone', async () => {
    const { reportError } = await openOnboarding(() =>
      Promise.resolve(new Response('<html>', { status: 200 })),
    );
    fireEvent.click(screen.getByRole('radio', { name: DAILY }));

    fireEvent.click(continueButton());

    await screen.findByText(SERVER.slice('Error: '.length));
    expect(reportError).toHaveBeenCalledExactlyOnceWith(
      new CodedError(CODES.API_CONTRACT_MISMATCH),
    );
  });

  it('goes nowhere and changes nothing when the answer is saved after the person left', async () => {
    const answer = later();
    const { location } = await openOnboarding(() => answer.promise);
    fireEvent.click(screen.getByRole('radio', { name: DAILY }));
    fireEvent.click(continueButton());

    leaveWithoutUnmounting();
    await act(async () => {
      answer.resolve(Response.json(SAVED));
      await settle();
    });

    expect(location.history).toEqual(['/onboarding']);
    expect(continueButton().getAttribute('aria-disabled')).toBe('true');
  });
});
