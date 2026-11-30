import { Module } from '@nestjs/common';
import type { Kysely } from 'kysely';

import type { Database } from '../shared/database/database.js';
import { DATABASE } from '../shared/database/database.module.js';
import { KyselyAccountRepository } from './adapters/persistence/kysely-account-repository.js';
import {
  ACCOUNT_REPOSITORY,
  type AccountRepository,
} from './application/ports/account-repository.js';
import { IDENTITY_PROVIDER, type IdentityProvider } from './application/ports/identity-provider.js';
import { AuthenticateAccount } from './application/use-cases/authenticate-account.js';

/**
 * The accounts of Cocotta. Today, what the global guard needs to know who sent a request; T7 adds
 * the sign-up and `/me`. The pool and the identity provider come from the global modules of
 * `AppModule.forRoot`, so this module imports neither.
 */
@Module({
  providers: [
    {
      provide: ACCOUNT_REPOSITORY,
      useFactory: (db: Kysely<Database>) => new KyselyAccountRepository(db),
      inject: [DATABASE],
    },
    {
      // The use case knows nothing about NestJS, so a factory builds it (ADR-0004).
      provide: AuthenticateAccount,
      useFactory: (identity: IdentityProvider, accounts: AccountRepository) =>
        new AuthenticateAccount(identity, accounts),
      inject: [IDENTITY_PROVIDER, ACCOUNT_REPOSITORY],
    },
  ],
  // For the guard, which `AppModule` puts in front of every route.
  exports: [AuthenticateAccount],
})
export class AccountsModule {}
