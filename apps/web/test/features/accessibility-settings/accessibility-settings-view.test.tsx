import { fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { AccessibilitySettingsView } from '../../../src/features/accessibility-settings/accessibility-settings-view';
import { AppIntlProvider } from '../../../src/shared/i18n/app-intl-provider';
import type { AccessibilityChoices } from '../../../src/shared/preferences/accessibility-preferences';

const SYSTEM: AccessibilityChoices = {
  theme: 'system',
  contrast: 'system',
  motion: 'system',
  textScale: 1,
};

function renderView(
  props: Partial<{
    open: boolean;
    choices: AccessibilityChoices;
    onChange: (setting: keyof AccessibilityChoices, value: string | number) => void;
    onClose: () => void;
  }> = {},
) {
  const { open = true, choices = SYSTEM, onChange = vi.fn(), onClose = vi.fn() } = props;
  render(
    <AppIntlProvider>
      <AccessibilitySettingsView
        open={open}
        choices={choices}
        onChange={onChange}
        onClose={onClose}
      />
    </AppIntlProvider>,
  );
}

const group = (name: string) => screen.getByRole('group', { name });
const helpOf = (fieldset: HTMLElement) =>
  document.getElementById(fieldset.getAttribute('aria-describedby') ?? '')?.textContent;
const optionsOf = (fieldset: HTMLElement) =>
  within(fieldset)
    .getAllByRole<HTMLInputElement>('radio')
    .map((radio) => radio.labels?.[0]?.textContent);

// G2 § 14 (D-ACCSHEET): the existing sheet, titled «Accesibilidad», with the note under its title
// and one radio group per setting, in the order of the lámina: text size, contrast, motion, theme.
describe('AccessibilitySettingsView', () => {
  it('is the sheet «Accesibilidad», described by its note', () => {
    renderView();
    const sheet = screen.getByRole('dialog', { name: 'Accesibilidad' });

    expect(document.getElementById(sheet.getAttribute('aria-describedby') ?? '')?.textContent).toBe(
      'Los cambios se aplican al momento y se guardan solo en este dispositivo. «Sistema» usa lo que ya tienes elegido en él.',
    );
  });

  it('has the four groups in the order of G2 § 14, and no button to save', () => {
    renderView();
    const sheet = screen.getByRole('dialog', { name: 'Accesibilidad' });

    expect(
      within(sheet)
        .getAllByRole('group')
        .map((each) => each.querySelector('legend')?.textContent),
    ).toEqual(['Tamaño del texto', 'Contraste', 'Movimiento', 'Tema']);
    // Every choice applies at once, so «Cerrar» is the only button.
    expect(
      within(sheet)
        .getAllByRole('button')
        .map((each) => each.textContent),
    ).toEqual(['']);
    expect(within(sheet).getByRole('button', { name: 'Cerrar' })).toBeDefined();
  });

  it('gives each group its options, with «Sistema» or 100 % first, and its help line', () => {
    renderView();

    expect(optionsOf(group('Tamaño del texto'))).toEqual([
      '100 %',
      '125 %',
      '150 %',
      '175 %',
      '200 %',
    ]);
    expect(helpOf(group('Tamaño del texto'))).toBe('100 % es el tamaño que ya usa tu dispositivo.');
    expect(optionsOf(group('Contraste'))).toEqual(['Sistema', 'Normal', 'Más contraste']);
    expect(helpOf(group('Contraste'))).toBe(
      'Con «Más contraste», los textos y los bordes destacan más sobre el fondo.',
    );
    expect(optionsOf(group('Movimiento'))).toEqual(['Sistema', 'Completo', 'Reducido']);
    expect(helpOf(group('Movimiento'))).toBe(
      'Con «Reducido», nada se desliza ni se anima: lo nuevo aparece de golpe o con un fundido breve.',
    );
    expect(optionsOf(group('Tema'))).toEqual(['Sistema', 'Claro', 'Oscuro']);
    expect(group('Tema').hasAttribute('aria-describedby')).toBe(false);
  });

  it('shows the choices that it is handed', () => {
    renderView({ choices: { theme: 'dark', contrast: 'more', motion: 'reduce', textScale: 1.75 } });
    const checked = (name: string) =>
      within(group(name))
        .getAllByRole<HTMLInputElement>('radio')
        .find((radio) => radio.checked)?.labels?.[0]?.textContent;

    expect(checked('Tamaño del texto')).toBe('175 %');
    expect(checked('Contraste')).toBe('Más contraste');
    expect(checked('Movimiento')).toBe('Reducido');
    expect(checked('Tema')).toBe('Oscuro');
  });

  it('tells the page each setting and the value that a person chooses', () => {
    const onChange = vi.fn();
    renderView({ onChange });

    fireEvent.click(within(group('Tamaño del texto')).getByRole('radio', { name: '150 %' }));
    fireEvent.click(within(group('Contraste')).getByRole('radio', { name: 'Más contraste' }));
    fireEvent.click(within(group('Movimiento')).getByRole('radio', { name: 'Reducido' }));
    fireEvent.click(within(group('Tema')).getByRole('radio', { name: 'Oscuro' }));

    expect(onChange.mock.calls).toEqual([
      ['textScale', 1.5],
      ['contrast', 'more'],
      ['motion', 'reduce'],
      ['theme', 'dark'],
    ]);
  });

  it('asks the page to close it with «Cerrar»', () => {
    const onClose = vi.fn();
    renderView({ onClose });

    fireEvent.click(screen.getByRole('button', { name: 'Cerrar' }));
    expect(onClose).toHaveBeenCalledOnce();
  });

  it('is not on the page while it is closed', () => {
    renderView({ open: false });

    expect(screen.queryByRole('dialog')).toBeNull();
  });
});
