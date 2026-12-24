import type { Meta, StoryObj } from '@storybook/react-vite';

import { FilterChip } from './filter-chip';

// A filter that is on (b4 of M4).
const meta = {
  title: 'Atoms/FilterChip',
  component: FilterChip,
  args: { labelId: 'buscar.filtro.tiempo', values: { n: 30 }, onRemove: () => undefined },
  argTypes: { labelId: { control: false }, values: { control: false } },
} satisfies Meta<typeof FilterChip>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {};

/** The focus ring of G1 § 3.5, which changes with the theme. */
export const Focused: Story = {
  play: ({ canvasElement }) => {
    canvasElement.querySelector('button')?.focus();
  },
};
