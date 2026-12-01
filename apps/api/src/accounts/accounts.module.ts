import { Module } from '@nestjs/common';
import type { Kysely } from 'kysely';

import { CLOCK, type Clock, systemClock } from '../shared/clock/clock.js';
import type { Database } from '../shared/database/database.js';
import { DATABASE } from '../shared/database/database.module.js';
import { randomAccountIds, sha256InvitationCodeHash } from './adapters/crypto/node-crypto.js';
import { AccountsController } from './adapters/http/accounts.controller.js';
import { KyselyAccountRepository } from './adapters/persistence/kysely-account-repository.js';
import { KyselySignUpStore } from './adapters/persistence/kysely-sign-up-store.js';
import { ACCOUNT_IDS, type AccountIds } from './application/ports/account-ids.js';
import {
  ACCOUNT_REPOSITORY,
  type AccountRepository,
} from './application/ports/account-repository.js';
import { IDENTITY_PROVIDER, type IdentityProvider } from './application/ports/identity-provider.js';
import {
  INVITATION_CODE_HASH,
  type InvitationCodeHash,
} from './application/ports/invitation-code-hash.js';
import { SIGN_UP_STORE, type SignUpStore } from './application/ports/sign-up-store.js';
import { AuthenticateAccount } from './application/use-cases/authenticate-account.js';
import { SignUp } from './application/use-cases/sign-up.js';

/**
 * The accounts of Cocotta: what the global guard needs to know who sent a request, and the sign-up
 * with an invitation. The pool and the identity provider come from the global modules of
 * `AppModule.forRoot`, so this module imports neither.
 */
@Module({
  controllers: [AccountsController],
  providers: [
    {
      provide: ACCOUNT_REPOSITORY,
      useFactory: (db: Kysely<Database>) => new KyselyAccountRepository(db),
      inject: [DATABASE],
    },
    {
      provide: SIGN_UP_STORE,
      useFactory: (db: Kysely<Database>) => new KyselySignUpStore(db),
      inject: [DATABASE],
    },
    { provide: INVITATION_CODE_HASH, useValue: sha256InvitationCodeHash },
    { provide: ACCOUNT_IDS, useValue: randomAccountIds },
    { provide: CLOCK, useValue: systemClock },
    {
      // The use cases know nothing about NestJS, so factories build them (ADR-0004).
      provide: AuthenticateAccount,
      useFactory: (identity: IdentityProvider, accounts: AccountRepository) =>
        new AuthenticateAccount(identity, accounts),
      inject: [IDENTITY_PROVIDER, ACCOUNT_REPOSITORY],
    },
    {
      provide: SignUp,
      useFactory: (
        identity: IdentityProvider,
        store: SignUpStore,
        codeHash: InvitationCodeHash,
        ids: AccountIds,
        clock: Clock,
      ) => new SignUp(identity, store, codeHash, ids, clock),
      inject: [IDENTITY_PROVIDER, SIGN_UP_STORE, INVITATION_CODE_HASH, ACCOUNT_IDS, CLOCK],
    },
  ],
  // For the guard, which `AppModule` puts in front of every route.
  exports: [AuthenticateAccount],
})
export class AccountsModule {}
