import type { Meta, StoryObj } from '@storybook/react-vite';

import { ScreenFocus } from '../../shared/ui/screen/screen-focus';
import type { DraftIngredient, RecipeDraft } from './recipe-draft';
import { RecipeFormView } from './recipe-form-view';

// The form of a recipe (G2 § 16, rc7 to rc9) in each of its states. `pnpm test:stories` passes axe over
// each one in the four themes.

const ingredient = (key: string, changes: Partial<DraftIngredient>): DraftIngredient => ({
  key,
  name: '',
  quantity: null,
  unit: null,
  note: '',
  linked: true,
  contains: [],
  mayContain: [],
  ...changes,
});

const EMPTY: RecipeDraft = {
  title: '',
  photoAlt: '',
  ingredients: [],
  steps: [{ key: 'a', text: '' }],
  activeMinutes: '',
  totalMinutes: '',
  servings: '',
  difficulty: undefined,
  addedAllergens: [],
};

const WHOLE: RecipeDraft = {
  ...EMPTY,
  title: 'Croquetas de jamón',
  ingredients: [
    ingredient('1', { name: 'leche', quantity: 1, unit: 'l', contains: ['milk'] }),
    ingredient('2', { name: 'mantequilla', quantity: 100, unit: 'g', contains: ['milk'] }),
    ingredient('3', { name: 'jamón cocido', quantity: 150, unit: 'g', mayContain: ['soybeans'] }),
    ingredient('4', { name: 'Pan de mi pueblo', note: 'Del día anterior', linked: false }),
  ],
  steps: [
    { key: 'a', text: 'Derrite la mantequilla y rehoga el jamón un par de minutos.' },
    { key: 'b', text: 'Añade la harina y tuéstala sin que coja color.' },
    { key: 'c', text: '' },
  ],
  activeMinutes: '75',
  totalMinutes: '270',
  servings: '6',
  difficulty: 'hard',
  addedAllergens: ['celery'],
};

const meta = {
  title: 'Features/RecipeForm',
  component: RecipeFormView,
  parameters: { layout: 'fullscreen' },
  decorators: [
    (Story) => (
      <ScreenFocus>
        <Story />
      </ScreenFocus>
    ),
  ],
  args: {
    editing: false,
    draft: WHOLE,
    errors: {},
    refusals: 0,
    saving: false,
    onChange: () => undefined,
    onSave: () => undefined,
    onCancel: () => undefined,
    search: () =>
      Promise.resolve([
        { name: 'Manteca de cerdo', matchedName: null, contains: [], mayContain: [] },
        { name: 'Mantequilla', matchedName: 'Manteca', contains: ['milk'], mayContain: [] },
      ]),
  },
  argTypes: {
    onChange: { control: false },
    onSave: { control: false },
    onCancel: { control: false },
    search: { control: false },
  },
} satisfies Meta<typeof RecipeFormView>;

export default meta;

type Story = StoryObj<typeof meta>;

/** A new one, with nothing written: nothing is chosen and nothing is wrong. */
export const Empty: Story = { args: { draft: EMPTY } };

/** rc7 to rc9: allergens that nobody can take out, a label to read and an unknown ingredient. */
export const Whole: Story = { args: { editing: true } };

/** Everything that can be wrong at once. */
export const Wrong: Story = {
  args: {
    draft: { ...EMPTY, activeMinutes: 'x', totalMinutes: '0', servings: '99' },
    refusals: 1,
    errors: {
      title: 'receta.form.error.titulo',
      ingredients: 'receta.form.error.ingredientes',
      activeMinutes: 'receta.form.tiempo.activo.error',
      totalMinutes: 'receta.form.tiempo.total.error',
      servings: 'receta.form.raciones.error',
    },
  },
};

export const Saving: Story = { args: { saving: true } };

export const NotSaved: Story = { args: { failureId: 'comun.error_servidor' } };

const pressIn = (root: ParentNode, text: string) => {
  [...root.querySelectorAll('button')].find((button) => button.textContent === text)?.click();
};

/** rc10: the sheet that looks for an ingredient, as it opens. */
export const LookingForOne: Story = {
  play: ({ canvasElement }) => {
    pressIn(canvasElement, 'Añadir un ingrediente');
  },
};

/** rc11: how much of it. */
export const HowMuch: Story = {
  play: ({ canvasElement }) => {
    canvasElement.querySelector<HTMLButtonElement>('[data-focus="edit-1"] button')?.click();
  },
};
