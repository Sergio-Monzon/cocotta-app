import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

import { CodedError, codeOf } from '../../../src/shared/errors/coded-error';

// The same tests as in `apps/api/test`: each app keeps its own. The text of an error never reaches
// Sentry; the code of a `CodedError` does (ADR-0006, D-SENTRY). So the code has to be a fixed name,
// never a sentence or a value about a person.
describe('CodedError', () => {
  it('carries its code, which is also all of its message', () => {
    const error = new CodedError('RECIPE_NOT_FOUND');

    expect(error).toBeInstanceOf(Error);
    expect(error.name).toBe('CodedError');
    expect(error.code).toBe('RECIPE_NOT_FOUND');
    expect(error.message).toBe('RECIPE_NOT_FOUND');
  });

  it('accepts digits after the first letter', () => {
    expect(new CodedError('HTTP2_STREAM_CLOSED').code).toBe('HTTP2_STREAM_CLOSED');
  });

  it('accepts a code of 64 characters, the longest one', () => {
    const longest = 'A'.repeat(64);

    expect(new CodedError(longest).code).toBe(longest);
  });

  it('keeps the error that caused it', () => {
    const cause = new Error('connection refused');

    expect(new CodedError('RECIPE_NOT_SAVED', { cause }).cause).toBe(cause);
  });

  it.each([
    ['a sentence', 'The recipe was not found'],
    ['lower case', 'recipe_not_found'],
    ['a value glued to the code', 'RECIPE_NOT_FOUND:gluten'],
    ['spaces', 'RECIPE NOT FOUND'],
    ['hyphens', 'RECIPE-NOT-FOUND'],
    ['a leading digit', '404_NOT_FOUND'],
    ['a leading underscore', '_RECIPE'],
    ['a doubled underscore', 'RECIPE__NOT_FOUND'],
    ['a trailing underscore', 'RECIPE_'],
    ['nothing', ''],
    ['more than 64 characters', `A${'_B'.repeat(32)}`],
  ])('refuses %s', (_name, code) => {
    expect(() => new CodedError(code)).toThrow(TypeError);
  });

  it('does not repeat a refused code, which could hold a value', () => {
    expect(() => new CodedError('NO_RECIPE_FOR_marta')).toThrow(
      expect.objectContaining({ message: expect.not.stringContaining('marta') as unknown }),
    );
  });

  it('is the same file as in the API, so that both apps send the same codes in the same way', () => {
    const copy = (app: string) =>
      readFileSync(
        join(import.meta.dirname, `../../../../${app}/src/shared/errors/coded-error.ts`),
        'utf8',
      );

    expect(copy('web')).toBe(copy('api'));
  });
});

describe('codeOf', () => {
  it('gives the code of a coded error', () => {
    expect(codeOf(new CodedError('RECIPE_NOT_FOUND'))).toBe('RECIPE_NOT_FOUND');
  });

  it.each([
    ['an error whose text looks like a code', new Error('RECIPE_NOT_FOUND')],
    ['a text', 'RECIPE_NOT_FOUND'],
    ['an object with a code', { code: 'RECIPE_NOT_FOUND' }],
    ['nothing', undefined],
  ])('gives nothing for %s, which is not a coded error', (_name, error) => {
    expect(codeOf(error)).toBeUndefined();
  });

  it('gives nothing for a coded error whose code was replaced afterwards', () => {
    const error = new CodedError('RECIPE_NOT_FOUND');
    Object.defineProperty(error, 'code', { value: 'marta is celiac' });

    expect(codeOf(error)).toBeUndefined();
  });
});
