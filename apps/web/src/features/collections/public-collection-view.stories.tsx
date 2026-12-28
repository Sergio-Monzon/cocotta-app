import type { PublicRecipeListResponse } from '@cocotta/contracts';
import type { Meta, StoryObj } from '@storybook/react-vite';

import { ScreenFocus } from '../../shared/ui/screen/screen-focus';
import { PublicCollectionView } from './public-collection-view';

// The collection of someone else (c11 of M4) in each of its states, as a page.

const recipes: PublicRecipeListResponse['recipes'] = [
  {
    id: '1',
    title: 'Pizza casera de beicon',
    alias: 'marta_cocina',
    totalMinutes: 50,
    difficulty: 'easy',
    photo: null,
    allergens: { status: 'declared', allergens: ['gluten', 'milk'] },
    unknownIngredients: 0,
  },
  {
    id: '2',
    title: 'Tomate y calabacín al horno',
    alias: 'lucia.guisa',
    totalMinutes: 45,
    difficulty: 'easy',
    photo: null,
    allergens: { status: 'not_declared' },
    unknownIngredients: 0,
  },
];

const meta = {
  title: 'Features/Public collection',
  component: PublicCollectionView,
  parameters: { layout: 'fullscreen' },
  decorators: [
    (Story) => (
      <ScreenFocus>
        <Story />
      </ScreenFocus>
    ),
  ],
  args: {
    collection: {
      id: '1',
      name: 'Para el horno',
      alias: 'marta_cocina',
      description: 'Lo que hago los domingos.',
      recipeCount: 2,
    },
    pages: { recipes, status: 'ready', onRetry: () => undefined },
  },
  argTypes: { collection: { control: false }, pages: { control: false } },
} satisfies Meta<typeof PublicCollectionView>;

export default meta;

type Story = StoryObj<typeof meta>;

/** c11 */
export const Recipes: Story = {};

/** The longest alias, which does not fit beside «Colección de». */
export const LongAlias: Story = {
  args: {
    collection: {
      id: '1',
      name: 'Lo que cocino cuando no queda nada en la nevera',
      alias: 'la_cocina_de_la_abuela_carmen',
      description: '',
      recipeCount: 47,
    },
    pages: { recipes, status: 'ready', onMore: () => undefined, onRetry: () => undefined },
  },
};

/** None of its recipes is public any more. */
export const Empty: Story = {
  args: {
    collection: {
      id: '1',
      name: 'Para el horno',
      alias: 'marta_cocina',
      description: 'Lo que hago los domingos.',
      recipeCount: 0,
    },
    pages: { recipes: [], status: 'ready', onRetry: () => undefined },
  },
};
