import type { Meta, StoryObj } from '@storybook/react-vite';

import { Avatar } from './avatar';

// The initial of an alias (D-AVATAR), beside a line of text and at the top of a profile.

const meta = {
  title: 'Atoms/Avatar',
  component: Avatar,
  args: { alias: 'marta_cocina' },
} satisfies Meta<typeof Avatar>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Small: Story = {};

export const Large: Story = { args: { large: true } };
