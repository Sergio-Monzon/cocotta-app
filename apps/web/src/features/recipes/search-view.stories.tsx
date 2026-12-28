import type { Meta, StoryObj } from '@storybook/react-vite';

import { ScreenFocus } from '../../shared/ui/screen/screen-focus';
import type { PublicRecipeSummary } from './recipes';
import { SearchView } from './search-view';

// «Buscar» (b1 to b8 of M4), in each of its states. `pnpm test:stories` passes axe over each one in the
// four themes.

const recipe = (
  id: string,
  title: string,
  alias: string,
  totalMinutes: number,
): PublicRecipeSummary => ({
  id,
  title,
  alias,
  totalMinutes,
  difficulty: 'easy',
  photo: null,
  allergens: { status: 'not_declared' },
  unknownIngredients: 0,
});

const CREAM = recipe('1', 'Crema de calabaza asada', 'abuela_rosa', 25);
const noop = () => undefined;

const meta = {
  title: 'Features/Search',
  component: SearchView,
  parameters: { layout: 'fullscreen' },
  decorators: [
    (Story) => (
      <ScreenFocus>
        <Story />
      </ScreenFocus>
    ),
  ],
  args: {
    search: {},
    pages: {
      recipes: [CREAM, recipe('2', 'Tomate y calabacín al horno', 'lucia.guisa', 45)],
      total: 34,
      status: 'ready',
      onMore: noop,
      onRetry: noop,
    },
    onSearch: noop,
  },
} satisfies Meta<typeof SearchView>;

export default meta;

type Story = StoryObj<typeof meta>;

/** b1 */
export const Everything: Story = {};

/** b4 */
export const WithFilters: Story = {
  args: {
    search: {
      text: 'calabaza',
      maxMinutes: 30,
      difficulties: ['easy'],
      excludedAllergens: ['gluten', 'nuts'],
    },
    pages: { recipes: [CREAM], total: 1, status: 'ready', onRetry: noop },
  },
};

/** b5 */
export const Nothing: Story = {
  args: {
    search: { text: 'cordero', maxMinutes: 15 },
    pages: { recipes: [], total: 0, status: 'ready', onRetry: noop },
  },
};

/** b5b */
export const Searching: Story = {
  args: {
    search: { excludedAllergens: ['gluten'] },
    pages: { recipes: [], status: 'loading', onRetry: noop },
  },
};

/** b6 */
export const Failed: Story = {
  args: {
    search: { text: 'calabaza' },
    pages: { recipes: [], status: 'failed', onRetry: noop },
  },
};

/** b3 */
export const Filters: Story = {
  args: { search: { maxMinutes: 30, difficulties: ['easy'], excludedAllergens: ['gluten'] } },
  play: ({ canvasElement }) => {
    [...canvasElement.querySelectorAll('button')]
      .find(({ textContent }) => textContent.startsWith('Filtros'))
      ?.click();
  },
};
