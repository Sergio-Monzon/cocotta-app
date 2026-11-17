import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { AxeBuilder } from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

import { STORYBOOK_DIR } from '../support/storybook';

interface Entry {
  id: string;
  title: string;
  name: string;
  type: string;
  tags?: string[];
}

/** Every story of the build, from the index that Storybook writes next to it. */
function readStories(): Entry[] {
  let index: { entries: Record<string, Entry> };
  try {
    index = JSON.parse(readFileSync(join(STORYBOOK_DIR, 'index.json'), 'utf8')) as typeof index;
  } catch (error) {
    throw new Error(
      'There is no Storybook build to check. Run "pnpm test:stories", which builds it first.',
      { cause: error },
    );
  }
  return Object.values(index.entries).filter((entry) => entry.type === 'story');
}

// The four themes of G1, chosen with the toolbar global of `.storybook/preview.tsx`. axe leaves
// `color-contrast-enhanced` (7:1) off by default, so it is turned on in the two themes that promise
// it, as in `tests/accessibility.spec.ts`.
const THEMES = [
  { global: 'light', theme: 'light', contrast: 'normal', enhanced: false },
  { global: 'dark', theme: 'dark', contrast: 'normal', enhanced: false },
  { global: 'light-more', theme: 'light', contrast: 'more', enhanced: true },
  { global: 'dark-more', theme: 'dark', contrast: 'more', enhanced: true },
] as const;

// A story shows a component, not a page. The rules about a whole page are checked on the real one,
// in `tests/accessibility.spec.ts`. They go in the same `rules` option as the 7:1 rule:
// `AxeBuilder.disableRules` replaces that option whole, and would turn the 7:1 rule off again.
const PAGE_RULES = {
  region: { enabled: false },
  'landmark-one-main': { enabled: false },
  'page-has-heading-one': { enabled: false },
};

/**
 * The story of `.storybook/negative-control.stories.tsx`, whose text has too little contrast in
 * every theme. axe must find it in all four, or the check is not looking at the stories in their
 * themes, and a broken component would pass too.
 */
const NEGATIVE_CONTROL = 'negative-control';

const stories = readStories();
const isControl = (story: Entry) => story.tags?.includes(NEGATIVE_CONTROL) ?? false;

test('the build has stories to check, and the negative control', () => {
  expect(stories.filter((story) => !isControl(story)).length).toBeGreaterThan(0);
  expect(stories.filter(isControl)).toHaveLength(1);
});

for (const theme of THEMES) {
  test.describe(`${theme.global} theme`, () => {
    for (const story of stories) {
      test(`${story.title} / ${story.name}`, async ({ page }) => {
        await page.goto(`/iframe.html?id=${story.id}&viewMode=story&globals=theme:${theme.global}`);
        // The story rendered, with no error, and in the theme asked for, so axe is not checking
        // an empty page or light four times.
        // An element, not text: a lone icon has none.
        await expect(page.locator('#storybook-root > *').first()).toBeAttached();
        await expect(page.locator('body')).not.toHaveClass(/sb-show-errordisplay/);
        const root = page.locator('html');
        await expect(root).toHaveAttribute('data-theme', theme.theme);
        await expect(root).toHaveAttribute('data-contrast', theme.contrast);

        const results = await new AxeBuilder({ page })
          .options({
            rules: { ...PAGE_RULES, 'color-contrast-enhanced': { enabled: theme.enhanced } },
          })
          .include('#storybook-root')
          .analyze();

        if (theme.enhanced) {
          // A rule that never ran would also report no violations.
          const ran = [...results.passes, ...results.violations, ...results.inapplicable];
          expect(ran.map(({ id }) => id)).toContain('color-contrast-enhanced');
        }

        if (isControl(story)) {
          expect(results.violations.map(({ id }) => id)).toContain('color-contrast');
          return;
        }
        const violations = results.violations.map(({ id, nodes }) => ({
          rule: id,
          nodes: nodes.map(({ target, failureSummary }) => ({ target, failureSummary })),
        }));
        expect(violations).toEqual([]);
      });
    }
  });
}
