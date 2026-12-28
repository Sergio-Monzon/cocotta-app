import type { Meta, StoryObj } from '@storybook/react-vite';

import { ScreenFocus } from '../../shared/ui/screen/screen-focus';
import { ProfileUnavailableView, ProfileView, ProfileWaitingView } from './profile-view';
import type { RecipePages } from './use-recipe-pages';
import { PLAIN_PHOTO } from './stories-data';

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
    profile: { alias: 'marta_cocina', avatar: { kind: 'initial' }, recipeCount: 12 },
    collections: [],
    pages: { ...pages, onMore: nothing },
    inCollections: false,
  },
  argTypes: { pages: { control: false } },
} satisfies Meta<typeof ProfileView>;

export default meta;

type Story = StoryObj<typeof meta>;

const collections = [
  { id: '1', name: 'Para el horno', recipeCount: 5, photo: PLAIN_PHOTO },
  {
    id: '2',
    name: 'Lo que cocino cuando no queda nada en la nevera',
    recipeCount: 12,
    photo: null,
  },
  { id: '3', name: 'Meriendas de domingo', recipeCount: 1, photo: PLAIN_PHOTO },
];

/** u1, without collections, so without tabs. */
export const Published: Story = {};

/** D-PROFILETABS */
export const InRecipes: Story = { args: { collections } };

export const InCollections: Story = { args: { collections, inCollections: true } };

/** Where the focus goes when the person changes the tab with the keyboard. */
export const ViewFocused: Story = {
  args: { collections, inCollections: true },
  play: ({ canvas }) => {
    canvas.getByRole('region').focus();
  },
};

/** Whoever published no recipe, but has a public collection of others'. */
export const OnlyCollections: Story = {
  args: {
    profile: { alias: 'marta_cocina', avatar: { kind: 'initial' }, recipeCount: 0 },
    collections: collections.slice(1, 2),
  },
};

/** The compact mode of G2 § 12: without the drawings, and one tab under the other. */
export const Compact: Story = {
  args: { collections, inCollections: true },
  beforeEach: () => {
    document.documentElement.dataset.textScale = 'compact';
    return () => {
      delete document.documentElement.dataset.textScale;
    };
  },
};

export const BringingMore: Story = {
  args: { pages: { ...pages, status: 'loading', onMore: nothing } },
};

export const MoreFailed: Story = { args: { pages: { ...pages, status: 'failed' } } };

export const Loading: Story = {
  render: () => <ProfileWaitingView pages={{ recipes: [], status: 'loading', onRetry: nothing }} />,
};

/** u2 */
export const Unavailable: Story = { render: () => <ProfileUnavailableView /> };
