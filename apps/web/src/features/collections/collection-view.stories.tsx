import type { Meta, StoryObj } from '@storybook/react-vite';

import { ScreenFocus } from '../../shared/ui/screen/screen-focus';
import {
  CollectionUnavailableView,
  CollectionView,
  CollectionWaitingView,
} from './collection-view';
import { DINNERS } from './stories-data';

// A collection for its owner (c7 and c7b of M4) in each of its states, as a page.
const meta = {
  title: 'Features/Collection',
  component: CollectionView,
  parameters: { layout: 'fullscreen' },
  decorators: [
    (Story) => (
      <ScreenFocus>
        <Story />
      </ScreenFocus>
    ),
  ],
  args: {
    collection: DINNERS,
    more: { status: 'ready', onRetry: () => undefined },
    saved: false,
    onRemove: () => undefined,
    onUndo: () => undefined,
  },
  argTypes: {
    onRemove: { control: false },
    onUndo: { control: false },
    collection: { control: false },
  },
} satisfies Meta<typeof CollectionView>;

export default meta;

type Story = StoryObj<typeof meta>;

/** c7: one of someone else, one's own and one that is no longer there. */
export const Recipes: Story = {};

/** The ring of the title of a recipe. */
export const Focused: Story = {
  play: ({ canvasElement }) => {
    canvasElement.querySelector<HTMLElement>('li a')?.focus();
  },
};

/** The end of a long one: «Ver más» brings the next twenty. */
export const WithMore: Story = {
  args: {
    collection: { ...DINNERS, recipeCount: 47 },
    more: { status: 'ready', onMore: () => undefined, onRetry: () => undefined },
  },
};

/** Public, with its description, and just changed (c8). */
export const Saved: Story = {
  args: {
    collection: { ...DINNERS, public: true, description: 'Para los martes, sin pensar mucho.' },
    saved: true,
  },
};

export const RemovalFailed: Story = { args: { marks: { pizza: { out: false, failed: true } } } };

/** One was taken out, another could not be put back, and one that is gone was taken out for good. */
export const TakenOut: Story = {
  args: {
    marks: {
      pollo: { out: true, failed: false },
      pizza: { out: true, failed: true },
      gone: { out: true, failed: false },
    },
  },
};

/** Taking out one that is gone asks first. */
export const Asking: Story = {
  play: ({ canvasElement }) => {
    canvasElement.querySelector<HTMLElement>('li:last-child button')?.click();
  },
};

/** c7b. */
export const Empty: Story = {
  args: { collection: { ...DINNERS, recipeCount: 0, recipes: [] } },
};

/** c12, with a session. */
export const Unavailable: Story = { render: () => <CollectionUnavailableView /> };

/** c12, without one: it may be the person's own. */
export const UnavailableSignedOut: Story = {
  render: () => <CollectionUnavailableView signInFor="/collections/1" />,
};

export const Failed: Story = {
  render: () => <CollectionWaitingView status="failed" onRetry={() => undefined} />,
};
