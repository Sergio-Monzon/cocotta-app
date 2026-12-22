import type { Meta, StoryObj } from '@storybook/react-vite';

import { IconButton } from '../../atoms/icon-button/icon-button';
import { TextArea } from './text-area';

// The field of several lines (G2 § 16, rc8). `pnpm test:stories` passes axe over each state in the four
// themes.
const meta = {
  title: 'Molecules/TextArea',
  component: TextArea,
  args: {
    labelId: 'receta.form.paso',
    labelValues: { n: 1 },
    value: 'Derrite la mantequilla y rehoga el jamón un par de minutos.',
    onChange: () => undefined,
  },
  argTypes: {
    labelId: { control: false },
    actions: { control: false },
    onChange: { control: false },
  },
} satisfies Meta<typeof TextArea>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Filled: Story = {};

export const Empty: Story = { args: { value: '' } };

/** With the buttons of a step beside its label. */
export const WithActions: Story = {
  args: {
    actions: (
      <>
        <IconButton
          name="arrow-down"
          labelId="receta.form.paso.bajar.a11y"
          values={{ n: 1 }}
          onClick={() => undefined}
        />
        <IconButton
          name="trash-2"
          labelId="receta.form.paso.quitar.a11y"
          values={{ n: 1 }}
          onClick={() => undefined}
        />
      </>
    ),
  },
};

export const Focused: Story = {
  play: ({ canvasElement }) => {
    canvasElement.querySelector('textarea')?.focus();
  },
};
