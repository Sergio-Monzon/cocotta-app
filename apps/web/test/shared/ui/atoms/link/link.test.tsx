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

  it('formats its text with the values that it receives', () => {
    renderLink(
      <Link href="#comentar" labelId="celebrar.comentar.enlace" values={{ autoria: 'propia' }} />,
    );

    expect(screen.getByRole('link', { name: '¿Quieres contar cómo te ha salido?' })).toBeDefined();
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

  // G2 asks a link that leaves the app for its icon and for a name that says so. Until the catalog
  // has that text, no link opens anything else without saying it.
  it('opens in the same place, never in a new window without saying so', () => {
    expect(
      renderLink(<Link href="/explorar" labelId="onboarding.saltar" />).hasAttribute('target'),
    ).toBe(false);
  });
});
