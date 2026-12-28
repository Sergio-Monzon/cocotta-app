import { render, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { AppIntlProvider } from '../../../../../src/shared/i18n/app-intl-provider';
import { Checkbox } from '../../../../../src/shared/ui/atoms/checkbox/checkbox';
import { CheckboxGroup } from '../../../../../src/shared/ui/molecules/checkbox-group/checkbox-group';

// b3 of M4: the levels of difficulty and the allergens, each group with its name and its help.
describe('CheckboxGroup', () => {
  it('is a group named by its legend and described by its help', () => {
    render(
      <AppIntlProvider>
        <CheckboxGroup
          legendId="buscar.filtros.dificultad"
          helpId="buscar.filtros.dificultad.ayuda"
        >
          <Checkbox labelId="receta.dificultad.facil" checked onChange={vi.fn()} />
        </CheckboxGroup>
      </AppIntlProvider>,
    );
    const group = screen.getByRole('group', { name: 'Dificultad' });

    expect(document.getElementById(group.getAttribute('aria-describedby') ?? '')?.textContent).toBe(
      'Puedes marcar varias. Sin marcar ninguna, salen todas.',
    );
    expect(within(group).getByRole('checkbox', { name: 'Fácil' })).toBeDefined();
  });
});
