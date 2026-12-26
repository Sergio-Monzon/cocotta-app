import type { Meta, StoryObj } from '@storybook/react-vite';

import { ScreenFocus } from '../../shared/ui/screen/screen-focus';
import { HomeView } from './home-view';
import type { PublicRecipeSummary } from './recipes';
import { PLAIN_PHOTO } from './stories-data';

// The home page, Explorar (D-EXPLORETABS), in each of its states. `pnpm test:stories` passes axe over each one in
// the four themes.

const recipe = (
  id: string,
  title: string,
  alias: string | null,
  totalMinutes: number,
  unknownIngredients = 0,
): PublicRecipeSummary => ({
  id,
  title,
  alias,
  totalMinutes,
  difficulty: 'easy',
  photo: null,
  allergens:
    unknownIngredients > 0
      ? { status: 'not_declared' }
      : { status: 'declared', allergens: ['gluten', 'milk'] },
  unknownIngredients,
});

const RECIPES = {
  recipes: [
    recipe('1', 'Tarta de queso tostada', 'marta_cocina', 70),
    recipe('2', 'Tomate y calabacín al horno', 'lucia.guisa', 45),
    recipe('5', 'Pollo con quinoa y brócoli', 'dani_fogones', 25),
    recipe('6', 'Gazpacho de la huerta', null, 15, 1),
  ],
  status: 'ready' as const,
  onMore: () => undefined,
  onRetry: () => undefined,
};
const COLLECTIONS = {
  collections: [
    { id: 'c1', name: 'Para el horno', alias: 'marta_cocina', recipeCount: 5, photo: PLAIN_PHOTO },
    {
      id: 'c2',
      name: 'Lo que cocino cuando no queda nada en la nevera',
      alias: 'lamesadelosdomingosfelix',
      recipeCount: 12,
      photo: PLAIN_PHOTO,
    },
    { id: 'c3', name: 'Meriendas de domingo', alias: 'dani_fogones', recipeCount: 1, photo: null },
  ],
  status: 'ready' as const,
  onMore: () => undefined,
  onRetry: () => undefined,
};

const meta = {
  title: 'Features/Home',
  component: HomeView,
  parameters: { layout: 'fullscreen' },
  decorators: [
    (Story) => (
      <ScreenFocus>
        <Story />
      </ScreenFocus>
    ),
  ],
  args: {
    recipes: RECIPES,
    collections: COLLECTIONS,
    inCollections: false,
    offersQuick: false,
    signedIn: false,
  },
} satisfies Meta<typeof HomeView>;

export default meta;

type Story = StoryObj<typeof meta>;

/** The tab «Recetas». */
export const Recipes: Story = {};

/** For whoever cooks every day. */
export const WithTheQuickOnes: Story = { args: { offersQuick: true, signedIn: true } };

/** The tab «Colecciones». */
export const Collections: Story = { args: { inCollections: true } };

export const CollectionsFailedToGoOn: Story = {
  args: {
    inCollections: true,
    collections: { ...COLLECTIONS, status: 'failed', onMore: undefined },
  },
};

export const WithoutCollections: Story = {
  args: { collections: { ...COLLECTIONS, collections: [] } },
};

/** h3 */
export const Empty: Story = { args: { recipes: { ...RECIPES, recipes: [] }, signedIn: true } };

export const EmptySignedOut: Story = { args: { recipes: { ...RECIPES, recipes: [] } } };

export const Loading: Story = {
  args: { waiting: { status: 'loading', onRetry: () => undefined } },
};

export const Failed: Story = {
  args: { waiting: { status: 'failed', onRetry: () => undefined }, signedIn: true },
};
