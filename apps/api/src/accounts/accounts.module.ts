import { Module } from '@nestjs/common';
import type { Kysely } from 'kysely';

import { CLOCK, type Clock, systemClock } from '../shared/clock/clock.js';
import { EmptyPhotoBin } from '../recipes/application/use-cases/empty-photo-bin.js';
import { ReceivePhoto } from '../recipes/application/use-cases/receive-photo.js';
import { RecipeViews } from '../recipes/application/use-cases/recipe-view.js';
import { RecipesModule } from '../recipes/recipes.module.js';
import type { Database } from '../shared/database/database.js';
import { DATABASE } from '../shared/database/database.module.js';
import { randomAccountIds, sha256InvitationCodeHash } from './adapters/crypto/node-crypto.js';
import { AccountsController } from './adapters/http/accounts.controller.js';
import { MeController } from './adapters/http/me.controller.js';
import { KyselyAccountRepository } from './adapters/persistence/kysely-account-repository.js';
import { KyselyAccountSettingsStore } from './adapters/persistence/kysely-account-settings-store.js';
import { KyselySignUpStore } from './adapters/persistence/kysely-sign-up-store.js';
import { ACCOUNT_IDS, type AccountIds } from './application/ports/account-ids.js';
import { ACCOUNT_PHOTOS, type AccountPhotos } from './application/ports/account-photos.js';
import {
  ACCOUNT_REPOSITORY,
  type AccountRepository,
} from './application/ports/account-repository.js';
import {
  ACCOUNT_SETTINGS_STORE,
  type AccountSettingsStore,
} from './application/ports/account-settings-store.js';
import { IDENTITY_PROVIDER, type IdentityProvider } from './application/ports/identity-provider.js';
import {
  INVITATION_CODE_HASH,
  type InvitationCodeHash,
} from './application/ports/invitation-code-hash.js';
import { SIGN_UP_STORE, type SignUpStore } from './application/ports/sign-up-store.js';
import { AuthenticateAccount } from './application/use-cases/authenticate-account.js';
import { ChangeAlias } from './application/use-cases/change-alias.js';
import { DeleteMyAccount } from './application/use-cases/delete-my-account.js';
import { GetMyAccount } from './application/use-cases/get-my-account.js';
import { SetMyPhoto } from './application/use-cases/set-my-photo.js';
import { SignUp } from './application/use-cases/sign-up.js';
import { UpdateMyAccount } from './application/use-cases/update-my-account.js';

/**
 * The accounts of Cocotta: what the global guard needs to know who sent a request, the sign-up with
 * an invitation, and `/me`, the account of the session. The pool and the identity provider come from
 * the global modules of `AppModule.forRoot`, so this module imports neither.
 */
@Module({
  // The photo of a person goes the same way as that of a recipe, and deleting an account also deletes
  // the files of all of them.
  imports: [RecipesModule],
  controllers: [AccountsController, MeController],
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
    {
      provide: ACCOUNT_SETTINGS_STORE,
      useFactory: (db: Kysely<Database>) => new KyselyAccountSettingsStore(db),
      inject: [DATABASE],
    },
    { provide: INVITATION_CODE_HASH, useValue: sha256InvitationCodeHash },
    { provide: ACCOUNT_IDS, useValue: randomAccountIds },
    {
      provide: ACCOUNT_PHOTOS,
      useFactory: (
        bin: EmptyPhotoBin,
        photos: ReceivePhoto,
        views: RecipeViews,
      ): AccountPhotos => ({
        // The small copy only: the image is never shown bigger than that.
        receive: (accountId, upload, keep) => photos.execute(accountId, upload, ['small'], keep),
        linkTo: (photoKey) => views.smallPhoto(photoKey),
        deleteReplaced: () => bin.execute(),
        deleteLeftFiles: () => bin.execute({ whole: true }),
      }),
      inject: [EmptyPhotoBin, ReceivePhoto, RecipeViews],
    },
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
    {
      provide: GetMyAccount,
      useFactory: (store: AccountSettingsStore, clock: Clock, photos: AccountPhotos) =>
        new GetMyAccount(store, clock, photos),
      inject: [ACCOUNT_SETTINGS_STORE, CLOCK, ACCOUNT_PHOTOS],
    },
    {
      provide: UpdateMyAccount,
      useFactory: (store: AccountSettingsStore, clock: Clock, photos: AccountPhotos) =>
        new UpdateMyAccount(store, clock, photos),
      inject: [ACCOUNT_SETTINGS_STORE, CLOCK, ACCOUNT_PHOTOS],
    },
    {
      provide: ChangeAlias,
      useFactory: (store: AccountSettingsStore, clock: Clock, photos: AccountPhotos) =>
        new ChangeAlias(store, clock, photos),
      inject: [ACCOUNT_SETTINGS_STORE, CLOCK, ACCOUNT_PHOTOS],
    },
    {
      provide: SetMyPhoto,
      useFactory: (store: AccountSettingsStore, clock: Clock, photos: AccountPhotos) =>
        new SetMyPhoto(store, clock, photos),
      inject: [ACCOUNT_SETTINGS_STORE, CLOCK, ACCOUNT_PHOTOS],
    },
    {
      provide: DeleteMyAccount,
      useFactory: (
        store: AccountSettingsStore,
        photos: AccountPhotos,
        identity: IdentityProvider,
      ) => new DeleteMyAccount(store, photos, identity),
      inject: [ACCOUNT_SETTINGS_STORE, ACCOUNT_PHOTOS, IDENTITY_PROVIDER],
    },
  ],
  // For the guard, which `AppModule` puts in front of every route: who sent the request, and the
  // clock that says whether its sign-in is recent (D-DELETERECENT).
  exports: [AuthenticateAccount, CLOCK],
})
export class AccountsModule {}
