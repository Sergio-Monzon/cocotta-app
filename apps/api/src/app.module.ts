import { type DynamicModule, Module } from '@nestjs/common';
import { APP_FILTER } from '@nestjs/core';

import { HealthModule } from './health/health.module.js';
import { DatabaseModule } from './shared/database/database.module.js';
import { ReportServerErrorsFilter } from './shared/observability/report-server-errors.filter.js';

/** What the running API takes from its environment, read and checked by `main.ts`. */
export interface AppSettings {
  databaseUrl: string;
}

/**
 * Every route of the API. On its own it has no database, which is all that the OpenAPI document and
 * the HTTP tests of `/health` need. `forRoot` is the API that runs, with its pool.
 */
@Module({
  imports: [HealthModule],
  // Every error that ends in a 5xx goes to Sentry, when it is on (ADR-0006).
  providers: [{ provide: APP_FILTER, useClass: ReportServerErrorsFilter }],
})
export class AppModule {
  static forRoot({ databaseUrl }: AppSettings): DynamicModule {
    return { module: AppModule, imports: [DatabaseModule.forRoot(databaseUrl)] };
  }
}
