import { render, screen, within } from '@testing-library/react';
import type { ComponentProps, ReactElement } from 'react';
import { describe, expect, it } from 'vitest';

import { CodedError } from '../../../../../src/shared/errors/coded-error';
import { CODES } from '../../../../../src/shared/errors/codes';
import { AppIntlProvider } from '../../../../../src/shared/i18n/app-intl-provider';
import { TabBar } from '../../../../../src/shared/ui/molecules/tab-bar/tab-bar';
import { moduleCss, rulesOf } from '../../page-styles';

/** Where each tab goes, as a page gives it. */
const HREFS = {
  explore: '/explorar',
  search: '/buscar',
  recipes: '/recetario',
  profile: '/perfil',
} as const;

/** The four tabs of G2's board, in their order, with their Lucide icons. */
const TABS = [
  ['Explorar', '/explorar', 'lucide-compass'],
  ['Buscar', '/buscar', 'lucide-search'],
  ['Recetario', '/recetario', 'lucide-book'],
  ['Perfil', '/perfil', 'lucide-user'],
] as const;

function renderBar(bar: ReactElement) {
  render(<AppIntlProvider>{bar}</AppIntlProvider>);
  return screen.getByRole('navigation', { name: 'Principal' });
}

/** The rules of the module, as jsdom parses them, each with its media query. */
const rules = () => rulesOf(moduleCss('molecules/tab-bar/tab-bar.module.css'));

function declared(selector: string) {
  return rules().find((rule) => rule.selector === selector && rule.media === undefined)?.style;
}

/** A value with its spaces and line breaks collapsed. */
const oneLine = (value = '') => value.replaceAll(/\s+/g, ' ').trim();

const CURRENT = '.tab[aria-current="page"]';

