import type { Meta, StoryObj } from '@storybook/react-vite';

import { ScreenFocus } from '../../shared/ui/screen/screen-focus';
import { PublicRecipeView, RecipeUnavailableView } from './public-recipe-view';

// The page of a recipe that someone published, for anyone (r1 to r3 of M4), in each of its states.
// `pnpm test:stories` passes axe over each one in the four themes.

const line = { note: '', linked: true, contains: [], mayContain: [], addedAllergens: [] };

const meta = {
  title: 'Features/Public recipe',
  component: PublicRecipeView,
  parameters: { layout: 'fullscreen' },
  decorators: [
    (Story) => (
      <ScreenFocus>
        <Story />
      </ScreenFocus>
    ),
  ],
  args: {
    recipe: {
      id: '1',
      alias: 'dani_fogones',
      avatar: { kind: 'initial' },
      title: 'Pollo con quinoa y brócoli',
      steps: ['Lava la quinoa y cuécela 15 minutos.', 'Saltea el pollo con el brócoli.'],
      servings: 2,
      activeMinutes: 15,
      totalMinutes: 25,
      difficulty: 'easy',
      photoAlt: '',
      ingredients: [
        { ...line, name: 'pechugas de pollo', quantity: 2, unit: null },
        { ...line, name: 'quinoa', quantity: 200, unit: 'g' },
        { ...line, name: 'salsa de soja', quantity: 2, unit: 'tablespoon', contains: ['soybeans'] },
      ],
      allergens: { status: 'declared', allergens: ['soybeans'] },
      photo: null,
    },
  },
} satisfies Meta<typeof PublicRecipeView>;

export default meta;

type Story = StoryObj<typeof meta>;

/** r1 */
export const Published: Story = {};

/** r3: an ingredient that Cocotta does not know. */
export const Doubtful: Story = {
  args: {
    recipe: {
      ...meta.args.recipe,
      ingredients: [
        ...meta.args.recipe.ingredients,
        {
          ...line,
          name: 'preparado de la abuela',
          quantity: 1,
          unit: null,
          linked: false,
          addedAllergens: ['gluten'],
        },
      ],
      allergens: { status: 'declared', allergens: ['gluten', 'soybeans'] },
    },
  },
};

/** Its author deleted the account, and declared no allergen. */
export const DeletedAuthor: Story = {
  args: {
    recipe: {
      ...meta.args.recipe,
      alias: null,
      avatar: null,
      ingredients: [{ ...line, name: 'tomates', quantity: 1, unit: 'kg' }],
      allergens: { status: 'not_declared' },
    },
  },
};

/** r2 */
export const Unavailable: Story = { render: () => <RecipeUnavailableView /> };

/** r2, without a session: it may be the person's own. */
export const UnavailableSignedOut: Story = {
  render: () => <RecipeUnavailableView signInFor="/recipes/1" />,
};
