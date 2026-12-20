import { fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { AppIntlProvider } from '../../../../../src/shared/i18n/app-intl-provider';
import { AllergenChips } from '../../../../../src/shared/ui/molecules/allergen-chips/allergen-chips';

function renderChips() {
  render(
    <AppIntlProvider>
      <AllergenChips
        allergens={[
          { allergen: 'milk', ingredients: ['mantequilla', 'nata'] },
          { allergen: 'nuts', ingredients: ['nueces'] },
          { allergen: 'celery', ingredients: [] },
        ]}
      />
    </AppIntlProvider>,
  );
}

/** jsdom has no `scrollIntoView`, which a browser has on every element. */
const scrolled = vi.fn<Element['scrollIntoView']>();

beforeEach(() => {
  scrolled.mockClear();
  Object.defineProperty(Element.prototype, 'scrollIntoView', {
    configurable: true,
    value: scrolled,
  });
});

afterEach(() => {
  Reflect.deleteProperty(Element.prototype, 'scrollIntoView');
});

const chip = (name: string) => screen.getByRole('button', { name });
const item = (name: string) =>
  screen.getAllByRole('listitem').find((one) => within(one).queryByRole('button', { name }));
/** What the open one tells: the next thing after its button, as a screen reader reads it. */
const told = (name: string) => chip(name).nextElementSibling?.textContent;

// D-ALLERGENCHIPS: whoever looks for one allergen finds its word, and asks it where it comes from.
describe('AllergenChips', () => {
  it('has one for each allergen, under a heading that names the list, and tells nothing yet', () => {
    renderChips();

    expect(screen.getByRole('heading', { level: 2, name: 'Contiene' })).toBeDefined();
    const list = screen.getByRole('list', { name: 'Contiene' });
    expect(within(list).getAllByRole('button')).toEqual([
      chip('leche'),
      chip('frutos de cáscara'),
      chip('apio'),
    ]);
    for (const button of within(list).getAllByRole('button')) {
      expect(button.getAttribute('aria-expanded')).toBe('false');
      expect(button.nextElementSibling).toBeNull();
    }
  });

  it('tells which ingredients have the one that is pressed, beside it and one at a time', () => {
    renderChips();

    fireEvent.click(chip('frutos de cáscara'));
    expect(told('frutos de cáscara')).toBe('Ingredientes con frutos de cáscara: nueces.');
    expect(chip('frutos de cáscara').getAttribute('aria-expanded')).toBe('true');
    expect(chip('frutos de cáscara').getAttribute('aria-controls')).toBe(
      chip('frutos de cáscara').nextElementSibling?.id,
    );
    expect(item('leche')?.textContent).toBe('leche');

    fireEvent.click(chip('apio'));
    expect(chip('frutos de cáscara').getAttribute('aria-expanded')).toBe('false');
    expect(told('frutos de cáscara')).toBeUndefined();

    fireEvent.click(chip('apio'));
    expect(told('apio')).toBeUndefined();
  });

  it('names them all, joined as a sentence', () => {
    renderChips();
    fireEvent.click(chip('leche'));
    expect(told('leche')).toBe('Ingredientes con leche: mantequilla y nata.');
  });

  // Where what is told goes, and that no tag moves for it, is in `e2e/stories/allergen-chips.spec.ts`.
  it('brings the pressed one into sight, and nothing when it closes or before', () => {
    renderChips();
    expect(scrolled).not.toHaveBeenCalled();
    fireEvent.click(chip('leche'));
    expect(scrolled).toHaveBeenCalledExactlyOnceWith({ block: 'nearest' });
    expect(scrolled.mock.contexts).toEqual([chip('leche')]);
    fireEvent.click(chip('leche'));
    expect(scrolled).toHaveBeenCalledOnce();
  });

  it('says that the author added the one that no ingredient surely has', () => {
    renderChips();
    fireEvent.click(chip('apio'));
    expect(told('apio')).toBe(
      'Lo añadió quien escribió la receta. No sabemos qué ingrediente lo lleva.',
    );
  });
});
