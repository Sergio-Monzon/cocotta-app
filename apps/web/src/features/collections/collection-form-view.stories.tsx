import type { Meta, StoryObj } from '@storybook/react-vite';

import { ScreenFocus } from '../../shared/ui/screen/screen-focus';
import { CollectionFormView } from './collection-form-view';
import { DINNERS } from './stories-data';

// The form of a collection (c3 and c8 of M4) and the dialog that deletes it (c9), as a page.
const meta = {
  title: 'Features/CollectionForm',
  component: CollectionFormView,
  parameters: { layout: 'fullscreen' },
  decorators: [
    (Story) => (
      <ScreenFocus>
        <Story />
      </ScreenFocus>
    ),
  ],
  args: { working: false, onSubmit: () => undefined, onDelete: () => undefined },
  argTypes: { onSubmit: { control: false }, onDelete: { control: false } },
} satisfies Meta<typeof CollectionFormView>;

export default meta;

type Story = StoryObj<typeof meta>;

const press = (canvasElement: HTMLElement, text: string) => {
  [...canvasElement.querySelectorAll('button')]
    .find(({ textContent }) => textContent === text)
    ?.click();
};

/** c3, sent without a name. */
export const Unnamed: Story = {
  play: ({ canvasElement }) => {
    press(canvasElement, 'Crear la colección');
  },
};

export const Failed: Story = {
  args: { failure: { action: 'save', errorId: 'coleccion.error.cuota', retryAfter: undefined } },
};

/** c8: public, with one's own private recipe in it. */
export const Editing: Story = { args: { editing: { ...DINNERS, public: true } } };

/** c9. */
export const Deleting: Story = {
  args: { editing: DINNERS },
  play: ({ canvasElement }) => {
    press(canvasElement, 'Borrar la colección');
  },
};
