import type { Meta, StoryObj } from '@storybook/react-vite';

import { ScreenFocus } from '../../shared/ui/screen/screen-focus';
import type { HomeBlock } from './home-blocks';
import { HomeView } from './home-view';
import type { PublicRecipeSummary } from './recipes';

// The home page (h1 to h3 of M4), in each of its states. `pnpm test:stories` passes axe over each one in
// the four themes.

const recipe = (
  id: string,
  title: string,
  alias: string | null,
  totalMinutes: number,
  unknownIngredients = 0,
): PublicRecipeSummary => ({
  id,
  title,
  alias,
  totalMinutes,
  difficulty: 'easy',
  photo: null,
  allergens:
    unknownIngredients > 0
      ? { status: 'not_declared' }
      : { status: 'declared', allergens: ['gluten', 'milk'] },
  unknownIngredients,
});

const LATEST: HomeBlock = {
  list: 'latest',
  recipes: [
    recipe('1', 'Tarta de queso tostada', 'marta_cocina', 70),
    recipe('2', 'Tomate y calabacín al horno', 'lucia.guisa', 45),
    recipe('3', 'Crema de calabaza asada', 'abuela_rosa', 40),
    recipe('4', 'Pizza casera de beicon', 'marta_cocina', 50),
  ],
  more: true,
};
const QUICK: HomeBlock = {
  list: 'quick',
  recipes: [
    recipe('5', 'Pollo con quinoa y brócoli', 'dani_fogones', 25),
    recipe('6', 'Gazpacho de la huerta', null, 15, 1),
  ],
  more: false,
};

const meta = {
  title: 'Features/Home',
  component: HomeView,
  parameters: { layout: 'fullscreen' },
  decorators: [
    (Story) => (
      <ScreenFocus>
        <Story />
      </ScreenFocus>
    ),
  ],
  args: { blocks: [LATEST, QUICK], signedIn: false, onRetry: () => undefined },
} satisfies Meta<typeof HomeView>;

export default meta;

type Story = StoryObj<typeof meta>;

/** h1 */
export const LatestFirst: Story = {};

/** h2 */
export const QuickFirst: Story = { args: { blocks: [QUICK, LATEST], signedIn: true } };

/** h3 */
export const Empty: Story = { args: { blocks: [], signedIn: true } };

export const EmptySignedOut: Story = { args: { blocks: [] } };

export const Loading: Story = { args: { blocks: 'loading' } };

export const Failed: Story = { args: { blocks: 'failed', signedIn: true } };
