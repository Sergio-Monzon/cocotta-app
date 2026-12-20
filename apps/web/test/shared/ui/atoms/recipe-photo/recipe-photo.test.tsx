import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { AppIntlProvider } from '../../../../../src/shared/i18n/app-intl-provider';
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
  it('says what the photo shows when it cannot load, and tries again with another link', () => {
    const page = (src: string) => (
      <AppIntlProvider>
        <RecipePhoto src={src} alt="Croquetas doradas" size="detail" />
      </AppIntlProvider>
    );
    const { rerender } = render(page('https://photos.test/expired.webp'));
    fireEvent.error(screen.getByRole('img'));

    expect(screen.queryByRole('img')).toBeNull();
    expect(screen.getByText('Croquetas doradas')).toBeDefined();
    expect(screen.queryByText('Sin foto')).toBeNull();

    rerender(page('https://photos.test/new.webp'));
    expect(screen.getByRole('img').getAttribute('src')).toBe('https://photos.test/new.webp');
  });

  // rc5: not only a drawing on the page of the recipe, which has the room to say it.
  it('says «Sin foto» on the page of a recipe without one, and only draws it in a row', () => {
    const { unmount } = renderPhoto({ src: null, alt: 'Lentejas', size: 'detail' });
    expect(screen.getByText('Sin foto')).toBeDefined();
    expect(screen.queryByRole('img')).toBeNull();
    unmount();

    const { container } = renderPhoto({ src: null, alt: '', size: 'thumb' });
    expect(container.textContent).toBe('');
    expect(container.querySelector('svg')?.getAttribute('aria-hidden')).toBe('true');
  });
});
