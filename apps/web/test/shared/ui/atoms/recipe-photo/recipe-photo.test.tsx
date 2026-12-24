import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { AppIntlProvider } from '../../../../../src/shared/i18n/app-intl-provider';
import { drawingsOf } from '../../../../../src/shared/ui/atoms/recipe-photo/empty-plates';
import { RecipePhoto } from '../../../../../src/shared/ui/atoms/recipe-photo/recipe-photo';

type Props = Parameters<typeof RecipePhoto>[0];
const renderPhoto = (props: Props) =>
  render(
    <AppIntlProvider>
      <RecipePhoto {...props} />
    </AppIntlProvider>,
  );

describe('RecipePhoto (G2 § 16)', () => {
  it('shows the photo with what it shows', () => {
    renderPhoto({
      src: 'https://photos.test/large.webp',
      alt: 'Croquetas doradas',
      size: 'detail',
    });

    const photo = screen.getByRole('img', { name: 'Croquetas doradas' });
    expect(photo.getAttribute('src')).toBe('https://photos.test/large.webp');
    expect(photo.getAttribute('loading')).toBe('lazy');
  });

  it('is decorative beside the title that already says it', () => {
    renderPhoto({ src: 'https://photos.test/small.webp', alt: '', size: 'thumb' });

    expect(screen.queryByRole('img')).toBeNull();
  });

  // A signed link lasts an hour at most, and the page can stay open for longer (ADR-0016).
  it('says that the photo did not load, where it is announced, and tries again with another link', () => {
    const page = (src: string) => (
      <AppIntlProvider>
        <RecipePhoto src={src} alt="Croquetas doradas" size="detail" />
      </AppIntlProvider>
    );
    const { rerender } = render(page('https://photos.test/expired.webp'));
    const region = screen.getByRole('status');
    expect(region.textContent).toBe('');
    fireEvent.error(screen.getByRole('img'));

    expect(screen.queryByRole('img')).toBeNull();
    expect(region.textContent).toBe('No hemos podido cargar la foto.');
    expect(screen.queryByText('Sin foto')).toBeNull();
    expect(document.querySelector('img')).toBeNull();

    rerender(page('https://photos.test/new.webp'));
    expect(screen.getByRole('img').getAttribute('src')).toBe('https://photos.test/new.webp');
    expect(screen.getByRole('status').textContent).toBe('');
  });

  it('leaves it to the row to say that a small one did not load', () => {
    const onBroken = vi.fn();
    const { container } = renderPhoto({
      src: 'https://photos.test/small.webp',
      alt: '',
      size: 'thumb',
      onBroken,
    });
    fireEvent.error(container.querySelector('img') as HTMLImageElement);

    expect(onBroken).toHaveBeenCalledOnce();
    expect(container.textContent).toBe('');
    expect(container.querySelector('img')).toBeNull();
    expect(container.querySelector('svg')?.getAttribute('aria-hidden')).toBe('true');
  });

  // rc5: not only a drawing on the page of the recipe, which has the room to say it.
  it('says «Sin foto» under the plate on the page of a recipe without one, and only there', () => {
    const { unmount } = renderPhoto({
      src: null,
      recipeId: 'one',
      alt: 'Lentejas',
      size: 'detail',
    });
    expect(screen.getByText('Sin foto')).toBeDefined();
    expect(screen.queryByRole('img')).toBeNull();
    unmount();

    const { container } = renderPhoto({ src: null, recipeId: 'one', alt: '', size: 'thumb' });
    expect(container.textContent).toBe('');
  });

  // D-NOPHOTO: an adornment, which no one hears, and the same on every screen.
  it('draws the plate of the recipe on its cloth, in every size', () => {
    const { cloth, plate } = drawingsOf('one');
    for (const size of ['thumb', 'card', 'detail'] as const) {
      const { container, unmount } = renderPhoto({ src: null, recipeId: 'one', alt: '', size });
      const drawn = [...container.querySelectorAll('img')];

      expect(drawn.map((image) => image.getAttribute('src'))).toEqual([cloth, plate.src]);
      expect(drawn.map((image) => image.getAttribute('alt'))).toEqual(['', '']);
      unmount();
    }
  });
});
