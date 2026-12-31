import type { Meta, StoryObj } from '@storybook/react-vite';
import { useId, useState } from 'react';
import { FormattedMessage } from 'react-intl';

import { Status } from '../../molecules/status/status';
import { Button } from './button';
import styles from './button.stories.module.css';

/**
 * G2 § 0.2 and E03-3: an inactive «Continuar» keeps the focus. Pressing it shows the error above
 * it, without moving the focus, and the button points to that error.
 */
function InactiveWithItsError({ pressed: initiallyPressed }: { pressed: boolean }) {
  const [pressed, setPressed] = useState(initiallyPressed);
  const errorId = useId();
  return (
    <div className={styles.stack}>
      <Status tone="error" id={errorId}>
        {pressed && <FormattedMessage id="onboarding.error" />}
      </Status>
      <Button
        labelId="onboarding.continuar"
        size="detail"
        inactive
        onInactiveClick={() => {
          setPressed(true);
        }}
        aria-describedby={pressed ? errorId : undefined}
      />
    </div>
  );
}

const meta = {
  title: 'Atoms/Button',
  component: Button,
  args: { labelId: 'onboarding.continuar' },
  argTypes: { labelId: { control: false }, values: { control: false } },
} satisfies Meta<typeof Button>;

export default meta;

type Story = StoryObj<typeof meta>;

/** What moves forward, also contracting: the brand's fill. */
export const Primary: Story = { args: { variant: 'primary' } };

export const Secondary: Story = { args: { variant: 'secondary' } };

/** Report, block, claim or withdraw, next to its neutral secondary, as in G2's dialog 14c. */
export const Serious: Story = {
  render: () => (
    <div className={styles.row}>
      <Button variant="neutral" size="detail" labelId="comun.cancelar" />
      <Button variant="serious" labelId="moderacion.bloquear.confirmar" />
    </div>
  ),
};

/** The compact mode of G2 § 12: «Atrás» of «Cocinar ahora» is its icon, and keeps its name. */
export const CompactIcon: Story = {
  args: {
    variant: 'secondary',
    size: 'cook',
    labelId: 'cocinar.atras',
    icon: 'atras',
    compactIcon: true,
  },
  beforeEach: () => {
    document.documentElement.dataset.textScale = 'compact';
    return () => {
      delete document.documentElement.dataset.textScale;
    };
  },
};

/** The three heights of G1: 44, 52 and 60 px, the last one for «Cocinar ahora». */
export const Sizes: Story = {
  render: () => (
    <div className={styles.row}>
      <Button size="min" labelId="cocinar.atras" icon="atras" variant="secondary" />
      <Button size="detail" labelId="onboarding.continuar" />
      <Button
        size="cook"
        labelId="cocinar.siguiente"
        values={{ ultimo: 'no' }}
        icon="siguiente"
        iconPosition="end"
      />
    </div>
  ),
};

/** The focus ring of G1 § 3.5, which changes with the theme. */
export const Focused: Story = {
  args: { variant: 'primary', size: 'detail' },
  play: ({ canvasElement }) => {
    canvasElement.querySelector('button')?.focus();
  },
};

export const Inactive: Story = { render: () => <InactiveWithItsError pressed={false} /> };

export const InactiveAfterPress: Story = { render: () => <InactiveWithItsError pressed /> };
