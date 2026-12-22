import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { AppIntlProvider } from '../../../../../src/shared/i18n/app-intl-provider';
import { DurationField } from '../../../../../src/shared/ui/molecules/duration-field/duration-field';

type Props = Partial<Parameters<typeof DurationField>[0]>;

function show(props: Props = {}) {
  const onChange = vi.fn();
  render(
    <AppIntlProvider>
      <DurationField
        legendId="receta.form.tiempo.total"
        helpId="receta.form.tiempo.total.ayuda"
        value={{ hours: '4', minutes: '30' }}
        onChange={onChange}
        {...props}
      />
    </AppIntlProvider>,
  );
  const [hours, minutes] = screen.getAllByRole<HTMLInputElement>('textbox');
  if (hours === undefined || minutes === undefined) throw new Error('Two fields are expected.');
  return { onChange, hours, minutes };
}

/** What a screen reader says of a field after its name. */
const descriptionOf = (field: HTMLElement) =>
  (field.getAttribute('aria-describedby') ?? '')
    .split(' ')
    .map((id) => document.getElementById(id)?.textContent)
    .join(' ');

describe('DurationField (G2 § 16, rc8)', () => {
  it('is one question with two fields, each with its own name', () => {
    const { hours, minutes } = show();
    expect(screen.getByRole('group', { name: '¿En cuánto tiempo está lista? (opcional)' })).toBe(
      hours.closest('fieldset'),
    );
    expect(screen.getByLabelText('Horas')).toBe(hours);
    expect(screen.getByLabelText('Minutos')).toBe(minutes);
    expect([hours.value, minutes.value]).toEqual(['4', '30']);
  });

  it('opens the keyboard of digits, and takes any text so that the page can say what is wrong', () => {
    for (const field of Object.values(show()).slice(1) as HTMLInputElement[]) {
      expect(field.type).toBe('text');
      expect(field.inputMode).toBe('numeric');
      expect(field.autocomplete).toBe('off');
    }
  });

  it('tells the page the whole time after a change in either of them', () => {
    const { onChange, hours, minutes } = show();
    fireEvent.change(hours, { target: { value: '5' } });
    fireEvent.change(minutes, { target: { value: '' } });
    expect(onChange.mock.calls).toEqual([
      [{ hours: '5', minutes: '30' }],
      [{ hours: '4', minutes: '' }],
    ]);
  });

  it('is described by its help, and is not wrong until the page says so', () => {
    for (const field of Object.values(show()).slice(1) as HTMLInputElement[]) {
      expect(descriptionOf(field)).toBe('Cuéntalo todo: preparar, cocinar, horno y reposos.');
      expect(field.getAttribute('aria-invalid')).toBeNull();
    }
  });

  it('says one error for both, which describes each of them after the help', () => {
    const { hours, minutes } = show({ errorId: 'receta.form.tiempo.total.error' });
    expect(screen.getAllByText(/escribe números enteros, de 1 minuto a 7 días\./)).toHaveLength(1);
    for (const field of [hours, minutes]) {
      expect(field.getAttribute('aria-invalid')).toBe('true');
      expect(descriptionOf(field)).toMatch(/^Cuéntalo todo: .* Error: escribe números enteros/);
    }
  });
});
