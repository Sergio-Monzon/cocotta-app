import { render, screen } from '@testing-library/react';
import type { ReactElement } from 'react';
import { afterEach, describe, expect, it } from 'vitest';

import { AppIntlProvider } from '../../../../../src/shared/i18n/app-intl-provider';
import { Link } from '../../../../../src/shared/ui/atoms/link/link';
import styles from '../../../../../src/shared/ui/atoms/link/link.module.css';
import { clearPageStyles, componentToken, moduleCss, rulesOf, stylePage } from '../../page-styles';

function renderLink(link: ReactElement) {
  render(<AppIntlProvider>{link}</AppIntlProvider>);
  return screen.getByRole('link');
}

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
