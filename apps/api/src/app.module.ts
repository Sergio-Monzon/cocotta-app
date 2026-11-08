import { Module } from '@nestjs/common';
import { APP_FILTER } from '@nestjs/core';

import { HealthModule } from './health/health.module.js';
import { ReportServerErrorsFilter } from './shared/observability/report-server-errors.filter.js';

@Module({
  imports: [HealthModule],
  // Every error that ends in a 5xx goes to Sentry, when it is on (ADR-0006).
  providers: [{ provide: APP_FILTER, useClass: ReportServerErrorsFilter }],
})
export class AppModule {}
