import type { Meta, StoryObj } from '@storybook/react-vite';

import { ScreenFocus } from '../../shared/ui/screen/screen-focus';
import { SignedOutTabView } from './signed-out-tab-view';

// s1 of M4: a tab that needs a session, without it.
const meta = {
  title: 'Features/SignedOutTab',
  component: SignedOutTabView,
  parameters: { layout: 'fullscreen' },
  decorators: [
    (Story) => (
      <ScreenFocus>
        <Story />
      </ScreenFocus>
    ),
  ],
  args: { path: '/recipes' },
} satisfies Meta<typeof SignedOutTabView>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {};
