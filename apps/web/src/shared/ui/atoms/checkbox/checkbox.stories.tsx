import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { FormattedMessage } from 'react-intl';

import { Status } from '../../molecules/status/status';
import { Checkbox, type CheckboxProps } from './checkbox';
import styles from './checkbox.stories.module.css';

/** What a story sets: the state that the page starts with, which a press then changes. */
type PageArgs = Pick<CheckboxProps, 'labelId' | 'values' | 'inactive' | 'errorTextId'> & {
  checked?: boolean;
};

/** As a page holds it: pressing it checks it, or unchecks it. */
function AsOnAPage({ checked: initial = false, ...args }: PageArgs) {
  const [checked, setChecked] = useState(initial);
  return <Checkbox {...args} checked={checked} onChange={setChecked} />;
}

// «Quiero empezar a usar Premium ya…», right above the button of the order (G2 § 2, 15b).
const meta = {
  title: 'Atoms/Checkbox',
  component: AsOnAPage,
  args: { labelId: 'pago.pedido.empezar_ya' },
  argTypes: { labelId: { control: false }, values: { control: false } },
} satisfies Meta<typeof AsOnAPage>;

export default meta;

type Story = StoryObj<typeof meta>;

/** Never checked in advance, as G2 draws it (Legal C-1). */
export const Default: Story = {};

/** Lucide's check in its box, with no fill of color (D-CHECK). */
export const Checked: Story = { args: { checked: true } };

/** The focus ring of G1 § 3.5, around the whole row, which changes with the theme. */
export const Focused: Story = {
  play: ({ canvasElement }) => {
    canvasElement.querySelector('button')?.focus();
  },
};

/** Inactive but focusable, like every inactive control of G2 (D-INACTIVE). */
export const Inactive: Story = { args: { inactive: true } };

export const InactiveChecked: Story = { args: { inactive: true, checked: true } };

/** On the three surfaces where G1 measures the border of a checkbox: page, alternate and sheet. */
export const OnSurfaces: Story = {
  render: (args) => (
    <div className={styles.surfaces}>
      <div className={styles.default}>
        <AsOnAPage {...args} />
      </div>
      <div className={styles.alt}>
        <AsOnAPage {...args} checked />
      </div>
      <div className={styles.raised}>
        <AsOnAPage {...args} />
      </div>
    </div>
  ),
};

/** Not checked when the page needs it. The page says why, and gives the id of that text. */
export const WithError: Story = {
  args: { labelId: 'receta.revisar.casilla', errorTextId: 'checkbox-error' },
  render: (args) => (
    <>
      <AsOnAPage {...args} />
      <Status tone="error" id="checkbox-error">
        <FormattedMessage id="receta.revisar.casilla.error" />
      </Status>
    </>
  ),
};
