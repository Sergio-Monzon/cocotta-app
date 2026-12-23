import type { Meta, StoryObj } from '@storybook/react-vite';

import { ScreenFocus } from '../../shared/ui/screen/screen-focus';
import { RecipeNoticeView, RecipeView } from './recipe-view';

// The page of a recipe (G2 § 16, rc4 and rc5) and the dialog that deletes it (rc6), in each of their
// states. `pnpm test:stories` passes axe over each one in the four themes.

/** A drawing inside the address itself, so that the stories ask no one for a photo. */
const DRAWING =
  'data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 30 20"%3E%3Crect width="30" height="20" fill="peru"/%3E%3C/svg%3E';

const line = { note: '', linked: true, contains: [], mayContain: [], addedAllergens: [] };

const meta = {
  title: 'Features/Recipe',
  component: RecipeView,
  parameters: { layout: 'fullscreen' },
  decorators: [
    (Story) => (
      <ScreenFocus>
        <Story />
      </ScreenFocus>
    ),
  ],
  args: {
    justSaved: false,
    confirming: false,
    deleting: false,
    onAskDelete: () => undefined,
    onKeep: () => undefined,
    onDelete: () => undefined,
    recipe: {
      id: '1',
      title: 'Croquetas de jamón',
      steps: [
        'Derrite la mantequilla y rehoga el jamón un par de minutos.',
        'Añade la harina y tuéstala sin que coja color.\n\nNo dejes de remover.',
      ],
      servings: 6,
      activeMinutes: 75,
      totalMinutes: 270,
      difficulty: 'hard',
      photoAlt: 'Un plato con croquetas doradas',
      ingredients: [
        { ...line, name: 'leche', quantity: 1, unit: 'l', contains: ['milk'] },
        {
          ...line,
          name: 'harina de trigo',
          quantity: 100,
          unit: 'g',
          note: 'Tamizada',
          contains: ['gluten'],
        },
        { ...line, name: 'huevos', quantity: 2, unit: null, contains: ['eggs'] },
        { ...line, name: 'sal', quantity: null, unit: 'to_taste' },
      ],
      allergens: { status: 'declared', allergens: ['gluten', 'eggs', 'milk'] },
      photo: { large: DRAWING, small: DRAWING },
      published: false,
    },
  },
  argTypes: {
    onAskDelete: { control: false },
    onKeep: { control: false },
    onDelete: { control: false },
  },
} satisfies Meta<typeof RecipeView>;

export default meta;

type Story = StoryObj<typeof meta>;

/** rc4: everything that a recipe can have. */
export const Whole: Story = {};

/** rc5: no photo, no steps and no allergen declared, which does not mean that it has none. */
export const Unfinished: Story = {
  args: {
    recipe: {
      id: '1',
      title: 'Lentejas de mi abuela',
      steps: [],
      servings: null,
      activeMinutes: null,
      totalMinutes: null,
      difficulty: null,
      photoAlt: '',
      ingredients: [
        { ...line, name: 'lentejas', quantity: 400, unit: 'g' },
        { ...line, name: 'Laurel', quantity: null, unit: null },
      ],
      allergens: { status: 'not_declared' },
      photo: null,
      published: false,
    },
  },
};

/** Four allergens, one of them pressed, and what nobody can confirm in two of the ingredients. */
export const Doubtful: Story = {
  args: {
    recipe: {
      ...meta.args.recipe,
      title: 'Tarta de nueces',
      ingredients: [
        { ...line, name: 'harina de trigo', quantity: 200, unit: 'g', contains: ['gluten'] },
        { ...line, name: 'huevos', quantity: 3, unit: null, contains: ['eggs'] },
        { ...line, name: 'mantequilla', quantity: 120, unit: 'g', contains: ['milk'] },
        { ...line, name: 'nata', quantity: 200, unit: 'ml', contains: ['milk'] },
        { ...line, name: 'nueces', quantity: 80, unit: 'g', contains: ['nuts'] },
        {
          ...line,
          name: 'chocolate negro',
          quantity: 100,
          unit: 'g',
          mayContain: ['milk', 'soybeans'],
        },
        { ...line, name: 'mermelada de mi tía', quantity: null, unit: null, linked: false },
      ],
      allergens: { status: 'declared', allergens: ['gluten', 'eggs', 'milk', 'nuts'] },
    },
  },
  play: ({ canvasElement }) => {
    canvasElement.querySelectorAll<HTMLButtonElement>('[aria-expanded]')[2]?.click();
  },
};

/** rc6: it asks before it deletes. */
export const Confirming: Story = { args: { confirming: true } };

/** After saving it in the form. */
export const JustSaved: Story = { args: { justSaved: true } };

export const Deleting: Story = { args: { deleting: true } };

export const NotDeleted: Story = { args: { errorId: 'comun.error_servidor' } };

export const Loading: Story = {
  render: () => <RecipeNoticeView status="loading" onRetry={() => undefined} />,
};

export const Failed: Story = {
  render: () => <RecipeNoticeView status="failed" onRetry={() => undefined} />,
};

/** The same for a recipe that never was and for one of someone else. */
export const Missing: Story = {
  render: () => <RecipeNoticeView status="missing" onRetry={() => undefined} />,
};
