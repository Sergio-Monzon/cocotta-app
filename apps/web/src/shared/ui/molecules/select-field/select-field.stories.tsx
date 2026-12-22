import type { Meta, StoryObj } from '@storybook/react-vite';

import { SelectField } from './select-field';

// The field that chooses one of a few values (G2 § 16, rc11). `pnpm test:stories` passes axe over each
// state in the four themes.
const meta = {
  title: 'Molecules/SelectField',
  component: SelectField,
  args: {
    labelId: 'ingrediente.unidad',
    value: 'g',
    onChange: () => undefined,
    options: [
      { value: '', labelId: 'ingrediente.unidad.ninguna' },
      { value: 'g', labelId: 'unidad.g' },
      { value: 'cup', labelId: 'unidad.taza', labelValues: { n: 2 } },
    ],
  },
  argTypes: { labelId: { control: false }, onChange: { control: false } },
} satisfies Meta<typeof SelectField>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Chosen: Story = {};

export const Focused: Story = {
  play: ({ canvasElement }) => {
    canvasElement.querySelector('select')?.focus();
  },
};
