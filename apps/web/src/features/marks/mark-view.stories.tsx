import type { Meta, StoryObj } from '@storybook/react-vite';

import { MarkView } from './mark-view';

// Marking a recipe as cooked, at the end of its page (f2 to f7 of M5), in each of its states.
// `pnpm test:stories` passes axe over each one in the four themes.

const meta = {
  title: 'Features/Mark recipe',
  component: MarkView,
  args: { mark: 'unmarked', onMark: () => undefined },
} satisfies Meta<typeof MarkView>;

export default meta;

type Story = StoryObj<typeof meta>;

/** f2 */
export const Unmarked: Story = {};

/** f5 */
export const MarkedToday: Story = { args: { mark: 'marked' } };

/** f7 */
export const Offline: Story = { args: { errorId: 'receta.marca.sin_conexion' } };
