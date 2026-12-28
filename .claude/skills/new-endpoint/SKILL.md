---
name: new-endpoint
description: 'Trigger: new API endpoint, route, controller, use case, port, authorization matrix entry. Build a NestJS endpoint from its contract, test-first, in three layers of tests.'
license: MIT
metadata:
  author: 'cocotta'
  version: '1.0'
---

## Activation Contract

Load when asked for a new endpoint of `apps/api`, a method and a path with its contract, use case, port and adapter, as the four of M2 (`POST /accounts`, `GET /me`, `PATCH /me`, `PATCH /me/alias`) and those of M3 onward: recipes, photos, marks. Not for changing what an existing endpoint does, a migration-only change or a web-only change.

## Hard Rules

- The [API rules](../../rules/api.md) and the ADRs rule over this skill, which points to them and never restates them. If they disagree, they win: say so.
- Never invent a product decision: the G2 text of a new code, a field about a person, or anything no ADR decides. Stop, ask the PO and record the question.
- No route with a session takes an account id from the path or the body. The account comes from `@CurrentAccount()`, every request body is a `z.strictObject`, and the account's own data lives under `/me`.
- The guard denies by default: no decorator means `verified`. The decorator goes on the method, never on the controller, and the matrix entry goes in the same commit as its route.
- `application` imports no `@nestjs/*`, Kysely, `pg`, `shared/database`, adapter, Sentry or `@cocotta/contracts`. ESLint refuses them (ADR-0004).
- Our code throws only `new CodedError(CODES.<NAME>)`, with no cause, never an `HttpException`. No secret or personal value reaches an error, a log or Sentry (D-SENTRY, D-SIGNUPPASS).
- Tests first: RED, then GREEN. Never lower a threshold, ignore or exclude coverage, write filler tests or use `--no-verify`.

## Decision Gates

| Question | Answer |
| --- | --- |
| Whose data? | The session's own account: under `/me`. Anything else with an owner, such as a recipe, takes its own id in the path, and the use case checks the owner and what is public |
| Who may call it? | `@Public()`: no session, with its reason in the matrix and the ADR; today only `/health`, the sign-up and what is published, under `/public` (ADR-0018). `@AllowUnverifiedEmail()`: what the web needs before the email is verified; today only `GET /me`. No decorator: `verified`, the default. `@RequireFreshSession()`: only what cannot be undone, with its reason in ADR-0011 |
| Which status? | 400: the body breaks the contract or a rule of the domain. 404: the resource does not exist, or belongs to another account and is not public, so its existence never leaks; the module's ADR confirms it. 409: a conflict with the existing state, temporary (`ALIAS_CHANGE_TOO_SOON`) or not (`ALIAS_UNAVAILABLE`). 410: it existed and no longer works. 503: later can work. 401 and 403 are the guard's. Each new code and status goes in the ADR with its reason |
| Reads a row, then writes it? | One transaction through the port, `lock` (`SELECT … FOR UPDATE`) first. The domain rules that need no row go before it |
| Must a write survive a rollback? | Another method of the port, on the pool, outside the transaction (D-CODEATTEMPTS) |
| Calls Identity Platform or another service? | A call inside a transaction holds a connection: bound how many run at once (D-SIGNUPBUSY). A read may take a deadline, a write never (D-VERIFYDEADLINE) |
| A method or header that CORS lacks? | Add it in `src/shared/http/cors.ts` (ADR-0002) |
| A new code that the web shows? | Its text comes from G2's catalog: a PO question, never a text of yours |

## Execution Steps

Paths starting with `src/` or `test/` are under `apps/api/`.

