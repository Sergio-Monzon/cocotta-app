---
paths:
  - 'apps/api/**'
---

# Reglas de la API

## Capas (ADR-0004)

- Módulos por capacidad de negocio: `apps/api/src/<módulo>/application/{use-cases,ports}` y `apps/api/src/<módulo>/adapters/{http,persistence,...}`. En `apps/api/src/shared/` solo lo que es de verdad transversal.
- `application` no importa `@nestjs/*`, Kysely ni `packages/contracts`. El módulo de NestJS conecta adaptadores y puertos con `useFactory`.
- Los casos de uso no son dominio: las reglas puras van a `packages/domain`, y los casos de uso cuentan para el 80 %.
- Los esquemas Zod van a `packages/contracts`. El caso de uso devuelve su propio tipo, y el adaptador HTTP lo entrega como contrato.

## Endpoints

- Cada respuesta se valida contra el contrato con `StandardSchemaSerializerInterceptor` y `@SerializeOptions({ schema })`.
- Cada respuesta se documenta desde el mismo esquema, con `@ApiOkResponse({ standardSchema })`. Si cambia una ruta o un contrato, ejecuta `pnpm openapi:generate` y sube `apps/api/openapi.json`.
- Ese interceptor solo valida objetos: un texto o `null` pasan sin validar. En una lista valida cada elemento, así que el esquema es el del elemento, no el de la lista.
- Las pruebas HTTP pasan por el adaptador real de Fastify, con `app.inject`.
- Las dependencias de un controlador van en el constructor con su tipo, sin `@Inject()`, salvo los puertos, que necesitan su _token_.
- CORS deniega por defecto. Los orígenes salen de `CORS_ALLOWED_ORIGINS`, nunca `*`, y un endpoint con un método nuevo lo añade en `shared/http/cors.ts` (ADR-0002).

## Configuración

- Cada variable de entorno se lee al arrancar con una función pura y probada, como `parsePort` en `shared/http/port.ts`. Un valor que no puede ser correcto impide arrancar, con un mensaje que nombra la variable. El mensaje repite el valor solo si no es un secreto.
- **Una variable que es un secreto,** como `DATABASE_URL`, falla con un `CodedError` cuyo código nombra la variable (`DATABASE_URL_INVALID`), sin el valor y sin causa, porque el error de `new URL()` guarda la URL en su `input` (`shared/database/database-url.ts`). Una prueba comprueba que ni el mensaje, ni la pila, ni el error en JSON contienen la contraseña.
- **`main.ts` solo lee el entorno** y llama a `createApp` (`src/create-app.ts`), que monta la API tal como corre: CORS, los ganchos de apagado y el _pool_. Sus pruebas construyen esa misma app, así que quitar un paso, como `enableShutdownHooks()`, hace fallar una prueba.

## Errores y Sentry (ADR-0006)

- Un caso de uso lanza el error y no informa de él. `ReportServerErrorsFilter` envía a Sentry lo que termina en 5xx. ESLint impide importar `@sentry/*` o `shared/observability` en `application`.
- **El texto de un error no sale nunca hacia Sentry** (D-SENTRY): `scrubEvent` envía el tipo y la pila de cada excepción, y quita su texto. Ningún filtro es completo frente a un dato de salud escrito en texto libre.
- **Los errores de nuestro código son `CodedError`,** de `shared/errors/coded-error.ts`, con un código fijo en mayúsculas y guiones bajos, como `RECIPE_NOT_FOUND`. Ese código es todo su mensaje y lo único del error que llega a Sentry: solo en el error capturado, nunca en su causa. ESLint solo acepta en `new CodedError(...)` un miembro de `CODES`, de `shared/errors/codes.ts`, como `CODES.RECIPE_NOT_FOUND`, y rechaza todo lo demás, también un literal (ADR-0008 y ADR-0009).
- **Cada código vive una vez en `CODES` y nunca se compone con datos:** ni un identificador, ni alérgenos, ni dieta, ni alias, ni el valor que no pasó una validación. El constructor rechaza lo que no tiene forma de código, sin repetirlo.
- Los errores de configuración al arrancar, como el de `parsePort`, siguen con un mensaje que nombra la variable (ver «Configuración»): paran la API antes de que atienda a nadie, y su texto tampoco sale hacia Sentry.
- Lo que sale está en una lista de lo permitido, en `shared/observability/scrub-event.ts`. Añadir algo exige escribir el motivo en ADR-0006 y una prueba.
- Sin DSN, Sentry no arranca. Las pruebas que lo necesitan usan el Sentry falso de `test/shared/observability/fake-sentry.ts`, nunca sentry.io.

