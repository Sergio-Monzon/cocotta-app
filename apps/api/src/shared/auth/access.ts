import { type CustomDecorator, type ExecutionContext, SetMetadata } from '@nestjs/common';
import type { Reflector } from '@nestjs/core';

// What a route asks of the request before its handler runs (ADR-0011). The global guard reads it
// from the decorators below, and the authorization matrix writes it down for every endpoint
// (`authorization-matrix.ts`): a test checks that the two agree.

/**
 * - `public`: anyone, with or without a token, which the guard does not even read. Only `/health`
 *   and the sign-up.
 * - `signed-in`: a valid token whose uid has an account here, with the email verified or not. Only
 *   `GET /me`, which tells the web what state the account is in (D-PASSWORD).
 * - `verified`: all of that, and the email verified. Every route that says nothing else.
 * - `fresh-session`: all of that, and Identity Platform asked, on this request, whether the session
 *   was revoked (`checkRevoked`). Only what cannot be undone: changing the alias (D-FRESHSESSION).
 * - `recent-sign-in`: all of that, and a sign-in of 5 minutes ago at most (`signedInAt`). Only
 *   deleting the account (D-DELETERECENT, D-DELETEAPI).
 */
export type Access = 'public' | 'signed-in' | 'verified' | 'fresh-session' | 'recent-sign-in';

const ACCESS = 'cocotta:access';

/** Anyone may call the route: the guard lets the request through without looking at it. */
export function Public(): CustomDecorator {
  return SetMetadata(ACCESS, 'public' satisfies Access);
}

/**
 * The route needs a session, but not a verified email: the one exception to the email gate
 * (D-PASSWORD), for `GET /me`.
 */
export function AllowUnverifiedEmail(): CustomDecorator {
  return SetMetadata(ACCESS, 'signed-in' satisfies Access);
}

/**
 * The route needs a verified email and a session that was not revoked: the guard verifies the token
 * with `checkRevoked`, which costs one more request to Identity Platform, so only a route that
 * cannot be undone asks for it (D-FRESHSESSION, ADR-0011). Without it, a revoked session still
 * works for up to the hour that its token lasts. The token never leaves the guard.
 *
 * Only `checkRevoked`. Deleting the account also asks for a recent sign-in, with
 * `@RequireRecentSignIn()`.
 */
export function RequireFreshSession(): CustomDecorator {
  return SetMetadata(ACCESS, 'fresh-session' satisfies Access);
}

/**
 * Everything that `@RequireFreshSession()` asks for, and a sign-in of 5 minutes ago at most: the
 * person typed the password again just before (D-DELETERECENT). Only deleting the account asks for
 * it, so changing the alias does not (D-DELETEAPI). An older sign-in is a 403 with
 * `SIGN_IN_NOT_RECENT`, not a 401: the session still works, and the web asks for the password again.
 * A stolen token that is still valid, or a tab left open, cannot delete the account (ADR-0011).
 */
export function RequireRecentSignIn(): CustomDecorator {
  return SetMetadata(ACCESS, 'recent-sign-in' satisfies Access);
}

/**
 * What the route of `context` asks for: what its method says or, if it says nothing, its controller.
 * With no decorator, `verified`: the guard denies by default.
 */
export function accessOf(reflector: Reflector, context: ExecutionContext): Access {
  return (
    reflector.getAllAndOverride<Access | undefined>(ACCESS, [
      context.getHandler(),
      context.getClass(),
    ]) ?? 'verified'
  );
}
