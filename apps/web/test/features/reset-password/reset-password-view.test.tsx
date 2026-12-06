import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  ResetPasswordView,
  type ResetPasswordViewProps,
} from '../../../src/features/reset-password/reset-password-view';
import styles from '../../../src/features/reset-password/reset-password-view.module.css';
import { AppIntlProvider } from '../../../src/shared/i18n/app-intl-provider';
import { ScreenFocus } from '../../../src/shared/ui/screen/screen-focus';
import { clearPageStyles, stylePage } from '../../shared/ui/page-styles';

/** The rules of the view, without the comments, whose token names would read as classes. */
const CSS = readFileSync(
  join(import.meta.dirname, '../../../src/features/reset-password/reset-password-view.module.css'),
  'utf8',
).replaceAll(/\/\*[\s\S]*?\*\//g, '');

const SENT =
  'Info: si hay una cuenta con ese correo, te llegará un enlace en unos minutos. Si no lo ves, mira en el correo no deseado.';
const FORMAT = 'Error: escribe el correo completo, con la «@» y el dominio.';
const OFFLINE =
  'Error: sin conexión. Lo que has escrito sigue aquí: vuelve a intentarlo cuando tengas conexión.';
const SERVER = 'Error: algo ha fallado por nuestra parte. Vuelve a intentarlo en un rato.';

function view(props: Partial<ResetPasswordViewProps> = {}) {
  const onSubmit = vi.fn<ResetPasswordViewProps['onSubmit']>();
  const all: ResetPasswordViewProps = { sending: false, sent: false, onSubmit, ...props };
  return {
    element: (
      <AppIntlProvider>
        <ScreenFocus>
          <ResetPasswordView {...all} />
        </ScreenFocus>
      </AppIntlProvider>
    ),
    onSubmit,
  };
}

function renderView(props: Partial<ResetPasswordViewProps> = {}) {
  const { element, onSubmit } = view(props);
  const { rerender } = render(element);
  return {
    onSubmit,
    update: (next: Partial<ResetPasswordViewProps>) => {
      rerender(view({ ...props, ...next }).element);
    },
  };
}

function emailField() {
  return screen.getByRole('textbox', { name: 'Correo electrónico' });
}

function sendButton() {
  return screen.getByRole('button', { name: 'Enviar el enlace' });
}

/** The text of the message of the form, in whichever of its two live regions it is. */
function messageOfTheForm(): string {
  const regions = [...screen.getAllByRole('status'), ...screen.getAllByRole('alert')];
  return regions.map((region) => region.textContent).join('');
}

// G2 § 15, c8: the title, its lead, the email, «Enviar el enlace» and «Volver a iniciar sesión», on
// the template of a form page, inside the screen's own form (D-FORMPAGE).
describe('ResetPasswordView', () => {
  beforeEach(() => {
    vi.stubGlobal('scrollTo', vi.fn());
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  describe('at rest', () => {
    it('has its title as the one title of the screen, with its lead', () => {
      renderView();

      expect(screen.getAllByRole('heading', { level: 1 }).map((h) => h.textContent)).toEqual([
        'Restablecer la contraseña',
      ]);
      expect(
        screen.getByText(
          'Escribe el correo de tu cuenta y te enviaremos un enlace para elegir una contraseña nueva.',
        ),
      ).toBeDefined();
    });

    it('asks for the email of the account, in a form that the browser does not check', () => {
      renderView();

      expect(emailField().getAttribute('type')).toBe('email');
      expect(emailField().getAttribute('autocomplete')).toBe('username');
      expect(emailField().getAttribute('name')).toBe('email');
      expect(emailField().closest('form')?.hasAttribute('novalidate')).toBe(true);
      expect(sendButton().getAttribute('type')).toBe('submit');
    });

    it('starts empty, or with the email that it is given (WCAG 3.3.7)', () => {
      renderView({ email: 'demo@example.com' });

      expect(emailField()).toHaveProperty('value', 'demo@example.com');
    });

    it('links back to signing in, after the button', () => {
      renderView();

      const back = screen.getByRole('link', { name: 'Volver a iniciar sesión' });
      expect(back.getAttribute('href')).toBe('/sign-in');
      expect(sendButton().compareDocumentPosition(back)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
    });

    // G2 § 0.5: the live regions are on the page before their first message.
    it('keeps the live regions of the form on the page, empty', () => {
      renderView();

      expect(screen.getAllByRole('status').length).toBeGreaterThan(0);
      expect(screen.getAllByRole('alert').length).toBeGreaterThan(0);
      expect(messageOfTheForm()).toBe('');
    });

    it('hands what was written to the screen when the form is sent', () => {
      const { onSubmit } = renderView();
      fireEvent.change(emailField(), { target: { value: 'demo@example.com' } });

      fireEvent.click(sendButton());

      expect(onSubmit).toHaveBeenCalledExactlyOnceWith('demo@example.com');
    });
  });

  // AUTH-2: the same «Info:» for any address that is well formed.
  it('says, politely, that a link is on its way if the address has an account', () => {
    renderView({ sent: true });

    const status = screen.getAllByRole('status').find((region) => region.textContent !== '');
    expect(status?.textContent).toBe(SENT);
    expect(status?.compareDocumentPosition(sendButton())).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
  });

  it.each([
    ['comun.sin_conexion', OFFLINE],
    ['comun.error_servidor', SERVER],
  ] as const)('shows %s as an alert above the button, with no field marked', (errorId, text) => {
    renderView({ errorId });

    const alert = screen.getAllByRole('alert').find((region) => region.textContent !== '');
    expect(alert?.textContent).toBe(text);
    expect(alert?.compareDocumentPosition(sendButton())).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
    expect(emailField().getAttribute('aria-invalid')).toBeNull();
  });

  // G2 § 15, «Accesibilidad»: the error of a field goes in it, and the focus goes to it.
  describe('with an address that has no shape of an email', () => {
    it('marks the field, which the error describes', () => {
      renderView({ fieldError: { id: 'cuenta.correo.error.formato' } });

      expect(emailField().getAttribute('aria-invalid')).toBe('true');
      const described = (emailField().getAttribute('aria-describedby') ?? '')
        .split(' ')
        .map((id) => document.getElementById(id)?.textContent);
      expect(described).toEqual([FORMAT]);
    });

    it('gives the field the focus, at each answer with the error', () => {
      const { update } = renderView({ fieldError: { id: 'cuenta.correo.error.formato' } });
      expect(document.activeElement).toBe(emailField());
      sendButton().focus();

      update({ fieldError: { id: 'cuenta.correo.error.formato' } });

      expect(document.activeElement).toBe(emailField());
    });
  });

  // G2 has no «Info:» for c8 while it sends: the button only goes inactive, and keeps the focus.
  it('keeps «Enviar el enlace» focusable but inactive while it sends, with no message', () => {
    renderView({ sending: true });

    expect(sendButton().getAttribute('aria-disabled')).toBe('true');
    sendButton().focus();
    expect(document.activeElement).toBe(sendButton());
    expect(messageOfTheForm()).toBe('');
  });

  // G2 § 15, «Medidas de la página»: as on c1, the live regions go with the button, and only a
  // message adds room above it.
  describe('around «Enviar el enlace»', () => {
    afterEach(clearPageStyles);

    function messagePlace(): HTMLElement {
      const place = screen.getAllByRole('status').at(-1)?.parentElement?.parentElement;
      if (!place) throw new Error('The form has no live regions');
      return place;
    }

    it('keeps the message and the button as one item of their group', () => {
      renderView();

      expect(messagePlace().nextElementSibling).toBe(sendButton());
    });

    it.each([
      ['no message', {}, '0px'],
      ['the confirmation', { sent: true }, '16px'],
    ] as const)(
      'puts space.stack-lg above the button only with a message (%s)',
      (_case, props, margin) => {
        renderView(props);
        stylePage(CSS, styles, { 'space.stack-lg': '16px' });

        expect(getComputedStyle(messagePlace()).marginBottom).toBe(margin);
      },
    );
  });
});
