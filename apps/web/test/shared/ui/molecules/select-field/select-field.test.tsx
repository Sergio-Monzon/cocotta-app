import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { AppIntlProvider } from '../../../../../src/shared/i18n/app-intl-provider';
import { SelectField } from '../../../../../src/shared/ui/molecules/select-field/select-field';

it('is named by its label, shows its options and tells the page which one is chosen', () => {
  const onChange = vi.fn();
  render(
    <AppIntlProvider>
      <SelectField
        labelId="ingrediente.unidad"
        value=""
        onChange={onChange}
        options={[
          { value: '', labelId: 'ingrediente.unidad.ninguna' },
          { value: 'cup', labelId: 'unidad.taza', labelValues: { n: 2 } },
        ]}
      />
    </AppIntlProvider>,
  );

  const field = screen.getByRole<HTMLSelectElement>('combobox', { name: 'Unidad' });
  expect([...field.options].map(({ text }) => text)).toEqual(['Sin unidad', 'tazas']);
  expect(field.value).toBe('');
  fireEvent.change(field, { target: { value: 'cup' } });
  expect(onChange).toHaveBeenCalledExactlyOnceWith('cup');
});

describe('SelectField', () => {
  it('draws a mark that is not read', () => {
    const { container } = render(
      <AppIntlProvider>
        <SelectField
          labelId="ingrediente.unidad"
          value="g"
          onChange={() => undefined}
          options={[{ value: 'g', labelId: 'unidad.g' }]}
        />
      </AppIntlProvider>,
    );
    expect(container.querySelector('svg')?.getAttribute('aria-hidden')).toBe('true');
  });
});
