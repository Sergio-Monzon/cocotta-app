import type { Meta, StoryObj } from '@storybook/react-vite';

import { ScreenFocus } from '../../shared/ui/screen/screen-focus';
import { ProfileCollections } from '../collections/profile-collections';
import { ProfileUnavailableView, ProfileView, ProfileWaitingView } from './profile-view';
import { RecipePagesView } from './recipe-pages-view';
import type { RecipePages } from './use-recipe-pages';

// The public profile (u1 and u2 of M4), in each of its states. `pnpm test:stories` passes axe over each
// one in the four themes.

const nothing = () => undefined;

const pages: RecipePages = {
  recipes: [
    {
      id: '1',
      title: 'Tarta de queso tostada',
      alias: 'marta_cocina',
      totalMinutes: 70,
      difficulty: 'medium',
      photo: null,
      allergens: { status: 'declared', allergens: ['gluten', 'eggs', 'milk'] },
      unknownIngredients: 0,
    },
    {
      id: '2',
      title: 'Pizza casera de beicon',
      alias: 'marta_cocina',
      totalMinutes: 50,
      difficulty: 'easy',
      photo: null,
      allergens: { status: 'declared', allergens: ['gluten', 'milk'] },
      unknownIngredients: 0,
    },
  ],
  status: 'ready',
  onRetry: nothing,
};

const meta = {
  title: 'Features/Public profile',
  component: ProfileView,
  parameters: { layout: 'fullscreen' },
  decorators: [
    (Story) => (
      <ScreenFocus>
        <Story />
      </ScreenFocus>
    ),
  ],
  args: {
    profile: { alias: 'marta_cocina', recipeCount: 12 },
    children: <RecipePagesView pages={{ ...pages, onMore: nothing }} byline={false} />,
  },
  argTypes: { children: { control: false } },
} satisfies Meta<typeof ProfileView>;

export default meta;

type Story = StoryObj<typeof meta>;

/** u1 */
export const Published: Story = {};

const collections = [
  { id: '1', name: 'Para el horno', recipeCount: 5 },
  { id: '2', name: 'Meriendas de domingo', recipeCount: 1 },
  { id: '3', name: 'Lo que cocino cuando no queda nada en la nevera', recipeCount: 12 },
];

/** c10 */
export const WithCollections: Story = {
  args: { collections: <ProfileCollections collections={collections} recipesShown={2} /> },
};

/** c10, with more than three. */
export const WithManyCollections: Story = {
  args: {
    collections: (
      <ProfileCollections
        collections={[...collections, { id: '4', name: 'Navidad', recipeCount: 8 }]}
        recipesShown={2}
      />
    ),
  },
};

/** Whoever published no recipe, but has a public collection of others'. */
export const OnlyCollections: Story = {
  args: {
    profile: { alias: 'marta_cocina', recipeCount: 0 },
    collections: <ProfileCollections collections={collections.slice(0, 1)} recipesShown={0} />,
  },
};

export const BringingMore: Story = {
  args: {
    children: (
      <RecipePagesView pages={{ ...pages, status: 'loading', onMore: nothing }} byline={false} />
    ),
  },
};

export const MoreFailed: Story = {
  args: {
    children: <RecipePagesView pages={{ ...pages, status: 'failed' }} byline={false} />,
  },
};

export const Loading: Story = {
  render: () => <ProfileWaitingView pages={{ recipes: [], status: 'loading', onRetry: nothing }} />,
};

/** u2 */
export const Unavailable: Story = { render: () => <ProfileUnavailableView /> };
