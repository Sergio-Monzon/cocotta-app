import type { Meta, StoryObj } from '@storybook/react-vite';

import { ScreenFocus } from '../../shared/ui/screen/screen-focus';
import { MyRecipesView } from './my-recipes-view';

// «Mis recetas» (G2 § 16, rc1 and rc2) in each of its states. `pnpm test:stories` passes axe over each
// one in the four themes. Full screen, as a page, inside `ScreenFocus`, as `app.tsx` puts every screen.

/** A drawing inside the address itself, so that the stories ask no one for a photo. */
const DRAWING =
  'data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 30 20"%3E%3Crect width="30" height="20" fill="peru"/%3E%3C/svg%3E';

const meta = {
  title: 'Features/MyRecipes',
  component: MyRecipesView,
  parameters: { layout: 'fullscreen' },
  decorators: [
    (Story) => (
      <ScreenFocus>
        <Story />
      </ScreenFocus>
    ),
  ],
  args: {
    more: { status: 'ready', onRetry: () => undefined },
    onDiscard: () => undefined,
    recipes: [
      {
        id: '1',
        title: 'Croquetas de jamón',
        totalMinutes: 270,
        difficulty: 'hard',
        hasSteps: true,
        photo: DRAWING,
        published: true,
      },
      {
        id: '2',
        title: 'Tortilla de patatas',
        totalMinutes: 50,
        difficulty: 'medium',
        hasSteps: true,
        photo: null,
        published: false,
      },
      {
        id: '3',
        title: 'Lentejas de mi abuela',
        totalMinutes: null,
        difficulty: null,
        hasSteps: false,
        photo: null,
        published: false,
      },
    ],
  },
  argTypes: { more: { control: false }, onDiscard: { control: false } },
} satisfies Meta<typeof MyRecipesView>;

export default meta;

type Story = StoryObj<typeof meta>;

/** rc1: the list, with a photo, without one and with a recipe to finish. */
export const List: Story = {};

/** rc2: none yet. */
export const Empty: Story = { args: { recipes: [] } };

const DRAFT = {
  photoAlt: '',
  ingredients: [],
  steps: [],
  totalTime: { hours: '', minutes: '' },
  activeTime: { hours: '', minutes: '' },
  servings: '',
  difficulty: undefined,
};

/** rc3: one that the person was writing and did not save. */
export const Unsaved: Story = {
  args: {
    unsaved: { key: '1', recipeId: null, draft: { ...DRAFT, title: 'Arroz con leche' } },
  },
};

/** The same, before it had a title. */
export const UnsavedWithoutTitle: Story = {
  args: { recipes: [], unsaved: { key: '1', recipeId: null, draft: { ...DRAFT, title: '' } } },
};

export const Loading: Story = { args: { recipes: undefined } };

export const Failed: Story = {
  args: { recipes: undefined, more: { status: 'failed', onRetry: () => undefined } },
};

/** The end of a long list: «Ver más» brings the next twenty. */
export const WithMore: Story = {
  args: { more: { status: 'ready', onMore: () => undefined, onRetry: () => undefined } },
};

/** After deleting one. */
export const JustDeleted: Story = { args: { deletedTitle: 'Arroz con leche' } };

/** The longest title that a recipe can have, in one word. */
export const LongTitle: Story = {
  args: {
    recipes: [
      {
        id: '1',
        title: 'Supercalifragilisticoespialidosamentedeliciosaconchorizoymuchisimopimentondelavera',
        totalMinutes: 10_080,
        difficulty: 'easy',
        hasSteps: false,
        photo: null,
        published: false,
      },
    ],
  },
};
