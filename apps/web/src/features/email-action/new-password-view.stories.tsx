import type { Meta, StoryObj } from '@storybook/react-vite';

import { ScreenFocus } from '../../shared/ui/screen/screen-focus';
import { NewPasswordView, PasswordSavedView } from './new-password-view';

// c9, «Elige una contraseña nueva» (G2 § 15), from a link to reset the password, in each of its
// states: at rest, the two errors of the field, the two errors of the form, while it saves, and
// «Hecho:» once saved. `pnpm test:stories` passes axe over each one in the four themes. Full screen,
// as a page, inside `ScreenFocus`, as `app.tsx` puts every screen.
const meta = {
  title: 'Features/NewPassword',
  component: NewPasswordView,
  parameters: { layout: 'fullscreen' },
  decorators: [
    (Story) => (
      <ScreenFocus>
        <Story />
      </ScreenFocus>
    ),
  ],
  args: {
    sending: false,
    onSubmit: () => undefined,
  },
  argTypes: {
    onSubmit: { control: false },
  },
} satisfies Meta<typeof NewPasswordView>;

export default meta;

type Story = StoryObj<typeof meta>;

/** The new password, with its help and its eye, and «Guardar la contraseña». */
export const AtRest: Story = {};

/** Fewer than 15 characters (D-PASSWORD15). */
export const TooShort: Story = { args: { fieldError: { id: 'cuenta.contrasena.error.corta' } } };

/** «cocotta» or the email of the link in it (D-PASSWORDWORDS). */
export const WithContextWords: Story = {
  args: { fieldError: { id: 'cuenta.contrasena.error.contexto' } },
};

/** Without connection, with what was written still there. */
export const Offline: Story = { args: { errorId: 'comun.sin_conexion' } };

/** Something failed on our side. */
export const ServerError: Story = { args: { errorId: 'comun.error_servidor' } };

/** «Guardar la contraseña» inactive but focusable. G2 gives c9 no «Info:» while it saves. */
export const Sending: Story = { args: { sending: true } };

/** «Hecho:», and «Iniciar sesión» to c1. */
export const Saved: Story = { render: () => <PasswordSavedView /> };
