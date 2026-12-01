import { Module, type Type } from '@nestjs/common';
import { Test, type TestingModuleBuilder } from '@nestjs/testing';

import {
  ACCOUNT_REPOSITORY,
  type AccountRepository,
} from '../../src/accounts/application/ports/account-repository.js';
import {
  IDENTITY_PROVIDER,
  type IdentityProvider,
} from '../../src/accounts/application/ports/identity-provider.js';
import { AppModule } from '../../src/app.module.js';
import { fakeAccounts, fakeIdentity } from './fakes.js';

/** Stands where `IdentityModule.forRoot` would, as a global module. */
@Module({})
class IdentityStandInModule {}

/**
 * Every route of the API behind its guard and its filter, as `AppModule` has them, without Docker:
 * the identity provider and the accounts table are stand-ins, and no pool or Firebase app is ever
 * created. Each test can add its own controllers, which also go through the guard, and override
 * more providers before `compile()`.
 */
export function testingAppModule({
  identity = fakeIdentity(),
  accounts = fakeAccounts(),
  controllers = [],
}: {
  identity?: IdentityProvider;
  accounts?: AccountRepository;
  controllers?: Type<unknown>[];
} = {}): TestingModuleBuilder {
  return Test.createTestingModule({
    imports: [
      AppModule,
      {
        module: IdentityStandInModule,
        global: true,
        providers: [{ provide: IDENTITY_PROVIDER, useValue: identity }],
        exports: [IDENTITY_PROVIDER],
      },
    ],
    controllers,
  })
    .overrideProvider(ACCOUNT_REPOSITORY)
    .useValue(accounts);
}
