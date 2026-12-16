import { Controller, Get } from '@nestjs/common';

import {
  AllowUnverifiedEmail,
  Public,
  RequireFreshSession,
  RequireRecentSignIn,
} from '../../src/shared/auth/access.js';
import { CurrentAccount } from '../../src/shared/auth/current-account.decorator.js';
import type { SignedInAccount } from '../../src/shared/auth/signed-in-account.js';

/**
 * Routes that only the tests have, one for each kind of access, so that the guard can be tried
 * before the first real endpoint exists (T7). Each one that has a session answers with the account
 * that it received, to see which one reached it.
 */
@Controller('probe')
export class ProbeController {
  @Public()
  @Get('public')
  open(): { ok: true } {
    return { ok: true };
  }

  // As `GET /me`: a session, with the email verified or not (ADR-0011).
  @AllowUnverifiedEmail()
  @Get('signed-in')
  signedIn(@CurrentAccount() account: SignedInAccount): SignedInAccount {
    return account;
  }

  // No decorator: what every route gets unless it says otherwise.
  @Get('verified')
  verified(@CurrentAccount() account: SignedInAccount): SignedInAccount {
    return account;
  }

  // What changing the alias and deleting the account get (D-FRESHSESSION): a verified email, and a
  // session that Identity Platform says was not revoked.
  @RequireFreshSession()
  @Get('fresh-session')
  freshSession(@CurrentAccount() account: SignedInAccount): SignedInAccount {
    return account;
  }

  // What deleting the account gets (D-DELETEAPI): all of that, and a sign-in of 5 minutes ago at
  // most (D-DELETERECENT).
  @RequireRecentSignIn()
  @Get('recent-sign-in')
  recentSignIn(@CurrentAccount() account: SignedInAccount): SignedInAccount {
    return account;
  }

  // A mistake that the decorator catches: a public route has no account to give.
  @Public()
  @Get('public-with-account')
  publicWithAccount(@CurrentAccount() account: SignedInAccount): SignedInAccount {
    return account;
  }
}