1. Read the feature document in `odd/tasks/`, the [models](references/models.md) and the [pitfalls](references/pitfalls.md). Write down the route, its access, each status with its code, and the PO questions. Stop while a product decision is open.
2. **Contract** in `packages/contracts/src/<module>/`, exported from `packages/contracts/src/index.ts`: the body as a `z.strictObject` that checks shape only, and the response with only what the web needs. A code the web can act on joins `API_ERROR_CODES` (`packages/contracts/src/errors/api-error.ts`), with a comment on its status.
3. **Domain:** a new pure rule goes to `packages/domain`, test-first, at 100 % with `pnpm test:domain` ([domain rules](../../rules/domain.md)).
4. **Port:** the interface and its `Symbol` token in `src/<module>/application/ports/`, with `inTransaction` and `lock` if it writes. Its fake goes in `test/support/` and, if its adapter needs the pool or Identity Platform, its stand-in in `testingAppModule` (`test/support/testing-app.ts`).
5. **RED:** the use case's unit tests with fakes (`test/<module>/application/`), its HTTP tests with `testingAppModule` (`test/<module>/adapters/http/<name>.http.test.ts`), and each new code in `test/shared/errors/codes.test.ts` and `test/shared/http/error-answers.test.ts`. Run `pnpm exec vitest run --project api <test>`: they fail.
6. **Use case** in `src/<module>/application/use-cases/`: a plain class that receives `SignedInAccount` from its handler, checks the domain first, then works in `inTransaction` with `lock`. Each code goes in `src/shared/errors/codes.ts`, and each one the web can act on, with its status, in `src/shared/http/error-answers.ts`.
7. **Adapter** in `src/<module>/adapters/persistence/`: Kysely, every value a parameter, every statement naming its row by id, `forUpdate()` in `lock`. A refusal of the table is a named constraint; a new table follows «Migraciones y semillas» of the rules.
8. **Controller** in `src/<module>/adapters/http/`: the access decorator, if any, on the method; `@ContractBody(schema)` and `@CurrentAccount()`; `StandardSchemaSerializerInterceptor` with `@SerializeOptions({ schema })`; `@ApiOkResponse({ standardSchema })` from the same schema, and each error status with `schema: API_ERROR`; the handler returns the contract's type. Wire `src/<module>/<module>.module.ts` with `useFactory` and `inject` by token; a new module joins `src/app.module.ts`. GREEN.
9. **Matrix:** the entry in `src/shared/auth/authorization-matrix.ts`, with a comment on why. Then `pnpm openapi:generate` and `pnpm client:generate`, and commit `apps/api/openapi.json` and `apps/web/src/shared/api/schema.d.ts`. Add the route to `test/shared/openapi/openapi-document.test.ts`. The matrix tests walk the matrix, so they cover the new entry by themselves.
10. **Integration** in `test/integration/<module>/`, with `AppModule.forRoot` on Postgres and the emulator ([models](references/models.md#integration)): every status and code; another account that tries to read or change what is not its own; two requests at once wherever it writes; and no secret of the request in the logs or the fake Sentry.
11. **Mutations:** break each key rule (the id in the `WHERE`, `FOR UPDATE`, the access decorator, a status, the order of the checks), run the tests, write down which fail, and undo. One that no test catches needs a test.
12. **Docs:** the module's ADR (ADR-0011 for accounts) with its routes, statuses, codes and choices; `.claude/rules/api.md` if a new rule appears; the feature document with the [entry](assets/feature-entry.md).
13. **Checks:** `pnpm format:check`, `pnpm lint`, `pnpm typecheck`, `pnpm lint:control`, `pnpm check:no-coverage-ignore`, `pnpm test`, `pnpm test:coverage`, `pnpm test:integration`, `pnpm openapi:check`, `pnpm client:check` and `pnpm test:e2e`, and `pnpm test:domain` if the domain changed. Then each work-unit commit and the reviews of `CLAUDE.md` («Qué revisión usar»): `gentle-ai review assess` after each commit; `security-review` for login, permissions, photos, signed URLs or secrets; `judgment-day`, one round, for the allergen filter, marks or delivery.

## Output Contract

The files created; the route, its access and each status with its code and ADR; the PO questions; RED and GREEN per layer; each mutation with the tests that failed; each check as `<command>: <observed result>`.

## References

- [models](references/models.md), [pitfalls](references/pitfalls.md) and the [entry](assets/feature-entry.md).
- [API rules](../../rules/api.md) and [domain rules](../../rules/domain.md).
- [ADR-0004](../../../docs/adr/0004-capas-y-datos.md) (layers), [ADR-0011](../../../docs/adr/0011-identidad-y-sesiones.md) (guard, access, error body, `/me`), [ADR-0006](../../../docs/adr/0006-observabilidad.md) (Sentry), [ADR-0005](../../../docs/adr/0005-puertas-de-calidad.md) (gates and coverage).
