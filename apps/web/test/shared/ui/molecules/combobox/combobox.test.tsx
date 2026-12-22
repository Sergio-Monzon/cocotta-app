import { createEvent, fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';

import { AppIntlProvider } from '../../../../../src/shared/i18n/app-intl-provider';
import {
  Combobox,
  type ComboboxOption,
} from '../../../../../src/shared/ui/molecules/combobox/combobox';

const OPTIONS: ComboboxOption[] = [
  { key: 'lard', text: 'Manteca de cerdo' },
  { key: 'butter', text: 'Mantequilla', note: 'También «manteca»' },
];

function renderField(options = OPTIONS) {
  const onChoose = vi.fn<(index: number) => void>();
  const onSubmit = vi.fn();
  function Page({ shown }: { shown: ComboboxOption[] }) {
    const [value, setValue] = useState('mant');
    return (
      <AppIntlProvider>
        <form onSubmit={onSubmit}>
          <Combobox
            labelId="ingrediente.campo"
            helpId="ingrediente.buscar.ayuda"
            value={value}
            onChange={setValue}
            options={shown}
            onChoose={onChoose}
            announcement="2 ingredientes"
          />
        </form>
      </AppIntlProvider>
    );
  }
  const { rerender } = render(<Page shown={options} />);
  return {
    onChoose,
    onSubmit,
    show: (shown: ComboboxOption[]) => {
      rerender(<Page shown={shown} />);
    },
  };
}

const field = () => screen.getByRole('combobox', { name: 'Ingrediente' });
const key = (name: string) => {
  const event = createEvent.keyDown(field(), { key: name });
  fireEvent(field(), event);
  return event;
};
/** The option that the field says is marked, which is also the one that says it is selected. */
function marked(): string | undefined {
  const id = field().getAttribute('aria-activedescendant');
  const selected = screen.queryAllByRole('option', { selected: true });
  expect(selected.map((option) => option.id)).toEqual(id === null ? [] : [id]);
  return selected[0]?.firstChild?.textContent ?? undefined;
}

describe('Combobox (G2 § 16, rc10)', () => {
  it('has its list, its help and its announcement, with nothing marked', () => {
    renderField();

    expect(field().getAttribute('aria-expanded')).toBe('true');
    expect(field().getAttribute('aria-controls')).toBe(screen.getByRole('listbox').id);
    const help = document.getElementById(field().getAttribute('aria-describedby') ?? '');
    expect(help?.textContent).toBe('Escribe y elige uno de la lista.');
    expect(screen.getByRole('status').textContent).toBe('2 ingredientes');
    expect(screen.getAllByRole('option')[1]?.textContent).toBe('MantequillaTambién «manteca»');
    expect(marked()).toBeUndefined();
  });

  it('goes through the options with the arrows, round the ends', () => {
    renderField();

    key('ArrowDown');
    expect(marked()).toBe('Manteca de cerdo');
    key('ArrowDown');
    expect(marked()).toBe('Mantequilla');
    key('ArrowDown');
    expect(marked()).toBe('Manteca de cerdo');
    key('ArrowUp');
    expect(marked()).toBe('Mantequilla');
  });

  it('starts at the last one when the arrow goes up', () => {
    renderField();
    expect(key('ArrowUp').defaultPrevented).toBe(true);
    expect(marked()).toBe('Mantequilla');
  });

  it('chooses the marked one with Enter, and never sends the form', () => {
    const { onChoose, onSubmit } = renderField();

    expect(key('Enter').defaultPrevented).toBe(true);
    expect(onChoose).not.toHaveBeenCalled();
    key('ArrowDown');
    key('Enter');

    expect(onChoose).toHaveBeenCalledExactlyOnceWith(0);
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('chooses the one that is pressed, and keeps the focus in the field', () => {
    const { onChoose } = renderField();
    const option = screen.getByRole('option', { name: /Mantequilla/ });

    expect(fireEvent.mouseDown(option)).toBe(false);
    fireEvent.click(option);

    expect(onChoose).toHaveBeenCalledExactlyOnceWith(1);
  });

  // The sheet around it closes with the same key, when the browser gets it.
  it('closes its list with the first Escape, and leaves the next one to the sheet', () => {
    renderField();

    expect(key('Escape').defaultPrevented).toBe(true);
    expect(screen.queryByRole('listbox')).toBeNull();
    expect(field().getAttribute('aria-expanded')).toBe('false');
    expect(key('Escape').defaultPrevented).toBe(false);

    key('ArrowDown');
    expect(marked()).toBe('Manteca de cerdo');
  });

  it('opens again with what is written, with nothing marked', () => {
    renderField();
    key('ArrowDown');
    key('Escape');

    fireEvent.change(field(), { target: { value: 'mante' } });

    expect(screen.getByRole('listbox')).toBeDefined();
    expect(marked()).toBeUndefined();
  });

  it('never leaves the mark on another option when the list changes', () => {
    const { show } = renderField();
    key('ArrowDown');

    show([{ key: 'margarine', text: 'Margarina' }, ...OPTIONS]);
    expect(marked()).toBe('Manteca de cerdo');
    show([{ key: 'margarine', text: 'Margarina' }]);
    expect(marked()).toBeUndefined();
  });

  it('lets an input method use the same keys while it composes', () => {
    const { onChoose } = renderField();
    key('ArrowDown');

    fireEvent.keyDown(field(), { key: 'Enter', isComposing: true });

    expect(onChoose).not.toHaveBeenCalled();
  });

  it('has no list without options, and leaves the arrows to the field', () => {
    renderField([]);

    expect(field().getAttribute('aria-expanded')).toBe('false');
    expect(field().hasAttribute('aria-controls')).toBe(false);
    expect(key('ArrowDown').defaultPrevented).toBe(false);
  });
});
