import type { Meta, StoryObj } from '@storybook/react-vite';

import { Avatar } from './avatar';
import { DRAWINGS } from './avatar-drawings';

// What goes with an alias (D-AVATAR), beside a line of text and at the top of a profile.

const NAMES = Object.keys(DRAWINGS) as (keyof typeof DRAWINGS)[];

const meta = {
  title: 'Atoms/Avatar',
  component: Avatar,
  args: { alias: 'marta_cocina', avatar: { kind: 'initial' } },
} satisfies Meta<typeof Avatar>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Small: Story = {};

export const Large: Story = { args: { large: true } };

/** The eight drawings, in the smallest size in which they are seen and in the largest. */
export const Drawings: Story = {
  render: ({ alias }) => (
    <>
      {[false, true].map((large) => (
        <p key={String(large)}>
          {NAMES.map((drawing) => (
            <Avatar
              key={drawing}
              alias={alias}
              avatar={{ kind: 'drawing', drawing }}
              large={large}
            />
          ))}
        </p>
      ))}
    </>
  ),
};
