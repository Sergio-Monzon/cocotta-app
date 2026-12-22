import type { Meta, StoryObj } from '@storybook/react-vite';

import { DurationField } from './duration-field';

// A time in hours and minutes (G2 § 16, rc8). `pnpm test:stories` passes axe over each state in the four
// themes.
const meta = {
  title: 'Molecules/DurationField',
  component: DurationField,
  args: {
    legendId: 'receta.form.tiempo.total',
    helpId: 'receta.form.tiempo.total.ayuda',
    value: { hours: '4', minutes: '30' },
    onChange: () => undefined,
  },
  argTypes: {
    legendId: { control: false },
    helpId: { control: false },
    errorId: { control: false },
    onChange: { control: false },
  },
} satisfies Meta<typeof DurationField>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Filled: Story = {};

export const Empty: Story = { args: { value: { hours: '', minutes: '' } } };

/** One error for the two fields. */
export const Wrong: Story = {
  args: { value: { hours: '1,5', minutes: '' }, errorId: 'receta.form.tiempo.total.error' },
};

export const Focused: Story = {
  play: ({ canvasElement }) => {
    canvasElement.querySelector('input')?.focus();
  },
};
