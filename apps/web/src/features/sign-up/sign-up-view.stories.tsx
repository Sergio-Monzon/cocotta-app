import type { Meta, StoryObj } from '@storybook/react-vite';

import { ScreenFocus } from '../../shared/ui/screen/screen-focus';
import { SignUpView } from './sign-up-view';

/**
 * c4, «Crea tu cuenta» (G2 § 15), in each of its states: at rest, the six errors of the alias (c5),
 * the errors of the code, the address and the password (c6) and the two at once (D-CODEATTEMPTS),
 * without connection, something failed on our side, too many sign-ups at once (D-SIGNUPBUSYTEXT),
 * and while it sends. `pnpm test:stories` passes axe over each one in the four themes. Full screen,
 * as a page, inside `ScreenFocus`, as `app.tsx` puts every screen.
 */
const meta = {
  title: 'Features/SignUp',
  component: SignUpView,
  parameters: { layout: 'fullscreen' },
  decorators: [
    (Story) => (
      <ScreenFocus>
        <Story />
      </ScreenFocus>
    ),
  ],
  args: {
    zone: { id: 'Europe/Madrid', name: 'hora de Europa central' },
    sending: false,
    onSubmit: () => undefined,
  },
  argTypes: {
    onSubmit: { control: false },
  },
} satisfies Meta<typeof SignUpView>;

export default meta;

type Story = StoryObj<typeof meta>;

/** c4: the four fields with their help, the note of the zone, the slots of Legal, the button and
 * «¿Ya tienes cuenta? Inicia sesión». */
export const AtRest: Story = {};

/** c5: fewer than 3 characters. */
export const AliasTooShort: Story = { args: { fieldErrors: { alias: 'alias.error.corto' } } };

/** c5: more than 24 characters. */
export const AliasTooLong: Story = { args: { fieldErrors: { alias: 'alias.error.largo' } } };

/** c5: something other than a to z, ñ, numbers, «_» and «.». */
export const AliasCharacters: Story = {
  args: { fieldErrors: { alias: 'alias.error.caracteres' } },
};

/** c5: a dot at the start, at the end, or two in a row. */
export const AliasDots: Story = { args: { fieldErrors: { alias: 'alias.error.puntos' } } };

/** c5: a name that nobody may use. */
export const AliasReserved: Story = { args: { fieldErrors: { alias: 'alias.error.reservado' } } };

/** c5: in use, used before, or too much like another. */
export const AliasNotAvailable: Story = {
  args: { fieldErrors: { alias: 'alias.error.no_disponible' } },
};

/** c6: the code was spent by another account. */
export const CodeUsed: Story = { args: { fieldErrors: { code: 'alta.codigo.error.usado' } } };

/** c6: the code expired, or it was never one. */
export const CodeExpired: Story = { args: { fieldErrors: { code: 'alta.codigo.error.caducado' } } };

/** c6: the address has no shape of an address. */
export const EmailNotAnAddress: Story = {
  args: { fieldErrors: { email: 'cuenta.correo.error.formato' } },
};

/** c6: the address already has an account. */
export const EmailTaken: Story = {
  args: { fieldErrors: { email: 'alta.correo.error.no_disponible' } },
};

/** c6 and D-CODEATTEMPTS: at the third sign-up with an address that has an account, both at once. */
export const EmailTakenAndCodeExhausted: Story = {
  args: {
    fieldErrors: {
      code: 'alta.codigo.error.agotado',
      email: 'alta.correo.error.no_disponible',
    },
  },
};

/** c6: fewer than 15 characters (D-PASSWORD15). */
export const PasswordTooShort: Story = {
  args: { fieldErrors: { password: 'cuenta.contrasena.error.corta' } },
};

/** c6: the password holds «cocotta», the alias or the address (D-PASSWORDWORDS). */
export const PasswordWithContext: Story = {
  args: { fieldErrors: { password: 'cuenta.contrasena.error.contexto' } },
};

/** Without connection, with what was written still there. */
export const Offline: Story = { args: { errorId: 'comun.sin_conexion' } };

/** Something failed on our side. */
export const ServerError: Story = { args: { errorId: 'comun.error_servidor' } };

/** c6: too many sign-ups at once (`SIGNUP_BUSY`, D-SIGNUPBUSYTEXT), with what was written intact. */
export const Busy: Story = { args: { errorId: 'alta.error.ocupado' } };

/** «Crear la cuenta» inactive but focusable, with «Info: creando la cuenta…». */
export const Sending: Story = { args: { sending: true } };
