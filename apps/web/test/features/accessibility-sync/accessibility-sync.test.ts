import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { runInThisContext } from 'node:vm';

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { createAccessibilitySync } from '../../../src/features/accessibility-sync/accessibility-sync';
import { createApiClient } from '../../../src/shared/api/client';
import { CODES } from '../../../src/shared/errors/codes';
import type { ReportHandledError } from '../../../src/shared/observability/report-errors';
import type {
  AccessibilityChoices,
  AccessibilityPreferences,
} from '../../../src/shared/preferences/accessibility-preferences';
import { createSession } from '../../../src/shared/session/session';
import { FAKE_UID, fakeIdentity, fakeUser, settle } from '../../shared/session/fake-identity';

// The script that the page loads before anything else, run as the page runs it: the sync keeps and
// applies the choices through it, as the sheet does (ADR-0010).
const SCRIPT = readFileSync(join(import.meta.dirname, '../../../public/theme.js'), 'utf8');

const API = 'http://api.test';
const KEY = 'cocotta.acc1';

const SYSTEM: AccessibilityChoices = {
  theme: 'system',
  contrast: 'system',
  motion: 'system',
  textScale: 1,
};
const DEVICE: AccessibilityChoices = { ...SYSTEM, theme: 'dark', textScale: 1.5 };
const ACCOUNT: AccessibilityChoices = { ...SYSTEM, contrast: 'more', motion: 'reduce' };

const root = document.documentElement;

/** The account after a change, as `PATCH /me` gives it, with the choices that it sent. */
function account(accessibility: AccessibilityChoices | null) {
  return {
    alias: 'demo',
    emailVerified: true,
    timeZone: 'Europe/Madrid',
    pendingTimeZone: null,
    onboardingAnswer: 'gusto',
    aliasChange: { allowed: true, firstAllowedOn: '2026-12-03' },
    accessibility,
    avatar: { kind: 'initial' },
  };
}

type Answer = (request: Request) => Promise<Response>;

const answers = {
  saved: (async (request) => {
    const body = (await request.clone().json()) as { accessibility: AccessibilityChoices };
    return Response.json(account(body.accessibility));
  }) satisfies Answer,
  offline: (() => Promise.reject(new TypeError('Failed to fetch'))) satisfies Answer,
  status: (status: number, code: string) =>
    (() =>
      Promise.resolve(Response.json({ statusCode: status, code }, { status }))) satisfies Answer,
};

/** The page: the script with `stored` on the device, a session, the API, and the sync. */
async function page({
  stored = DEVICE,
  answer = answers.saved,
}: { stored?: AccessibilityChoices; answer?: Answer } = {}) {
  localStorage.setItem(KEY, JSON.stringify({ v: 1, ...stored }));
  runInThisContext(SCRIPT);
  const preferences = window.cocottaAccessibility as AccessibilityPreferences;
  const api = { answer };
  const fetch = vi.fn<Answer>((request) => api.answer(request));
  vi.stubGlobal('fetch', fetch);
  const identity = fakeIdentity();
  const reportError = vi.fn<ReportHandledError>();
  const session = createSession(() => Promise.resolve(identity.auth), reportError);
  const client = createApiClient(API, session);
  const sync = createAccessibilitySync({ session, client, reportError });
  const stop = sync.follow();
  session.follow();
  await settle();
  return { preferences, fetch, api, identity, session, sync, stop, reportError };
}

/** The choices that each `PATCH /me` carried, in order. */
async function sent(fetch: ReturnType<typeof vi.fn<Answer>>): Promise<unknown[]> {
  const bodies: unknown[] = [];
  for (const [request] of fetch.mock.calls) {
    expect(`${request.method} ${new URL(request.url).pathname}`).toBe('PATCH /me');
    bodies.push(await request.clone().json());
  }
  return bodies;
}

/** Signs in on c1, as the session does before `GET /me` answers. */
async function signIn(current: Awaited<ReturnType<typeof page>>, emailVerified = true) {
  current.identity.emit(null);
  current.identity.auth.signIn.mockResolvedValueOnce(fakeUser({ emailVerified }));
  await current.session.signIn('demo@example.com', 'tomate azul lunes cuchara');
}

