import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { AppIntlProvider } from '../../../../../src/shared/i18n/app-intl-provider';
import { LinkButton } from '../../../../../src/shared/ui/atoms/link-button/link-button';

describe('LinkButton', () => {
  it('is a button that acts and never sends a form, with a name that starts with its text', () => {
    const onClick = vi.fn();
    render(
      <AppIntlProvider>
        <LinkButton
          labelId="ingrediente.alergenos.indicar"
          nameId="ingrediente.alergenos.indicar.a11y"
          values={{ modo: 'indicar', ingrediente: 'pan' }}
          onClick={onClick}
        />
      </AppIntlProvider>,
    );

    const button = screen.getByRole('button', { name: 'Indicar alérgenos de pan' });
    expect(button.textContent).toBe('Indicar alérgenos');
    expect(button.getAttribute('type')).toBe('button');
    fireEvent.click(button);
    expect(onClick).toHaveBeenCalledOnce();
  });
});
