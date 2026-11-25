import { type DynamicModule, Inject, Module, type OnApplicationShutdown } from '@nestjs/common';
import type { Kysely } from 'kysely';

import { createDatabase, type Database } from './database.js';

/**
 * Identifies the one Kysely of the API before NestJS. A persistence adapter receives it with
 * `@Inject(DATABASE)`, and only persistence adapters do (ADR-0004).
 */
export const DATABASE = Symbol('DATABASE');

/**
 * The pool of the whole API. `forRoot` opens it once, in `AppModule.forRoot`, and every module can
 * inject it without importing this one, because a second import would open a second pool.
 */
@Module({})
export class DatabaseModule implements OnApplicationShutdown {
  constructor(@Inject(DATABASE) private readonly db: Kysely<Database>) {}

  static forRoot(connectionString: string): DynamicModule {
    return {
      module: DatabaseModule,
      global: true,
      // `createDatabase` connects on the first query, not here, so the API starts even when the
      // database is asleep or unreachable.
      providers: [{ provide: DATABASE, useFactory: () => createDatabase(connectionString) }],
      exports: [DATABASE],
    };
  }

  /**
   * Closes the pool when the app shuts down, also on SIGTERM (`createApp`). This hook runs after
   * the HTTP server has closed and the requests in progress have ended, so none of them loses its
   * connection halfway. Without it, the open connections would keep the process alive until Cloud
   * Run or Docker kills it.
   */
  async onApplicationShutdown(): Promise<void> {
    await this.db.destroy();
  }
}
