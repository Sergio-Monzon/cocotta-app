import type { Meta, StoryObj } from '@storybook/react-vite';
import { FormattedMessage } from 'react-intl';

import { Status } from './status';

// Each state with a message of G2 that uses it. The component writes the prefix.
const meta = {
  title: 'Molecules/Status',
  component: Status,
  argTypes: { children: { control: false }, id: { control: false } },
} satisfies Meta<typeof Status>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Info: Story = {
  args: { tone: 'info', children: <FormattedMessage id="moderacion.reporte.recibido" /> },
};

export const Success: Story = {
  args: { tone: 'success', children: <FormattedMessage id="publicar.hecho" /> },
};

export const Warning: Story = {
  args: {
    tone: 'warning',
    children: <FormattedMessage id="moderacion.aviso.estado" values={{ tipo: 'receta' }} />,
  },
};

/** An error interrupts a screen reader, in its own live region. */
export const Error: Story = {
  args: { tone: 'error', children: <FormattedMessage id="onboarding.error" /> },
};
