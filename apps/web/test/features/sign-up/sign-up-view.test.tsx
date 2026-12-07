import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { SignUpView, type SignUpViewProps } from '../../../src/features/sign-up/sign-up-view';
import styles from '../../../src/features/sign-up/sign-up-view.module.css';
import { AppIntlProvider } from '../../../src/shared/i18n/app-intl-provider';
import { ScreenFocus } from '../../../src/shared/ui/screen/screen-focus';
import { clearPageStyles, stylePage } from '../../shared/ui/page-styles';

/** The rules of the view, without the comments, whose token names would read as classes. */
const CSS = readFileSync(
  join(import.meta.dirname, '../../../src/features/sign-up/sign-up-view.module.css'),
  'utf8',
).replaceAll(/\/\*[\s\S]*?\*\//g, '');

const LEAD =
  'Cocotta está en una prueba cerrada: para crear una cuenta necesitas un código de invitación.';
const CODE_HELP = 'Cada código sirve para una sola cuenta y caduca a los 14 días.';
const EMAIL_HELP = 'Te enviaremos un correo para comprobar que es tuyo.';
const PASSWORD_HELP =
  'Al menos 15 caracteres. Puedes usar una frase con espacios, como tres o cuatro palabras que recuerdes.';
const ALIAS_HELP =
  'Es tu nombre público en Cocotta: de 3 a 24 caracteres, con letras de la a a la z, ñ, números, «_» y «.». Podrás cambiarlo una vez cada 30 días.';

const CODE_USED = 'Error: este código ya se ha usado. Pide otro a quien te invitó.';
const EMAIL_FORMAT = 'Error: escribe el correo completo, con la «@» y el dominio.';
const PASSWORD_SHORT = 'Error: la contraseña necesita al menos 15 caracteres.';
const ALIAS_RESERVED = 'Error: ese alias está reservado y nadie puede usarlo. Elige otro.';

const OFFLINE =
  'Error: sin conexión. Lo que has escrito sigue aquí: vuelve a intentarlo cuando tengas conexión.';
const SERVER = 'Error: algo ha fallado por nuestra parte. Vuelve a intentarlo en un rato.';
const BUSY = 'Error: hay demasiadas altas a la vez. Vuelve a intentarlo en unos segundos.';

/** The zone of the device, as c4 shows it: its IANA identifier and the name that `Intl` gives it. */
const ZONE = { id: 'Europe/Madrid', name: 'hora de Europa central' } as const;
const NOTE =
  'Usaremos la zona horaria de este dispositivo, Europe/Madrid (hora de Europa central), para saber cuándo empieza y termina tu día. Puedes cambiarla en Ajustes.';

function renderView(props: Partial<SignUpViewProps> = {}) {
  render(
    <AppIntlProvider>
      <ScreenFocus>
        <SignUpView sending={false} zone={ZONE} onSubmit={() => undefined} {...props} />
      </ScreenFocus>
    </AppIntlProvider>,
  );
}

function codeField() {
  return screen.getByRole('textbox', { name: 'Código de invitación' });
}

function emailField() {
  return screen.getByRole('textbox', { name: 'Correo electrónico' });
}

/** A password field has no role while it hides what was written, so it is found by its label. */
function passwordField() {
  return screen.getByLabelText('Contraseña', { selector: 'input' });
}

function aliasField() {
  return screen.getByRole('textbox', { name: 'Alias' });
}

function createButton() {
  return screen.getByRole('button', { name: 'Crear la cuenta' });
}

function signInLink() {
  return screen.getByRole('link', { name: '¿Ya tienes cuenta? Inicia sesión' });
}

/** The form of the screen. It has no name, so it is no landmark: `main` already is one. */
function formOfTheScreen() {
  const form = codeField().closest('form');
  if (form === null) throw new Error('The screen has no form');
  return form;
}

/** What describes a control, in the order in which it is read: its help and then its error. */
function describedText(control: HTMLElement): string {
  const ids = (control.getAttribute('aria-describedby') ?? '').split(' ').filter(Boolean);
  return ids.map((id) => document.getElementById(id)?.textContent ?? '').join(' ');
}

/** The message of the form, in the live regions right above «Crear la cuenta». */
function formMessage(): string {
  return createButton().previousElementSibling?.textContent ?? '';
}

// G2 § 15, c4, «Crea tu cuenta»: the code of the invitation, the address, the password and the alias,
// each with its help; the note of the zone of the device; the place of the two slots of Legal; «Crear
// la cuenta» and «¿Ya tienes cuenta? Inicia sesión», on the template of a form page, inside the
// screen's own form (D-FORMPAGE).
describe('SignUpView', () => {
  beforeEach(() => {
    vi.stubGlobal('scrollTo', vi.fn());
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  describe('at rest (c4)', () => {
    it('has «Crea tu cuenta» as the one title of the screen, with its lead', () => {
      renderView();

      expect(screen.getAllByRole('heading', { level: 1 }).map((h) => h.textContent)).toEqual([
        'Crea tu cuenta',
      ]);
      expect(screen.getByText(LEAD)).toBeDefined();
    });

    // G2 § 15, «Campos»: the fields in the order of the screen, each with its label and its help.
    it('asks for the code, the address, the password and the alias, in that order, each with its help', () => {
      renderView();

      const fields = [codeField(), emailField(), passwordField(), aliasField()];
      expect(fields.map((field) => field.getAttribute('name'))).toEqual([
        'code',
        'email',
        'password',
        'alias',
      ]);
      expect(describedText(codeField())).toBe(CODE_HELP);
      expect(describedText(emailField())).toBe(EMAIL_HELP);
      expect(describedText(passwordField())).toBe(PASSWORD_HELP);
      expect(describedText(aliasField())).toBe(ALIAS_HELP);
    });

    it('asks for the code used once, the new password and the alias, as their kinds say', () => {
      renderView();

      expect(codeField().getAttribute('autocomplete')).toBe('off');
      expect(emailField().getAttribute('autocomplete')).toBe('username');
      expect(passwordField().getAttribute('autocomplete')).toBe('new-password');
      expect(aliasField().getAttribute('autocomplete')).toBe('nickname');
      expect(screen.getByRole('button', { name: 'Mostrar la contraseña' })).toBeDefined();
    });

    // D-ALIASLOWER: c4 gives its alias field the lowercase that the account keeps.
    it('shows the alias in lowercase, as the account keeps it', () => {
      renderView();

      fireEvent.change(aliasField(), { target: { value: 'MARTA' } });

      expect(aliasField()).toHaveProperty('value', 'marta');
    });

    // D-FORMPAGE: the browser never shows its own message for an address such as «demo@».
    it('wraps its fields in its own form, which the browser does not check', () => {
      renderView();

      const form = formOfTheScreen();
      expect(form.hasAttribute('novalidate')).toBe(true);
      expect(form.contains(passwordField())).toBe(true);
      expect(form.contains(createButton())).toBe(true);
    });

    it('sends the form with «Crear la cuenta», which is the primary button', () => {
      renderView();

      expect(createButton().getAttribute('type')).toBe('submit');
      expect(createButton().getAttribute('aria-disabled')).toBeNull();
    });

    it('gives the four fields as written when the form is sent, the alias in lowercase', () => {
      const onSubmit = vi.fn();
      renderView({ onSubmit });
      fireEvent.change(codeField(), { target: { value: '0123-4567' } });
      fireEvent.change(emailField(), { target: { value: 'nueva@example.com' } });
      fireEvent.change(passwordField(), { target: { value: ' una frase con espacios ' } });
      fireEvent.change(aliasField(), { target: { value: 'Nueva_Cocinera' } });

      fireEvent.click(createButton());

      expect(onSubmit).toHaveBeenCalledExactlyOnceWith({
        code: '0123-4567',
        email: 'nueva@example.com',
        password: ' una frase con espacios ',
        alias: 'nueva_cocinera',
      });
    });

    it('links to signing in, after the button', () => {
      renderView();

      expect(signInLink().getAttribute('href')).toBe('/sign-in');
      expect(createButton().compareDocumentPosition(signInLink())).toBe(
        Node.DOCUMENT_POSITION_FOLLOWING,
      );
    });

    // G2 § 0.5: the live regions are on the page before their first message.
    it('keeps the live regions of the form on the page, empty', () => {
      renderView();

      expect(screen.getAllByRole('status').length).toBeGreaterThan(0);
      expect(screen.getAllByRole('alert').length).toBeGreaterThan(0);
      expect(formMessage()).toBe('');
    });
  });

  // D-TZ: the zone is not asked; a note says which one `Intl` detected, above the slots of Legal.
  // D-LEGALSLOT and G2-N19: the two slots keep their place, with no text and no control, until
  // Legal gives them.
  describe('the zone of the device and the slots of Legal', () => {
    it('names the zone that it detected, above the slots of Legal and the button', () => {
      renderView();

      const note = screen.getByText(/^Usaremos la zona horaria de este dispositivo,/);
      expect(note.className).toBe(styles.note);
      expect(note.textContent).toBe(NOTE);
      expect(note.compareDocumentPosition(createButton())).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
    });

    it('holds the place of the two slots of Legal, with no text and no control', () => {
      renderView();

      const note = screen.getByText(/^Usaremos la zona horaria de este dispositivo,/);
      const slots = note.nextElementSibling;
      expect(slots?.className).toBe(styles.legal);
      expect(slots?.textContent).toBe('');
      expect(slots?.childElementCount).toBe(0);
      expect(slots?.compareDocumentPosition(createButton())).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
    });

    it('asks for no zone at all', () => {
      renderView();

      expect(screen.queryByRole('combobox')).toBeNull();
    });
  });

  // G2 § 15, «Anatomía»: the errors of the form go above «Crear la cuenta», so that they show
  // without scrolling, and they never mark a field.
  describe('with an error of the form (c5 and c6)', () => {
    it.each([
      ['comun.sin_conexion', OFFLINE],
      ['comun.error_servidor', SERVER],
      ['alta.error.ocupado', BUSY],
    ] as const)('shows %s as an alert above the button', (errorId, text) => {
      renderView({ errorId });

      expect(formMessage()).toBe(text);
      expect(
        createButton().previousElementSibling?.querySelector('[role="alert"]')?.textContent,
      ).toBe(text);
    });

    it('marks no field as wrong', () => {
      renderView({ errorId: 'comun.sin_conexion' });

      for (const field of [codeField(), emailField(), passwordField(), aliasField()]) {
        expect(field.getAttribute('aria-invalid')).toBeNull();
      }
    });
  });

  // G2 § 15, «Anatomía»: the errors of the code, the address, the password and the alias go in the
  // state of their own field, and each one says its rule.
  describe('with the errors of the fields (c5 and c6)', () => {
    it('shows the error of the code of the invitation in its field', () => {
      renderView({ fieldErrors: { code: 'alta.codigo.error.usado' } });

      expect(codeField().getAttribute('aria-invalid')).toBe('true');
      expect(describedText(codeField())).toBe(`${CODE_HELP} ${CODE_USED}`);
      expect(formMessage()).toBe('');
    });

    it('shows the error of the address in its field', () => {
      renderView({ fieldErrors: { email: 'cuenta.correo.error.formato' } });

      expect(emailField().getAttribute('aria-invalid')).toBe('true');
      expect(describedText(emailField())).toBe(`${EMAIL_HELP} ${EMAIL_FORMAT}`);
    });

    it('shows the error of the password in its field', () => {
      renderView({ fieldErrors: { password: 'cuenta.contrasena.error.corta' } });

      expect(passwordField().getAttribute('aria-invalid')).toBe('true');
      expect(describedText(passwordField())).toBe(`${PASSWORD_HELP} ${PASSWORD_SHORT}`);
    });

    it('shows the error of the alias in its field', () => {
      renderView({ fieldErrors: { alias: 'alias.error.reservado' } });

      expect(aliasField().getAttribute('aria-invalid')).toBe('true');
      expect(describedText(aliasField())).toBe(`${ALIAS_HELP} ${ALIAS_RESERVED}`);
    });

    // G2 § 15, c6: an answer may have the errors of two fields at once.
    it('shows the errors of two fields at once', () => {
      renderView({
        fieldErrors: {
          email: 'alta.correo.error.no_disponible',
          code: 'alta.codigo.error.agotado',
        },
      });

      expect(describedText(codeField())).toContain('este código ya no sirve');
      expect(describedText(emailField())).toContain('no podemos crear una cuenta con este correo');
    });

    // G2 § 15, «Accesibilidad»: after an answer with errors, the focus goes to the first field.
    it('gives the focus to the first field with an error, in the order of the screen', () => {
      renderView({
        fieldErrors: { alias: 'alias.error.reservado', password: 'cuenta.contrasena.error.corta' },
      });

      expect(document.activeElement).toBe(passwordField());
    });

    it('leaves the focus alone when no field is wrong', () => {
      renderView();

      expect(document.activeElement).toBe(document.body);
    });
  });

  // c4: «Crear la cuenta» inactive but focusable, and «Info: creando la cuenta…» says what happens.
  describe('while it sends', () => {
    it('says that it is creating the account, politely', () => {
      renderView({ sending: true });

      expect(formMessage()).toBe('Info: creando la cuenta…');
    });

    it('keeps «Crear la cuenta» focusable, and says that it is inactive', () => {
      renderView({ sending: true });

      expect(createButton().getAttribute('aria-disabled')).toBe('true');
      expect(createButton().hasAttribute('disabled')).toBe(false);
      createButton().focus();
      expect(document.activeElement).toBe(createButton());
    });

    // The place of the message is the same one, so an error of the form goes away while it sends.
    it('shows no error of the form while it sends', () => {
      renderView({ sending: true, errorId: 'comun.sin_conexion' });

      expect(formMessage()).toBe('Info: creando la cuenta…');
    });
  });

  // G2 § 15, «Medidas de la página»: the items of a group are `space.stack-lg` apart. The live
  // regions stay on the page while empty, so they go with the button, and only a message adds room.
  describe('around «Crear la cuenta»', () => {
    afterEach(clearPageStyles);

    /** What holds the live regions of the form, right above the button. */
    function messagePlace(): HTMLElement {
      const place = createButton().previousElementSibling;
      if (!(place instanceof HTMLElement)) throw new Error('The form has no live regions');
      return place;
    }

    it('keeps the message and the button as one item of their group', () => {
      renderView();

      expect(messagePlace().parentElement).toBe(createButton().parentElement);
    });

    it('adds no room above the button while there is no message', () => {
      renderView();
      stylePage(CSS, styles, { 'space.stack-lg': '16px' });

      expect(getComputedStyle(messagePlace()).marginBottom).toBe('0px');
    });

    it.each([
      ['an error', { errorId: 'comun.sin_conexion' }],
      ['the message of sending', { sending: true }],
    ] as const)('puts %s space.stack-lg above the button', (_case, props) => {
      renderView(props);
      stylePage(CSS, styles, { 'space.stack-lg': '16px' });

      expect(getComputedStyle(messagePlace()).marginBottom).toBe('16px');
    });
  });
});
