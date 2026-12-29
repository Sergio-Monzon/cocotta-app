import { type DynamicModule, Module } from '@nestjs/common';
import { APP_FILTER, APP_GUARD } from '@nestjs/core';

import { AccountsModule } from './accounts/accounts.module.js';
import { SessionGuard } from './accounts/adapters/http/session.guard.js';
import { CollectionsModule } from './collections/collections.module.js';
import {
  ACCOUNT_REQUEST_LIMITER,
  PER_ACCOUNT_PER_MINUTE,
  RequestLimiter,
} from './shared/http/request-limiter.js';
import { IdentityModule } from './accounts/adapters/identity/identity.module.js';
import type { IdentitySettings } from './accounts/adapters/identity/identity-settings.js';
import { HealthModule } from './health/health.module.js';
import { MarksModule } from './marks/marks.module.js';
import type { PhotoStorageSettings } from './recipes/adapters/storage/photo-storage-settings.js';
import { PhotoStorageModule } from './recipes/photo-storage.module.js';
import { RecipesModule } from './recipes/recipes.module.js';
import { DatabaseModule } from './shared/database/database.module.js';
import { AnswerErrorsFilter } from './shared/http/answer-errors.filter.js';

/** What the running API takes from its environment, read and checked by `main.ts`. */
export interface AppSettings {
  databaseUrl: string;
  identity: IdentitySettings;
  photos: PhotoStorageSettings;
}

/**
 * Every route of the API, behind the guard and the filter. The guard needs the pool and the Firebase
 * app, and the photos need their storage, which only `forRoot` adds, the API that runs: on its own, this module is what the OpenAPI
 * document reads, without running any provider, and the tests give it stand-ins for both.
 */
@Module({
  imports: [HealthModule, AccountsModule, RecipesModule, CollectionsModule, MarksModule],
  providers: [
    // Every route of every module, also those of a test, asks for a session with a verified email
    // unless it says otherwise: it denies by default (ADR-0011).
    {
      provide: ACCOUNT_REQUEST_LIMITER,
      useFactory: () => new RequestLimiter(PER_ACCOUNT_PER_MINUTE),
    },
    { provide: APP_GUARD, useClass: SessionGuard },
    // Answers a coded error with its status and body, and sends to Sentry, when it is on, every
    // error that ends in a 5xx (ADR-0006, ADR-0011).
    { provide: APP_FILTER, useClass: AnswerErrorsFilter },
  ],
})
export class AppModule {
  static forRoot({ databaseUrl, identity, photos }: AppSettings): DynamicModule {
    return {
      module: AppModule,
      imports: [
        DatabaseModule.forRoot(databaseUrl),
        IdentityModule.forRoot(identity),
        PhotoStorageModule.forRoot(photos),
      ],
    };
  }
}
