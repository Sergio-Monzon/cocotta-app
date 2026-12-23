import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { AppIntlProvider } from '../../../../../src/shared/i18n/app-intl-provider';
import { TextArea } from '../../../../../src/shared/ui/molecules/text-area/text-area';

describe('TextArea (G2 § 16, rc8)', () => {
  it('is named by its label, and tells the page what is written', () => {
    const onChange = vi.fn();
    render(
      <AppIntlProvider>
        <TextArea
          labelId="receta.form.paso"
          labelValues={{ n: 2 }}
          value="Remueve."
          onChange={onChange}
          maxLength={1000}
        />
      </AppIntlProvider>,
    );

    const field = screen.getByRole<HTMLTextAreaElement>('textbox', { name: 'Paso 2' });
    expect(field.value).toBe('Remueve.');
    expect(field.maxLength).toBe(1000);
    fireEvent.change(field, { target: { value: 'Remueve.\n\nSirve.' } });
    expect(onChange).toHaveBeenCalledExactlyOnceWith('Remueve.\n\nSirve.');
  });

  it('puts its buttons beside its label, out of its name', () => {
    render(
      <AppIntlProvider>
        <TextArea
          labelId="receta.form.paso"
          labelValues={{ n: 1 }}
          value=""
          onChange={() => undefined}
          actions={<button type="button">x</button>}
        />
      </AppIntlProvider>,
    );

    expect(screen.getByRole('textbox', { name: 'Paso 1' })).toBeDefined();
    expect(screen.getByRole('button').closest('label')).toBeNull();
  });

  it('says that it is not valid while the page says why, and is described by that text', () => {
    const area = (errorTextId?: string) => (
      <AppIntlProvider>
        <TextArea
          labelId="receta.form.paso"
          labelValues={{ n: 1 }}
          value=""
          onChange={() => undefined}
          errorTextId={errorTextId}
        />
      </AppIntlProvider>
    );
    const { rerender } = render(area('why'));

    const field = screen.getByRole('textbox');
    expect(field.getAttribute('aria-invalid')).toBe('true');
    expect(field.getAttribute('aria-describedby')).toBe('why');
    rerender(area());
    expect(field.hasAttribute('aria-invalid')).toBe(false);
    expect(field.hasAttribute('aria-describedby')).toBe(false);
  });
});
