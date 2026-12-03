import { fireEvent, render, screen } from '@testing-library/react';
import type { ReactElement } from 'react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { Router } from 'wouter';
import { memoryLocation } from 'wouter/memory-location';

import { AppIntlProvider } from '../../../../../src/shared/i18n/app-intl-provider';
import { Link } from '../../../../../src/shared/ui/atoms/link/link';
import styles from '../../../../../src/shared/ui/atoms/link/link.module.css';
import { clearPageStyles, componentToken, moduleCss, rulesOf, stylePage } from '../../page-styles';

function renderLink(link: ReactElement) {
  render(<AppIntlProvider>{link}</AppIntlProvider>);
  return screen.getByRole('link');
}

/**
 * Renders the link inside a router whose location lives in memory, at `/`, and returns the link
 * and the addresses that the router went through, the first one included.
 */
function renderRoutedLink(link: ReactElement) {
  const location = memoryLocation({ path: '/', record: true });
  render(
    <AppIntlProvider>
      <Router hook={location.hook}>{link}</Router>
    </AppIntlProvider>,
  );
  return { link: screen.getByRole('link'), visited: location.history };
}

/**
 * Whether the page kept the browser's own way with the last click, which loads another page. A
 * listener on `window` runs after React's, so it sees whether the link took the click. Then it stops
 * the click, because jsdom cannot load another page and only says so.
 */
let browserDefault: boolean | undefined;
function recordBrowserDefault(event: MouseEvent) {
  browserDefault = !event.defaultPrevented;
  event.preventDefault();
}

beforeEach(() => {
  browserDefault = undefined;
  window.addEventListener('click', recordBrowserDefault);
});

afterEach(() => {
  window.removeEventListener('click', recordBrowserDefault);
});

afterEach(clearPageStyles);

