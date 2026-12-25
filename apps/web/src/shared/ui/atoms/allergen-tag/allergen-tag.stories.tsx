import type { Meta, StoryObj } from '@storybook/react-vite';

import { AllergenTag, type Allergen } from './allergen-tag';
import styles from './allergen-tag.stories.module.css';

/** The 14 allergens of Reg. (EU) 1169/2011, annex II, in its order. */
const ANNEX_II: readonly Allergen[] = [
  'gluten',
  'crustaceans',
  'eggs',
  'fish',
  'peanuts',
  'soybeans',
  'milk',
  'nuts',
  'celery',
  'mustard',
  'sesame',
  'sulphites',
  'lupin',
  'molluscs',
];

// The allergen tag of G2 § 10 (23a-23d), on the recipe and in «Cocinar ahora». In a list of recipes
// it goes `plain` (D-CARDALLERGENS).
const meta = {
  title: 'Atoms/AllergenTag',
  component: AllergenTag,
} satisfies Meta<typeof AllergenTag>;

export default meta;

type Story = StoryObj<typeof meta>;

/** «Contiene: huevo», as 23a. */
export const Contains: Story = {
  args: { kind: 'contains', allergens: ['eggs'] },
};

/** Several allergens, joined by `Intl.ListFormat`: «Contiene: gluten, huevo y leche». */
export const ContainsSeveral: Story = {
  args: { kind: 'contains', allergens: ['gluten', 'eggs', 'milk'] },
};

/** The 14 of annex II, in one tag that wraps its text. */
export const EveryAllergen: Story = {
  args: { kind: 'contains', allergens: ANNEX_II },
};

/** In a list of recipes: the same words, without the box. */
export const Plain: Story = {
  args: { kind: 'contains', allergens: ANNEX_II, more: true, plain: true },
};

/** «Sin alérgenos declarados…», as 23d: the same neutral form, never a green check. */
export const None: Story = {
  args: { kind: 'none' },
};

/** «Sin alérgenos declarados», in a recipe that nobody has published (rc5 of G2 § 16). */
export const NoneUnpublished: Story = {
  args: { kind: 'none', unpublished: true },
};

/** «Picante: bajo», with `calor-1` and the band of dots (D-SPICE). */
export const SpiceLow: Story = {
  args: { kind: 'spice', level: 1 },
};

/** «Picante: medio», with `calor-2` and the band of stripes, as the board draws it. */
export const SpiceMedium: Story = {
  args: { kind: 'spice', level: 2 },
};

/** «Picante: alto», with `calor-3` and the band of crosshatch. */
export const SpiceHigh: Story = {
  args: { kind: 'spice', level: 3 },
};

/** On the three surfaces of G1: page, alternate and card. */
export const OnSurfaces: Story = {
  args: { kind: 'none' },
  render: () => (
    <div className={styles.surfaces}>
      {[styles.default, styles.alt, styles.raised].map((surface) => (
        <div key={surface} className={surface}>
          <AllergenTag kind="contains" allergens={['gluten', 'soybeans']} />
          <AllergenTag kind="none" />
          <AllergenTag kind="spice" level={3} />
        </div>
      ))}
    </div>
  ),
};
