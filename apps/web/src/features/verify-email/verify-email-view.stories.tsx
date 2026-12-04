import type { Meta, StoryObj } from '@storybook/react-vite';

import { ScreenFocus } from '../../shared/ui/screen/screen-focus';
import { VerifyEmailView } from './verify-email-view';

// c7, «Revisa tu correo» (G2 § 15), in each of its states: at rest, the email sent again, not yet
// verified, too many emails, the two errors, while it checks or sends, and while it signs out.
// `pnpm test:stories` passes axe over each one in the four themes. Full screen, as a page, inside
// `ScreenFocus`. The email is made up, from `example.com`.
const meta = {
  title: 'Features/VerifyEmail',
  component: VerifyEmailView,
  parameters: { layout: 'fullscreen' },
  decorators: [
    (Story) => (
      <ScreenFocus>
        <Story />
      </ScreenFocus>
    ),
  ],
  args: {
    email: 'nueva@example.com',
    busy: false,
    leaving: false,
    onCheck: () => undefined,
    onResend: () => undefined,
    onSignOut: () => undefined,
  },
  argTypes: {
    onCheck: { control: false },
    onResend: { control: false },
    onSignOut: { control: false },
  },
} satisfies Meta<typeof VerifyEmailView>;

export default meta;

type Story = StoryObj<typeof meta>;

/** What to do, «Ya lo verifiqué», the help with «Reenviar el correo», and «Cerrar sesión». */
export const AtRest: Story = {};

/** «Info: te hemos enviado otro correo a…», after «Reenviar el correo». */
export const Resent: Story = { args: { messageId: 'verificar.reenviado' } };

/** «Aviso: todavía no vemos tu correo verificado…», after «Ya lo verifiqué». */
export const Pending: Story = { args: { messageId: 'verificar.pendiente' } };

/** «Aviso: ya te hemos enviado varios correos…», when Identity Platform stops them. */
export const TooManyEmails: Story = { args: { messageId: 'verificar.demasiados' } };

/** Without connection. */
export const Offline: Story = { args: { messageId: 'comun.sin_conexion' } };

/** Something failed on our side, as a 503 of the API. */
export const ServerError: Story = { args: { messageId: 'comun.error_servidor' } };

/** «Info: comprobando tu correo…», while «Ya lo verifiqué» checks: both buttons inactive. */
export const Checking: Story = { args: { busy: true, messageId: 'verificar.comprobando' } };

/** «Info: enviando el correo…», while «Reenviar el correo» sends: both buttons inactive. */
export const Sending: Story = { args: { busy: true, messageId: 'verificar.enviando' } };

/** «Cerrar sesión» pressed while it checks or sends: the three inactive and focusable, silent. */
export const Busy: Story = { args: { busy: true, leaving: true } };

/** While it signs out: «Cerrar sesión» inactive and focusable. */
export const Leaving: Story = { args: { leaving: true } };
