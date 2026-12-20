import type { Meta, StoryObj } from '@storybook/react-vite';

import { ButtonLink } from './button-link';

// The link variant of the button (G2 § 0.2), as the screens of the recipes use it (§ 16). `pnpm
// test:stories` passes axe over each one in the four themes.
const meta = {
  title: 'Atoms/ButtonLink',
  component: ButtonLink,
  args: { href: '/recipes/new', labelId: 'recetas.nueva', icon: 'plus', size: 'detail' },
  argTypes: { labelId: { control: false } },
} satisfies Meta<typeof ButtonLink>;

export default meta;

type Story = StoryObj<typeof meta>;

/** «Nueva receta», the way forward of «Mis recetas» (rc1). */
export const Primary: Story = {};

/** «Editar», on the page of a recipe (rc4). */
export const Secondary: Story = {
  args: { labelId: 'receta.editar', icon: 'pencil', variant: 'secondary', size: 'min' },
};

/** The focus ring of G1 § 3.5. */
export const Focused: Story = {
  play: ({ canvasElement }) => {
    canvasElement.querySelector('a')?.focus();
  },
};
