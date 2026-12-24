import type { Meta, StoryObj } from '@storybook/react-vite';

import { SessionSlotView } from './session-slot-view';

// The place of the session in the header (G2 § 15, c16), in its three states. Its size is measured
// in Chromium by `e2e/stories/computed-styles.spec.ts`.
const meta = {
  title: 'Features/SessionSlot',
  component: SessionSlotView,
} satisfies Meta<typeof SessionSlotView>;

export default meta;

type Story = StoryObj<typeof meta>;

/** Before the SDK has answered: empty, at the touch size. */
export const Unknown: Story = { args: { status: 'unknown' } };

/** Without a session: «Iniciar sesión». */
export const SignedOut: Story = { args: { status: 'signed-out' } };

/** With a session: empty, because the way to Ajustes is the tab «Perfil». */
export const SignedIn: Story = { args: { status: 'signed-in' } };
