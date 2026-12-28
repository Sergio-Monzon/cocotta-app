import type { Meta, StoryObj } from '@storybook/react-vite';

import { ScreenFocus } from '../../shared/ui/screen/screen-focus';
import type { DraftIngredient, RecipeDraft } from './recipe-draft';
import { RecipeFormView } from './recipe-form-view';

// The form of a recipe (G2 § 16, rc7 to rc9, and D-PUBLISHFLOW) in each of its states. `pnpm test:stories` passes axe over
// each one in the four themes.

/** A drawing inside the address itself, so that the stories ask no one for a photo. */
const DRAWING =
  'data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 30 20"%3E%3Crect width="30" height="20" fill="peru"/%3E%3C/svg%3E';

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

const EMPTY: RecipeDraft = {
  title: '',
  photoAlt: '',
  ingredients: [],
  steps: [{ key: 'a', text: '' }],
  totalTime: { hours: '', minutes: '' },
  activeTime: { hours: '', minutes: '' },
  servings: '',
  difficulty: undefined,
};

const WHOLE: RecipeDraft = {
  ...EMPTY,
  title: 'Croquetas de jamón',
  ingredients: [
    ingredient('1', { name: 'leche', quantity: 1, unit: 'l', contains: ['milk'] }),
    ingredient('2', { name: 'mantequilla', quantity: 100, unit: 'g', contains: ['milk'] }),
    ingredient('3', { name: 'jamón cocido', quantity: 150, unit: 'g', mayContain: ['soybeans'] }),
    ingredient('4', { name: 'Pan de mi pueblo', note: 'Del día anterior', linked: false }),
    ingredient('5', { name: 'preparado de la abuela', linked: false, addedAllergens: ['gluten'] }),
  ],
  steps: [
    { key: 'a', text: 'Derrite la mantequilla y rehoga el jamón un par de minutos.' },
    { key: 'b', text: 'Añade la harina y tuéstala sin que coja color.' },
    { key: 'c', text: '' },
  ],
  totalTime: { hours: '4', minutes: '30' },
  activeTime: { hours: '1', minutes: '15' },
  servings: '6',
  difficulty: 'hard',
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
    isPublic: false,
    draft: WHOLE,
    photoSrc: null,
    photoLost: false,
    errors: {},
    refusals: 0,
    purpose: 'save',
    working: false,
    needsReview: false,
    onChoosePhoto: () => undefined,
    onRemovePhoto: () => undefined,
    onBrokenPhoto: () => undefined,
    onChange: () => undefined,
    onSave: () => undefined,
    onReview: () => undefined,
    search: () =>
      Promise.resolve([
        { name: 'Manteca de cerdo', matchedName: null, contains: [], mayContain: [] },
        { name: 'Mantequilla', matchedName: 'Manteca', contains: ['milk'], mayContain: [] },
      ]),
  },
  argTypes: {
    onChange: { control: false },
    onSave: { control: false },
    onReview: { control: false },
    search: { control: false },
    onChoosePhoto: { control: false },
    onRemovePhoto: { control: false },
    onBrokenPhoto: { control: false },
  },
} satisfies Meta<typeof RecipeFormView>;

export default meta;

type Story = StoryObj<typeof meta>;

/** A new one, with nothing written: nothing is wrong, and it says once what it lacks to be public. */
export const Empty: Story = { args: { draft: EMPTY } };

/** rc7 to rc9: a label to read, and two ingredients that Cocotta does not know. */
export const Whole: Story = { args: { editing: true, photoSrc: DRAWING } };

/** What its author says of the photo, and only one time: 45 minutes. */
export const Described: Story = {
  args: {
    photoSrc: DRAWING,
    draft: {
      ...WHOLE,
      photoAlt: 'En un cuenco de barro, con perejil',
      totalTime: { hours: '', minutes: '45' },
      activeTime: { hours: '', minutes: '' },
    },
  },
};

/** It goes on by itself with what was not saved, as after loading the page again, less the photo. */
export const Resumed: Story = {
  args: { editing: true, photoLost: true, onDiscardChanges: () => undefined },
};

/** Anyone sees it already: it says so beside the button that saves it. */
export const Public: Story = { args: { editing: true, isPublic: true, photoSrc: DRAWING } };

/** Its ingredients changed, so it goes on to the review before it is saved. */
export const PublicToReview: Story = {
  args: { editing: true, isPublic: true, needsReview: true },
};

/** The recipe is saved, and its photo is not. */
export const PhotoNotSaved: Story = {
  args: {
    photoSrc: DRAWING,
    photoErrorId: 'receta.form.foto.error.abrir',
    failureId: 'receta.form.foto.error.subir',
  },
};

/** Everything that can be wrong at once. */
export const Wrong: Story = {
  args: {
    draft: {
      ...EMPTY,
      totalTime: { hours: '0', minutes: '' },
      activeTime: { hours: 'x', minutes: '' },
      servings: '99',
    },
    refusals: 1,
    purpose: 'publish',
    errors: {
      title: 'receta.publicar.error.titulo',
      ingredients: 'receta.publicar.error.ingredientes',
      steps: 'receta.publicar.error.pasos',
      difficulty: 'receta.publicar.error.dificultad',
      totalTime: 'receta.form.tiempo.total.error',
      activeTime: 'receta.form.tiempo.activo.error',
      servings: 'receta.form.raciones.error',
    },
  },
};

/** One thing wrong, said again beside the buttons. */
export const OneWrong: Story = {
  args: {
    draft: { ...WHOLE, difficulty: null },
    refusals: 1,
    purpose: 'publish',
    errors: { difficulty: 'receta.publicar.error.dificultad' },
  },
};

export const Saving: Story = { args: { working: true } };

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

/** p3b of M4: which allergens has an ingredient that Cocotta does not know, with what was said of it. */
export const AllergensOfOne: Story = {
  play: ({ canvasElement }) => {
    pressIn(canvasElement, 'Cambiar alérgenos');
  },
};

/** rc11: how much of it. */
export const HowMuch: Story = {
  play: ({ canvasElement }) => {
    canvasElement.querySelector<HTMLButtonElement>('[data-focus="edit-1"] button')?.click();
  },
};