/** Opens the page with a session that the SDK already had, as after a reload. */
function openWithSession(current: Awaited<ReturnType<typeof page>>, emailVerified = true) {
  const person = fakeUser({ emailVerified });
  current.identity.emit(person);
  return person;
}

beforeEach(() => {
  for (const name of root.getAttributeNames()) root.removeAttribute(name);
  localStorage.clear();
  delete window.cocottaAccessibility;
  vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener: vi.fn() }));
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

// D-ACCSYNC, D-ACCSYNCFAIL and D-ACCSYNCAPI (7/12/2026): the choices of ACC-1 travel with the
// account in `/me`. At the first sign-in the account adopts those of the device; afterwards the
// account rules at sign-in, and each change updates it: the last one wins. A send that fails waits
// on the device, marked with its account, and goes again in silence.
describe('createAccessibilitySync', () => {
  describe('at sign-in', () => {
    it('gives an account without choices those of the device', async () => {
      const current = await page();
      await signIn(current);

      current.sync.signedIn(null);
      await settle();

      expect(await sent(current.fetch)).toEqual([{ accessibility: DEVICE }]);
      expect(current.preferences.read()).toEqual(DEVICE);
      expect(current.preferences.pendingAccount()).toBeNull();
    });

    it('applies the choices of the account on the device, and sends nothing', async () => {
      const current = await page();
      await signIn(current);

      current.sync.signedIn(ACCOUNT);
      await settle();

      expect(current.preferences.read()).toEqual(ACCOUNT);
      expect(root.dataset.contrast).toBe('more');
      expect(root.dataset.motion).toBe('reduce');
      expect(JSON.parse(localStorage.getItem(KEY) ?? 'null')).toEqual({ v: 1, ...ACCOUNT });
      expect(current.fetch).not.toHaveBeenCalled();
    });

    it('sends the choices of the device when they wait for this account, and clears the mark', async () => {
      const current = await page();
      current.preferences.markPending(FAKE_UID);
      await signIn(current);

      current.sync.signedIn(ACCOUNT);
      await settle();

      expect(await sent(current.fetch)).toEqual([{ accessibility: DEVICE }]);
      expect(current.preferences.read()).toEqual(DEVICE);
      expect(current.preferences.pendingAccount()).toBeNull();
    });

    it('drops what waits for another account, and lets the account rule', async () => {
      const current = await page();
      current.preferences.markPending('uid-someone-else');
      await signIn(current);

      current.sync.signedIn(ACCOUNT);
      await settle();

      expect(current.preferences.read()).toEqual(ACCOUNT);
      expect(current.preferences.pendingAccount()).toBeNull();
      expect(current.fetch).not.toHaveBeenCalled();
    });

    // c4 signs in a new account with its email unverified, and `PATCH /me` needs it verified.
    it('keeps them for an account not verified yet, and sends them once it is', async () => {
      const current = await page();
      await signIn(current, false);

      current.sync.signedIn(null);
      await settle();
      expect(current.fetch).not.toHaveBeenCalled();
      expect(current.preferences.pendingAccount()).toBe(FAKE_UID);

      const verified = fakeUser({ emailVerified: true });
      current.identity.emit(verified);
      await settle();

      expect(await sent(current.fetch)).toEqual([{ accessibility: DEVICE }]);
      expect(current.preferences.pendingAccount()).toBeNull();
    });
  });

  describe('with each change', () => {
    it('sends the whole choices that the device applied', async () => {
      const current = await page();
      openWithSession(current);
      await settle();

      current.preferences.save({ ...DEVICE, motion: 'reduce' });
      current.sync.changed();
      await settle();

      expect(await sent(current.fetch)).toEqual([
        { accessibility: { ...DEVICE, motion: 'reduce' } },
      ]);
      expect(current.preferences.pendingAccount()).toBeNull();
    });

    it('sends nothing, and marks nothing, without a session', async () => {
      const current = await page();
      current.identity.emit(null);

      current.sync.changed();
      await settle();

      expect(current.fetch).not.toHaveBeenCalled();
      expect(current.preferences.pendingAccount()).toBeNull();
    });

    it('never lets an older send overwrite a newer one: one at a time, then the last', async () => {
      const current = await page();
      openWithSession(current);
      await settle();
      let answerFirst: () => void = () => undefined;
      current.api.answer = (request) =>
        new Promise((resolve) => {
          answerFirst = () => {
            resolve(answers.saved(request));
          };
        });

      current.preferences.save({ ...DEVICE, textScale: 2 });
      current.sync.changed();
      await settle();
      current.api.answer = answers.saved;
      current.preferences.save({ ...DEVICE, textScale: 1.25 });
      current.sync.changed();
      current.preferences.save({ ...DEVICE, theme: 'light' });
      current.sync.changed();
      await settle();
      expect(current.fetch).toHaveBeenCalledOnce();

      answerFirst();
      await settle();
      await settle();

      expect(await sent(current.fetch)).toEqual([
        { accessibility: { ...DEVICE, textScale: 2 } },
        { accessibility: { ...DEVICE, theme: 'light' } },
      ]);
      expect(current.preferences.pendingAccount()).toBeNull();
    });

    it('marks them as waiting for this account when the network fails, in silence', async () => {
      const current = await page({ answer: answers.offline });
      openWithSession(current);
      await settle();

      current.sync.changed();
      await settle();

      expect(current.fetch).toHaveBeenCalledOnce();
      expect(current.preferences.pendingAccount()).toBe(FAKE_UID);
      expect(current.preferences.read()).toEqual(DEVICE);
      expect(current.reportError).not.toHaveBeenCalled();
    });

    it.each([
      [500, 'INTERNAL_ERROR'],
      [503, 'IDENTITY_UNAVAILABLE'],
      [403, 'EMAIL_NOT_VERIFIED'],
      [401, 'ACCOUNT_NOT_FOUND'],
    ])(
      'keeps them waiting after a %i, reports nothing, and does not try again on its own',
      async (status, code) => {
        const current = await page({ answer: answers.status(status, code) });
        openWithSession(current);
        await settle();

        current.sync.changed();
        await settle();
        await settle();

        expect(current.fetch).toHaveBeenCalledOnce();
        expect(current.preferences.pendingAccount()).toBe(FAKE_UID);
        expect(current.reportError).not.toHaveBeenCalled();
      },
    );

    it.each([
      ['a body outside the contract', () => Promise.resolve(Response.json({ alias: 'demo' }))],
      [
        'a body that is not JSON',
        () =>
          Promise.resolve(
            new Response('<html>', { headers: { 'content-type': 'application/json' } }),
          ),
      ],
    ])('reports a success with %s by its code alone, and keeps them waiting', async (_, answer) => {
      const current = await page({ answer });
      openWithSession(current);
      await settle();

      current.sync.changed();
      await settle();

      expect(current.reportError).toHaveBeenCalledExactlyOnceWith(
        expect.objectContaining({ code: CODES.API_CONTRACT_MISMATCH }),
      );
      expect(current.preferences.pendingAccount()).toBe(FAKE_UID);
    });

    it('sends what waits with the next change', async () => {
      const current = await page({ answer: answers.offline });
      openWithSession(current);
      await settle();
      current.sync.changed();
      await settle();

      current.api.answer = answers.saved;
      current.preferences.save({ ...DEVICE, contrast: 'more' });
      current.sync.changed();
      await settle();

      expect((await sent(current.fetch)).at(-1)).toEqual({
        accessibility: { ...DEVICE, contrast: 'more' },
      });
      expect(current.preferences.pendingAccount()).toBeNull();
    });

    // The account confirmed the older send, not the newer change that waited behind it: the mark
    // stays, so that change goes first at the next sign-in instead of the account's older choices.
    it('keeps a change that waits behind a send for its account, even if the person signs out first', async () => {
      const current = await page();
      openWithSession(current);
      await settle();
      let answerFirst: () => void = () => undefined;
      current.api.answer = (request) =>
        new Promise((resolve) => {
          answerFirst = () => {
            resolve(answers.saved(request));
          };
        });
      current.preferences.save({ ...DEVICE, textScale: 2 });
      current.sync.changed();
      await settle();
      current.preferences.save({ ...DEVICE, textScale: 1.25 });
      current.sync.changed();
      await current.session.signOut();
      current.api.answer = answers.saved;
      answerFirst();
      await settle();
      await settle();
      expect(current.preferences.pendingAccount()).toBe(FAKE_UID);

      await signIn(current);
      current.sync.signedIn({ ...DEVICE, textScale: 2 });
      await settle();
      await settle();
      expect(current.preferences.read()).toEqual({ ...DEVICE, textScale: 1.25 });
      expect((await sent(current.fetch)).at(-1)).toEqual({
        accessibility: { ...DEVICE, textScale: 1.25 },
      });
    });

    it('sends to the new account, with its token, what the device has when it signs in during a send', async () => {
      const current = await page();
      current.identity.emit(fakeUser({ uid: 'uid-a', tokens: ['tok-a'] }));
      await settle();
      let answerFirst: () => void = () => undefined;
      current.api.answer = (request) =>
        new Promise((resolve) => {
          answerFirst = () => {
            resolve(answers.saved(request));
          };
        });
      current.preferences.save({ ...DEVICE, textScale: 2 });
      current.sync.changed();
      await settle();
      current.api.answer = answers.saved;
      await current.session.signOut();
      current.identity.auth.signIn.mockResolvedValueOnce(
        fakeUser({ uid: 'uid-b', tokens: ['tok-b'] }),
      );
      await current.session.signIn('b@example.com', 'tomate azul lunes cuchara');
      current.sync.signedIn(null);
      answerFirst();
      await settle();
      await settle();
      await settle();
      expect(
        current.fetch.mock.calls.map(([request]) => request.headers.get('Authorization')),
      ).toEqual(['Bearer tok-a', 'Bearer tok-b']);
      expect(current.preferences.pendingAccount()).toBeNull();
    });
  });

  describe('when the page opens with a session', () => {
    it('sends what waits for this account, and applies nothing of the account', async () => {
      const current = await page();
      current.preferences.markPending(FAKE_UID);

      openWithSession(current);
      await settle();

      expect(await sent(current.fetch)).toEqual([{ accessibility: DEVICE }]);
      expect(current.preferences.read()).toEqual(DEVICE);
      expect(current.preferences.pendingAccount()).toBeNull();
    });

    it('asks the API nothing when nothing waits', async () => {
      const current = await page();

      openWithSession(current);
      await settle();

      expect(current.fetch).not.toHaveBeenCalled();
      expect(current.preferences.read()).toEqual(DEVICE);
    });

    it('leaves alone what waits for another account', async () => {
      const current = await page();
      current.preferences.markPending('uid-someone-else');

      openWithSession(current);
      await settle();

      expect(current.fetch).not.toHaveBeenCalled();
      expect(current.preferences.pendingAccount()).toBe('uid-someone-else');
    });
  });

  describe('when the connection comes back', () => {
    it('sends what waits for this account', async () => {
      const current = await page({ answer: answers.offline });
      current.preferences.markPending(FAKE_UID);
      openWithSession(current);
      await settle();
      expect(current.preferences.pendingAccount()).toBe(FAKE_UID);

      current.api.answer = answers.saved;
      window.dispatchEvent(new Event('online'));
      await settle();

      expect(current.fetch).toHaveBeenCalledTimes(2);
      expect(current.preferences.pendingAccount()).toBeNull();
    });

    it('stops listening once it stops following', async () => {
      const current = await page();
      openWithSession(current);
      await settle();
      current.preferences.markPending(FAKE_UID);

      current.stop();
      window.dispatchEvent(new Event('online'));
      await settle();

      expect(current.fetch).not.toHaveBeenCalled();
    });
  });

  it('does nothing when the script before the first paint did not run', async () => {
    const current = await page();
    openWithSession(current);
    await settle();
    delete window.cocottaAccessibility;

    expect(() => {
      current.sync.changed();
      current.sync.signedIn(ACCOUNT);
    }).not.toThrow();
    await settle();
    expect(current.fetch).not.toHaveBeenCalled();
  });
});
