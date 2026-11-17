import type { Meta, StoryObj } from '@storybook/react-vite';

import { TextField } from './text-field';
import styles from './text-field.stories.module.css';

// «Detalles (opcional)» of the report sheet (G2, 14b): its label, its hint, its help text and its
// limit of 500 characters, which the browser keeps, so it needs no error of its own (D-FIELDLIMIT).
const meta = {
  title: 'Molecules/TextField',
  component: TextField,
  args: {
    labelId: 'moderacion.reporte.detalles',
    placeholderId: 'moderacion.reporte.detalles.placeholder',
    helpId: 'moderacion.reporte.detalles.ayuda',
    helpValues: { max: 500 },
    maxLength: 500,
  },
  argTypes: {
    labelId: { control: false },
    placeholderId: { control: false },
    helpId: { control: false },
    helpValues: { control: false },
    errorId: { control: false },
  },
} satisfies Meta<typeof TextField>;

export default meta;

type Story = StoryObj<typeof meta>;

/** Empty, with its hint in `text.secondary` and its help text under it. */
export const Default: Story = {};

/** The label out of sight, where the screen already says what to write. It is still the name. */
export const HiddenLabel: Story = { args: { labelHidden: true } };

/** The focus ring of G1 § 3.5, which changes with the theme. */
export const Focused: Story = {
  play: ({ canvasElement }) => {
    canvasElement.querySelector('input')?.focus();
  },
};

/** Inactive but focusable, as G2 draws the field of Chef AI with no recipes left (15e). */
export const Inactive: Story = { args: { inactive: true } };

/**
 * An example of the error variant, not an error of this field: the border of G1's error and the
 * error under it, which describes the field. The message is borrowed from the onboarding, because
 * the details of 14b cannot be wrong, and the first form with validation brings its own messages to
 * G2's catalog.
 */
export const Error: Story = {
  name: 'Error variant (example message)',
  args: { errorId: 'onboarding.error' },
};

/** On the three surfaces where G1 measures the border of a field: page, alternate and sheet. */
export const OnSurfaces: Story = {
  render: (args) => (
    <div className={styles.surfaces}>
      <div className={styles.default}>
        <TextField {...args} />
      </div>
      <div className={styles.alt}>
        <TextField {...args} />
      </div>
      <div className={styles.raised}>
        <TextField {...args} />
      </div>
    </div>
  ),
};
