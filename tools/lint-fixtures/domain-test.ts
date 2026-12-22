// Linted by `lint:control` as if it were a domain test. Tests may use their test libraries,
// but they do not reach into other layers either.
import { describe } from 'vitest';
import * as fc from 'fast-check';
import { contract } from '@cocotta/contracts'; // lint-control: @typescript-eslint/no-restricted-imports
import { app } from '../../../apps/api/src/main.js'; // lint-control: @typescript-eslint/no-restricted-imports

export const imported = [describe, fc, contract, app];
export const now = Date.now(); // lint-control: no-restricted-properties
