import type { Meta, StoryObj } from '@storybook/react-vite';

import { ScreenFocus } from '../../shared/ui/screen/screen-focus';
import { PLAIN_PHOTO } from '../recipes/stories-data';
import { ChooseAvatarView, OwnPhotoView } from './change-avatar-view';

// «Tu imagen» and «Tu foto» (a2 to a5 of M4), as pages.
const nothing = () => undefined;

const meta = {
  title: 'Features/ChangeAvatar',
  component: ChooseAvatarView,
  parameters: { layout: 'fullscreen' },
  decorators: [
    (Story) => (
      <ScreenFocus>
        <Story />
      </ScreenFocus>
    ),
  ],
  args: {
    person: { alias: 'marta_cocina', avatar: { kind: 'drawing', drawing: 'tomato' } },
    chosen: 'tomato',
    saving: false,
    failure: undefined,
    onChoose: nothing,
    onChoosePhoto: nothing,
    onSave: nothing,
  },
  argTypes: {
    onChoose: { control: false },
    onChoosePhoto: { control: false },
    onSave: { control: false },
  },
} satisfies Meta<typeof ChooseAvatarView>;

export default meta;

type Story = StoryObj<typeof meta>;

/** a2. */
export const Choosing: Story = {};

export const ChoosingFocused: Story = {
  play: ({ canvasElement }) => {
    canvasElement.querySelector<HTMLInputElement>('input:checked')?.focus();
  },
};

export const NotSaved: Story = {
  args: { chosen: 'lemon', failure: { of: 'save', errorId: 'imagen.error' } },
};

/** a2b, with another one checked. */
export const LosesThePhoto: Story = {
  args: {
    person: { alias: 'marta_cocina', avatar: { kind: 'photo', photo: PLAIN_PHOTO } },
    chosen: 'initial',
  },
};

/** a5. */
export const PhotoTooHeavy: Story = {
  args: { failure: { of: 'photo', errorId: 'receta.form.foto.error.tamano' } },
};

export const AccountNotRead: Story = {
  args: { person: undefined, chosen: undefined, loadFailureId: 'comun.sin_conexion' },
};

const own = {
  src: PLAIN_PHOTO,
  saving: false,
  failure: undefined,
  onChoosePhoto: nothing,
  onBroken: nothing,
  onSave: nothing,
};

/** a4. */
export const OwnPhoto: Story = { render: () => <OwnPhotoView {...own} /> };

/** a4b. */
export const OwnPhotoSending: Story = { render: () => <OwnPhotoView {...own} saving /> };

/** a4c. */
export const OwnPhotoNotSent: Story = {
  render: () => <OwnPhotoView {...own} failure={{ of: 'save', errorId: 'imagen.foto.error' }} />,
};
