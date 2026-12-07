import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { SignInView, type SignInViewProps } from '../../../src/features/sign-in/sign-in-view';
import styles from '../../../src/features/sign-in/sign-in-view.module.css';
import { AppIntlProvider } from '../../../src/shared/i18n/app-intl-provider';
import { ScreenFocus } from '../../../src/shared/ui/screen/screen-focus';
import { clearPageStyles, stylePage } from '../../shared/ui/page-styles';

/** The rules of the view, without the comments, whose token names would read as classes. */
const CSS = readFileSync(
  join(import.meta.dirname, '../../../src/features/sign-in/sign-in-view.module.css'),
  'utf8',
).replaceAll(/\/\*[\s\S]*?\*\//g, '');

const NEUTRAL =
  'Error: el correo o la contraseña no son correctos. Si no recuerdas la contraseña, puedes restablecerla.';
const THROTTLED =
  'Error: hemos parado los intentos durante un rato. Vuelve a probar más tarde o restablece la contraseña.';
const OFFLINE =
  'Error: sin conexión. Lo que has escrito sigue aquí: vuelve a intentarlo cuando tengas conexión.';
const SERVER = 'Error: algo ha fallado por nuestra parte. Vuelve a intentarlo en un rato.';

function renderView(props: Partial<SignInViewProps> = {}) {
  const onSubmit = vi.fn<SignInViewProps['onSubmit']>();
  const onForgotPassword = vi.fn<SignInViewProps['onForgotPassword']>();
  render(
    <AppIntlProvider>
      <ScreenFocus>
        <SignInView
          sending={false}
          onSubmit={onSubmit}
          onForgotPassword={onForgotPassword}
          {...props}
        />
      </ScreenFocus>
    </AppIntlProvider>,
  );
  return { onSubmit, onForgotPassword };
}

function emailField() {
  return screen.getByRole('textbox', { name: 'Correo electrónico' });
}

/** A password field has no role while it hides what was written, so it is found by its label. */
function passwordField() {
  return screen.getByLabelText('Contraseña', { selector: 'input' });
}

function signInButton() {
  return screen.getByRole('button', { name: 'Iniciar sesión' });
}

/** The form of the screen. It has no name, so it is no landmark: `main` already is one. */
function formOfTheScreen() {
  const form = emailField().closest('form');
  if (form === null) throw new Error('The screen has no form');
  return form;
}

/** The text of the message of the form, in whichever of its two live regions it is. */
function messageOfTheForm(): string {
  const regions = [...screen.getAllByRole('status'), ...screen.getAllByRole('alert')];
  return regions.map((region) => region.textContent).join('');
}

// G2 § 15, c1 to c3: the email, the password with its eye, «Iniciar sesión» and the two links, on
// the template of a form page, inside the screen's own form (D-FORMPAGE).
describe('SignInView', () => {
  beforeEach(() => {
    vi.stubGlobal('scrollTo', vi.fn());
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  describe('at rest (c1)', () => {
    it('has its title, «Iniciar sesión», as the one title of the screen', () => {
      renderView();

      expect(screen.getAllByRole('heading', { level: 1 }).map((h) => h.textContent)).toEqual([
        'Iniciar sesión',
      ]);
    });

    it('asks for the email as the name of the account, and for the current password', () => {
      renderView();

      expect(emailField().getAttribute('type')).toBe('email');
      expect(emailField().getAttribute('autocomplete')).toBe('username');
      expect(emailField().getAttribute('name')).toBe('email');
      expect(passwordField().getAttribute('type')).toBe('password');
      expect(passwordField().getAttribute('autocomplete')).toBe('current-password');
      expect(passwordField().getAttribute('name')).toBe('password');
      expect(screen.getByRole('button', { name: 'Mostrar la contraseña' })).toBeDefined();
    });

    // D-FORMPAGE: the browser never shows its own message for an email such as «demo@».
    it('wraps its fields in its own form, which the browser does not check', () => {
      renderView();

      const form = formOfTheScreen();
      expect(form.hasAttribute('novalidate')).toBe(true);
      expect(form.contains(passwordField())).toBe(true);
      expect(form.contains(signInButton())).toBe(true);
    });

    it('sends the form with «Iniciar sesión», which is the primary button', () => {
      renderView();

      expect(signInButton().getAttribute('type')).toBe('submit');
      expect(signInButton().getAttribute('aria-disabled')).toBeNull();
    });

    it('links to restoring the password and to creating an account, after the button', () => {
      renderView();

      const forgot = screen.getByRole('link', { name: '¿Olvidaste tu contraseña?' });
      const signUp = screen.getByRole('link', { name: '¿Tienes una invitación? Crea tu cuenta' });
      expect(forgot.getAttribute('href')).toBe('/reset-password');
      expect(signUp.getAttribute('href')).toBe('/sign-up');
      expect(signInButton().compareDocumentPosition(forgot)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
      expect(forgot.compareDocumentPosition(signUp)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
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
      fireEvent.change(passwordField(), { target: { value: 'tomate azul lunes cuchara' } });

      fireEvent.click(signInButton());

      expect(onSubmit).toHaveBeenCalledExactlyOnceWith({
        email: 'demo@example.com',
        password: 'tomate azul lunes cuchara',
      });
    });
  });

  // D-SIGNUPAFTER201 (WCAG 3.3.7): c1 starts with the email of an account that c4 created and could
  // not sign in, so that the person does not write it again.
  describe('with an email to start with', () => {
    it('starts the email field with it, and leaves the password empty', () => {
      renderView({ email: 'nueva@example.com' });

      expect((emailField() as HTMLInputElement).value).toBe('nueva@example.com');
      expect((passwordField() as HTMLInputElement).value).toBe('');
    });

    it('starts the email field empty without one', () => {
      renderView();

      expect((emailField() as HTMLInputElement).value).toBe('');
    });
  });

  // G2 § 15, «Accesibilidad» (WCAG 3.3.7): «¿Olvidaste tu contraseña?» takes to c8 the email
  // written here, so that c8 does not ask for it again. The screen carries it; the view hands it on.
  describe('with «¿Olvidaste tu contraseña?»', () => {
    function forgotLink() {
      return screen.getByRole('link', { name: '¿Olvidaste tu contraseña?' });
    }

    it('hands the screen the email written, and leaves the way there to it', () => {
      const { onForgotPassword, onSubmit } = renderView();
      fireEvent.change(emailField(), { target: { value: 'demo@example.com' } });
      fireEvent.change(passwordField(), { target: { value: 'tomate azul lunes cuchara' } });

      const followed = fireEvent.click(forgotLink());

      expect(onForgotPassword).toHaveBeenCalledExactlyOnceWith('demo@example.com');
      expect(followed).toBe(false);
      expect(onSubmit).not.toHaveBeenCalled();
    });

    it('hands it on empty when nothing was written', () => {
      const { onForgotPassword } = renderView();

      fireEvent.click(forgotLink());

      expect(onForgotPassword).toHaveBeenCalledExactlyOnceWith('');
    });

    // A click with a modifier key or another button is the browser's, as for any link: a new tab
    // cannot receive the state of this one, so c8 opens there empty.
    it.each([
      { ctrlKey: true },
      { metaKey: true },
      { shiftKey: true },
      { altKey: true },
      { button: 1 },
    ])('leaves a click with %o to the browser', (click) => {
      const { onForgotPassword } = renderView();
      fireEvent.change(emailField(), { target: { value: 'demo@example.com' } });

      fireEvent.click(forgotLink(), click);

      expect(onForgotPassword).not.toHaveBeenCalled();
    });

    it('leaves every other click on the form alone', () => {
      const { onForgotPassword } = renderView();

      fireEvent.click(emailField());
      fireEvent.click(screen.getByRole('button', { name: 'Mostrar la contraseña' }));

      expect(onForgotPassword).not.toHaveBeenCalled();
    });
  });

  // c2: the errors of the form go above «Iniciar sesión», with «¿Olvidaste tu contraseña?» in sight,
  // and never in a field, because they never say which one was wrong (AUTH-2).
  describe('with an error (c2 and c3)', () => {
    it.each([
      ['sesion.iniciar.error', NEUTRAL],
      ['sesion.iniciar.bloqueo', THROTTLED],
      ['comun.sin_conexion', OFFLINE],
      ['comun.error_servidor', SERVER],
    ] as const)('shows %s as an alert above the button', (errorId, text) => {
      renderView({ errorId });

      const alert = screen.getAllByRole('alert').find((region) => region.textContent !== '');
      expect(alert?.textContent).toBe(text);
      expect(alert?.compareDocumentPosition(signInButton())).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
    });

    it('marks no field as wrong', () => {
      renderView({ errorId: 'sesion.iniciar.error' });

      expect(emailField().getAttribute('aria-invalid')).toBeNull();
      expect(passwordField().getAttribute('aria-invalid')).toBeNull();
    });
  });

  // G2 § 15, «Medidas de la página»: the items of a group are `space.stack-lg` apart. The live
  // regions stay on the page while empty, so they go with the button, and only a message adds room.
  describe('around «Iniciar sesión»', () => {
    afterEach(clearPageStyles);

    /** What holds the live regions of the form, right above the button, after those of the fields. */
    function messagePlace(): HTMLElement {
      const place = screen.getAllByRole('status').at(-1)?.parentElement?.parentElement;
      if (!place) throw new Error('The form has no live regions');
      return place;
    }

    it('keeps the message and the button as one item of their group', () => {
      renderView();

      expect(messagePlace().parentElement).toBe(signInButton().parentElement);
      expect(messagePlace().nextElementSibling).toBe(signInButton());
    });

    it('adds no room above the button while there is no message', () => {
      renderView();
      stylePage(CSS, styles, { 'space.stack-lg': '16px' });

      expect(getComputedStyle(messagePlace()).marginBottom).toBe('0px');
    });

    it.each([
      ['an error', { errorId: 'sesion.iniciar.error' }],
      ['the message of sending', { sending: true }],
    ] as const)('puts %s space.stack-lg above the button', (_case, props) => {
      renderView(props);
      stylePage(CSS, styles, { 'space.stack-lg': '16px' });

      expect(getComputedStyle(messagePlace()).marginBottom).toBe('16px');
    });
  });

  // c3: «Iniciar sesión» inactive but focusable, and «Info: iniciando sesión…» says what happens.
  describe('while it sends (c3)', () => {
    it('says that it is signing in, politely', () => {
      renderView({ sending: true });

      const status = screen.getAllByRole('status').find((region) => region.textContent !== '');
      expect(status?.textContent).toBe('Info: iniciando sesión…');
    });

    it('keeps «Iniciar sesión» focusable, and says that it is inactive', () => {
      renderView({ sending: true });

      expect(signInButton().getAttribute('aria-disabled')).toBe('true');
      expect(signInButton().hasAttribute('disabled')).toBe(false);
      signInButton().focus();
      expect(document.activeElement).toBe(signInButton());
    });
  });
});
