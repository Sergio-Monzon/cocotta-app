import { ALLERGENS } from '@cocotta/domain';
import type { Meta, StoryObj } from '@storybook/react-vite';

import { AllergenChips } from './allergen-chips';

// The allergens of a recipe, one tag for each (D-ALLERGENCHIPS). `pnpm test:stories` passes axe over each
// state in the four themes.
const meta = {
  title: 'Molecules/AllergenChips',
  component: AllergenChips,
  args: {
    allergens: [
      { allergen: 'gluten', ingredients: ['harina de trigo'] },
      { allergen: 'eggs', ingredients: ['huevos'] },
      { allergen: 'milk', ingredients: ['mantequilla', 'nata'] },
      { allergen: 'nuts', ingredients: [] },
    ],
  },
} satisfies Meta<typeof AllergenChips>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Closed: Story = {};

const press = (index: number) => (root: ParentNode) => {
  const chip = root.querySelectorAll('button')[index];
  chip?.focus();
  chip?.click();
};

/** Which ingredients have it, with the focus on the one that was pressed. */
export const Open: Story = {
  play: ({ canvasElement }) => {
    press(2)(canvasElement);
  },
};

/** The one that its author added. */
export const AddedByItsAuthor: Story = {
  play: ({ canvasElement }) => {
    press(3)(canvasElement);
  },
};

/** All of them, and one with many ingredients. */
export const Fourteen: Story = {
  args: {
    allergens: ALLERGENS.map((allergen) => ({
      allergen,
      ingredients: [
        'harina de trigo',
        'pan rallado',
        'sémola',
        'cuscús',
        'fideos',
        'galletas',
        'cerveza',
        'salsa de soja',
      ],
    })),
  },
  play: ({ canvasElement }) => {
    press(0)(canvasElement);
  },
};