// G2 § 0.2 and § 0.5: a link goes somewhere, in the color of links, and is a control like any other.
describe('Link', () => {
  it('is a link, named with a text from the catalog', () => {
    renderLink(<Link href="/explorar" labelId="onboarding.saltar" />);

    expect(screen.getByRole('link', { name: 'Saltar' })).toBeDefined();
  });

  it('goes where it points', () => {
    expect(
      renderLink(<Link href="/explorar" labelId="onboarding.saltar" />).getAttribute('href'),
    ).toBe('/explorar');
  });

  // The four branches of the link to comment (G2 § 9, PO-18), as the vault's catalog test formats
  // them, with G2's sample alias: whoever published the recipe, by its alias, oneself, a deleted
  // user, or nobody known.
  it.each([
    [
      'alias',
      { autoria: 'alias', alias: '@marta_cocina' },
      '¿Le cuentas a @marta_cocina cómo te ha salido?',
    ],
    ['propia', { autoria: 'propia' }, '¿Quieres contar cómo te ha salido?'],
    ['eliminada', { autoria: 'eliminada' }, '¿Cuentas cómo te ha salido?'],
    ['anonima', { autoria: 'anonima' }, '¿Le cuentas cómo te ha salido?'],
  ])('formats its text with the values that it receives: %s', (_branch, values, name) => {
    renderLink(<Link href="#comentar" labelId="celebrar.comentar.enlace" values={values} />);

    expect(screen.getByRole('link', { name })).toBeDefined();
  });

  // D-UNDERLINE: the 3 px of G2's board are now G1's token `link.underline-offset`.
  it('is underlined at the offset of the token of G1, 3 px from the text', () => {
    const offset = componentToken('link.underline-offset');
    stylePage(moduleCss('atoms/link/link.module.css'), styles, { 'link.underline-offset': offset });

    const link = renderLink(<Link href="/explorar" labelId="onboarding.saltar" />);

    expect(offset).toBe('3px');
    expect(getComputedStyle(link).textDecorationLine).toBe('underline');
    expect(getComputedStyle(link).getPropertyValue('text-underline-offset')).toBe('3px');
  });

  // D-LINKSTATE (PO, 15/11/2026), like the secondary button. jsdom has no `:hover` or `:active`, so
  // these read the rules of the module; `tools/check-contrast.mjs` checks the contrast of the colors.
  describe('on hover and when pressed', () => {
    const rules = () => rulesOf(moduleCss('atoms/link/link.module.css'));

    it('takes the hover color of the brand, only with a pointer that can hover', () => {
      const hovering = rules().filter((rule) => rule.selector.includes(':hover'));

      expect(hovering.map(({ selector, media }) => [selector, media])).toEqual([
        ['.link:hover', '(hover: hover)'],
      ]);
      expect(hovering[0]?.style.getPropertyValue('color')).toBe(
        'var(--cc-color-brand-primary-hover)',
      );
    });

    it('takes the pressed color of the brand when pressed, also under the pointer', () => {
      const all = rules();
      const pressed = all.findIndex((rule) => rule.selector === '.link:active');

      expect(all[pressed]?.style.getPropertyValue('color')).toBe(
        'var(--cc-color-brand-primary-pressed)',
      );
      // After the hover, so that it wins while the pointer is still on the link.
      expect(pressed).toBeGreaterThan(all.findIndex((rule) => rule.selector === '.link:hover'));
    });

    it('looks the same once visited', () => {
      expect(rules().filter((rule) => rule.selector.includes(':visited'))).toEqual([]);
    });
  });

  it('can be reached with the keyboard', () => {
    const link = renderLink(<Link href="/explorar" labelId="onboarding.saltar" />);

    link.focus();

    expect(document.activeElement).toBe(link);
  });

  // ADR-0012 and T10.1: a path of the app changes the screen through the router, with no new page
  // load, and stays a real link, which a person can open in a new tab or copy.
  describe('to a path of the app', () => {
    it('changes the screen without loading the page again', () => {
      const { link, visited } = renderRoutedLink(
        <Link href="/explorar" labelId="onboarding.saltar" />,
      );

      fireEvent.click(link);

      expect(browserDefault).toBe(false);
      expect(visited).toEqual(['/', '/explorar']);
    });

    it('keeps its address, so that it can be opened elsewhere or copied', () => {
      const { link } = renderRoutedLink(<Link href="/explorar" labelId="onboarding.saltar" />);

      expect(link.getAttribute('href')).toBe('/explorar');
    });

    // What a person asks of the browser with a modifier key or another button: a new tab or window,
    // a download. The router stays out of it.
    it.each([
      ['Ctrl', { ctrlKey: true }],
      ['Cmd', { metaKey: true }],
      ['Shift', { shiftKey: true }],
      ['Alt', { altKey: true }],
      ['the middle button', { button: 1 }],
    ])('leaves a click with %s to the browser', (_how, click) => {
      const { link, visited } = renderRoutedLink(
        <Link href="/explorar" labelId="onboarding.saltar" />,
      );

      fireEvent.click(link, click);

      expect(browserDefault).toBe(true);
      expect(visited).toEqual(['/']);
    });
  });

  // Anything that is not a path of the app keeps what the browser does with it: an anchor of the
  // page, another site, and the addresses that a browser reads as another site, `//host` and `/\host`.
  it.each([
    ['an anchor of the page', '#comentar'],
    ['another site', 'https://example.com/recetas'],
    ['another site without its scheme', '//example.com/recetas'],
    ['another site behind a backslash', '/\\example.com/recetas'],
  ])('leaves %s to the browser', (_what, href) => {
    const { link, visited } = renderRoutedLink(<Link href={href} labelId="onboarding.saltar" />);

    fireEvent.click(link);

    expect(link.getAttribute('href')).toBe(href);
    expect(browserDefault).toBe(true);
    expect(visited).toEqual(['/']);
  });

  // Only a link that says that it leaves the app opens somewhere else.
  it('opens in the same place, never in a new window without saying so', () => {
    const link = renderLink(<Link href="/explorar" labelId="onboarding.saltar" />);

    expect(link.hasAttribute('target')).toBe(false);
    expect(link.querySelector('svg')).toBeNull();
  });

  // D-EXTERNAL (PO, 15/11/2026): G2 asks a link that leaves the app for the external-link icon and
  // for a name that says so, such as «Cómo cancelar con Apple (se abre fuera de la app)».
  describe('when it leaves the app', () => {
    const APPLE_HELP = 'https://support.apple.com/es-es/118428';

    it('says so in its accessible name, which starts with the text that it shows', () => {
      const link = renderLink(
        <Link href={APPLE_HELP} labelId="pago.cancelar.ayuda_apple" external />,
      );

      expect(
        screen.getByRole('link', { name: 'Cómo cancelar con Apple (se abre fuera de la app)' }),
      ).toBe(link);
      expect(link.textContent).toBe('Cómo cancelar con Apple');
    });

    it('names itself with the values of its message', () => {
      renderLink(
        <Link
          href={APPLE_HELP}
          labelId="celebrar.comentar.enlace"
          values={{ autoria: 'propia' }}
          external
        />,
      );

      expect(
        screen.getByRole('link', {
          name: '¿Quieres contar cómo te ha salido? (se abre fuera de la app)',
        }),
      ).toBeDefined();
    });

    it('opens in a new tab, which cannot reach this page or learn where it came from', () => {
      const link = renderLink(
        <Link href={APPLE_HELP} labelId="pago.cancelar.ayuda_apple" external />,
      );

      expect(link.getAttribute('href')).toBe(APPLE_HELP);
      expect(link.getAttribute('target')).toBe('_blank');
      expect(link.getAttribute('rel')).toBe('noopener noreferrer');
    });

    it('leaves the click to the browser, even with a path of the app', () => {
      const { link, visited } = renderRoutedLink(
        <Link href="/licenses/figtree-OFL.txt" labelId="pago.cancelar.ayuda_apple" external />,
      );

      fireEvent.click(link);

      expect(browserDefault).toBe(true);
      expect(visited).toEqual(['/']);
    });

    it('shows the external-link icon after its text, hidden because the name already says it', () => {
      const link = renderLink(
        <Link href={APPLE_HELP} labelId="pago.cancelar.ayuda_apple" external />,
      );
      const icon = link.lastElementChild;

      expect(icon?.tagName).toBe('svg');
      expect(icon?.classList.contains('lucide-external-link')).toBe(true);
      expect(icon?.getAttribute('aria-hidden')).toBe('true');
    });
  });
});
