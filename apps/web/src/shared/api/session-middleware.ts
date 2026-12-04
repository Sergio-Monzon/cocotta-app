import type { Middleware } from 'openapi-fetch';

import { CodedError } from '../errors/coded-error';
import { CODES } from '../errors/codes';
import type { ApiSession, SignedInUser } from '../session/session';

/**
 * Signs each request to the API with the ID token of the person signed in, and hears in a 401 of
 * the API that their session ended, which is the signal of c15 (ADR-0011).
 *
 * The token is asked to the `User` of the SDK before each request, with `getIdToken()`: the SDK
 * gives it from its cache, and renews it when it is about to expire. Nothing here keeps it, writes it
 * to the console or puts it in an error: it only goes in the header. Only requests to the origin of
 * the API carry it, even if a call names another address.
 */
export function sessionMiddleware(apiBaseUrl: string, session: ApiSession): Middleware {
  const apiOrigin = new URL(apiBaseUrl, window.location.href).origin;
  /** Who signed each request that left, to know whose session a 401 refuses. */
  const signers = new WeakMap<Request, SignedInUser>();

  return {
    async onRequest({ request }) {
      const user = session.signedInUser();
      if (user === undefined || new URL(request.url).origin !== apiOrigin) return undefined;
      let token: string;
      try {
        token = await user.getIdToken();
      } catch {
        // No network to renew the token, or the SDK ended the session. Its error may name the
        // person, so only the code goes on, and the request does not leave.
        throw new CodedError(CODES.IDENTITY_TOKEN_UNAVAILABLE);
      }
      request.headers.set('Authorization', `Bearer ${token}`);
      signers.set(request, user);
      return request;
    },
    onResponse({ request, response }) {
      const user = signers.get(request);
      // A 401 to a request without a token, while no one was signed in, is the expected answer.
      if (user !== undefined && response.status === 401) session.expire(user);
      return undefined;
    },
  };
}
