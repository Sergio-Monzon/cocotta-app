import type { Meta, StoryObj } from '@storybook/react-vite';

import { drawingsOf } from './empty-plates';
import { RecipePhoto } from './recipe-photo';

// The photo of a recipe and what goes in its place without one (G2 § 16; D-NOPHOTO). `pnpm test:stories` passes axe over each
// one in the four themes.

/** A drawing inside the address itself, so that the stories ask no one for a photo. */
const DRAWING =
  'data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 30 20"%3E%3Crect width="30" height="20" fill="peru"/%3E%3Ccircle cx="15" cy="10" r="7" fill="wheat"/%3E%3C/svg%3E';

/** An id for each plate on each cloth, in their order. */
const ONE_OF_EACH = [
  ...new Map(
    Array.from({ length: 400 }, (_, n) => String(n)).map((id) => {
      const { cloth, plate } = drawingsOf(id);
      return [`${cloth} ${plate.src}`, id] as const;
    }),
  ),
]
  .sort(([one], [other]) => one.localeCompare(other))
  .map(([, id]) => id);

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

/** f3: its empty plate, with «Sin foto» under it. */
export const DetailWithoutPhoto: Story = { args: { src: null, recipeId: 'one' } };

/** f5b: its link expired, or the storage does not answer. */
export const Broken: Story = { args: { src: 'data:image/webp;base64,' } };

export const ThumbBroken: Story = {
  args: { src: 'data:image/webp;base64,', size: 'thumb', alt: '' },
};

export const ThumbWithoutPhoto: Story = {
  args: { src: null, recipeId: 'one', size: 'thumb', alt: '' },
};

/** f1: the six plates on the three cloths, as each size frames them. */
export const Plates: Story = {
  render: () => (
    <>
      {(['card', 'thumb', 'detail'] as const).map((size) => (
        <div
          key={size}
          style={{
            display: 'grid',
            gridTemplateColumns: `repeat(6, ${size === 'thumb' ? '96px' : '176px'})`,
            gap: '12px',
            marginBlockEnd: '24px',
          }}
        >
          {ONE_OF_EACH.map((recipeId) => (
            <div key={recipeId}>
              <RecipePhoto src={null} recipeId={recipeId} size={size} alt="" />
            </div>
          ))}
        </div>
      ))}
    </>
  ),
};
