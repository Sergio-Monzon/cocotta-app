import { render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { FormattedMessage } from 'react-intl';
import { describe, expect, it } from 'vitest';

import { CodedError } from '../../../../../src/shared/errors/coded-error';
import { CODES } from '../../../../../src/shared/errors/codes';
import { AppIntlProvider } from '../../../../../src/shared/i18n/app-intl-provider';
import { Status, type StatusTone } from '../../../../../src/shared/ui/molecules/status/status';

function renderStatus(tone: StatusTone, message: ReactNode, id?: string) {
  return render(
    <AppIntlProvider>
      <Status tone={tone} id={id}>
        {message}
      </Status>
    </AppIntlProvider>,
  );
}

const RECEIVED = <FormattedMessage id="moderacion.reporte.recibido" />;

// G1 § 3.4 and G2 § 0.4: a state always has its pale fill, its border, an icon with a shape of its
// own and a written prefix, so that the color is never alone. The prefix is the component's, not
// the message's (header of G2's catalog).
describe('Status', () => {
  it.each([
    ['info', 'Info:'],
    ['success', 'Hecho:'],
    ['warning', 'Aviso:'],
    ['error', 'Error:'],
  ] as const)('writes the prefix of %s, set apart, before the message', (tone, prefix) => {
    const { container } = renderStatus(tone, RECEIVED);

    expect(container.querySelector('strong')?.textContent).toBe(prefix);
    expect(container.textContent).toBe(
      `${prefix} hemos recibido tu reporte. Te avisaremos cuando lo revisemos.`,
    );
  });

  it('draws an icon with a shape of its own for each state, which the prefix already names', () => {
    const drawings = (['info', 'success', 'warning', 'error'] as const).map((tone) => {
      const { container, unmount } = renderStatus(tone, RECEIVED);
      const svg = container.querySelector('svg');
      expect(svg?.getAttribute('aria-hidden'), tone).toBe('true');
      const drawing = svg?.innerHTML;
      unmount();
      return drawing;
    });

    expect(new Set(drawings).size).toBe(4);
  });

  // G2 § 0.5: the report received and every «Info:» are polite; an error interrupts.
  it.each(['info', 'success', 'warning'] as const)('says %s in a polite live region', (tone) => {
    renderStatus(tone, RECEIVED);

    expect(screen.getByRole('status').textContent).toContain('hemos recibido tu reporte');
    expect(screen.getByRole('alert').textContent).toBe('');
  });

  it('says an error in a live region that interrupts', () => {
    renderStatus('error', <FormattedMessage id="onboarding.error" />);

    expect(screen.getByRole('alert').textContent).toBe('Error: elige una opción para continuar.');
    expect(screen.getByRole('status').textContent).toBe('');
  });

  it('keeps its live regions on the page with nothing to say, and shows nothing', () => {
    const { container } = renderStatus('error', false);

    expect(screen.getByRole('status').textContent).toBe('');
    expect(screen.getByRole('alert').textContent).toBe('');
    expect(container.querySelector('svg')).toBeNull();
  });

  // G2 § 0.5: the node of the live region is on the page before its text changes, so a screen reader
  // announces the change. Also when an error follows a polite message in the same place.
  it('puts a message that arrives later in a live region that was already on the page', () => {
    const { rerender } = renderStatus('info', <FormattedMessage id="api.estado.cargando" />);
    const alert = screen.getByRole('alert');

    rerender(
      <AppIntlProvider>
        <Status tone="error">
          <FormattedMessage id="onboarding.error" />
        </Status>
      </AppIntlProvider>,
    );

    expect(screen.getByRole('alert')).toBe(alert);
    expect(alert.textContent).toBe('Error: elige una opción para continuar.');
    expect(screen.getByRole('status').textContent).toBe('');
  });

  // A tone can arrive untyped, from a story control or from data. It must fail with a code that
  // says what went wrong, not with a destructuring error from inside the component.
  it('fails with a coded error for a tone that it does not know', () => {
    const unknown = 'no-such-tone' as StatusTone;

    expect(() => renderStatus(unknown, RECEIVED)).toThrow(CodedError);
    expect(() => renderStatus(unknown, RECEIVED)).toThrow(CODES.STATUS_TONE_UNKNOWN);
  });

  // One that another place of the page has just said would be heard twice.
  it('shows a quiet message outside the live regions, and announces it once it is not', () => {
    const status = (quiet: boolean) => (
      <AppIntlProvider>
        <Status tone="error" quiet={quiet}>
          <FormattedMessage id="onboarding.error" />
        </Status>
      </AppIntlProvider>
    );
    const { rerender } = render(status(true));
    expect(screen.getByText(/elige una opción para continuar/)).toBeDefined();
    expect(screen.getByRole('alert').textContent).toBe('');
    expect(screen.getByRole('status').textContent).toBe('');

    rerender(status(false));

    expect(screen.getByRole('alert').textContent).toBe('Error: elige una opción para continuar.');
  });

  it('gives its message the id that a button points to', () => {
    const { container } = renderStatus('error', <FormattedMessage id="onboarding.error" />, 'why');

    expect(container.querySelector('#why')?.textContent).toBe(
      'Error: elige una opción para continuar.',
    );
  });
});
