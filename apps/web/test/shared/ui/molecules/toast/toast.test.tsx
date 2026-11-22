import { act, fireEvent, render, screen } from '@testing-library/react';
import type { ReactElement } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { CodedError } from '../../../../../src/shared/errors/coded-error';
import { CODES } from '../../../../../src/shared/errors/codes';
import { AppIntlProvider } from '../../../../../src/shared/i18n/app-intl-provider';
import { Toast, type ToastMessage } from '../../../../../src/shared/ui/molecules/toast/toast';
import { clearPageStyles, moduleCss, rulesOf, STARTING_STYLE, stylePage } from '../../page-styles';

const ALIAS = '@pepe_fogones';
const BLOCKED = `Has bloqueado a ${ALIAS}`;
const UNBLOCKED = `Has desbloqueado a ${ALIAS}`;

/** «Has bloqueado a…», the toast of 14d, as a new toast numbered `id`. */
const blocked = (id: number): ToastMessage => ({
  id,
  textId: 'moderacion.bloquear.hecho',
  values: { alias: ALIAS },
});

/** How long a toast lasts, `motion.duration.toast-min`, as the page has it in these tests. */
const LASTS = 6000;

function renderToast(toast: ReactElement) {
  const view = render(<AppIntlProvider>{toast}</AppIntlProvider>);
  return {
    ...view,
    show: (message: ToastMessage | null) => {
      view.rerender(
        <AppIntlProvider>
          <Toast message={message} />
        </AppIntlProvider>,
      );
    },
  };
}

const region = () => screen.getByRole('status');

/** The toast in the region, the one that is shown or the one that has just left. */
const toastOf = () => region().firstElementChild as HTMLElement | null;

/** Lets `ms` pass on the clock of the page. */
function wait(ms: number) {
  act(() => {
    vi.advanceTimersByTime(ms);
  });
}

/** The rules of the module, as jsdom parses them, each with its media query or at-rule. */
const rules = () => rulesOf(moduleCss('molecules/toast/toast.module.css'));

function declared(selector: string, media?: string) {
  return rules().find((rule) => rule.selector === selector && rule.media === media)?.style;
}

beforeEach(() => {
  vi.useFakeTimers();
  stylePage('', {}, { 'motion.duration.toast-min': `${String(LASTS)}ms` });
});

afterEach(() => {
  vi.useRealTimers();
  clearPageStyles();
});

