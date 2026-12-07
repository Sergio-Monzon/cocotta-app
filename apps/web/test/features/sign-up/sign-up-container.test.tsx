import { render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { SignUpContainer } from '../../../src/features/sign-up/sign-up-container';
import { AppIntlProvider } from '../../../src/shared/i18n/app-intl-provider';
import { ScreenFocus } from '../../../src/shared/ui/screen/screen-focus';

function renderContainer() {
  render(
    <AppIntlProvider>
      <ScreenFocus>
        <SignUpContainer />
      </ScreenFocus>
    </AppIntlProvider>,
  );
}

// D-TZ: the zone is detected with `Intl` and never asked. The screen reads it while it mounts and
// leaves everything on screen to the view (ADR-0004).
describe('SignUpContainer', () => {
  beforeEach(() => {
    vi.stubGlobal('scrollTo', vi.fn());
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('takes the zone of this device to the note, with its identifier and the name of Intl', () => {
    renderContainer();

    const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    const note = screen.getByText(/^Usaremos la zona horaria de este dispositivo,/);
    expect(note.textContent).toContain(`${zone} (`);
    expect(note.textContent).toMatch(
      / \([^)]+\), para saber cuándo empieza y termina tu día\. Puedes cambiarla en Ajustes\.$/,
    );
  });

  it('asks for no zone, and shows the screen at rest', () => {
    renderContainer();

    expect(screen.queryByRole('combobox')).toBeNull();
    expect(
      screen.getByRole('button', { name: 'Crear la cuenta' }).getAttribute('aria-disabled'),
    ).toBeNull();
    expect(screen.getAllByRole('alert').every((region) => region.textContent === '')).toBe(true);
  });
});