// G2's board (18a, 19a, 20a, 20b, 21a, 21c and 24a: `.tabbar` and `.tab`), the tab rule of G1 § 4
// and the PO's decisions of 18/11/2026 (D-NAVKEYS, D-TABSTATE, D-TABCOMPACT, D-SAFEAREA and
// D-SMALLMEASURES).
describe('TabBar', () => {
  it('is the navigation landmark «Principal», with one link per tab and no tab list', () => {
    const bar = renderBar(<TabBar current="explore" hrefs={HREFS} />);

    expect(bar.tagName).toBe('NAV');
    expect(within(bar).queryByRole('tablist')).toBeNull();
    expect(within(bar).queryByRole('tab')).toBeNull();
    expect(
      within(bar)
        .getAllByRole('link')
        .map((link) => [link.textContent, link.getAttribute('href')]),
    ).toEqual(TABS.map(([name, href]) => [name, href]));
  });

  it('names each tab by its text, and draws its Lucide icon out of that name', () => {
    const bar = renderBar(<TabBar current="explore" hrefs={HREFS} />);

    for (const [name, , icon] of TABS) {
      const link = within(bar).getByRole('link', { name });
      const svg = link.querySelector('svg');

      expect(svg?.classList.contains(icon), name).toBe(true);
      expect(svg?.getAttribute('aria-hidden'), name).toBe('true');
    }
  });

  // D-TABSTATE: the page says which tab is open, and only that one is the current page.
  it.each([
    ['explore', 'Explorar'],
    ['search', 'Buscar'],
    ['recipes', 'Recetario'],
    ['profile', 'Perfil'],
  ] as const)('marks %s as the current page, and no other', (current, name) => {
    const bar = renderBar(<TabBar current={current} hrefs={HREFS} />);
    const marked = within(bar)
      .getAllByRole('link')
      .filter((link) => link.hasAttribute('aria-current'));

    expect(marked).toEqual([within(bar).getByRole('link', { name })]);
    expect(marked[0]?.getAttribute('aria-current')).toBe('page');
  });

  it('fails with a coded error for a tab that it does not know', () => {
    const unknown = { current: 'chef', hrefs: HREFS } as unknown as ComponentProps<typeof TabBar>;

    expect(() => renderBar(<TabBar {...unknown} />)).toThrow(CodedError);
    expect(() => renderBar(<TabBar {...unknown} />)).toThrow(CODES.TAB_BAR_TAB_UNKNOWN);
  });

  // From the review of M1 tramo 9: a tab with nowhere to go would be a link that leads nowhere, or
  // no link at all, so the bar refuses it instead of drawing it.
  it.each([
    ['no destinations at all', undefined],
    [
      'no destination for a tab',
      { explore: '/explorar', search: '/buscar', recipes: '/recetario' },
    ],
    ['an empty destination for a tab', { ...HREFS, profile: '' }],
  ])('fails with a coded error when it is given %s', (_case, hrefs) => {
    const props = { current: 'explore', hrefs } as unknown as ComponentProps<typeof TabBar>;

    expect(() => renderBar(<TabBar {...props} />)).toThrow(CodedError);
    expect(() => renderBar(<TabBar {...props} />)).toThrow(CODES.TAB_BAR_HREF_MISSING);
  });

  // D-TABSTATE: the icon of the open tab keeps the stroke of every icon, with no fill.
  it('draws the icon of the open tab as the others, with no fill and no stroke of its own', () => {
    const bar = renderBar(<TabBar current="explore" hrefs={HREFS} />);
    const fills = [
      ...within(bar).getByRole('link', { name: 'Explorar' }).querySelectorAll('[fill]'),
    ];

    expect(fills.map((element) => element.getAttribute('fill'))).toEqual(['none']);
    for (const rule of rules().filter(({ selector }) => selector.includes('aria-current'))) {
      expect(rule.style.getPropertyValue('fill'), rule.selector).toBe('');
      expect(rule.style.getPropertyValue('stroke-width'), rule.selector).toBe('');
    }
  });

  // The board's `.tabbar`, with D-SAFEAREA: `surface.raised` with a hairline of `border.subtle` on
  // top, and `space.stack-xs` and the safe area of the device below.
  it('draws the bar on surface.raised, with a hairline on top and the safe area below', () => {
    const bar = declared('.bar');

    expect(bar?.getPropertyValue('background')).toBe('var(--cc-color-surface-raised)');
    expect(bar?.getPropertyValue('border-top')).toBe(
      'var(--cc-border-width-hairline) solid var(--cc-color-border-subtle)',
    );
    expect(bar?.getPropertyValue('padding-top')).toBe('var(--cc-space-stack-xs)');
    expect(bar?.getPropertyValue('padding-inline')).toBe('var(--cc-space-stack-2xs)');
    expect(oneLine(bar?.getPropertyValue('padding-bottom'))).toBe(
      'calc(var(--cc-space-stack-xs) + env(safe-area-inset-bottom))',
    );
    expect(declared('.tabs')?.getPropertyValue('grid-template-columns')).toBe('repeat(4, 1fr)');
  });

  // The board's `.tab`: 52 px (`size.touch.detail`), a gap of `space.stack-2xs` (D-SMALLMEASURES),
  // an icon of 24 (`icon.size.md`, D-TABCOMPACT) and the label in `tabbar.label`.
  it('draws each tab with the tokens of G1, in text.secondary', () => {
    const tab = declared('.tab');
    const label = declared('.label');

    expect(tab?.getPropertyValue('min-height')).toBe('var(--cc-size-touch-detail)');
    expect(tab?.getPropertyValue('gap')).toBe('var(--cc-space-stack-2xs)');
    expect(tab?.getPropertyValue('color')).toBe('var(--cc-color-text-secondary)');
    expect(tab?.getPropertyValue('text-decoration-line')).toBe('none');
    expect(declared('.icon')?.getPropertyValue('font-size')).toBe('var(--cc-icon-size-md)');
    expect(label?.getPropertyValue('font-family')).toBe('var(--cc-tabbar-label-font-family)');
    expect(label?.getPropertyValue('font-size')).toBe('var(--cc-tabbar-label-font-size)');
    expect(label?.getPropertyValue('font-weight')).toBe('var(--cc-tabbar-label-font-weight)');
    expect(label?.getPropertyValue('line-height')).toBe('var(--cc-tabbar-label-line-height)');
  });

  // D-TABSTATE: the open tab, in `brand.primary-text`, with the indicator bar and the 800 weight,
  // so it never depends on color.
  it('draws the open tab with the brand color, the 800 weight and the indicator bar', () => {
    const indicator = declared(`${CURRENT}::before`);

    expect(declared(CURRENT)?.getPropertyValue('color')).toBe('var(--cc-color-brand-primary-text)');
    expect(declared(`${CURRENT} .label`)?.getPropertyValue('font-weight')).toBe(
      'var(--cc-font-weight-extrabold)',
    );
    expect(indicator?.getPropertyValue('width')).toBe('var(--cc-tabbar-indicator-width)');
    expect(indicator?.getPropertyValue('height')).toBe('var(--cc-tabbar-indicator-height)');
    expect(indicator?.getPropertyValue('border-radius')).toBe('var(--cc-radius-chip)');
    expect(indicator?.getPropertyValue('background')).toBe('var(--cc-color-brand-primary-text)');
    // At the top of the bar, above the padding of the bar, as the board draws it.
    expect(oneLine(indicator?.getPropertyValue('top'))).toBe('calc(-1 * var(--cc-space-stack-xs))');
  });

  // D-TABSTATE: as the neutral button, no color on hover or when pressed; pressed, it sinks 1 px.
  it('keeps its color on hover and when pressed, and only sinks 1 px when pressed', () => {
    const all = rules();

    expect(all.filter(({ selector }) => selector.includes(':hover'))).toEqual([]);
    const pressed = all.filter(({ selector }) => selector.includes(':active'));
    expect(pressed.map(({ selector }) => selector)).toEqual(['.tab:active']);
    expect(pressed[0]?.style.getPropertyValue('transform')).toBe(
      'translateY(var(--cc-button-pressed-offset))',
    );
    expect(pressed[0]?.style.getPropertyValue('color')).toBe('');
  });

  it('shows the focus ring of G1 on every tab, wider in the 7:1 themes', () => {
    expect(declared('.tab:focus-visible')?.getPropertyValue('outline')).toBe(
      'var(--cc-focus-width) solid var(--cc-color-focus-ring)',
    );
    expect(
      declared('[data-contrast="more"] .tab:focus-visible')?.getPropertyValue('outline-width'),
    ).toBe('var(--cc-focus-width-contrast-more)');
  });

  // D-TABCOMPACT and G2 § 12: in the compact mode, which the script before the first paint marks
  // on the root, the labels leave the sight and stay the names of the tabs.
  it('hides the labels from sight in the compact mode, never from assistive technology', () => {
    const hidden = declared('[data-text-scale="compact"] .label');

    expect(hidden?.getPropertyValue('position')).toBe('absolute');
    expect(hidden?.getPropertyValue('width')).toBe('1px');
    expect(hidden?.getPropertyValue('height')).toBe('1px');
    expect(hidden?.getPropertyValue('overflow')).toBe('hidden');
    expect(hidden?.getPropertyValue('clip-path')).toBe('inset(50%)');
    expect(hidden?.getPropertyValue('display')).toBe('');
    expect(hidden?.getPropertyValue('visibility')).toBe('');
  });
});
