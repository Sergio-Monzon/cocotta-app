import { Module, type Type } from '@nestjs/common';
import { Test, type TestingModuleBuilder } from '@nestjs/testing';

import {
  ACCOUNT_REPOSITORY,
  type AccountRepository,
} from '../../src/accounts/application/ports/account-repository.js';
import {
  ACCOUNT_SETTINGS_STORE,
  type AccountSettingsStore,
} from '../../src/accounts/application/ports/account-settings-store.js';
import {
  IDENTITY_PROVIDER,
  type IdentityProvider,
} from '../../src/accounts/application/ports/identity-provider.js';
import { INVITATION_CODE_HASH } from '../../src/accounts/application/ports/invitation-code-hash.js';
import {
  SIGN_UP_STORE,
  type SignUpStore,
} from '../../src/accounts/application/ports/sign-up-store.js';
import { AppModule } from '../../src/app.module.js';
import {
  INGREDIENT_CATALOG,
  type IngredientCatalog,
} from '../../src/recipes/application/ports/ingredient-catalog.js';
import {
  RECIPE_REPOSITORY,
  type RecipeRepository,
} from '../../src/recipes/application/ports/recipe-repository.js';
import { fakeAccountSettingsStore } from './account-settings-fakes.js';
import { fakeAccounts, fakeIdentity } from './fakes.js';
import { fakeRecipeRepository } from './recipe-fakes.js';
import { fakeCodeHash, fakeSignUpStore } from './sign-up-fakes.js';

/** Stands where `IdentityModule.forRoot` would, as a global module. */
@Module({})
class IdentityStandInModule {}

/**
 * Every route of the API behind its guard and its filter, as `AppModule` has them, without Docker:
 * the identity provider, the accounts table, the tables of the sign-up, those of `/me`, the list of
 * ingredients and the recipes are stand-ins, and no pool or Firebase app is ever created. Each test can add its own controllers,
 * which also go through the guard, and override more providers before `compile()`.
 */
export function testingAppModule({
  identity = fakeIdentity(),
  accounts = fakeAccounts(),
  signUpStore = fakeSignUpStore([]).store,
  accountSettings = fakeAccountSettingsStore().store,
  ingredients = { search: () => Promise.resolve([]) },
  recipes = fakeRecipeRepository().repository,
  controllers = [],
}: {
  identity?: IdentityProvider;
  accounts?: AccountRepository;
  signUpStore?: SignUpStore;
  accountSettings?: AccountSettingsStore;
  ingredients?: IngredientCatalog;
  recipes?: RecipeRepository;
  controllers?: Type<unknown>[];
} = {}): TestingModuleBuilder {
  return (
    Test.createTestingModule({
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
      .useValue(accounts)
      .overrideProvider(SIGN_UP_STORE)
      .useValue(signUpStore)
      // The fake tables find an invitation by the text of its code (`sign-up-fakes.ts`).
      .overrideProvider(INVITATION_CODE_HASH)
      .useValue(fakeCodeHash)
      .overrideProvider(ACCOUNT_SETTINGS_STORE)
      .useValue(accountSettings)
      .overrideProvider(INGREDIENT_CATALOG)
      .useValue(ingredients)
      .overrideProvider(RECIPE_REPOSITORY)
      .useValue(recipes)
  );
}
