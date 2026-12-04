// Linted by `lint:control` as if it were web code: Firebase only enters through the `import()` of
// `shared/identity/identity-loader.ts`, so that the entry chunk carries none of it (ADR-0011).
import { initializeApp } from 'firebase/app'; // lint-control: @typescript-eslint/no-restricted-imports
import { getAuth } from 'firebase/auth'; // lint-control: @typescript-eslint/no-restricted-imports
import { getApp } from '@firebase/app'; // lint-control: @typescript-eslint/no-restricted-imports
export { signOut } from 'firebase/auth'; // lint-control: @typescript-eslint/no-restricted-imports
// Types leave nothing in the bundle, and the loader is not the SDK.
import type { Auth } from 'firebase/auth';
import { createIdentityLoader } from '../../shared/identity/identity-loader';

export const lazily = () => import('firebase/auth'); // lint-control: no-restricted-syntax
export const lazilyToo = () => import(`firebase/app`); // lint-control: no-restricted-syntax
export const lazilyByItsPackage = () => import('@firebase/auth'); // lint-control: no-restricted-syntax
// Its loader, and any other `import()`, stay allowed.
export const loader = () => import('../../shared/identity/identity-loader');
export const imported = [initializeApp, getAuth, getApp, createIdentityLoader];
export type Imported = Auth;
