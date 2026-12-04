import type { Meta, StoryObj } from '@storybook/react-vite';

import { IconLink } from './icon-link';

// The link variant of the header icon button (G2 § 0.2): «Perfil», at the left of «Accesibilidad»
// with a session (G2 § 15, c16), and «Volver» in the header of Ajustes (c10). `pnpm test:stories`
// passes axe over each one in the four themes, and measures their size, states and focus ring in
// Chromium (`e2e/stories/computed-styles.spec.ts`).
const meta = {
  title: 'Atoms/IconLink',
  component: IconLink,
  args: { href: '/settings', name: 'user', labelId: 'nav.perfil' },
  argTypes: { labelId: { control: false } },
} satisfies Meta<typeof IconLink>;

export default meta;

type Story = StoryObj<typeof meta>;

/** «Perfil», on the page, `surface.default`, as in the header. */
export const Profile: Story = {};

/** «Volver», with G1's own arrow, in the header of Ajustes. */
export const Back: Story = { args: { href: '/', name: 'atras', labelId: 'comun.volver' } };

/** The focus ring of G1 § 3.5. */
export const Focused: Story = {
  play: ({ canvasElement }) => {
    canvasElement.querySelector('a')?.focus();
  },
};
