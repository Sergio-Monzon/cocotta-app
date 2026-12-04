import type { Meta, StoryObj } from '@storybook/react-vite';

import { ScreenFocus } from '../../shared/ui/screen/screen-focus';
import { SettingsView } from './settings-view';

// c10, Perfil › Ajustes (G2 § 15), as T10 leaves it (D-SETTINGSMIN), in each of its states.
// `pnpm test:stories` passes axe over each one in the four themes. Full screen, as a page, inside
// `ScreenFocus`, as `app.tsx` puts every screen.
const meta = {
  title: 'Features/Settings',
  component: SettingsView,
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
    onSignOut: () => undefined,
  },
  argTypes: {
    onSignOut: { control: false },
  },
} satisfies Meta<typeof SettingsView>;

export default meta;

type Story = StoryObj<typeof meta>;

/** «Ajustes» and the section «Cuenta», with «Cerrar sesión» and its help. */
export const AtRest: Story = {};

/** While it signs out: «Cerrar sesión» inactive, and still focusable. */
export const Leaving: Story = { args: { leaving: true } };

/** It could not sign out: the error of our side, above the button. */
export const SignOutFailed: Story = { args: { failed: true } };
