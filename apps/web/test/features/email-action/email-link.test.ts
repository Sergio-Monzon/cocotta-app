import { describe, expect, it } from 'vitest';

import { readEmailLink } from '../../../src/features/email-action/email-link';
import { scrubBreadcrumb } from '../../../src/shared/observability/scrub-event';

/** The one-time code of a link, which must never stay anywhere but in the memory of c9. */
const CODE = 'oob-code-sentinel-5a4b3c';

function search(params: Record<string, string>): string {
  return new URLSearchParams(params).toString();
}

// ADR-0011, «Los enlaces del correo»: the templates of Identity Platform link to `/auth/action` with
// `mode` and `oobCode`, and with other parameters that c9 does not read, such as `continueUrl`,
// `apiKey` and `lang`. Only those two decide what c9 does.
describe('readEmailLink', () => {
  it('reads a link to reset the password, with its code', () => {
    expect(readEmailLink(search({ mode: 'resetPassword', oobCode: CODE }))).toEqual({
      mode: 'resetPassword',
      code: CODE,
    });
  });

  it('reads a link to verify the email, with its code', () => {
    expect(readEmailLink(search({ mode: 'verifyEmail', oobCode: CODE }))).toEqual({
      mode: 'verifyEmail',
      code: CODE,
    });
  });

  // An open redirect, if c9 followed it: the link of an email can be written by anyone.
  it.each(['resetPassword', 'verifyEmail'] as const)(
    'ignores `continueUrl` and every other parameter of a link to %s',
    (mode) => {
      const link = readEmailLink(
        search({
          mode,
          oobCode: CODE,
          continueUrl: 'https://evil.example/',
          apiKey: 'another-key',
          lang: 'en',
        }),
      );

      expect(link).toEqual({ mode, code: CODE });
    },
  );

  // Any mode that Cocotta does not use shows the error state, as a link that no longer serves.
  it.each(['recoverEmail', 'signIn', 'verifyAndChangeEmail', 'RESETPASSWORD', 'VERIFYEMAIL', ''])(
    'gives the error state to the mode %j',
    (mode) => {
      expect(readEmailLink(search({ mode, oobCode: CODE }))).toEqual({ mode: 'unusable' });
    },
  );

  it.each([
    ['no code', search({ mode: 'resetPassword' })],
    ['an empty code', search({ mode: 'resetPassword', oobCode: '' })],
    ['a mode to verify the email and no code', search({ mode: 'verifyEmail' })],
    ['a mode to verify the email and an empty code', search({ mode: 'verifyEmail', oobCode: '' })],
    ['no mode', search({ oobCode: CODE })],
    ['nothing at all, as after the address lost its query', ''],
  ])('gives the error state to a link with %s', (_case, query) => {
    expect(readEmailLink(query)).toEqual({ mode: 'unusable' });
  });
});

// The code never reaches Sentry: the breadcrumb of the move from the address of the link to c9
// keeps both addresses without their query, and an error report keeps no address of the page
// (`shared/observability/scrub-event.ts`, ADR-0006).
describe('the address of the link, in Sentry', () => {
  it('leaves the code out of the breadcrumb of the move to c9', () => {
    const kept = scrubBreadcrumb({
      category: 'navigation',
      data: {
        from: `/auth/action?${search({ mode: 'resetPassword', oobCode: CODE })}`,
        to: '/auth/action',
      },
    });

    expect(kept?.data).toEqual({ from: '/auth/action', to: '/auth/action' });
    expect(JSON.stringify(kept)).not.toContain(CODE);
  });
});
