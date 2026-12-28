import type { Meta, StoryObj } from '@storybook/react-vite';

import { ScreenFocus } from '../../shared/ui/screen/screen-focus';
import { SignInView } from './sign-in-view';

// c1, «Iniciar sesión» (G2 § 15), in each of its states: at rest, the four errors of the form (c2
// and c3) and while it signs in (c3). `pnpm test:stories` passes axe over each one in the four
// themes. Full screen, as a page, inside `ScreenFocus`, as `app.tsx` puts every screen.
const meta = {
  title: 'Features/SignIn',
  component: SignInView,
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
    onForgotPassword: () => undefined,
  },
  argTypes: {
    onSubmit: { control: false },
    onForgotPassword: { control: false },
  },
} satisfies Meta<typeof SignInView>;

export default meta;

type Story = StoryObj<typeof meta>;

/** c1: the email, the password with its eye, «Iniciar sesión» and the two links. */
export const AtRest: Story = {};

/** n2 of M4: from a recipe that is not available. */
export const FromUnavailableRecipe: Story = { args: { checks: 'recipe' } };

export const FromUnavailableCollection: Story = { args: { checks: 'collection' } };

/** c2: the neutral error, which never says which field was wrong (AUTH-2). */
export const WrongCredentials: Story = { args: { errorId: 'sesion.iniciar.error' } };

/** c2: Identity Platform stopped the attempts for a while (D-BRUTE), as neutral. */
export const Throttled: Story = { args: { errorId: 'sesion.iniciar.bloqueo' } };

/** c3: without connection, with what was written still there. */
export const Offline: Story = { args: { errorId: 'comun.sin_conexion' } };

/** Something failed on our side, as a 503 of the API. */
export const ServerError: Story = { args: { errorId: 'comun.error_servidor' } };

/** c3: «Iniciar sesión» inactive but focusable, and «Info: iniciando sesión…». */
export const Sending: Story = { args: { sending: true } };
