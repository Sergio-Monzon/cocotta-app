import type { Meta, StoryObj } from '@storybook/react-vite';

import { ScreenFocus } from '../../shared/ui/screen/screen-focus';
import { ResetPasswordView } from './reset-password-view';

// c8, «Restablecer la contraseña» (G2 § 15), in each of its states: at rest, with the email written
// on c1, the neutral confirmation of AUTH-2, the error of the field, the two errors of the form and
// while it sends. `pnpm test:stories` passes axe over each one in the four themes. Full screen, as a
// page, inside `ScreenFocus`, as `app.tsx` puts every screen.
const meta = {
  title: 'Features/ResetPassword',
  component: ResetPasswordView,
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
    sent: false,
    onSubmit: () => undefined,
  },
  argTypes: {
    onSubmit: { control: false },
  },
} satisfies Meta<typeof ResetPasswordView>;

export default meta;

type Story = StoryObj<typeof meta>;

/** c8: the title, its lead, the email, «Enviar el enlace» and «Volver a iniciar sesión». */
export const AtRest: Story = {};

/** c8 from c1, with the email that the person wrote there (WCAG 3.3.7). */
export const FromSignIn: Story = { args: { email: 'demo@example.com' } };

/** The same «Info:» for any address that is well formed, with an account or without (AUTH-2). */
export const Sent: Story = { args: { email: 'demo@example.com', sent: true } };

/** An address with no shape of an email, in its field. */
export const NotAnEmail: Story = {
  args: { email: 'demo@', fieldError: { id: 'cuenta.correo.error.formato' } },
};

/** Without connection, with what was written still there. */
export const Offline: Story = {
  args: { email: 'demo@example.com', errorId: 'comun.sin_conexion' },
};

/** Something failed on our side. */
export const ServerError: Story = {
  args: { email: 'demo@example.com', errorId: 'comun.error_servidor' },
};

/** «Enviar el enlace» inactive but focusable. G2 gives c8 no «Info:» while it sends. */
export const Sending: Story = { args: { email: 'demo@example.com', sending: true } };
