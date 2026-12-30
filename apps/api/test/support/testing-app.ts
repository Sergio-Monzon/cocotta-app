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
import {
  COLLECTION_REPOSITORY,
  type CollectionRepository,
} from '../../src/collections/application/ports/collection-repository.js';
import {
  PUBLIC_COLLECTIONS,
  type PublicCollections,
} from '../../src/collections/application/ports/public-collections.js';
import { AppModule } from '../../src/app.module.js';
import { MARK_STORE, type MarkStore } from '../../src/marks/application/ports/mark-store.js';
import {
  DISCARDED_PHOTOS,
  type DiscardedPhotos,
} from '../../src/recipes/application/ports/discarded-photos.js';
import {
  OBJECT_STORAGE,
  type ObjectStorage,
} from '../../src/recipes/application/ports/object-storage.js';
import {
  INGREDIENT_CATALOG,
  type IngredientCatalog,
} from '../../src/recipes/application/ports/ingredient-catalog.js';
import {
  PHOTO_UPLOADS,
  type PhotoUploads,
} from '../../src/recipes/application/ports/photo-uploads.js';
import {
  ACCOUNT_REQUEST_LIMITER,
  PER_ACCOUNT_PER_MINUTE,
  RequestLimiter,
} from '../../src/shared/http/request-limiter.js';
import {
  PUBLIC_RECIPES,
  type PublicRecipes,
} from '../../src/recipes/application/ports/public-recipes.js';
import {
  RECIPE_REPOSITORY,
  type RecipeRepository,
} from '../../src/recipes/application/ports/recipe-repository.js';
import { fakeAccountSettingsStore } from './account-settings-fakes.js';
import { fakeCollectionRepository, fakePublicCollections } from './collection-fakes.js';
import { fakeAccounts, fakeIdentity } from './fakes.js';
import { fakeMarkStore } from './mark-fakes.js';
import { fakeDiscardedPhotos, fakeObjectStorage, fakePhotoUploads } from './photo-fakes.js';
import { fakePublicRecipes } from './public-recipe-fakes.js';
import { fakeRecipeRepository } from './recipe-fakes.js';
import { fakeCodeHash, fakeSignUpStore } from './sign-up-fakes.js';

/** Stands where `IdentityModule.forRoot` and `PhotoStorageModule.forRoot` would, as a global module. */
@Module({})
class OutsideStandInModule {}

/**
 * Every route of the API behind its guard and its filter, as `AppModule` has them, without Docker:
 * the identity provider, the accounts table, the tables of the sign-up, those of `/me`, the list of
 * ingredients, the recipes and the storage of their photos are stand-ins, and no pool or Firebase app is ever created. Each test can add its own controllers,
 * which also go through the guard, and override more providers before `compile()`.
 */
export function testingAppModule({
  identity = fakeIdentity(),
  accounts = fakeAccounts(),
  signUpStore = fakeSignUpStore([]).store,
  accountSettings = fakeAccountSettingsStore().store,
  ingredients = { search: () => Promise.resolve([]) },
  recipes = fakeRecipeRepository().repository,
  publicRecipes = fakePublicRecipes(),
  collections = fakeCollectionRepository().repository,
  publicCollections = fakePublicCollections(),
  marks = fakeMarkStore().store,
  storage = fakeObjectStorage().storage,
  discarded = fakeDiscardedPhotos().discarded,
  uploads = fakePhotoUploads().uploads,
  limiter = new RequestLimiter(PER_ACCOUNT_PER_MINUTE),
  controllers = [],
}: {
  identity?: IdentityProvider;
  accounts?: AccountRepository;
  signUpStore?: SignUpStore;
  accountSettings?: AccountSettingsStore;
  ingredients?: IngredientCatalog;
  recipes?: RecipeRepository;
  publicRecipes?: PublicRecipes;
  collections?: CollectionRepository;
  publicCollections?: PublicCollections;
  marks?: MarkStore;
  storage?: ObjectStorage;
  discarded?: DiscardedPhotos;
  uploads?: PhotoUploads;
  limiter?: RequestLimiter;
  controllers?: Type<unknown>[];
} = {}): TestingModuleBuilder {
  return (
    Test.createTestingModule({
      imports: [
        AppModule,
        {
          module: OutsideStandInModule,
          global: true,
          providers: [
            { provide: IDENTITY_PROVIDER, useValue: identity },
            { provide: OBJECT_STORAGE, useValue: storage },
          ],
          exports: [IDENTITY_PROVIDER, OBJECT_STORAGE],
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
      .overrideProvider(PUBLIC_RECIPES)
      .useValue(publicRecipes)
      .overrideProvider(COLLECTION_REPOSITORY)
      .useValue(collections)
      .overrideProvider(PUBLIC_COLLECTIONS)
      .useValue(publicCollections)
      .overrideProvider(MARK_STORE)
      .useValue(marks)
      .overrideProvider(DISCARDED_PHOTOS)
      .useValue(discarded)
      .overrideProvider(PHOTO_UPLOADS)
      .useValue(uploads)
      .overrideProvider(ACCOUNT_REQUEST_LIMITER)
      .useValue(limiter)
  );
}
