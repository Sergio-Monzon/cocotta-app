import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  NewPasswordView,
  PasswordSavedView,
  type NewPasswordViewProps,
} from '../../../src/features/email-action/new-password-view';
import { AppIntlProvider } from '../../../src/shared/i18n/app-intl-provider';
import { ScreenFocus } from '../../../src/shared/ui/screen/screen-focus';

const HELP =
  'Al menos 15 caracteres. Puedes usar una frase con espacios, como tres o cuatro palabras que recuerdes.';
const SHORT = 'Error: la contraseña necesita al menos 15 caracteres.';
const CONTEXT = 'Error: la contraseña no puede contener «cocotta», tu alias ni tu correo.';

function view(props: Partial<NewPasswordViewProps> = {}) {
  const onSubmit = vi.fn<NewPasswordViewProps['onSubmit']>();
  return {
    element: (
      <AppIntlProvider>
        <ScreenFocus>
          <NewPasswordView sending={false} onSubmit={onSubmit} {...props} />
        </ScreenFocus>
      </AppIntlProvider>
    ),
    onSubmit,
  };
}

function renderView(props: Partial<NewPasswordViewProps> = {}) {
  const { element, onSubmit } = view(props);
  const { rerender } = render(element);
  return {
    onSubmit,
    update: (next: Partial<NewPasswordViewProps>) => {
      rerender(view({ ...props, ...next }).element);
    },
  };
}

/** A password field has no role while it hides what was written, so it is found by its label. */
function passwordField() {
  return screen.getByLabelText('Contraseña nueva', { selector: 'input' });
}

function saveButton() {
  return screen.getByRole('button', { name: 'Guardar la contraseña' });
}

/** What describes the field, in order: its help and then its error, if it has one. */
function descriptionOf(field: HTMLElement): (string | undefined)[] {
  return (field.getAttribute('aria-describedby') ?? '')
    .split(' ')
    .map((id) => document.getElementById(id)?.textContent);
}

// G2 § 15, c9: «Elige una contraseña nueva», the new password with its help and its eye, and
// «Guardar la contraseña», on the template of a form page, inside the screen's own form.
describe('NewPasswordView', () => {
  beforeEach(() => {
    vi.stubGlobal('scrollTo', vi.fn());
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('has «Elige una contraseña nueva» as the one title of the screen', () => {
    renderView();

    expect(screen.getAllByRole('heading', { level: 1 }).map((h) => h.textContent)).toEqual([
      'Elige una contraseña nueva',
    ]);
  });

  // WCAG 1.3.5: a new password, so that the password manager can offer one and keep it.
  it('asks for a new password, described by its help, with the eye, up to the limit of the policy', () => {
    renderView();

    expect(passwordField().getAttribute('type')).toBe('password');
    expect(passwordField().getAttribute('autocomplete')).toBe('new-password');
    expect(passwordField().getAttribute('name')).toBe('password');
    expect(passwordField().getAttribute('maxlength')).toBe('4096');
    expect(descriptionOf(passwordField())).toEqual([HELP]);
    expect(screen.getByRole('button', { name: 'Mostrar la contraseña' })).toBeDefined();
    expect(passwordField().closest('form')?.hasAttribute('novalidate')).toBe(true);
  });

  it('sends the form with «Guardar la contraseña», the primary button, and nothing in the regions', () => {
    renderView();

    expect(saveButton().getAttribute('type')).toBe('submit');
    expect(
      [...screen.getAllByRole('status'), ...screen.getAllByRole('alert')]
        .map((region) => region.textContent)
        .join(''),
    ).toBe('');
  });

  it('hands what was written to the screen when the form is sent', () => {
    const { onSubmit } = renderView();
    fireEvent.change(passwordField(), { target: { value: 'tomate azul lunes cuchara' } });

    fireEvent.click(saveButton());

    expect(onSubmit).toHaveBeenCalledExactlyOnceWith('tomate azul lunes cuchara');
  });

  // G2 § 15, «Anatomía» and «Accesibilidad»: the error of the field goes in it, after its help, and
  // the focus goes to it, at each answer.
  it.each([
    ['cuenta.contrasena.error.corta', SHORT],
    ['cuenta.contrasena.error.contexto', CONTEXT],
  ] as const)('puts %s in the field, after its help, with the focus', (id, text) => {
    const { update } = renderView({ fieldError: { id } });
    expect(passwordField().getAttribute('aria-invalid')).toBe('true');
    expect(descriptionOf(passwordField())).toEqual([HELP, text]);
    expect(document.activeElement).toBe(passwordField());
    saveButton().focus();

    update({ fieldError: { id } });

    expect(document.activeElement).toBe(passwordField());
  });

  it.each([
    [
      'comun.sin_conexion',
      'Error: sin conexión. Lo que has escrito sigue aquí: vuelve a intentarlo cuando tengas conexión.',
    ],
    [
      'comun.error_servidor',
      'Error: algo ha fallado por nuestra parte. Vuelve a intentarlo en un rato.',
    ],
  ] as const)('shows %s as an alert above the button, with no field marked', (errorId, text) => {
    renderView({ errorId });

    const alert = screen.getAllByRole('alert').find((region) => region.textContent !== '');
    expect(alert?.textContent).toBe(text);
    expect(alert?.compareDocumentPosition(saveButton())).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
    expect(passwordField().getAttribute('aria-invalid')).toBeNull();
  });

  // G2 has no «Info:» for c9 while it saves: the button only goes inactive, and keeps the focus.
  it('keeps «Guardar la contraseña» focusable but inactive while it saves', () => {
    renderView({ sending: true });

    expect(saveButton().getAttribute('aria-disabled')).toBe('true');
    saveButton().focus();
    expect(document.activeElement).toBe(saveButton());
  });
});

// G2 § 15, c9 and «El recorrido»: «Hecho:», and then c1, to sign in with the new password.
describe('PasswordSavedView', () => {
  beforeEach(() => {
    vi.stubGlobal('scrollTo', vi.fn());
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('says that the password is new, and leads to signing in with it', () => {
    render(
      <AppIntlProvider>
        <ScreenFocus>
          <PasswordSavedView />
        </ScreenFocus>
      </AppIntlProvider>,
    );

    expect(screen.getAllByRole('heading', { level: 1 }).map((h) => h.textContent)).toEqual([
      'Elige una contraseña nueva',
    ]);
    expect(
      screen
        .getAllByRole('status')
        .map((region) => region.textContent)
        .join(''),
    ).toBe('Hecho: ya tienes una contraseña nueva. Inicia sesión con ella.');
    const signIn = screen.getByRole('link', { name: 'Iniciar sesión' });
    expect(signIn.getAttribute('href')).toBe('/sign-in');
    expect(screen.queryByLabelText('Contraseña nueva')).toBeNull();
  });
});
