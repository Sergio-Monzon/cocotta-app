import { inspect } from 'node:util';

import type { LoggerService } from '@nestjs/common';

/**
 * A logger for `createNestApplication` that keeps, in `lines`, everything that NestJS would have
 * logged, as the text that a log would show: an error with its message and its stack.
 */
export function recordingLogger(lines: string[]): LoggerService {
  const record = (...parts: unknown[]): void => {
    lines.push(parts.map((part) => inspect(part, { depth: 5 })).join(' '));
  };
  return {
    log: record,
    error: record,
    warn: record,
    debug: record,
    verbose: record,
    fatal: record,
  };
}
