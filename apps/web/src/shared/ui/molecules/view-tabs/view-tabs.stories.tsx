import type { Meta, StoryObj } from '@storybook/react-vite';

import { ViewTabs } from './view-tabs';

// The two views of a page, as tabs (D-PROFILETABS), here those of a profile.
const meta = {
  title: 'Molecules/ViewTabs',
  component: ViewTabs,
  args: {
    name: '@marta_cocina',
    views: [
      { href: '/recipes-of', labelId: 'perfil.recetas', values: { n: 12 } },
      { href: '/collections-of', labelId: 'perfil.colecciones', values: { n: 3 } },
    ],
    current: '/recipes-of',
  },
  argTypes: { views: { control: false }, state: { control: false } },
} satisfies Meta<typeof ViewTabs>;

export default meta;

type Story = StoryObj<typeof meta>;

export const First: Story = {};

export const Second: Story = { args: { current: '/collections-of' } };

/** The focus ring of G1 § 3.5 on the one that is not open. */
export const Focused: Story = {
  play: ({ canvasElement }) => {
    canvasElement.querySelectorAll('a')[1]?.focus();
  },
};

/** The compact mode of G2 § 12: one under the other. */
export const Compact: Story = {
  beforeEach: () => {
    document.documentElement.dataset.textScale = 'compact';
    return () => {
      delete document.documentElement.dataset.textScale;
    };
  },
};
