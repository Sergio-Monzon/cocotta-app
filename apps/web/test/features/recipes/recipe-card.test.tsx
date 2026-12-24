import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import type { PublicRecipeListResponse } from '@cocotta/contracts';
import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { RecipeCards } from '../../../src/features/recipes/recipe-card';
import { openedFromCard } from '../../../src/features/recipes/recipe-routes';
import { AppIntlProvider } from '../../../src/shared/i18n/app-intl-provider';

// The card of a public recipe (h1 to h4 and u1 of M4): one link, whose name starts with the title.

type Recipe = PublicRecipeListResponse['recipes'][number];

const RECIPE: Recipe = {
  id: 'one',
  title: 'Pollo con quinoa y brócoli',
  alias: 'dani_fogones',
  totalMinutes: 25,
  difficulty: 'easy',
  photo: 'https://photos.test/small.webp',
  allergens: { status: 'declared', allergens: ['gluten', 'soybeans'] },
  unknownIngredients: 0,
};

const cards = (changes: Partial<Recipe>, byline = true) => (
  <AppIntlProvider>
    <RecipeCards recipes={[{ ...RECIPE, ...changes }]} byline={byline} />
  </AppIntlProvider>
);

function show(changes: Partial<Recipe> = {}, byline = true) {
  render(cards(changes, byline));
  return screen.getByRole('link');
}

afterEach(() => {
  window.history.replaceState(null, '', '/');
});

describe('the card of a public recipe', () => {
  it('is one link, named by its title, its author, its facts and its allergens', () => {
    show();

    expect(
      screen
        .getByRole('link', {
          // jsdom does not know that the parts are apart: the e2e tests read the whole name.
          name: /^Pollo con quinoa y brócoli ?@dani_fogones ?25 min ?Dificultad: Fácil ?Contiene: gluten y soja$/,
        })
        .getAttribute('href'),
    ).toBe('/recipes/one');
    expect(screen.getAllByRole('listitem')).toHaveLength(1);
  });

  it('marks what it opens, so that «Volver» comes back to it', () => {
    vi.stubGlobal('scrollTo', vi.fn());
    fireEvent.click(show());

    expect(window.location.pathname).toBe('/recipes/one');
    expect(openedFromCard(window.history.state)).toBe(true);
  });

  // D-NOPHOTO: nothing changes its place with a photo or without it, and no one hears of the plate.
  it('has an empty plate in the place of the photo when there is none', () => {
    const { container: withPhoto } = render(cards({}));
    const { container: without } = render(cards({ photo: null }));

    expect(without.querySelectorAll('img')).toHaveLength(2);
    expect(without.textContent).toBe(withPhoto.textContent);
    expect(
      screen.getAllByRole('link', { name: /^Pollo con quinoa y brócoli ?@dani_fogones ?25 min/ }),
    ).toHaveLength(2);
  });

  it('says after its title that a photo did not arrive, such as one whose link expired', () => {
    const card = show();
    fireEvent.error(card.querySelector('img') as HTMLImageElement);

    expect(card.querySelector('img')).toBeNull();
    expect(card.textContent).not.toContain('Sin foto');
    expect(
      screen.getByRole('link', {
        name: /^Pollo con quinoa y brócoli ?No hemos podido cargar la foto\. ?@dani/,
      }),
    ).toBe(card);
  });

  it('names a deleted account', () => {
    show({ alias: null });
    expect(screen.getByRole('link', { name: /brócoli ?Usuario eliminado ?25 min/ })).toBeDefined();
  });

  it('says no author on the profile of that author', () => {
    expect(show({}, false).textContent).not.toContain('dani_fogones');
  });

  it('leaves out the time and the difficulty that its author did not say', () => {
    show({ totalMinutes: null, difficulty: null });
    expect(
      screen.getByRole('link', { name: /@dani_fogones ?Contiene: gluten y soja$/ }),
    ).toBeDefined();
  });

  it.each([
    [
      { status: 'declared', allergens: ['milk'] },
      1,
      'Contiene: leche. Puede haber más Cocotta no conoce 1 ingrediente',
    ],
    [
      { status: 'not_declared' },
      2,
      'No sabemos si lleva alérgenos Cocotta no conoce 2 ingredientes',
    ],
  ] as const)('says what is known of its allergens: %j and %i unknown', (allergens, n, said) => {
    show({
      allergens: allergens as unknown as Recipe['allergens'],
      unknownIngredients: n,
    });
    expect(
      screen.getByRole('link', {
        name: new RegExp(`Fácil ?${said.replace(' Cocotta', ' ?Cocotta')}$`),
      }),
    ).toBeDefined();
  });

  it('says nothing of the allergens when none is declared, which its recipe does say', () => {
    show({ allergens: { status: 'not_declared' }, unknownIngredients: 0 });
    expect(screen.getByRole('link', { name: /Fácil$/ })).toBeDefined();
  });
});

// G1 § 7.2, R-1. A container query cannot read a token, so the width is written in the styles.
describe('the two columns of the cards', () => {
  it('come only when two lines of caption fit in the dense part of the scrim', () => {
    const tokens = JSON.parse(
      readFileSync(
        join(import.meta.dirname, '../../../../../packages/tokens/tokens/component/photo.json'),
        'utf8',
      ),
    ) as {
      photo: {
        caption: {
          'layout-top-min': { $value: number };
          'inset-bottom': { $value: { value: number } };
        };
      };
    };
    const caption = tokens.photo.caption;
    const css = readFileSync(
      join(import.meta.dirname, '../../../src/features/recipes/recipe-card.module.css'),
      'utf8',
    );
    const widths = [...css.matchAll(/calc\(([\d.]+)rem \+ ([\d.]+)px\)/g)].map(([, rem, px]) => [
      Number(rem),
      Number(px),
    ]);
    const height = 1.25 * (1 - caption['layout-top-min'].$value);
    const hairline = 2;
    const gap = 12;

    expect(widths).toHaveLength(1);
    for (const [rem, px] of widths) {
      // Two lines of 1.2 times 0.8125 rem (`typography.photo-caption`).
      expect(rem).toBeCloseTo((2 * (2 * 1.2 * 0.8125)) / height, 2);
      expect(px).toBeCloseTo(
        2 * (caption['inset-bottom'].$value.value / height + hairline) + gap,
        1,
      );
    }
  });
});
