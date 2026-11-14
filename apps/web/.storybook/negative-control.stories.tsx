import type { Meta, StoryObj } from '@storybook/react-vite';
import { FormattedMessage } from 'react-intl';

import styles from './negative-control.module.css';

// Not a component: the negative control of `pnpm test:stories` (ADR-0009). Its text has too little
// contrast in every theme, so axe must find it in all four. If it stops finding it, the check is
// not looking at the stories in their themes, and the run fails.
const meta = {
  title: 'Controls/Insufficient contrast',
  tags: ['negative-control'],
  render: () => (
    <p className={styles.faint}>
      <FormattedMessage id="app.name" />
    </p>
  ),
} satisfies Meta;

export default meta;

export const InsufficientContrast: StoryObj<typeof meta> = {};
