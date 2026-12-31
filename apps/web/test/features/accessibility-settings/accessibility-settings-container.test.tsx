import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { runInThisContext } from 'node:vm';

import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi, type Mock } from 'vitest';

import { AccessibilitySettingsContainer } from '../../../src/features/accessibility-settings/accessibility-settings-container';
import {
  createAccessibilitySheetOpener,
  type AccessibilitySheetOpener,
} from '../../../src/features/accessibility-settings/accessibility-sheet-opener';
import { CodedError } from '../../../src/shared/errors/coded-error';
import { CODES } from '../../../src/shared/errors/codes';
import { AppIntlProvider } from '../../../src/shared/i18n/app-intl-provider';
import type { AccessibilityChoices } from '../../../src/shared/preferences/accessibility-preferences';
import { clearPageStyles, stylePage } from '../../shared/ui/page-styles';

// The script that the page loads before anything else, run as the page runs it: the container goes
// through it, so these tests check that the sheet and the script share one rule (ADR-0010).
const SCRIPT = readFileSync(join(import.meta.dirname, '../../../public/theme.js'), 'utf8');

const KEY = 'cocotta.acc1';

/** `motion.limit.luminance-interval-min`, as the page has it in these tests. Not G1's value. */
const INTERVAL = 500;

const root = document.documentElement;

/** The system asks for nothing; jsdom has no `matchMedia`. */
function stubSystem() {
  vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener: vi.fn() }));
}

function runScript(stored?: object) {
  if (stored !== undefined) localStorage.setItem(KEY, JSON.stringify({ v: 1, ...stored }));
  runInThisContext(SCRIPT);
}

function renderSettings(
  onApplied?: (choices: AccessibilityChoices) => void,
  opener?: AccessibilitySheetOpener,
  withAccount?: boolean,
  withButton?: boolean,
) {
  return render(
    <AppIntlProvider>
      <AccessibilitySettingsContainer
        onApplied={onApplied}
        opener={opener}
        withAccount={withAccount}
        withButton={withButton}
      />
    </AppIntlProvider>,
  );
}

/** The note that describes the open sheet, read through its `aria-describedby`. */
function sheetNote(): string | null | undefined {
  const id = screen.getByRole('dialog', { name: 'Accesibilidad' }).getAttribute('aria-describedby');
  return id === null ? null : document.getElementById(id)?.textContent;
}

/** What the browser does in this tab when another tab of the same site keeps new choices. */
function anotherTabStores(choices: AccessibilityChoices) {
  localStorage.setItem(KEY, JSON.stringify({ v: 1, ...choices }));
  window.dispatchEvent(new StorageEvent('storage', { key: KEY }));
}

const SYSTEM: AccessibilityChoices = {
  theme: 'system',
  contrast: 'system',
  motion: 'system',
  textScale: 1,
};

const openButton = () => screen.getByRole('button', { name: 'Accesibilidad' });
const group = (name: string) => screen.getByRole('group', { name });
const option = (groupName: string, name: string) =>
  within(group(groupName)).getByRole<HTMLInputElement>('radio', { name });
const stored = () => JSON.parse(localStorage.getItem(KEY) ?? 'null') as unknown;

/** jsdom has no `scrollIntoView`, which a browser has on every element. This one records calls. */
let scrolled: Mock<Element['scrollIntoView']>;

beforeEach(() => {
  scrolled = vi.fn<Element['scrollIntoView']>();
  Object.defineProperty(Element.prototype, 'scrollIntoView', {
    configurable: true,
    writable: true,
    value: scrolled,
  });
  for (const name of root.getAttributeNames()) root.removeAttribute(name);
  localStorage.clear();
  delete window.cocottaAccessibility;
  stubSystem();
  stylePage('', {}, { 'motion.limit.luminance-interval-min': `${String(INTERVAL)}ms` });
});

afterEach(() => {
  Reflect.deleteProperty(Element.prototype, 'scrollIntoView');
  clearPageStyles();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  vi.useRealTimers();
});

