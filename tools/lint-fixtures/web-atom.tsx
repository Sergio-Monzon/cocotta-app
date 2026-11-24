// Linted by `lint:control` as if it were an atom of `shared/ui`: an atom asks for no data. It gets
// it by props from the container of its feature (ADR-0004).
import { createApiClient } from '../../../api/client'; // lint-control: @typescript-eslint/no-restricted-imports
import type { HealthResponse } from '../../../api/client'; // lint-control: @typescript-eslint/no-restricted-imports
import { ApiStatusContainer } from '../../../../features/api-status/api-status-container'; // lint-control: @typescript-eslint/no-restricted-imports
import { healthResponseSchema } from '@cocotta/contracts'; // lint-control: @typescript-eslint/no-restricted-imports
import type { HealthResponse as Contract } from '@cocotta/contracts'; // lint-control: @typescript-eslint/no-restricted-imports
import createClient from 'openapi-fetch'; // lint-control: @typescript-eslint/no-restricted-imports
import { captureException } from '@sentry/react'; // lint-control: @typescript-eslint/no-restricted-imports
import type { ReactNode } from 'react';
import { CodedError } from '../../../errors/coded-error';

export const imported = [
  createApiClient,
  ApiStatusContainer,
  healthResponseSchema,
  createClient,
  captureException,
  CodedError,
];
export type Imported = HealthResponse | Contract;

export async function load(url: string) {
  const response = await fetch(url); // lint-control: no-restricted-globals
  const throughWindow = await window.fetch(url); // lint-control: no-restricted-properties
  return [response, throughWindow];
}

export function ask(client: { GET: (path: string) => Promise<unknown> }) {
  return client.GET('/health'); // lint-control: no-restricted-syntax
}

// What an atom does: it shows what it receives by props.
export function Label({ children }: { children: ReactNode }) {
  return <span>{children}</span>;
}
