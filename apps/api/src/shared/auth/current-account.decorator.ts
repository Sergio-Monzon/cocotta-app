import { createParamDecorator, type ExecutionContext } from '@nestjs/common';

import { CodedError } from '../errors/coded-error.js';
import { CODES } from '../errors/codes.js';
import { accountOf, type SignedInAccount } from './signed-in-account.js';

/**
 * Gives a handler the account that sent the request, as the guard found it, never the token:
 * `me(@CurrentAccount() account: SignedInAccount)`. The handler passes it to its use case, which
 * decides what belongs to whom.
 *
 * On a public route the guard finds no account, so asking for one there is a bug, and fails with a
 * 500 rather than run the handler with nobody.
 */
export const CurrentAccount = createParamDecorator(
  (_data: unknown, context: ExecutionContext): SignedInAccount => {
    const account = accountOf(context.switchToHttp().getRequest<object>());
    if (account === undefined) throw new CodedError(CODES.CURRENT_ACCOUNT_MISSING);
    return account;
  },
);