## Autorización

- **Desde M2:** un guard global deniega por defecto, y lo público se marca con `@Public()`.
- **Desde M2:** una prueba recorre el OpenAPI y falla si un endpoint no está en la matriz de autorización.
- En cada caso de uso se comprueba quién es el dueño y qué es público. No se usan políticas por fila en la base de datos.
- Cada endpoint se prueba en integración según se crea, también con otra cuenta que intenta acceder a lo ajeno.

## Migraciones y semillas

- Migraciones en SQL plano, en `apps/api/migrations`. También la lista curada de ingredientes. Se crean con `pnpm --filter @cocotta/api exec node-pg-migrate create <nombre> -j sql`, y cada una lleva su bajada. Sin `-j sql`, la herramienta crea un archivo de JavaScript (comprobado en M2, T3).
- **Las restricciones llevan nombre** (`accounts_alias_form`), para que una prueba y el adaptador sepan cuál falló. El dominio comprueba cada regla y dice cuál falló; las restricciones de la tabla solo paran un valor que ninguna regla admite, lo escriba quien lo escriba.
- **Cada tabla nueva entra en el tipo `Database`** (`shared/database/database.ts`) y en la lista de `test/integration/database/schema.test.ts`, que falla si el tipo y el esquema migrado no tienen las mismas tablas y columnas.
- **Un `date` llega como texto `AAAA-MM-DD`,** no como `Date`: es un día del calendario, y `pg` lo convertiría en la medianoche de la zona del servidor. Un instante es `timestamptz` y llega como `Date`.
- **El _pool_ es uno para toda la API:** `DatabaseModule.forRoot`, en `AppModule.forRoot`, lo abre y lo cierra al apagarse. Un adaptador de persistencia lo recibe con `@Inject(DATABASE)`, sin importar `DatabaseModule`.
- Datos de demo solo en `apps/api/seeds/demo`, y nunca en una migración: las migraciones pasan al producto. Los cargan Compose y la restauración nocturna.
- Cada archivo de semillas se tiene que poder repetir (`ON CONFLICT DO NOTHING`), porque se aplica en cada `up`, y no lleva `BEGIN` ni `COMMIT`, porque el ejecutor ya abre una transacción. Detalle en [`seeds/demo`](../../apps/api/seeds/demo/README.md).
- Solo los adaptadores de persistencia usan `shared/database`. `application` llega a la base de datos por un puerto.

## El «hoy» de las marcas

- «Hoy» lo define la **zona horaria de la cuenta**, nunca la del servidor ni UTC. La cuenta la guarda desde M2.
- Una sola marca por receta y día, hasta la medianoche local de la cuenta. Es regla de servidor: la API rechaza la segunda (PO-22.1).
- Quitar una marca se rechaza pasados los 30 minutos que siguen a esa medianoche.
- El instante sale del puerto `Clock`, para poder probar el cambio de día.

## Fotos

- Toda foto se recodifica con `sharp` antes de guardarse, para quitar el EXIF, que puede incluir la ubicación.
- No uses `keepMetadata()`, `keepExif()` ni `withMetadata()`, porque conservan metadatos.
- `sharp` también elimina por defecto la orientación del EXIF: aplícala antes de escribir o la foto saldrá girada.
- Se guardan detrás de `ObjectStorage` y se sirven con URL firmadas.

## Antipatrones vistos

Se añade un antipatrón cuando el mismo error aparece dos veces en código real.
