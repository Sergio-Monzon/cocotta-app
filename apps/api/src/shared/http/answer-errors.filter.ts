import { type ArgumentsHost, Catch, HttpException, type HttpServer, Logger } from '@nestjs/common';
import type { AbstractHttpAdapter } from '@nestjs/core';

import { RetryLaterError } from '../errors/retry-later-error.js';
import { ReportServerErrorsFilter } from '../observability/report-server-errors.filter.js';
import { errorAnswerOf } from './error-answers.js';

/** The same name as the logger of NestJS for the errors it answers, so the logs read the same. */
const logger = new Logger('ExceptionsHandler');

/**
 * The global filter of the API. Our code only throws `CodedError` (`CLAUDE.md`), and this is where
 * one whose code is in the contract (`error-answers.ts`) becomes its HTTP answer: its status, and a
 * body with that status and the code, nothing else (`ApiError`, ADR-0011).
 *
 * Everything else is left to `ReportServerErrorsFilter`, which this extends: it reports to Sentry
 * what ends in a 5xx, and NestJS answers it as before (ADR-0006).
 */
@Catch()
export class AnswerErrorsFilter extends ReportServerErrorsFilter {
  override catch(exception: unknown, host: ArgumentsHost): void {
    const answer = errorAnswerOf(exception);
    // A 4xx is the expected answer to a wrong request, so it is neither reported nor logged: NestJS
    // sends an `HttpException` exactly that way, with its object as the body.
    if (answer !== undefined && answer.statusCode < 500) {
      // When to try again, as HTTP says for a 429 (D-RATELIMIT, ADR-0017): only a number of seconds.
      if (exception instanceof RetryLaterError) {
        host
          .switchToHttp()
          .getResponse<{ header: (name: string, value: string) => void }>()
          .header('retry-after', String(exception.seconds));
      }
      super.catch(new HttpException(answer, answer.statusCode), host);
      return;
    }
    // A 5xx goes to Sentry as it is, so that its code reaches it, and then to `handleUnknownError`.
    super.catch(exception, host);
  }

  /**
   * Where NestJS answers 500 to an error that is not an `HttpException`, after it was reported. A
   * coded error with a status of its own, such as the 503 of a provider that does not answer, gets
   * that status and its body instead, and is logged as NestJS logs any other: its code and its stack.
   */
  override handleUnknownError(
    exception: unknown,
    host: ArgumentsHost,
    applicationRef: AbstractHttpAdapter | HttpServer,
  ): void {
    const answer = errorAnswerOf(exception);
    if (answer === undefined) {
      super.handleUnknownError(exception, host, applicationRef);
      return;
    }
    const response: unknown = host.getArgByIndex(1);
    if (applicationRef.isHeadersSent(response)) {
      applicationRef.end(response);
    } else {
      applicationRef.reply(response, answer, answer.statusCode);
    }
    logger.error(exception);
  }
}
