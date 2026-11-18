import type { Meta, StoryObj } from '@storybook/react-vite';

import { TabBar } from './tab-bar';

// The tab bar of G2's board (18a, 19a, 20a, 20b, 21a, 21c and 24a), as wide as the page. The page
// gives the open tab and where each one goes; here, anchors of the story.
const meta = {
  title: 'Molecules/TabBar',
  component: TabBar,
  args: {
    current: 'explore',
    hrefs: { explore: '#explorar', search: '#buscar', recipes: '#recetario', profile: '#perfil' },
  },
  argTypes: { hrefs: { control: false } },
  parameters: { layout: 'fullscreen' },
} satisfies Meta<typeof TabBar>;

export default meta;

type Story = StoryObj<typeof meta>;

/** Explorar open, as 20a: the brand color, the indicator bar and the 800 weight (D-TABSTATE). */
export const Explore: Story = {};

export const Search: Story = { args: { current: 'search' } };

/** Recetario open, as 21a. */
export const Recipes: Story = { args: { current: 'recipes' } };

/** Perfil open, as 18a. */
export const Profile: Story = { args: { current: 'profile' } };

/** The focus ring of G1 § 3.5 on a tab that is not open, which changes with the theme. */
export const Focused: Story = {
  play: ({ canvasElement }) => {
    canvasElement.querySelectorAll('a')[1]?.focus();
  },
};

/**
 * The compact mode of G2 § 12 (`e` ≥ 1.5), which the script before the first paint marks on the
 * root: the labels leave the sight and stay the names of the tabs (D-TABCOMPACT).
 */
export const Compact: Story = {
  beforeEach: () => {
    document.documentElement.dataset.textScale = 'compact';
    return () => {
      delete document.documentElement.dataset.textScale;
    };
  },
};
