import {
  type DynamicModule,
  Inject,
  Logger,
  Module,
  type OnApplicationBootstrap,
  type OnApplicationShutdown,
} from '@nestjs/common';
import { applicationDefault, deleteApp, initializeApp, type App } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';

import { IDENTITY_PROVIDER } from '../../application/ports/identity-provider.js';
import { FirebaseIdentityProvider } from './firebase-identity-provider.js';
import type { IdentitySettings } from './identity-settings.js';

/** The Firebase app of the API, which only this module sees. */
const FIREBASE_APP = Symbol('FIREBASE_APP');

/**
 * Its own name, not the default app: nothing else in the process can take it or delete it, and a
 * second one would be refused by the SDK, as a second pool would be a mistake.
 */
const FIREBASE_APP_NAME = 'cocotta-api';

/**
 * The identity provider of the whole API. `forRoot` creates its Firebase app once, in
 * `AppModule.forRoot`, and every module can inject `IDENTITY_PROVIDER` without importing this one,
 * like the pool of `DatabaseModule`.
 */
@Module({})
export class IdentityModule implements OnApplicationBootstrap, OnApplicationShutdown {
  private readonly logger = new Logger(IdentityModule.name);

  constructor(
    @Inject(FIREBASE_APP) private readonly app: App,
    // The one that `forRoot` creates below, with the check that the port does not have.
    @Inject(IDENTITY_PROVIDER) private readonly identity: FirebaseIdentityProvider,
  ) {}

  static forRoot({ projectId }: IdentitySettings): DynamicModule {
    return {
      module: IdentityModule,
      global: true,
      providers: [
        {
          provide: FIREBASE_APP,
          // In Cloud Run, the credentials are those of the service account of the service. The
          // project is always given: the SDK would otherwise guess it from the machine. Nothing
          // connects here: `onApplicationBootstrap` does, before the API listens.
          useFactory: () =>
            initializeApp({ credential: applicationDefault(), projectId }, FIREBASE_APP_NAME),
        },
        {
          provide: IDENTITY_PROVIDER,
          // `getAuth` reads `FIREBASE_AUTH_EMULATOR_HOST` now, once, and the Auth service keeps that
          // answer while the app lives. `main.ts` has already refused the variable where it could
          // be real (`readIdentitySettings`).
          useFactory: (app: App) => new FirebaseIdentityProvider(getAuth(app)),
          inject: [FIREBASE_APP],
        },
      ],
      exports: [IDENTITY_PROVIDER],
    };
  }

  /** Run by `listen` before it listens: if the check fails, the API does not start (ADR-0011). */
  async onApplicationBootstrap(): Promise<void> {
    await this.identity.checkConnection();
  }

  /**
   * Deletes the Firebase app when the API shuts down, also on SIGTERM (`createApp`), after the HTTP
   * server has closed, so no request in progress loses it. It frees what the SDK keeps open.
   *
   * A failure does not stop the shutdown: the pool still has to close, and the process to end. It is
   * logged with a fixed text, not the error of the SDK, which is not ours to repeat. NestJS 12.5.1
   * would also catch it, and log it whole; this does not depend on that.
   */
  async onApplicationShutdown(): Promise<void> {
    try {
      await deleteApp(this.app);
    } catch {
      this.logger.error(
        'Could not delete the Firebase app while shutting down; shutting down anyway.',
      );
    }
  }
}
