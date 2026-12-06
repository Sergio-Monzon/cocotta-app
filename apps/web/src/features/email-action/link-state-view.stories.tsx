import type { Meta, StoryObj } from '@storybook/react-vite';

import { ScreenFocus } from '../../shared/ui/screen/screen-focus';
import { LinkStateView } from './link-state-view';

// c9 (G2 § 15), while it checks its link and when the link does not lead to a form: checking, the
// error state with «Pedir otro enlace», the two failures to check it, and, for a link to verify the
// email, checking under «Verificar el correo» and the email verified, with «Continuar».
// `pnpm test:stories` passes axe over each one in the four themes. Full screen, as a page, inside
// `ScreenFocus`, as `app.tsx` puts every screen.
const meta = {
  title: 'Features/EmailLink',
  component: LinkStateView,
  parameters: { layout: 'fullscreen' },
  decorators: [
    (Story) => (
      <ScreenFocus>
        <Story />
      </ScreenFocus>
    ),
  ],
} satisfies Meta<typeof LinkStateView>;

export default meta;

// The props are one of four shapes, so each story gives its own whole.
type Story = StoryObj<typeof LinkStateView>;

/** «Info: comprobando el enlace…» while Identity Platform checks the code. */
export const Checking: Story = { args: { state: 'checking' } };

/** The link was used, expired or never served, with «Pedir otro enlace» (AUTH-2). */
export const Unusable: Story = { args: { state: 'unusable', againHref: '/reset-password' } };

/** The code could not be checked without connection. */
export const Offline: Story = { args: { state: 'unreachable', errorId: 'comun.sin_conexion' } };

/** The code could not be checked for a failure on our side. */
export const ServerError: Story = {
  args: { state: 'unreachable', errorId: 'comun.error_servidor' },
};

/** «Info: comprobando el enlace…» under «Verificar el correo», while the code is applied. */
export const VerifyChecking: Story = { args: { state: 'checking', verifying: true } };

/** A link to verify the email that did: «Hecho:», with «Continuar» under it. */
export const Verified: Story = { args: { state: 'verified', onContinue: () => undefined } };
