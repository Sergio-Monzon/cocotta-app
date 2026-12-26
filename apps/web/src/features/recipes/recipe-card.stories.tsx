import { ALLERGENS } from '@cocotta/domain';
import type { Meta, StoryObj } from '@storybook/react-vite';

import { RecipeCards } from './recipe-card';
import type { PublicRecipeSummary } from './recipes';
import { PLAIN_PHOTO } from './stories-data';

// The cards of public recipes (h1 to h4 of M4), with all that they can say. `pnpm test:stories` passes axe
// over each one in the four themes.

const recipe: PublicRecipeSummary = {
  id: '1',
  title: 'Pollo con quinoa y brócoli',
  alias: 'dani_fogones',
  totalMinutes: 25,
  difficulty: 'easy',
  photo: PLAIN_PHOTO,
  allergens: { status: 'declared', allergens: ['gluten', 'soybeans'] },
  unknownIngredients: 0,
};

const meta = {
  title: 'Features/Recipe cards',
  component: RecipeCards,
  args: {
    byline: true,
    recipes: [
      recipe,
      {
        ...recipe,
        id: '2',
        title: 'Gazpacho de la huerta',
        alias: null,
        photo: null,
        totalMinutes: 15,
        allergens: { status: 'not_declared' },
        unknownIngredients: 1,
      },
      {
        ...recipe,
        id: '3',
        title: 'Natillas de la abuela Rosa, con galleta y mucha canela',
        alias: 'cocina_con_nombre_largo_',
        totalMinutes: 270,
        difficulty: 'hard',
        allergens: { status: 'declared', allergens: ['gluten', 'eggs', 'milk', 'nuts'] },
        unknownIngredients: 2,
      },
      {
        ...recipe,
        id: '4',
        title: 'Tomate y calabacín al horno',
        photo: null,
        totalMinutes: null,
        difficulty: null,
        allergens: { status: 'not_declared' },
      },
      { ...recipe, id: '5', title: 'Arroz del domingo', photo: 'data:image/webp;base64,' },
    ],
  },
} satisfies Meta<typeof RecipeCards>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Published: Story = {};

/** The most that a card can say: the fourteen, and that there can be more. */
export const EveryAllergen: Story = {
  args: {
    recipes: [
      recipe,
      {
        ...recipe,
        id: '2',
        title: 'Paella de la abuela',
        allergens: { status: 'declared', allergens: [...ALLERGENS] },
        unknownIngredients: 1,
      },
    ],
  },
};

/** u1: on the profile of their author. */
export const WithoutAuthor: Story = { args: { byline: false } };
