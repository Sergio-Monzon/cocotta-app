import type { Meta, StoryObj } from '@storybook/react-vite';

import { ScreenFocus } from '../../shared/ui/screen/screen-focus';
import { LinkStateView } from './link-state-view';

// c9, «El enlace del correo» (G2 § 15), while it checks its link and when the link does not lead to a
// form: checking, the error state with «Pedir otro enlace», and the two failures to check it.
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

// The props are one of three shapes, so each story gives its own whole.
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
