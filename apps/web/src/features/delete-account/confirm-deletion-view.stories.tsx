import type { Meta, StoryObj } from '@storybook/react-vite';

import { ScreenFocus } from '../../shared/ui/screen/screen-focus';
import { ConfirmDeletionView } from './confirm-deletion-view';

// c14, the second step of deleting the account (G2 § 15), in each of its states: at rest, while it
// deletes, the wrong password, the account of the README, and the errors of the form. `pnpm
// test:stories` passes axe over each one in the four themes. Full screen, as a page, inside
// `ScreenFocus`, as `app.tsx` puts every screen.
const meta = {
  title: 'Features/DeleteAccount/Confirm',
  component: ConfirmDeletionView,
  parameters: { layout: 'fullscreen' },
  decorators: [
    (Story) => (
      <ScreenFocus>
        <Story />
      </ScreenFocus>
    ),
  ],
  args: {
    deleting: false,
    onSubmit: () => undefined,
    onCancel: () => undefined,
  },
  argTypes: {
    onSubmit: { control: false },
    onCancel: { control: false },
  },
} satisfies Meta<typeof ConfirmDeletionView>;

export default meta;

type Story = StoryObj<typeof meta>;

/** c14: the title, the lead, the password, «Cancelar» and «Borrar la cuenta». */
export const AtRest: Story = {};

/** «Borrar la cuenta» inactive but focusable, with «Info: borrando la cuenta…» above it. */
export const Deleting: Story = { args: { deleting: true } };

/** The password is not the one of the account: under its field. */
export const WrongPassword: Story = {
  args: { failure: { kind: 'field-error', errorId: 'cuenta.borrar.error.contrasena' } },
};

/** The account of the README, which the API never deletes (D-DELETE). */
export const ReadmeAccount: Story = {
  args: { failure: { kind: 'error', errorId: 'cuenta.borrar.error.demo' } },
};

/** Too many wrong passwords: the text of c1 (D-BRUTE). */
export const Throttled: Story = {
  args: { failure: { kind: 'error', errorId: 'sesion.iniciar.bloqueo' } },
};

/** Without connection. */
export const Offline: Story = {
  args: { failure: { kind: 'error', errorId: 'comun.sin_conexion' } },
};

/** Something failed on our side. */
export const ServerError: Story = {
  args: { failure: { kind: 'error', errorId: 'comun.error_servidor' } },
};
