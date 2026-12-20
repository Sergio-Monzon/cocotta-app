import type { Meta, StoryObj } from '@storybook/react-vite';

import { RecipePhoto } from './recipe-photo';

// The photo of a recipe and its place without one (G2 § 16). `pnpm test:stories` passes axe over each
// one in the four themes.

/** A drawing inside the address itself, so that the stories ask no one for a photo. */
const DRAWING =
  'data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 30 20"%3E%3Crect width="30" height="20" fill="peru"/%3E%3Ccircle cx="15" cy="10" r="7" fill="wheat"/%3E%3C/svg%3E';

const meta = {
  title: 'Atoms/RecipePhoto',
  component: RecipePhoto,
  args: { src: DRAWING, alt: 'Un plato', size: 'detail' },
} satisfies Meta<typeof RecipePhoto>;

export default meta;

type Story = StoryObj<typeof meta>;

/** rc4, the page of a recipe. */
export const Detail: Story = {};

/** rc1, a row of «Mis recetas», where the title beside it says what it is. */
export const Thumb: Story = { args: { size: 'thumb', alt: '' } };

/** rc5: «Sin foto». */
export const DetailWithoutPhoto: Story = { args: { src: null } };

/** Its link expired, or the storage does not answer: what it shows takes its place. */
export const Broken: Story = { args: { src: 'data:image/webp;base64,', alt: 'Un plato hondo' } };

export const ThumbWithoutPhoto: Story = { args: { src: null, size: 'thumb', alt: '' } };
