import type { Meta, StoryObj } from '@storybook/react-vite';

import { ScreenFocus } from '../../shared/ui/screen/screen-focus';
import { CookbookView } from './cookbook-view';

// «Tu recetario» (c1 and c2 of M4) in each of its states, as a page.
const meta = {
  title: 'Features/Cookbook',
  component: CookbookView,
  parameters: { layout: 'fullscreen' },
  decorators: [
    (Story) => (
      <ScreenFocus>
        <Story />
      </ScreenFocus>
    ),
  ],
  args: {
    recipeCount: 8,
    collections: [
      { id: '1', name: 'Cenas rápidas', recipeCount: 3, public: false },
      { id: '2', name: 'Para el horno', recipeCount: 5, public: true },
    ],
    onRetry: () => undefined,
  },
  argTypes: { onRetry: { control: false } },
} satisfies Meta<typeof CookbookView>;

export default meta;

type Story = StoryObj<typeof meta>;

/** c1. */
export const Collections: Story = {};

/** The ring of a row. */
export const Focused: Story = {
  play: ({ canvasElement }) => {
    canvasElement.querySelectorAll('a')[1]?.focus();
  },
};

/** c2: none yet. */
export const Empty: Story = { args: { collections: [] } };

export const Loading: Story = { args: { recipeCount: undefined, collections: 'loading' } };

export const Failed: Story = { args: { collections: 'failed' } };

/** It comes from deleting one (c9). */
export const Deleted: Story = { args: { deletedName: 'Pan de cada día' } };
