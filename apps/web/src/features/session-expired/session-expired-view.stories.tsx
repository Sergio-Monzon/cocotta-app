import type { Meta, StoryObj } from '@storybook/react-vite';

import { ScreenFocus } from '../../shared/ui/screen/screen-focus';
import { SessionExpiredView } from './session-expired-view';

// c15, «Tu sesión ha caducado» (G2 § 15), in each of its states. `pnpm test:stories` passes axe over
// each one in the four themes. Full screen, as a page, inside `ScreenFocus`, as `app.tsx` puts it.
const meta = {
  title: 'Features/SessionExpired',
  component: SessionExpiredView,
  parameters: { layout: 'fullscreen' },
  decorators: [
    (Story) => (
      <ScreenFocus>
        <Story />
      </ScreenFocus>
    ),
  ],
  args: {
    leaving: false,
    failed: false,
    onSignInAgain: () => undefined,
  },
  argTypes: {
    onSignInAgain: { control: false },
  },
} satisfies Meta<typeof SessionExpiredView>;

export default meta;

type Story = StoryObj<typeof meta>;

/** The title, the text and «Iniciar sesión otra vez». */
export const AtRest: Story = {};

/** While it signs out: «Iniciar sesión otra vez» inactive, and still focusable. */
export const Leaving: Story = { args: { leaving: true } };

/** It could not sign out: the error of our side, above the button. */
export const SignOutFailed: Story = { args: { failed: true } };
