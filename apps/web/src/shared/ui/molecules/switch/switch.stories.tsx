import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState, type ComponentProps } from 'react';

import { Switch } from './switch';
import styles from './switch.stories.module.css';

/** As a page holds it: pressing it turns it on, or off. */
function AsOnAPage(args: ComponentProps<typeof Switch>) {
  const [checked, setChecked] = useState(args.checked ?? false);
  return <Switch {...args} checked={checked} onChange={setChecked} />;
}

// «Racha en riesgo», the switch of the streak warning in Perfil › Tu racha (G2, 18a), named by its
// label and described by its help text (D-SWITCHNAME).
const meta = {
  title: 'Molecules/Switch',
  component: Switch,
  args: { labelId: 'racha.riesgo.ajuste', helpId: 'racha.riesgo.ajuste.ayuda' },
  argTypes: { labelId: { control: false }, helpId: { control: false } },
  render: (args) => <AsOnAPage {...args} />,
} satisfies Meta<typeof Switch>;

export default meta;

type Story = StoryObj<typeof meta>;

/** Off: a `surface.alt` track with its inner border and a `text.secondary` thumb (D-SWITCHOFF). */
export const Off: Story = {};

/** On, as 18a draws it: the brand's track, the thumb at the end and Lucide's check (D-CHECK). */
export const On: Story = { args: { checked: true } };

/** The focus ring of G1 § 3.5, around the track, which changes with the theme. */
export const Focused: Story = {
  args: { checked: true },
  play: ({ canvasElement }) => {
    canvasElement.querySelector('button')?.focus();
  },
};

/** Inactive but focusable, like every inactive control of G2 (D-INACTIVE). */
export const Inactive: Story = { args: { inactive: true } };

export const InactiveOn: Story = { args: { inactive: true, checked: true } };

/** On the three surfaces where G1 measures the border of a control: page, alternate and sheet. */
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
