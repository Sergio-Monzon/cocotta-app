# Pitfalls that M2 hit

Each one cost a review finding, a failed run or a mutation from T5 to T7. Paths starting with `src/` or `test/` are under `apps/api/`, and the feature document is [`m2-cuentas.md`](../../../../odd/tasks/m2-cuentas.md).

- **The error of the Admin SDK keeps the failed request,** with the password and the email: translate each one to a `CodedError` with no cause, and never forward or chain it ([API rules](../../../rules/api.md), «Identidad»).
- **The messages of Zod name the fields and the rules, and could echo the input:** a body goes through `@ContractBody`, never `@Body()` with the pipe of NestJS (`src/shared/http/contract-body.ts`).
- **The Dedupe integration of Sentry drops an event identical to the previous one,** so two failures from the same line arrive as one: never promise an event per failure, and read the second one in the logs (D-ORPHANVISIBLE; [ADR-0011](../../../../docs/adr/0011-identidad-y-sesiones.md), «Supuestos»).
- **The fake stores copy their state per transaction and lock nothing,** so a race never shows in a unit or HTTP test: prove it in integration, against Postgres (`test/support/account-settings-fakes.ts`).
- **`lock` without `FOR UPDATE` lets two writes pass the same check:** the mutation answered `[200, 200]` (tramo 7 in the feature document; [ADR-0013](../../../../docs/adr/0013-alias-uts39.md) § 7).
- **`AppModule` alone has no pool and no Firebase app:** a new port whose adapter needs either needs a stand-in in `testingAppModule`, or no HTTP test can build the app ([ADR-0004](../../../../docs/adr/0004-capas-y-datos.md), «La conexión y el esquema»).
- **The enforcement test reads `ACCOUNT_NOT_FOUND` as a refusal of the guard:** a route that answers it for a missing row needs that row in the test's stand-in (`test/shared/auth/authorization-enforcement.http.test.ts`).
- **The emulator always asks for the user and its revocation,** so only the unit and HTTP tests, with `revokedSession`, see whether a route asks for `checkRevoked` (ADR-0011, D-FRESHSESSION).
- **A transaction open while Identity Platform answers holds one of the 5 connections of the pool:** the sign-up takes at most 2 at once (D-SIGNUPBUSY, ADR-0011).
- **A write to Identity Platform takes no deadline:** abandoned, it could still create something later. Only a read does (D-VERIFYDEADLINE, D-SIGNUPORPHAN).
- **The serializer only checks objects:** a text or `null` passes unchecked, and a list takes the schema of its element ([API rules](../../../rules/api.md), «Endpoints»).
- **A body that is not JSON never reaches the contract:** Fastify refuses it with a 400 and its own text, not `REQUEST_BODY_INVALID` (ADR-0011, «El cuerpo de los errores»).
- **A literal with the shape of a JWT in a test trips gitleaks:** build tokens in a helper, as `test/support/identity-platform.ts` does.
- **NestJS logs its start:** empty the recorded logs after `app.init()`, before checking them (`test/accounts/adapters/http/me.http.test.ts`).
- **Coverage may count the decorators that Oxc compiles as branches** ([ADR-0005](../../../../docs/adr/0005-puertas-de-calidad.md), «Supuestos sin verificar»): read the report before writing a test for one, and never ignore it.
- **The integration tests pass the first time,** once the code is written: their RED comes from the mutations.
- **Under `pnpm test:coverage`, containers and slow tests of `tools/` can time out** from the load: run it again before touching the code (progress of T6 and of tramo 6).
- **`packages/contracts` has no test project:** a contract is tested from the API, in the HTTP and OpenAPI tests (tramo 7, «Sin hacer»).
