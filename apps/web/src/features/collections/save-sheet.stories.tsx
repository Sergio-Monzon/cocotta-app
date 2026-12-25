import type { Meta, StoryObj } from '@storybook/react-vite';

import { SaveSheet } from './save-sheet';

// The sheet that keeps a recipe in a collection (c5 to c6b of M4).
const meta = {
  title: 'Features/SaveSheet',
  component: SaveSheet,
  args: {
    open: true,
    collections: [
      { id: '1', name: 'Cenas rápidas', public: false, recipeCount: 3, hasRecipe: true },
      { id: '2', name: 'Para el horno', public: true, recipeCount: 5, hasRecipe: false },
    ],
    ownPrivate: false,
    working: false,
    onSave: () => undefined,
    onRetry: () => undefined,
    onClose: () => undefined,
  },
  argTypes: {
    onSave: { control: false },
    onRetry: { control: false },
    onClose: { control: false },
  },
} satisfies Meta<typeof SaveSheet>;

export default meta;

type Story = StoryObj<typeof meta>;

/** c5. */
export const Choosing: Story = {};

/** c5, of one's own private recipe, after a failure. */
export const PrivateRecipe: Story = {
  args: { ownPrivate: true, failure: { errorId: 'comun.sin_conexion' } },
};

/** More than fit: «Guardar cambios» stays in sight. */
export const Many: Story = {
  args: {
    collections: Array.from({ length: 20 }, (_, index) => ({
      id: String(index),
      name: `Menú de la semana ${String(index + 1)}`,
      public: false,
      recipeCount: 1,
      hasRecipe: false,
    })),
  },
};

/** c6b. */
export const Naming: Story = {
  play: ({ canvasElement }) => {
    [...canvasElement.querySelectorAll('button')]
      .find(({ textContent }) => textContent === 'Nueva colección')
      ?.click();
  },
};

/** c6: whoever has none. */
export const First: Story = { args: { collections: [] } };

export const Failed: Story = { args: { collections: 'failed' } };
