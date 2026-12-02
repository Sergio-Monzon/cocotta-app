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
 *   was revoked (`checkRevoked`). Only what cannot be undone: changing the alias, and deleting the
 *   account in T13 (D-FRESHSESSION).
 */
export type Access = 'public' | 'signed-in' | 'verified' | 'fresh-session';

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
 * Only `checkRevoked`. A recent sign-in (`signedInAt`), which deleting the account will also need,
 * is for T13 to add.
 */
export function RequireFreshSession(): CustomDecorator {
  return SetMetadata(ACCESS, 'fresh-session' satisfies Access);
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
