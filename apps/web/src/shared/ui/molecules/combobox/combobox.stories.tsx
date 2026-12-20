import type { Meta, StoryObj } from '@storybook/react-vite';

import { Combobox } from './combobox';
import styles from './combobox.stories.module.css';

// The field that suggests (G2 § 16, rc10), on `surface.raised`, as in the sheet. `pnpm test:stories`
// passes axe over each state in the four themes.
const meta = {
  title: 'Molecules/Combobox',
  component: Combobox,
  decorators: [
    (Story) => (
      <div className={styles.sheet}>
        <Story />
      </div>
    ),
  ],
  args: {
    labelId: 'ingrediente.campo',
    helpId: 'ingrediente.buscar.ayuda',
    value: 'manteca',
    onChange: () => undefined,
    onChoose: () => undefined,
    announcement: '2 ingredientes',
    options: [
      { key: '1', text: 'Manteca de cerdo' },
      { key: '2', text: 'Mantequilla', note: 'También «manteca»' },
    ],
  },
  argTypes: {
    labelId: { control: false },
    helpId: { control: false },
    onChange: { control: false },
    onChoose: { control: false },
  },
} satisfies Meta<typeof Combobox>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Open: Story = {};

/** With an option marked by the arrows, and the focus in the field. */
export const Marked: Story = {
  play: ({ canvasElement }) => {
    const field = canvasElement.querySelector('input');
    field?.focus();
    field?.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }));
  },
};

/** Nothing written yet. */
export const Empty: Story = { args: { value: '', options: [], announcement: '' } };
