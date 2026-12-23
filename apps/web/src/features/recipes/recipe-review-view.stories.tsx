import type { Meta, StoryObj } from '@storybook/react-vite';

import { ScreenFocus } from '../../shared/ui/screen/screen-focus';
import type { DraftIngredient } from './recipe-draft';
import { RecipeReviewView } from './recipe-review-view';

// «Revisar la receta» (D-PUBLISHFLOW) in each of its states. `pnpm test:stories` passes axe over each
// one in the four themes.

const ingredient = (key: string, changes: Partial<DraftIngredient>): DraftIngredient => ({
  key,
  name: '',
  quantity: null,
  unit: null,
  note: '',
  linked: true,
  contains: [],
  mayContain: [],
  addedAllergens: [],
  ...changes,
});

const MILK = ingredient('1', { name: 'queso crema', contains: ['milk'] });
const EGGS = ingredient('2', { name: 'huevos', contains: ['eggs'] });
const SALT = ingredient('3', { name: 'sal' });

const meta = {
  title: 'Features/RecipeReview',
  component: RecipeReviewView,
  parameters: { layout: 'fullscreen' },
  decorators: [
    (Story) => (
      <ScreenFocus>
        <Story />
      </ScreenFocus>
    ),
  ],
  args: {
    ingredients: [MILK, EGGS, SALT],
    isPublic: false,
    alias: 'marta_cocina',
    reviewed: false,
    unticked: 0,
    working: undefined,
    failureId: undefined,
    waitValues: undefined,
    saveId: 'receta.form.guardar.privada',
    onReviewed: () => undefined,
    onIngredients: () => undefined,
    onTell: () => undefined,
    onSave: () => undefined,
    onPublish: () => undefined,
  },
  argTypes: {
    onReviewed: { control: false },
    onIngredients: { control: false },
    onTell: { control: false },
    onSave: { control: false },
    onPublish: { control: false },
  },
} satisfies Meta<typeof RecipeReviewView>;

export default meta;

type Story = StoryObj<typeof meta>;

/** A new one, as it opens: the box is never ticked in advance. */
export const New: Story = {};

/** Two that Cocotta does not know, one of them with what its author said, and the box missing. */
export const BoxMissing: Story = {
  args: {
    ingredients: [
      MILK,
      ingredient('4', { name: 'pan de mi pueblo', note: 'del día anterior', linked: false }),
      ingredient('5', {
        name: 'preparado de la abuela',
        linked: false,
        addedAllergens: ['gluten', 'nuts'],
      }),
    ],
    unticked: 1,
  },
};

/** None declared, which does not mean that it has none, in a private one with nothing to save. */
export const NoneDeclared: Story = {
  args: { ingredients: [SALT], saveId: undefined, reviewed: true },
};

/** The changes of a public one. */
export const PublicChanges: Story = { args: { isPublic: true, saveId: 'receta.form.guardar' } };

export const Publishing: Story = { args: { reviewed: true, working: 'publish' } };

export const NotPublished: Story = {
  args: { reviewed: true, failureId: 'receta.publicar.error' },
};
