import { Catch, HttpException, HttpStatus, type ArgumentsHost } from '@nestjs/common';
import { BaseExceptionFilter } from '@nestjs/core';
import { captureException } from '@sentry/nestjs';

/**
 * Reports to Sentry every error that ends in a 5xx answer, and leaves the answer to NestJS. A 4xx
 * is an expected answer to a wrong request, so it is not reported (ADR-0006).
 *
 * Without a DSN the SDK is never initialised, and `captureException` does nothing.
 *
 * Sentry's own `SentryGlobalFilter` is not used: it skips every `HttpException`, also a 503.
 */
@Catch()
export class ReportServerErrorsFilter extends BaseExceptionFilter {
  override catch(exception: unknown, host: ArgumentsHost): void {
    if (this.statusOf(exception) >= 500) {
      captureException(exception, {
        mechanism: { type: 'auto.http.nestjs.exception_filter', handled: false },
      });
    }
    super.catch(exception, host);
  }

  /** The status that `BaseExceptionFilter` answers with, worked out the same way. */
  private statusOf(exception: unknown): number {
    if (exception instanceof HttpException) return exception.getStatus();
    if (this.isHttpError(exception)) return exception.statusCode;
    return HttpStatus.INTERNAL_SERVER_ERROR;
  }
}
