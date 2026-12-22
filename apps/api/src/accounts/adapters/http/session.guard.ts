import { type CanActivate, type ExecutionContext, Inject, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';

import { accessOf } from '../../../shared/auth/access.js';
import { bearerTokenOf } from '../../../shared/auth/bearer-token.js';
import { signedInRecently } from '../../../shared/auth/recent-sign-in.js';
import { rememberAccount } from '../../../shared/auth/signed-in-account.js';
import { CLOCK, type Clock } from '../../../shared/clock/clock.js';
import { CodedError } from '../../../shared/errors/coded-error.js';
import { CODES } from '../../../shared/errors/codes.js';
import { RetryLaterError } from '../../../shared/errors/retry-later-error.js';
import {
  ACCOUNT_REQUEST_LIMITER,
  type RequestLimiter,
  RETRY_AFTER_SECONDS,
} from '../../../shared/http/request-limiter.js';
import { AuthenticateAccount } from '../../application/use-cases/authenticate-account.js';

/** What the guard reads of a request of Fastify. Node keeps only the first `Authorization` header. */
interface GuardedRequest {
  headers: { authorization?: string | string[] };
}

/**
 * The global guard, which denies by default (ADR-0011). `AppModule` puts it in front of every route
 * of every module, in this order:
 *
 * 1. a route marked `@Public()` lets the request through, without reading it;
 * 2. no `Authorization: Bearer <token>`: 401, without asking Identity Platform;
 * 3. a token that Identity Platform does not accept: 401, or 503 if it does not answer. On a route
 *    marked `@RequireFreshSession()` or `@RequireRecentSignIn()`, it is also asked whether the
 *    session was revoked (`checkRevoked`), and a revoked one is a 401 too (D-FRESHSESSION);
 * 4. no account here with its uid: 401;
 * 4b. an account that sent more requests in a minute than it may: 429 (D-RATELIMIT);
 * 5. an email that is not verified: 403, unless the route is marked `@AllowUnverifiedEmail()`;
 * 6. on a route marked `@RequireRecentSignIn()`, a sign-in of more than 5 minutes ago by the clock
 *    of the API: 403 (D-DELETERECENT, D-DELETEAPI);
 * 7. the route receives the account with `@CurrentAccount()`, and its use case decides what
 *    belongs to whom. The token never goes further than this guard.
 *
 * Each refusal is a `CodedError`, which `AnswerErrorsFilter` turns into its status and its body.
 */
@Injectable()
export class SessionGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly authenticate: AuthenticateAccount,
    @Inject(CLOCK) private readonly clock: Clock,
    @Inject(ACCOUNT_REQUEST_LIMITER) private readonly limiter: RequestLimiter,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const access = accessOf(this.reflector, context);
    if (access === 'public') return true;

    const request = context.switchToHttp().getRequest<GuardedRequest>();
    const account = await this.authenticate.execute(bearerTokenOf(request.headers.authorization), {
      checkRevoked: access === 'fresh-session' || access === 'recent-sign-in',
    });
    if (!this.limiter.take(account.id)) {
      throw new RetryLaterError(CODES.REQUESTS_TOO_FAST, RETRY_AFTER_SECONDS);
    }
    if (access !== 'signed-in' && !account.emailVerified) {
      throw new CodedError(CODES.EMAIL_NOT_VERIFIED);
    }
    if (access === 'recent-sign-in' && !signedInRecently(account.signedInAt, this.clock.now())) {
      throw new CodedError(CODES.SIGN_IN_NOT_RECENT);
    }
    rememberAccount(request, account);
    return true;
  }
}
