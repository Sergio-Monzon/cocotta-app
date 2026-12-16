import { afterEach, describe, expect, it, vi } from 'vitest';

import { createAccount, type SignUpForm } from '../../../src/features/sign-up/sign-up';
import { createApiClient } from '../../../src/shared/api/client';
import { CodedError } from '../../../src/shared/errors/coded-error';
import { CODES } from '../../../src/shared/errors/codes';
import type { ReportHandledError } from '../../../src/shared/observability/report-errors';
import { createSession } from '../../../src/shared/session/session';
import { fakeIdentity, fakeUser, settle } from '../../shared/session/fake-identity';

const API = 'http://api.test';
const ZONE = 'Europe/Madrid';
/** A password that nothing but the request and the SDK may ever hold (D-SIGNUPPASS). */
const PASSWORD = 'sentinela tomate azul lunes';
const FORM: SignUpForm = {
  code: '0123-4567-89ab-cdef-ghjk-mnpq',
  email: 'nueva@example.com',
  password: PASSWORD,
  alias: 'nueva_cocinera',
};

/** The API: each request gets this answer, or the failure of the network. */
function api(answer: () => Promise<Response>) {
  const fetch = vi.fn<(request: Request) => Promise<Response>>(answer);
  vi.stubGlobal('fetch', fetch);
  return fetch;
}

const answers = {
  created: () =>
    Promise.resolve(Response.json({ alias: 'nueva_cocinera', timeZone: ZONE }, { status: 201 })),
  error: (status: number, code: string) => () =>
    Promise.resolve(Response.json({ statusCode: status, code }, { status })),
  nest500: () =>
    Promise.resolve(Response.json({ statusCode: 500, message: 'Internal' }, { status: 500 })),
  notJson: () => Promise.resolve(new Response('<html></html>', { status: 201 })),
  offline: () => Promise.reject(new TypeError('Failed to fetch')),
};

/** The page as c4 finds it: a session that follows the SDK, signed out. */
async function signedOutPage(answer: () => Promise<Response> = answers.created) {
  const fetch = api(answer);
  const identity = fakeIdentity();
  identity.auth.signIn.mockImplementation(() =>
    Promise.resolve(fakeUser({ emailVerified: false })),
  );
  const reportError = vi.fn<ReportHandledError>();
  const session = createSession(() => Promise.resolve(identity.auth), reportError);
  session.follow();
  await settle();
  identity.emit(null);
  const client = createApiClient(API, session);
  return { fetch, identity, session, client, reportError };
}

/** The requests that the API got, as method and path, in order. */
function asked(fetch: ReturnType<typeof api>): string[] {
  return fetch.mock.calls.map(([request]) => `${request.method} ${new URL(request.url).pathname}`);
}

/** Everything that the page reported, as text. */
function reported(reportError: ReturnType<typeof vi.fn<ReportHandledError>>): string {
  return reportError.mock.calls
    .map(([error]) => JSON.stringify(error, Object.getOwnPropertyNames(error)))
    .join('\n');
}

