// Linted by `lint:control` as if it were domain code. See `tools/lint-control.mjs`.
// A comment `lint-control: <rule>` says that ESLint must report that rule on that line.
import { siblingRule } from './sibling.js';
import { contract } from '@cocotta/contracts'; // lint-control: @typescript-eslint/no-restricted-imports
import type { Contract } from '@cocotta/contracts'; // lint-control: @typescript-eslint/no-restricted-imports
import { app } from '../../../apps/api/src/main.js'; // lint-control: @typescript-eslint/no-restricted-imports
import { tokens } from '../../tokens/src/index.js'; // lint-control: @typescript-eslint/no-restricted-imports
import { repository } from '../adapters/persistence/repository.js'; // lint-control: @typescript-eslint/no-restricted-imports
import { far } from '../../../elsewhere.js'; // lint-control: @typescript-eslint/no-restricted-imports
import { readFile } from 'node:fs'; // lint-control: @typescript-eslint/no-restricted-imports
import { z } from 'zod'; // lint-control: @typescript-eslint/no-restricted-imports
import { captureException } from '@sentry/core'; // lint-control: @typescript-eslint/no-restricted-imports
import nodePath = require('node:path'); // lint-control: @typescript-eslint/no-restricted-imports
export { contract as reexported } from '@cocotta/contracts'; // lint-control: @typescript-eslint/no-restricted-imports

export const imported = [
  siblingRule,
  contract,
  app,
  tokens,
  repository,
  far,
  readFile,
  z,
  captureException,
  nodePath,
];
export type Imported = Contract;

export const now = Date.now(); // lint-control: no-restricted-properties
export const nowByName = Date['now'](); // lint-control: no-restricted-properties
export const { now: destructured } = Date; // lint-control: no-restricted-properties
export const chance = Math.random(); // lint-control: no-restricted-properties
export const today = new Date(); // lint-control: no-restricted-syntax
export const todayAsText = Date(); // lint-control: no-restricted-syntax

// The instant given as an argument is exactly what the domain should do.
export const given = (instant: number) => new Date(instant);
export const smallest = Math.min(1, 2);
