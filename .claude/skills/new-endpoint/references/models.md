# The models of a new endpoint

Paths starting with `src/` or `test/` are under `apps/api/`. The tests mirror `src`.

## The four endpoints of M2

| Endpoint | Access | Use case | Copy its way of |
| --- | --- | --- | --- |
| `POST /accounts` | `public` | `src/accounts/application/use-cases/sign-up.ts` | The rules of the domain in order, each with its code; a transaction through a port (`SignUpStore.inTransaction`); a counter written outside the transaction that rolls back (`countTakenEmailAttempt`, D-CODEATTEMPTS); deleting the user created before a failed commit (D-SIGNUPORPHAN); at most two at once, refused before the transaction opens (D-SIGNUPBUSY) |
| `GET /me` | `signed-in` | `src/accounts/application/use-cases/get-my-account.ts` | A read with no transaction; a response with only what the web needs, and what it leaves out written in ADR-0011 |
| `PATCH /me` | `verified` | `src/accounts/application/use-cases/update-my-account.ts` | The domain rule before the transaction; `lock`, then write only what was sent; an empty body changes nothing |
| `PATCH /me/alias` | `fresh-session` | `src/accounts/application/use-cases/change-alias.ts` | `@RequireFreshSession()`; a 409 with its reason in ADR-0011; the same request again answers 200; a key reserved with `ON CONFLICT DO NOTHING` (`src/accounts/adapters/persistence/alias-keys.ts`) |

## Where each piece lives

| Piece | `POST /accounts` | `/me` |
| --- | --- | --- |
| Contract | `packages/contracts/src/accounts/sign-up.ts` | `packages/contracts/src/accounts/me.ts` |
| Controller | `src/accounts/adapters/http/accounts.controller.ts` | `src/accounts/adapters/http/me.controller.ts` |
| Ports | `sign-up-store.ts`, `invitation-code-hash.ts`, `account-ids.ts` and `identity-provider.ts` in `src/accounts/application/ports/`, and `src/shared/clock/clock.ts` | `src/accounts/application/ports/account-settings-store.ts` and the clock |
| Adapter | `src/accounts/adapters/persistence/kysely-sign-up-store.ts` | `src/accounts/adapters/persistence/kysely-account-settings-store.ts` |
| Wiring | `src/accounts/accounts.module.ts` | The same |
| Unit tests | `test/accounts/application/sign-up.test.ts` | `test/accounts/application/my-account.test.ts` and `change-alias.test.ts` |
| HTTP tests | `test/accounts/adapters/http/sign-up.http.test.ts` | `test/accounts/adapters/http/me.http.test.ts` |
| Integration | `test/integration/accounts/sign-up.test.ts` | `test/integration/accounts/me.test.ts` |

## The shared pieces

| Piece | Path | What it does |
| --- | --- | --- |
| `@ContractBody(schema)` | `src/shared/http/contract-body.ts` | Checks the body and refuses with 400 `REQUEST_BODY_INVALID`, without the messages of Zod |
| The access decorators | `src/shared/auth/access.ts` | `@Public()`, `@AllowUnverifiedEmail()` and `@RequireFreshSession()`; none means `verified` |
| `@CurrentAccount()` | `src/shared/auth/current-account.decorator.ts` | The `SignedInAccount` of the guard, never the token |
| The matrix | `src/shared/auth/authorization-matrix.ts` | Who may call each endpoint. `pnpm openapi:generate` stops without the entry |
| `CODES` | `src/shared/errors/codes.ts` | Every code of a `CodedError` (`src/shared/errors/coded-error.ts`) |
| The statuses | `src/shared/http/error-answers.ts` | The one table of statuses, which the compiler checks against `API_ERROR_CODES` |
| `AnswerErrorsFilter` | `src/shared/http/answer-errors.filter.ts` | Answers `{ statusCode, code }`, and reports a 5xx to Sentry, never a 4xx |
| `API_ERROR` | `src/shared/openapi/authorization.ts` | The body of an error, for `@Api…Response({ schema: API_ERROR })`. It also writes the guard's 401, 403 and 503 from the matrix |
| `ApiError` | `packages/contracts/src/errors/api-error.ts` | `API_ERROR_CODES`, the codes the web can act on |

## The test support

| Support | Path | What it gives |
| --- | --- | --- |
| `testingAppModule` | `test/support/testing-app.ts` | `AppModule` with its guard and filter, and a stand-in for each port that reaches the pool or Identity Platform |
| `fakeIdentity`, `fakeAccounts` and `identityOf` | `test/support/fakes.ts` | Tokens by name, accounts by id, and `revokedSession`, which only `checkRevoked` refuses |
| `fakeAccountSettingsStore` and `settingsOf` | `test/support/account-settings-fakes.ts` | The port of `/me` in memory, with the order of its steps |
| `fakeSignUpStore` and `fixedClock` | `test/support/sign-up-fakes.ts` | The tables of the sign-up, and a clock that stands still |
| `recordingLogger` | `test/support/recording-logger.ts` | The logs of the app, to check what they never hold |
| `ProbeController` | `test/support/probe.controller.ts` | A test route for each access level |
| `startFakeSentry` | `test/shared/observability/fake-sentry.ts` | A local Sentry, never sentry.io |
| Postgres | `test/integration/support/postgres.ts` | `startPostgres`, `createEmptyDatabase` and `migrateUp` |
| The emulator | `test/integration/support/firebase-auth.ts` | `startFirebaseAuthEmulator`, built from `docker/firebase-auth` |
| Rows | `test/integration/support/invitations.ts` and `accounts.ts` | An invitation or an account, inserted straight into its table |
| `startIdentityProxy` | `test/integration/support/identity-proxy.ts` | An Identity Platform that loses its answers, between the SDK and the emulator |

## The matrix tests

They walk `AUTHORIZATION_MATRIX`, so a new entry needs no new test there:

- `test/shared/auth/authorization-matrix.test.ts` compares it with `apps/api/openapi.json`;
- `test/shared/auth/authorization-enforcement.http.test.ts` sends each endpoint no session, an unverified email, a verified one and a revoked session, and checks the guard against `access`.

## Integration

`test/integration/accounts/me.test.ts` is the model. It starts `AppModule.forRoot` with the database and the emulator's project, stubs `FIREBASE_AUTH_EMULATOR_HOST` with `vi.stubEnv` before the module, overrides `CLOCK`, and creates each account as a person does, with `POST /accounts`. Its cases to copy:

- `another account`: the session of one account never reads nor changes the row of another, and a body that names its id answers 400;
- `keeps two changes that the same account sends at once` and `gives a new alias to only one of two accounts that ask for it at once`: two requests in `Promise.all`, then the row;
- `finds no account for an id without a row, with or without a lock`: the port itself, from `app.get(TOKEN)`.

`test/integration/accounts/sign-up.test.ts` adds the check of D-SIGNUPPASS: after each request, a recognisable test password is in no answer, no output of the process, no log and no event of the fake Sentry.

## The commands

| What | Command |
| --- | --- |
| One fast test | `pnpm exec vitest run --project api <path>` |
| The fast tests of the API | `pnpm test:api` |
| Integration, with Docker | `pnpm test:integration` |
| Coverage, with Docker | `pnpm test:coverage` |
| The document and the client | `pnpm openapi:generate` and `pnpm client:generate`, checked by `pnpm openapi:check` and `pnpm client:check` |
