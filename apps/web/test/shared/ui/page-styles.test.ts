import { afterEach, describe, expect, it } from 'vitest';

import { clearPageStyles, rulesOf, STARTING_STYLE, stylePage } from './page-styles';

afterEach(() => {
  clearPageStyles();
  document.body.replaceChildren();
});

// The helper itself, so that a test that reads a computed style can trust where it came from.
describe('stylePage', () => {
  it('puts the rules of a module on the page, under its class names, with the tokens they read', () => {
    stylePage(
      '.box { color: var(--cc-color-text-primary); }',
      { box: '_box_1' },
      { 'color.text.primary': 'rgb(1, 2, 3)' },
    );
    const box = document.createElement('div');
    box.className = '_box_1';
    document.body.append(box);

    expect(getComputedStyle(box).color).toBe('rgb(1, 2, 3)');
  });

  // A rule written for `.undefined` matches nothing, so the test that relies on it would read the
  // initial value and fail far from the mistake, or pass for the wrong reason.
  it('fails loudly on a class that the module does not export, and puts nothing on the page', () => {
    const styles = document.head.querySelectorAll('style').length;

    expect(() => {
      stylePage('.box { color: red; } .missing { color: blue; }', { box: '_box_1' });
    }).toThrow('The module has no class "missing"');
    expect(document.head.querySelectorAll('style')).toHaveLength(styles);
  });
});

// The rules that jsdom cannot apply, read as rules: each with what it depends on.
describe('rulesOf', () => {
  it('reads each rule with its media query, or with @starting-style, or with nothing', () => {
    const rules = rulesOf(
      '.box { opacity: 1; } @media (hover: hover) { .box:hover { opacity: 0.5; } }' +
        ' @starting-style { .box { opacity: 0; } }',
    );

    expect(rules.map(({ media, selector }) => [selector, media])).toEqual([
      ['.box', undefined],
      ['.box:hover', '(hover: hover)'],
      ['.box', STARTING_STYLE],
    ]);
    expect(rules.map(({ style }) => style.getPropertyValue('opacity'))).toEqual(['1', '0.5', '0']);
  });
});
