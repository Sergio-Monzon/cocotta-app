import type { Meta, StoryObj } from '@storybook/react-vite';

import { MarkView } from './mark-view';

// Marking a recipe as cooked, at the end of its page (f2 to f7 of M5), in each of its states.
// `pnpm test:stories` passes axe over each one in the four themes.

const meta = {
  title: 'Features/Mark recipe',
  component: MarkView,
  args: {
    title: 'Pollo al curry',
    mark: 'unmarked',
    onMark: () => undefined,
    onWithdraw: () => undefined,
  },
} satisfies Meta<typeof MarkView>;

export default meta;

type Story = StoryObj<typeof meta>;

/** f2 */
export const Unmarked: Story = {};

/** f3 */
export const Celebrated: Story = { args: { mark: 'celebrated' } };

/** f15 */
export const NotWithdrawn: Story = {
  args: { mark: 'celebrated', errorId: 'receta.marca.sin_conexion' },
};

/** f6 */
export const Withdrawn: Story = { args: { mark: 'withdrawn' } };

/** f5 */
export const MarkedToday: Story = { args: { mark: 'marked' } };

/** Only when it takes more than 400 ms. */
export const Sending: Story = { args: { sending: true } };

/** f7 */
export const Offline: Story = { args: { errorId: 'receta.marca.sin_conexion' } };

/** The longest of its errors. */
export const DayFull: Story = { args: { errorId: 'receta.marca.limite' } };
