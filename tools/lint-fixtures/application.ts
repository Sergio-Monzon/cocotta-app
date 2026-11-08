// Linted by `lint:control` as if it were a use case.
import { Injectable } from '@nestjs/common'; // lint-control: @typescript-eslint/no-restricted-imports
import { Kysely } from 'kysely'; // lint-control: @typescript-eslint/no-restricted-imports
import { sql } from 'kysely/helpers/postgres'; // lint-control: @typescript-eslint/no-restricted-imports
import { Pool } from 'pg'; // lint-control: @typescript-eslint/no-restricted-imports
import { createDatabase } from '../../../shared/database/database.js'; // lint-control: @typescript-eslint/no-restricted-imports
import { KyselyRepository } from '../../adapters/persistence/repository.js'; // lint-control: @typescript-eslint/no-restricted-imports
import { adapters } from '../../adapters'; // lint-control: @typescript-eslint/no-restricted-imports
import { healthResponseSchema } from '@cocotta/contracts'; // lint-control: @typescript-eslint/no-restricted-imports
import type { HealthResponse } from '@cocotta/contracts'; // lint-control: @typescript-eslint/no-restricted-imports
import { schema } from '../../../../../../packages/contracts/src/index.js'; // lint-control: @typescript-eslint/no-restricted-imports
import { captureException } from '@sentry/nestjs'; // lint-control: @typescript-eslint/no-restricted-imports
import { startSentry } from '../../../shared/observability/start-sentry.js'; // lint-control: @typescript-eslint/no-restricted-imports
import { parseAliasFormat } from '@cocotta/domain';
import type { RecipeRepository } from '../ports/recipe-repository.js';

export const imported = [
  Injectable,
  Kysely,
  sql,
  Pool,
  createDatabase,
  KyselyRepository,
  adapters,
  healthResponseSchema,
  schema,
  captureException,
  startSentry,
  parseAliasFormat,
];
export type Imported = RecipeRepository | HealthResponse;
