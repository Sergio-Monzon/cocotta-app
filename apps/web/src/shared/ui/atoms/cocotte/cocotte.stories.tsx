import type { Meta, StoryObj } from '@storybook/react-vite';

import { Cocotte } from './cocotte';

// The cocotte of the brand (BRD-1), at the size of the end of «Cocinar ahora» (u2 of M5).

const meta = {
  title: 'Atoms/Cocotte',
  component: Cocotte,
  decorators: [
    (Story) => (
      <div style={{ width: 150 }}>
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof Cocotte>;

export default meta;

type Story = StoryObj<typeof meta>;

export const AtRest: Story = {};

/** At the end of «Cocinar ahora», after marking the recipe (u3). It moves once. */
export const Celebrating: Story = { args: { celebrates: 'full' } };

/** On the page of the recipe (f3), 72 px wide. */
export const CelebratingBriefly: Story = {
  args: { celebrates: 'brief' },
  decorators: [
    (Story) => (
      <div style={{ width: 72 }}>
        <Story />
      </div>
    ),
  ],
};