// G2 § 15, c4 to c6, and «El recorrido»: c4 → the API creates the account (ADR-0011) → the web signs
// in with that email and that password and asks Identity Platform for the verification email → c7.
describe('createAccount', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  describe('when the account is created', () => {
    it('sends the four fields as written and the zone of the device, and nothing else', async () => {
      const page = await signedOutPage();

      await createAccount(page, FORM, ZONE);

      expect(asked(page.fetch)).toEqual(['POST /accounts']);
      const request = page.fetch.mock.calls[0]?.[0];
      expect(await request?.json()).toEqual({
        invitationCode: FORM.code,
        email: FORM.email,
        password: PASSWORD,
        alias: FORM.alias,
        timeZone: ZONE,
      });
      expect(request?.headers.get('authorization')).toBeNull();
    });

    it('signs in with what was written, then asks for the first verification email', async () => {
      const page = await signedOutPage();

      const outcome = await createAccount(page, FORM, ZONE);

      expect(outcome).toEqual({ kind: 'created' });
      expect(page.identity.auth.signIn).toHaveBeenCalledExactlyOnceWith(FORM.email, PASSWORD);
      expect(page.identity.auth.sendEmailVerification).toHaveBeenCalledOnce();
      expect(page.identity.auth.signIn.mock.invocationCallOrder[0]).toBeLessThan(
        page.identity.auth.sendEmailVerification.mock.invocationCallOrder[0] ?? 0,
      );
      expect(page.session.state()).toEqual({
        status: 'signed-in',
        emailVerified: false,
        expired: false,
      });
      expect(page.reportError).not.toHaveBeenCalled();
    });

    // D-ACCSYNC: a new account adopts the choices of ACC-1 of the device at its first sign-in.
    it('hands the new account, signed in, to the sync of ACC-1, as one without choices', async () => {
      const page = await signedOutPage();
      const states: unknown[] = [];
      const accessibility = {
        signedIn: vi.fn(() => {
          states.push(page.session.state());
        }),
      };

      await createAccount({ ...page, accessibility }, FORM, ZONE);

      expect(accessibility.signedIn).toHaveBeenCalledExactlyOnceWith(null);
      expect(states).toEqual([{ status: 'signed-in', emailVerified: false, expired: false }]);
      expect(asked(page.fetch)).toEqual(['POST /accounts']);
    });
  });

  // ADR-0011, «La contraseña»: the web checks the rules of the domain before sending, to give each
  // error in its field (G2 § 15, c5 and c6). The API checks them again: the web is no barrier.
  describe('before sending', () => {
    it('gives the error of each field that breaks its rule, and sends nothing', async () => {
      const page = await signedOutPage();

      const outcome = await createAccount(
        page,
        { code: 'ABC', email: 'demo@', password: 'corta', alias: 'a' },
        ZONE,
      );

      expect(outcome).toEqual({
        kind: 'field-errors',
        errors: {
          code: 'alta.codigo.error.no_valido',
          email: 'cuenta.correo.error.formato',
          password: 'cuenta.contrasena.error.corta',
          alias: 'alias.error.corto',
        },
      });
      expect(page.fetch).not.toHaveBeenCalled();
      expect(page.identity.auth.signIn).not.toHaveBeenCalled();
    });

    it('gives only the errors of the fields that are wrong', async () => {
      const page = await signedOutPage();

      const outcome = await createAccount(page, { ...FORM, alias: 'mi..alias' }, ZONE);

      expect(outcome).toEqual({ kind: 'field-errors', errors: { alias: 'alias.error.puntos' } });
      expect(page.fetch).not.toHaveBeenCalled();
    });

    it.each([
      ['the alias', `${FORM.alias} y algo más`],
      ['the email', 'nueva es mi contraseña larga'],
      ['«cocotta»', 'mi Cocotta favorita de siempre'],
    ])('refuses a password that holds %s (D-PASSWORDWORDS)', async (_word, password) => {
      const page = await signedOutPage();

      const outcome = await createAccount(page, { ...FORM, password }, ZONE);

      expect(outcome).toEqual({
        kind: 'field-errors',
        errors: { password: 'cuenta.contrasena.error.contexto' },
      });
      expect(page.fetch).not.toHaveBeenCalled();
    });

    it('accepts the code with separators and lowercase, and the alias in uppercase', async () => {
      const page = await signedOutPage();

      const outcome = await createAccount(
        page,
        { ...FORM, code: '0123 4567 89ab cdef ghjk mnpq', alias: 'Nueva_Cocinera' },
        ZONE,
      );

      expect(outcome).toEqual({ kind: 'created' });
    });

    it('sends nothing past the length that the field lets through, which has no text', async () => {
      const page = await signedOutPage();

      const outcome = await createAccount(page, { ...FORM, password: 'x'.repeat(4097) }, ZONE);

      expect(outcome).toEqual({ kind: 'error', errorId: 'comun.error_servidor' });
      expect(page.fetch).not.toHaveBeenCalled();
    });
  });

  // ADR-0011, «Las respuestas del alta»: the text comes from the `code` of the body, never its text.
  describe('when the API refuses', () => {
    it.each([
      [400, 'INVITATION_CODE_INVALID', { code: 'alta.codigo.error.no_valido' }],
      [410, 'INVITATION_USED', { code: 'alta.codigo.error.usado' }],
      [410, 'INVITATION_SPENT', { code: 'alta.codigo.error.agotado' }],
      [410, 'INVITATION_EXPIRED', { code: 'alta.codigo.error.caducado' }],
      [400, 'EMAIL_INVALID', { email: 'cuenta.correo.error.formato' }],
      [409, 'IDENTITY_EMAIL_EXISTS', { email: 'alta.correo.error.no_disponible' }],
      [400, 'PASSWORD_TOO_SHORT', { password: 'cuenta.contrasena.error.corta' }],
      [400, 'PASSWORD_CONTAINS_CONTEXT', { password: 'cuenta.contrasena.error.contexto' }],
      [400, 'ALIAS_INVALID_CHARACTERS', { alias: 'alias.error.caracteres' }],
      [400, 'ALIAS_TOO_SHORT', { alias: 'alias.error.corto' }],
      [400, 'ALIAS_TOO_LONG', { alias: 'alias.error.largo' }],
      [400, 'ALIAS_MISPLACED_DOT', { alias: 'alias.error.puntos' }],
      [400, 'ALIAS_RESERVED', { alias: 'alias.error.reservado' }],
      [409, 'ALIAS_UNAVAILABLE', { alias: 'alias.error.no_disponible' }],
    ])('gives %i %s its error in its field', async (status, code, errors) => {
      const page = await signedOutPage(answers.error(status, code));

      const outcome = await createAccount(page, FORM, ZONE);

      expect(outcome).toEqual({ kind: 'field-errors', errors });
      expect(page.identity.auth.signIn).not.toHaveBeenCalled();
      expect(page.reportError).not.toHaveBeenCalled();
    });

    // D-CODEATTEMPTS: the third sign-up with an email that has an account spends the code too.
    it('gives the error of the email and the one of the spent code at once', async () => {
      const page = await signedOutPage(
        answers.error(409, 'IDENTITY_EMAIL_EXISTS_INVITATION_SPENT'),
      );

      const outcome = await createAccount(page, FORM, ZONE);

      expect(outcome).toEqual({
        kind: 'field-errors',
        errors: { code: 'alta.codigo.error.agotado', email: 'alta.correo.error.no_disponible' },
      });
    });

    // D-SIGNUPBUSY and D-SIGNUPBUSYTEXT: an error of the form, which marks no field.
    it('says that there are too many sign-ups at once, and reports nothing', async () => {
      const page = await signedOutPage(answers.error(503, 'SIGNUP_BUSY'));

      const outcome = await createAccount(page, FORM, ZONE);

      expect(outcome).toEqual({ kind: 'error', errorId: 'alta.error.ocupado' });
      expect(page.reportError).not.toHaveBeenCalled();
    });

    it.each([
      ['503 IDENTITY_PROVIDER_UNAVAILABLE', answers.error(503, 'IDENTITY_PROVIDER_UNAVAILABLE')],
      ['a 500 of NestJS', answers.nest500],
      ['an error with a code that this build does not know', answers.error(500, 'NEW_CODE')],
    ])('gives the server error to %s, the state of the API, unreported', async (_name, answer) => {
      const page = await signedOutPage(answer);

      const outcome = await createAccount(page, FORM, ZONE);

      expect(outcome).toEqual({ kind: 'error', errorId: 'comun.error_servidor' });
      expect(page.reportError).not.toHaveBeenCalled();
    });

    it.each(['REQUEST_BODY_INVALID', 'TIME_ZONE_INVALID', 'PASSWORD_TOO_LONG'])(
      'gives the server error to 400 %s, which no field can fix, and reports it',
      async (code) => {
        const page = await signedOutPage(answers.error(400, code));

        const outcome = await createAccount(page, FORM, ZONE);

        expect(outcome).toEqual({ kind: 'error', errorId: 'comun.error_servidor' });
        expect(page.reportError).toHaveBeenCalledExactlyOnceWith(
          new CodedError(CODES.SIGN_UP_REQUEST_REFUSED),
        );
      },
    );

    it('says that there is no connection when the request gets no answer, which may be lost', async () => {
      const page = await signedOutPage(answers.offline);

      const outcome = await createAccount(page, FORM, ZONE);

      expect(outcome).toEqual({ kind: 'error', errorId: 'comun.sin_conexion', answerLost: true });
      expect(page.reportError).not.toHaveBeenCalled();
    });

    it('reports an answer that is not even JSON as outside the contract', async () => {
      const page = await signedOutPage(answers.notJson);

      const outcome = await createAccount(page, FORM, ZONE);

      expect(outcome).toEqual({ kind: 'error', errorId: 'comun.error_servidor' });
      expect(page.reportError).toHaveBeenCalledExactlyOnceWith(
        new CodedError(CODES.API_CONTRACT_MISMATCH),
      );
    });
  });

  // D-SIGNUPAFTER201 (PO, 7/12/2026): after the 201 the account exists and its code is spent, so
  // c4 never sends it again. If signing in fails, the person signs in on c1, with the email already
  // written; if the first email fails, c7 offers «Reenviar el correo».
  describe('when the account exists and a later step fails', () => {
    it.each([
      ['the network', CODES.IDENTITY_NETWORK_FAILED],
      ['an SDK that never arrived', CODES.IDENTITY_SDK_UNAVAILABLE],
      ['the throttle', CODES.IDENTITY_SIGN_IN_THROTTLED],
      ['an SDK that refused to start', CODES.IDENTITY_SDK_START_FAILED],
    ] as const)('signing in, for %s, leaves the account to c1, unreported', async (_name, code) => {
      const page = await signedOutPage();
      page.identity.auth.signIn.mockRejectedValueOnce(new CodedError(code));

      const outcome = await createAccount(page, FORM, ZONE);

      expect(outcome).toEqual({ kind: 'created-signed-out' });
      expect(page.identity.auth.sendEmailVerification).not.toHaveBeenCalled();
      expect(page.reportError).not.toHaveBeenCalled();
      expect(asked(page.fetch)).toEqual(['POST /accounts']);
    });

    it('signing in, for any other reason, leaves the account to c1 and reports it', async () => {
      const page = await signedOutPage();
      page.identity.auth.signIn.mockRejectedValueOnce(
        new CodedError(CODES.IDENTITY_CREDENTIALS_REJECTED),
      );

      const outcome = await createAccount(page, FORM, ZONE);

      expect(outcome).toEqual({ kind: 'created-signed-out' });
      expect(page.reportError).toHaveBeenCalledExactlyOnceWith(
        new CodedError(CODES.IDENTITY_SIGN_IN_FAILED),
      );
    });

    it('signing in, if it fails, hands nothing to the sync of ACC-1', async () => {
      const page = await signedOutPage();
      page.identity.auth.signIn.mockRejectedValueOnce(
        new CodedError(CODES.IDENTITY_NETWORK_FAILED),
      );
      const accessibility = { signedIn: vi.fn() };

      await createAccount({ ...page, accessibility }, FORM, ZONE);

      expect(accessibility.signedIn).not.toHaveBeenCalled();
    });

    it.each([
      CODES.IDENTITY_VERIFICATION_THROTTLED,
      CODES.IDENTITY_NETWORK_FAILED,
      CODES.IDENTITY_SESSION_ENDED,
    ])('the first email, for %s, still goes on to c7, unreported', async (code) => {
      const page = await signedOutPage();
      page.identity.auth.sendEmailVerification.mockRejectedValueOnce(new CodedError(code));

      const outcome = await createAccount(page, FORM, ZONE);

      expect(outcome).toEqual({ kind: 'created' });
      expect(page.reportError).not.toHaveBeenCalled();
    });

    it('the first email, for any other reason, still goes on to c7, and reports it', async () => {
      const page = await signedOutPage();
      page.identity.auth.sendEmailVerification.mockRejectedValueOnce(
        new CodedError(CODES.IDENTITY_VERIFICATION_FAILED),
      );

      const outcome = await createAccount(page, FORM, ZONE);

      expect(outcome).toEqual({ kind: 'created' });
      expect(page.reportError).toHaveBeenCalledExactlyOnceWith(
        new CodedError(CODES.IDENTITY_VERIFICATION_FAILED),
      );
    });
  });

  // D-SIGNUPLOSTRESPONSE (PO, 7/12/2026): an earlier send got no answer, which may have been lost
  // after the API created the account and spent its code. A refusal that only that success explains
  // makes c4 sign in with what is written now; if it can, the account was the person's.
  describe('after an earlier send whose answer was lost', () => {
    const LOST = { afterLostAnswer: true } as const;

    it.each([
      [410, 'INVITATION_USED'],
      [409, 'IDENTITY_EMAIL_EXISTS'],
      [409, 'IDENTITY_EMAIL_EXISTS_INVITATION_SPENT'],
      [409, 'ALIAS_UNAVAILABLE'],
    ])('signs in on %i %s, asks for the first email, and is created', async (status, code) => {
      const page = await signedOutPage(answers.error(status, code));

      const outcome = await createAccount(page, FORM, ZONE, LOST);

      expect(outcome).toEqual({ kind: 'created' });
      expect(page.identity.auth.signIn).toHaveBeenCalledExactlyOnceWith(FORM.email, PASSWORD);
      expect(page.identity.auth.sendEmailVerification).toHaveBeenCalledOnce();
      expect(asked(page.fetch)).toEqual(['POST /accounts']);
      expect(page.reportError).not.toHaveBeenCalled();
    });

    it('hands the account that it finds to the sync of ACC-1, as a new one', async () => {
      const page = await signedOutPage(answers.error(410, 'INVITATION_USED'));
      const accessibility = { signedIn: vi.fn() };

      await createAccount({ ...page, accessibility }, FORM, ZONE, LOST);

      expect(accessibility.signedIn).toHaveBeenCalledExactlyOnceWith(null);
    });

    it('asks for no email for an account whose address is already verified', async () => {
      const page = await signedOutPage(answers.error(410, 'INVITATION_USED'));
      page.identity.auth.signIn.mockImplementationOnce(() => Promise.resolve(fakeUser()));

      const outcome = await createAccount(page, FORM, ZONE, LOST);

      expect(outcome).toEqual({ kind: 'created' });
      expect(page.identity.auth.sendEmailVerification).not.toHaveBeenCalled();
    });

    it.each([
      [410, 'INVITATION_SPENT', { code: 'alta.codigo.error.agotado' }],
      [410, 'INVITATION_EXPIRED', { code: 'alta.codigo.error.caducado' }],
      [400, 'PASSWORD_TOO_SHORT', { password: 'cuenta.contrasena.error.corta' }],
    ])(
      'gives %i %s its field error, which no success explains, without signing in',
      async (status, code, errors) => {
        const page = await signedOutPage(answers.error(status, code));

        const outcome = await createAccount(page, FORM, ZONE, LOST);

        expect(outcome).toEqual({ kind: 'field-errors', errors });
        expect(page.identity.auth.signIn).not.toHaveBeenCalled();
      },
    );

    it.each([
      ['refused credentials', CODES.IDENTITY_CREDENTIALS_REJECTED],
      ['the throttle', CODES.IDENTITY_SIGN_IN_THROTTLED],
    ])(
      'gives the field error as without a lost answer when signing in fails for %s, unreported',
      async (_name, code) => {
        const page = await signedOutPage(answers.error(410, 'INVITATION_USED'));
        page.identity.auth.signIn.mockRejectedValueOnce(new CodedError(code));

        const outcome = await createAccount(page, FORM, ZONE, LOST);

        expect(outcome).toEqual({
          kind: 'field-errors',
          errors: { code: 'alta.codigo.error.usado' },
        });
        expect(page.identity.auth.sendEmailVerification).not.toHaveBeenCalled();
        expect(page.reportError).not.toHaveBeenCalled();
      },
    );

    it('says that there is no connection when signing in gets no answer', async () => {
      const page = await signedOutPage(answers.error(409, 'IDENTITY_EMAIL_EXISTS'));
      page.identity.auth.signIn.mockRejectedValueOnce(
        new CodedError(CODES.IDENTITY_NETWORK_FAILED),
      );

      const outcome = await createAccount(page, FORM, ZONE, LOST);

      expect(outcome).toEqual({ kind: 'error', errorId: 'comun.sin_conexion' });
      expect(page.reportError).not.toHaveBeenCalled();
    });

    it('reports a sign-in that fails for any other reason, and gives the field error', async () => {
      const page = await signedOutPage(answers.error(410, 'INVITATION_USED'));
      page.identity.auth.signIn.mockRejectedValueOnce(new Error(PASSWORD));

      const outcome = await createAccount(page, FORM, ZONE, LOST);

      expect(outcome).toEqual({
        kind: 'field-errors',
        errors: { code: 'alta.codigo.error.usado' },
      });
      expect(page.reportError).toHaveBeenCalledExactlyOnceWith(
        new CodedError(CODES.IDENTITY_SIGN_IN_FAILED),
      );
      expect(reported(page.reportError)).not.toContain(PASSWORD);
    });

    // Without a lost answer, these refusals are only someone else's code, email or alias.
    it('signs in on none of them when no earlier answer was lost', async () => {
      const page = await signedOutPage(answers.error(410, 'INVITATION_USED'));

      const outcome = await createAccount(page, FORM, ZONE);

      expect(outcome).toEqual({
        kind: 'field-errors',
        errors: { code: 'alta.codigo.error.usado' },
      });
      expect(page.identity.auth.signIn).not.toHaveBeenCalled();
    });
  });

  // D-SIGNUPPASS and the rules of the web («Sesión»): the password goes to the API and the SDK, and
  // never into an outcome or a report, whatever fails.
  it('never puts the password in an outcome or a report', async () => {
    const outcomes: unknown[] = [];
    const reports: string[] = [];
    for (const answer of [answers.error(400, 'REQUEST_BODY_INVALID'), answers.notJson]) {
      const page = await signedOutPage(answer);
      outcomes.push(await createAccount(page, FORM, ZONE));
      reports.push(reported(page.reportError));
      vi.unstubAllGlobals();
    }
    const afterSignIn = await signedOutPage();
    afterSignIn.identity.auth.signIn.mockRejectedValueOnce(new Error(PASSWORD));
    outcomes.push(await createAccount(afterSignIn, FORM, ZONE));
    reports.push(reported(afterSignIn.reportError));

    expect(reports.every((text) => text !== '')).toBe(true);
    expect(JSON.stringify(outcomes)).not.toContain(PASSWORD);
    expect(reports.join('\n')).not.toContain(PASSWORD);
  });
});