describe('AccessibilitySettingsContainer', () => {
  // D-ACCENTRY: a header icon button with Lucide's `accessibility` and the name «Accesibilidad».
  it('shows the header button «Accesibilidad», with the sheet closed', () => {
    runScript();
    renderSettings();

    expect(openButton().querySelector('svg')?.classList.contains('lucide-accessibility')).toBe(
      true,
    );
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('opens the sheet with the choices that the device keeps', () => {
    runScript({ theme: 'dark', contrast: 'more', motion: 'reduce', textScale: 1.25 });
    renderSettings();

    fireEvent.click(openButton());

    expect(screen.getByRole('dialog', { name: 'Accesibilidad' })).toBeDefined();
    expect(option('Tamaño del texto', '125 %').checked).toBe(true);
    expect(option('Contraste', 'Más contraste').checked).toBe(true);
    expect(option('Movimiento', 'Reducido').checked).toBe(true);
    expect(option('Tema', 'Oscuro').checked).toBe(true);
  });

  it('keeps and applies a choice at once, through the script, with no «Guardar»', () => {
    runScript();
    renderSettings();
    fireEvent.click(openButton());

    fireEvent.click(option('Movimiento', 'Reducido'));
    expect(root.dataset.motion).toBe('reduce');
    fireEvent.click(option('Tamaño del texto', '150 %'));
    expect(root.style.fontSize).toBe('150%');
    fireEvent.click(option('Contraste', 'Más contraste'));

    expect(root.dataset.contrast).toBe('more');
    expect(stored()).toEqual({
      v: 1,
      theme: 'system',
      contrast: 'more',
      motion: 'reduce',
      textScale: 1.5,
    });
    expect(option('Contraste', 'Más contraste').checked).toBe(true);
  });

  // D-ACCFLASH: the first change of theme or contrast at once, the last one of the interval when it
  // ends, which is `motion.limit.luminance-interval-min`. Size and motion at once.
  it('applies the theme and the contrast at most once per interval, and size and motion at once', () => {
    vi.useFakeTimers();
    runScript();
    renderSettings();
    fireEvent.click(openButton());

    fireEvent.click(option('Tema', 'Oscuro'));
    fireEvent.click(option('Tema', 'Claro'));
    fireEvent.click(option('Contraste', 'Más contraste'));
    fireEvent.click(option('Movimiento', 'Reducido'));

    expect(root.dataset.theme).toBe('dark');
    expect(root.dataset.contrast).toBe('normal');
    expect(root.dataset.motion).toBe('reduce');
    // The radios show at once what the person chose.
    expect(option('Tema', 'Claro').checked).toBe(true);

    act(() => {
      vi.advanceTimersByTime(INTERVAL - 1);
    });
    expect(root.dataset.theme).toBe('dark');
    act(() => {
      vi.advanceTimersByTime(1);
    });
    expect(root.dataset.theme).toBe('light');
    expect(root.dataset.contrast).toBe('more');
    expect(stored()).toMatchObject({ theme: 'light', contrast: 'more', motion: 'reduce' });
  });

  it('applies what is still waiting when it leaves the page', () => {
    vi.useFakeTimers();
    runScript();
    const { unmount } = renderSettings();
    fireEvent.click(openButton());
    fireEvent.click(option('Tema', 'Oscuro'));
    fireEvent.click(option('Tema', 'Claro'));

    unmount();

    expect(root.dataset.theme).toBe('light');
  });

  // G2 § 14: a new size is not announced apart, and the option with the focus stays in sight.
  it('keeps in sight the option that has the focus after the text changes size', () => {
    runScript();
    renderSettings();
    fireEvent.click(openButton());
    const bigger = option('Tamaño del texto', '200 %');
    bigger.focus();

    fireEvent.click(bigger);

    expect(scrolled).toHaveBeenCalledExactlyOnceWith({ block: 'nearest' });
    expect(scrolled.mock.contexts[0]).toBe(bigger);
    fireEvent.click(option('Tema', 'Oscuro'));
    expect(scrolled).toHaveBeenCalledOnce();
  });

  // D-SHEETFOCUS and D-ACCENTRY: the focus goes back to the button, also when the browser did not
  // give it the focus on the press, as Safari does with a click.
  it('gives the focus back to its button when the sheet closes', () => {
    runScript();
    renderSettings();
    fireEvent.click(openButton());
    expect(document.activeElement).not.toBe(openButton());

    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Cerrar' }));

    expect(screen.queryByRole('dialog')).toBeNull();
    expect(document.activeElement).toBe(openButton());
  });

  // D-ACCSYNC: Ajustes opens this same sheet, through the opener of the page, and the focus goes back
  // to the control that asked, not to the header button.
  it('opens from the opener of the page, and gives the focus back to the control that asked', () => {
    runScript();
    const opener = createAccessibilitySheetOpener();
    renderSettings(undefined, opener);
    const asking = document.createElement('button');
    document.body.append(asking);

    act(() => {
      opener.open(asking);
    });

    expect(screen.getByRole('dialog', { name: 'Accesibilidad' })).toBeDefined();
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Cerrar' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(document.activeElement).toBe(asking);

    // The next time the header button opens it, the focus goes back to that one again.
    fireEvent.click(openButton());
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Cerrar' }));
    expect(document.activeElement).toBe(openButton());
    asking.remove();
  });

  // «Cocinar ahora» has a header of its own, with a button of its own for the same sheet.
  it('has no button of its own when the page brings one, and still opens from the opener', () => {
    runScript();
    const opener = createAccessibilitySheetOpener();
    renderSettings(undefined, opener, undefined, false);
    expect(screen.queryByRole('button')).toBeNull();

    act(() => {
      opener.open(document.body);
    });

    expect(screen.getByRole('dialog', { name: 'Accesibilidad' })).toBeDefined();
  });

  it('opens from the opener with the choices of the device, and applies once', () => {
    runScript({ theme: 'dark', contrast: 'system', motion: 'system', textScale: 1 });
    const opener = createAccessibilitySheetOpener();
    const applied = vi.fn<(choices: AccessibilityChoices) => void>();
    renderSettings(applied, opener);

    act(() => {
      opener.open(null);
    });
    expect(option('Tema', 'Oscuro').checked).toBe(true);
    fireEvent.click(option('Tamaño del texto', '125 %'));

    expect(applied).toHaveBeenCalledOnce();
    // With no control that asked, the header button takes the focus back.
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Cerrar' }));
    expect(document.activeElement).toBe(openButton());
  });

  it('does not take the focus when the page loads', () => {
    runScript();
    renderSettings();

    expect(document.activeElement).toBe(document.body);
  });

  it('throws with a code when the script before the first paint did not run', () => {
    expect(() => renderSettings()).toThrow(CODES.ACCESSIBILITY_PREFERENCES_MISSING);
    expect(() => renderSettings()).toThrow(CodedError);
  });

  // D-ACCSYNC: each choice that the sheet applies reaches the account, after D-ACCFLASH.
  it('tells the page each set of choices that it applies, when it applies it', () => {
    vi.useFakeTimers();
    runScript();
    const onApplied = vi.fn<(choices: AccessibilityChoices) => void>();
    renderSettings(onApplied);
    fireEvent.click(openButton());

    fireEvent.click(option('Tema', 'Oscuro'));
    fireEvent.click(option('Tema', 'Claro'));
    fireEvent.click(option('Movimiento', 'Reducido'));
    act(() => {
      vi.advanceTimersByTime(INTERVAL);
    });

    expect(onApplied.mock.calls).toEqual([
      [{ ...SYSTEM, theme: 'dark' }],
      [{ ...SYSTEM, theme: 'dark', motion: 'reduce' }],
      [{ ...SYSTEM, theme: 'light', motion: 'reduce' }],
    ]);
  });

  it('shows in the open sheet the choices that another tab keeps', () => {
    runScript();
    renderSettings();
    fireEvent.click(openButton());

    act(() => {
      anotherTabStores({ ...SYSTEM, theme: 'dark', textScale: 2 });
    });

    expect(option('Tema', 'Oscuro').checked).toBe(true);
    expect(option('Tamaño del texto', '200 %').checked).toBe(true);
    fireEvent.click(option('Movimiento', 'Reducido'));
    expect(stored()).toEqual({ v: 1, ...SYSTEM, theme: 'dark', textScale: 2, motion: 'reduce' });
  });

  // D-ACCSYNC: at sign-in, the choices of the account apply on the device, with the sheet closed.
  it('opens with the choices applied meanwhile without it, and keeps them with the next change', () => {
    runScript();
    renderSettings();
    window.cocottaAccessibility?.save({ ...SYSTEM, contrast: 'more', textScale: 1.5 });

    fireEvent.click(openButton());

    expect(option('Contraste', 'Más contraste').checked).toBe(true);
    expect(option('Tamaño del texto', '150 %').checked).toBe(true);
    fireEvent.click(option('Movimiento', 'Reducido'));
    expect(stored()).toEqual({
      v: 1,
      ...SYSTEM,
      contrast: 'more',
      textScale: 1.5,
      motion: 'reduce',
    });
  });

  it('keeps a theme that waits for its interval when the sheet opens again', () => {
    vi.useFakeTimers();
    runScript();
    renderSettings();
    fireEvent.click(openButton());
    fireEvent.click(option('Tema', 'Oscuro'));
    fireEvent.click(option('Tema', 'Claro'));
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Cerrar' }));

    fireEvent.click(openButton());

    expect(option('Tema', 'Claro').checked).toBe(true);
    act(() => {
      vi.advanceTimersByTime(INTERVAL);
    });
    expect(root.dataset.theme).toBe('light');
  });
  // G2 § 14 and D-ACCSYNC: without a session the choices stay on the device; with one, they go to
  // the account, and the note of the sheet says which (`accesibilidad.nota.cuenta`).
  it('says that the choices stay on this device without a session', () => {
    runScript();
    renderSettings();

    fireEvent.click(openButton());

    expect(sheetNote()).toBe(
      'Los cambios se aplican al momento y se guardan solo en este dispositivo. «Sistema» usa lo que ya tienes elegido en él.',
    );
  });

  it('says that the choices go to the account with a session', () => {
    runScript();
    renderSettings(undefined, undefined, true);

    fireEvent.click(openButton());

    expect(sheetNote()).toBe(
      'Los cambios se aplican al momento y se guardan en tu cuenta, para cada dispositivo en el que inicies sesión. «Sistema» usa lo que tenga elegido cada dispositivo.',
    );
  });
});