// G2 § 0.2 and § 0.5, 14d and the board's `.toast`, with the PO's decisions of 18/11/2026 and
// 19/11/2026 (D-TOASTTIME, D-TOASTPLACE, D-OVERLAYWIDTH, D-OVERLAYMOTION, D-SMALLMEASURES,
// D-TOASTANDROID, D-OVERLAYMEASURES and D-TOASTBORDER).
describe('Toast', () => {
  // G2 § 0.5: the live region is on the page before its text changes, so that it is announced.
  it('is a polite live region that is on the page before any toast', () => {
    renderToast(<Toast message={null} />);

    expect(region().getAttribute('role')).toBe('status');
    expect(region().textContent).toBe('');
  });

  it('says its text in that region, with the check of the board, which is decorative', () => {
    const { show } = renderToast(<Toast message={null} />);
    const live = region();

    show(blocked(1));

    expect(region()).toBe(live);
    expect(live.textContent).toBe(BLOCKED);
    const check = live.querySelector('svg');
    expect(check?.classList.contains('lucide-check')).toBe(true);
    expect(check?.getAttribute('aria-hidden')).toBe('true');
  });

  // D-TOASTTIME: no close button, and nothing in it takes the focus.
  it('has nothing that takes the focus', () => {
    renderToast(<Toast message={blocked(1)} />);

    expect(region().querySelectorAll('button, a, input, [tabindex]')).toHaveLength(0);
  });

  // D-TOASTTIME and D-TOASTANDROID: 6 s exactly, on every platform.
  it('leaves exactly motion.duration.toast-min after it comes', () => {
    renderToast(<Toast message={blocked(1)} />);

    wait(LASTS - 1);
    expect(toastOf()?.hidden).toBe(false);
    wait(1);
    expect(toastOf()?.hidden).toBe(true);
  });

  it('lasts what the token of the page says', () => {
    clearPageStyles();
    stylePage('', {}, { 'motion.duration.toast-min': '2s' });
    renderToast(<Toast message={blocked(1)} />);

    wait(1999);
    expect(toastOf()?.hidden).toBe(false);
    wait(1);
    expect(toastOf()?.hidden).toBe(true);
  });

  // D-TOASTTIME: the pointer over it stops the time, and leaving it starts 6 s again.
  it('stops while the pointer is over it, and starts its 6 s again when the pointer leaves', () => {
    renderToast(<Toast message={blocked(1)} />);
    wait(4000);

    fireEvent.pointerEnter(toastOf() as HTMLElement);
    wait(LASTS * 3);
    expect(toastOf()?.hidden).toBe(false);
    fireEvent.pointerLeave(toastOf() as HTMLElement);
    wait(LASTS - 1);
    expect(toastOf()?.hidden).toBe(false);
    wait(1);
    expect(toastOf()?.hidden).toBe(true);
  });

  // D-TOASTTIME: a new toast takes the place of the one shown, in the same region, for its own 6 s.
  it('lets a new toast replace the one shown, in the same region, for 6 s of its own', () => {
    const { show } = renderToast(<Toast message={blocked(1)} />);
    const live = region();
    const first = toastOf();
    wait(4000);

    show({ id: 2, textId: 'moderacion.desbloquear.hecho', values: { alias: ALIAS } });

    expect(region()).toBe(live);
    expect(live.textContent).toBe(UNBLOCKED);
    expect(toastOf()).not.toBe(first);
    expect(live.children).toHaveLength(1);
    wait(LASTS - 1);
    expect(toastOf()?.hidden).toBe(false);
    wait(1);
    expect(toastOf()?.hidden).toBe(true);
  });

  it('shows the same text again as a new toast, after the first has left', () => {
    const { show } = renderToast(<Toast message={blocked(1)} />);
    wait(LASTS);
    const first = toastOf();

    show(blocked(2));

    expect(toastOf()).not.toBe(first);
    expect(toastOf()?.hidden).toBe(false);
    expect(region().textContent).toBe(BLOCKED);
  });

  it('keeps the toast shown when the page draws it again with the same toast', () => {
    const message = blocked(1);
    const { show } = renderToast(<Toast message={message} />);
    wait(4000);

    show({ ...message });
    wait(LASTS - 4000);

    expect(toastOf()?.hidden).toBe(true);
  });

  it('shows nothing, and keeps no time, when the page takes the toast away', () => {
    const { show } = renderToast(<Toast message={blocked(1)} />);

    show(null);
    wait(LASTS);

    expect(toastOf()).toBeNull();
    expect(region().textContent).toBe('');
  });

  it('fails with a coded error when the time of G1 cannot be read', () => {
    clearPageStyles();

    expect(() => renderToast(<Toast message={blocked(1)} />)).toThrow(CodedError);
    clearPageStyles();
    expect(() => renderToast(<Toast message={blocked(1)} />)).toThrow(CODES.TOKEN_UNREADABLE);
  });

  // D-TOASTBORDER, D-OVERLAYMEASURES, D-SMALLMEASURES and D-OVERLAYWIDTH, and the board's `.toast`.
  it('draws the toast with the tokens of G1, with no border', () => {
    const toast = declared('.toast');

    expect(toast?.getPropertyValue('background')).toBe('var(--cc-toast-background)');
    expect(toast?.getPropertyValue('color')).toBe('var(--cc-toast-foreground)');
    expect(toast?.getPropertyValue('border-radius')).toBe('var(--cc-toast-radius)');
    expect(toast?.getPropertyValue('padding')).toBe('var(--cc-space-stack-md)');
    expect(toast?.getPropertyValue('gap')).toBe('var(--cc-space-stack-sm)');
    expect(toast?.getPropertyValue('max-width')).toBe('var(--cc-overlay-max-width)');
    expect(toast?.getPropertyValue('margin-inline')).toBe('auto');
    expect(toast?.getPropertyValue('font-family')).toBe('var(--cc-typography-body-sm-font-family)');
    expect(toast?.getPropertyValue('font-size')).toBe('var(--cc-typography-body-sm-font-size)');
    expect(toast?.getPropertyValue('font-weight')).toBe('var(--cc-font-weight-semibold)');
    expect(toast?.getPropertyValue('line-height')).toBe('var(--cc-typography-body-sm-line-height)');
    for (const rule of rules()) {
      expect(rule.style.getPropertyValue('border'), rule.selector).toBe('');
      expect(rule.style.getPropertyValue('bottom'), rule.selector).toBe('');
    }
  });

  // D-OVERLAYMOTION: it fades and rises `distance.screen-enter`, in `base` and out in `fast`.
  it('fades in and rises in base, and fades out in fast, with the motion tokens', () => {
    const shown = declared('.toast');
    const gone = declared('.toast[hidden]');
    const start = declared('.toast', STARTING_STYLE);

    expect(shown?.getPropertyValue('opacity')).toBe('1');
    expect(shown?.getPropertyValue('transition-duration')).toBe('var(--cc-motion-duration-base)');
    expect(shown?.getPropertyValue('transition-timing-function')).toBe(
      'var(--cc-motion-easing-standard)',
    );
    expect(shown?.getPropertyValue('transition-behavior')).toBe('allow-discrete');
    expect(gone?.getPropertyValue('display')).toBe('none');
    expect(gone?.getPropertyValue('opacity')).toBe('0');
    expect(gone?.getPropertyValue('translate')).toBe('0 var(--cc-motion-distance-screen-enter)');
    expect(gone?.getPropertyValue('transition-duration')).toBe('var(--cc-motion-duration-fast)');
    expect(start?.getPropertyValue('opacity')).toBe('0');
    expect(start?.getPropertyValue('translate')).toBe('0 var(--cc-motion-distance-screen-enter)');
  });
});
