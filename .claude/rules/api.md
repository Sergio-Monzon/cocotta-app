---
paths:
  - 'apps/api/**'
---

# Reglas de la API

## Capas (ADR-0004)

- Módulos por capacidad de negocio: `apps/api/src/<módulo>/application/{use-cases,ports}` y `apps/api/src/<módulo>/adapters/{http,persistence,...}`. En `apps/api/src/shared/` solo lo que es de verdad transversal.
- `application` no importa `@nestjs/*`, Kysely ni `packages/contracts`. El módulo de NestJS conecta adaptadores y puertos con `useFactory`.
- Los casos de uso no son dominio: las reglas puras van a `packages/domain`, que la API importa como `@cocotta/domain` desde M2 (T7), y los casos de uso cuentan para el 80 %.
- **Una transacción pasa por un puerto:** el caso de uso recibe una frontera como `SignUpStore.inTransaction(work)`, y su adaptador la abre con Kysely. Lo que tiene que sobrevivir a un `ROLLBACK`, como el contador de D-CODEATTEMPTS, es otro método del puerto, que usa el _pool_ fuera de la transacción (ADR-0011).
- **Un cambio que lee una fila y la escribe la bloquea primero,** dentro de esa frontera: `AccountSettingsStore` de `/me` empieza por `lock(id)`, un `SELECT … FOR UPDATE`, y solo después comprueba y escribe. Así, dos cambios a la vez de la misma fila no pasan los dos la misma comprobación (ADR-0013 § 7). Las reglas del dominio que no necesitan la fila van antes, sin abrir la transacción.
- Los esquemas Zod van a `packages/contracts`. El caso de uso devuelve su propio tipo, y el adaptador HTTP lo entrega como contrato.

## Endpoints

- **Cómo se crea uno:** con la skill [`new-endpoint`](../skills/new-endpoint/SKILL.md), que lleva de la ruta, el nivel de acceso y los códigos al contrato, el caso de uso, el adaptador, la matriz y las pruebas en tres capas, con las comprobaciones de este repositorio.
- **La cuenta propia es `/me`:** ninguna ruta con sesión toma de la dirección ni del cuerpo el id de una cuenta. El caso de uso recibe la de `@CurrentAccount()`, y el contrato del cuerpo es un `z.strictObject`, así que un campo como `id` responde 400 (ADR-0011).
- **El cuerpo de una petición** llega con `@ContractBody(schema)` (`shared/http/contract-body.ts`), que lo comprueba contra el contrato y rechaza el que no encaja con 400 `REQUEST_BODY_INVALID`, nunca con los mensajes de Zod. El contrato solo comprueba la forma; las reglas son del dominio, y cada una responde con su código.
- **Los parámetros de una consulta** llegan con `@ContractQuery(schema)` (`shared/http/contract-query.ts`), con la misma regla y el código `REQUEST_QUERY_INVALID`.
- Cada respuesta se valida contra el contrato con `StandardSchemaSerializerInterceptor` y `@SerializeOptions({ schema })`.
- Cada respuesta se documenta desde el mismo esquema, con `@ApiOkResponse({ standardSchema })`. Si cambia una ruta o un contrato, ejecuta `pnpm openapi:generate` y sube `apps/api/openapi.json`.
- Ese interceptor solo valida objetos: un texto o `null` pasan sin validar. En una lista valida cada elemento, así que el esquema es el del elemento, no el de la lista.
- Las pruebas HTTP pasan por el adaptador real de Fastify, con `app.inject`. Sin Docker, `testingAppModule` (`test/support/testing-app.ts`) monta `AppModule` con su _guard_ y su filtro, y sustitutos del proveedor de identidad, de la tabla de cuentas y de las tablas del alta (`test/support/sign-up-fakes.ts`); las de integración usan `AppModule.forRoot`, con Postgres y el emulador.
- Las dependencias de un controlador van en el constructor con su tipo, sin `@Inject()`, salvo los puertos, que necesitan su _token_.
- CORS deniega por defecto. Los orígenes salen de `CORS_ALLOWED_ORIGINS`, nunca `*`. Permite `GET`, `HEAD`, `POST`, `PUT`, `PATCH` y `DELETE`, con las cabeceras `Authorization` y `Content-Type` y sin credenciales, y solo expone `Retry-After` (ADR-0017); un endpoint con otro método u otra cabecera lo añade en `shared/http/cors.ts` (ADR-0002).
- **Los límites de peticiones** (ADR-0017): cada cuenta y cada dirección tienen su cubo por minuto, y una ruta nueva entra en los dos sin hacer nada. Una escritura que llena Neon o R2 lleva además su cuota de 24 horas, comprobada en el caso de uso antes de leer nada caro, como la de recetas y la de fotos, que lanza un `RetryLaterError` con los segundos hasta el siguiente hueco. El límite por minuto nunca se cuenta en la base de datos.

## Configuración

- Cada variable de entorno se lee al arrancar con una función pura y probada, como `parsePort` en `shared/http/port.ts`. Un valor que no puede ser correcto impide arrancar, con un mensaje que nombra la variable. El mensaje repite el valor solo si no es un secreto.
- **Una variable que es un secreto,** como `DATABASE_URL`, falla con un `CodedError` cuyo código nombra la variable (`DATABASE_URL_INVALID`), sin el valor y sin causa, porque el error de `new URL()` guarda la URL en su `input` (`shared/database/database-url.ts`). Una prueba comprueba que ni el mensaje, ni la pila, ni el error en JSON contienen la contraseña.
- **La variable del emulador de Firebase Auth** se comprueba contra las otras dos. `readIdentitySettings` (`accounts/adapters/identity/identity-settings.ts`) exige `FIREBASE_PROJECT_ID` y rechaza `FIREBASE_AUTH_EMULATOR_HOST` si existe `K_SERVICE`, también vacía, o si el proyecto no empieza por `demo-`, porque con ella el Admin SDK acepta tokens sin firmar (ADR-0011). Nunca se mira `NODE_ENV`: la imagen lo fija en `production` también en Compose.
- **`main.ts` solo lee el entorno** y llama a `createApp` (`src/create-app.ts`), que monta la API tal como corre: CORS, los ganchos de apagado, el _pool_ y la app de Firebase. Mientras se apaga, cada respuesta lleva `Connection: close`, para que una conexión abierta no retenga el apagado (ADR-0004). Sus pruebas construyen esa misma app, así que quitar un paso, como `enableShutdownHooks()`, hace fallar una prueba.

## Errores y Sentry (ADR-0006)

- Un caso de uso lanza el error y no informa de él. `ReportServerErrorsFilter` envía a Sentry lo que termina en 5xx. ESLint impide importar `@sentry/*` o `shared/observability` en `application`.
- **El texto de un error no sale nunca hacia Sentry** (D-SENTRY): `scrubEvent` envía el tipo y la pila de cada excepción, y quita su texto. Ningún filtro es completo frente a un dato de salud escrito en texto libre.
- **Los errores de nuestro código son `CodedError`,** de `shared/errors/coded-error.ts`, con un código fijo en mayúsculas y guiones bajos, como `RECIPE_NOT_FOUND`. Ese código es todo su mensaje y lo único del error que llega a Sentry: solo en el error capturado, nunca en su causa. ESLint solo acepta en `new CodedError(...)` un miembro de `CODES`, de `shared/errors/codes.ts`, como `CODES.RECIPE_NOT_FOUND`, y rechaza todo lo demás, también un literal (ADR-0008 y ADR-0009).
- **Cada código vive una vez en `CODES` y nunca se compone con datos:** ni un identificador, ni alérgenos, ni dieta, ni alias, ni el valor que no pasó una validación. El constructor rechaza lo que no tiene forma de código, sin repetirlo.
- Los errores de configuración al arrancar, como el de `parsePort`, siguen con un mensaje que nombra la variable (ver «Configuración»): paran la API antes de que atienda a nadie, y su texto tampoco sale hacia Sentry.
- **Un error que la web puede atender responde `{ statusCode, code }`** (`ApiError`, de `packages/contracts`), sin ningún dato. Su código está en `API_ERROR_CODES` del contrato, y su estado, en `shared/http/error-answers.ts`, la única tabla de estados: el compilador obliga a que los dos digan los mismos códigos. Lo responde `AnswerErrorsFilter`, que extiende `ReportServerErrorsFilter`: un 4xx no se informa ni se registra, y un 5xx llega a Sentry con su código. Nunca se lanza una `HttpException` desde nuestro código (ADR-0011).
- Lo que sale está en una lista de lo permitido, en `shared/observability/scrub-event.ts`. Añadir algo exige escribir el motivo en ADR-0006 y una prueba.
- Sin DSN, Sentry no arranca. Las pruebas que lo necesitan usan el Sentry falso de `test/shared/observability/fake-sentry.ts`, nunca sentry.io.

## Identidad (ADR-0011)

- **El puerto `IdentityProvider`** vive en `accounts/application/ports`, con su _token_ `IDENTITY_PROVIDER`. Su adaptador de Firebase y `IdentityModule` viven en `accounts/adapters/identity`. Un módulo recibe el puerto con `@Inject(IDENTITY_PROVIDER)`, sin importar `IdentityModule`, como el _pool_.
- **Una sola app de Firebase, con nombre propio,** que `IdentityModule.forRoot` crea y borra al apagarse, después de las peticiones en curso. Si borrarla falla, el apagado sigue y se registra un texto fijo. `getAuth` lee `FIREBASE_AUTH_EMULATOR_HOST` una sola vez, al crear el servicio, y lo guarda mientras vive la app (firebase-admin 14.5.1). Por eso `main.ts` lo comprueba antes, y una prueba lo fija con `vi.stubEnv` antes de crear el módulo y lo quita con `vi.unstubAllEnvs()` después de cerrarlo.
- **Identity Platform se comprueba al arrancar:** `IdentityModule.onApplicationBootstrap` llama a `FirebaseIdentityProvider.checkConnection`, y si falla, la API no escucha (ADR-0011). Las pruebas unitarias que montan la app la sustituyen con `vi.spyOn`, y `startIdentity` solo compila el módulo: `init()` la hace contra el emulador.
- **`verifyIdToken` tiene un plazo de 10 s** (D-VERIFYDEADLINE): pasado, el adaptador responde `IDENTITY_PROVIDER_UNAVAILABLE`, un 503 que llega a Sentry, y deja que la verificación, que solo lee, termine sola. Con `checkRevoked`, el mismo plazo cubre la petición del usuario. Una operación que escribe, como `createUser`, no lleva plazo: abandonada, podría crear algo después (ADR-0011).
- **Cada error del Admin SDK se traduce a un `CodedError` sin causa,** en el `switch` del adaptador. El error del SDK guarda la petición que falló, con la contraseña y el correo (comprobado con 14.5.1). Un código del SDK sin traducción acaba en `IDENTITY_PROVIDER_FAILED`, y nunca se reenvía su error.
- **`checkRevoked`, solo para borrar la cuenta y cambiar el alias,** y solo desde el _guard_, con `@RequireRecentSignIn()` y `@RequireFreshSession()` («Autorización»). Con el emulador, el SDK comprueba siempre la revocación y la cuenta, así que solo las pruebas unitarias y HTTP, con el proveedor sustituto, ven lo que se pide.
- **La API no envía correos.** El de verificación lo pide la web, y la API solo lee `emailVerified` del token.
- **Las pruebas de integración** usan el emulador de Compose, construido desde `docker/firebase-auth` con Testcontainers (`test/integration/support/firebase-auth.ts`), con correos de `example.com`. Las del adaptador borran las cuentas del emulador antes de cada prueba.

## Autorización

- **Un _guard_ global deniega por defecto** (`SessionGuard`, ADR-0011): toda ruta pide una sesión cuya cuenta existe aquí y con el correo verificado (`verified`), salvo que diga otra cosa con un decorador de `shared/auth/access.ts`. Son los cinco niveles de la matriz:
  - `@Public()` (`public`): sin sesión. Solo `/health`, el alta y lo publicado, bajo `/public` (ADR-0018).
  - `@AllowUnverifiedEmail()` (`signed-in`): sesión, con el correo sin verificar. Solo `GET /me`.
  - Sin decorador (`verified`): sesión y correo verificado.
  - `@RequireFreshSession()` (`fresh-session`): lo mismo, y además el _guard_ pregunta a Identity Platform si la sesión se revocó (`checkRevoked`). Una revocada responde 401 `IDENTITY_TOKEN_REVOKED`. Solo para lo que no tiene vuelta atrás: `PATCH /me/alias` (D-FRESHSESSION). Cuesta una petición más a Google en cada uso, así que una ruta nueva no lo lleva sin un motivo escrito en ADR-0011.
  - `@RequireRecentSignIn()` (`recent-sign-in`): lo mismo que `fresh-session`, y además un inicio de sesión de hace 5 minutos como mucho (`signedInAt`, D-DELETERECENT). Uno más viejo responde 403 `SIGN_IN_NOT_RECENT`, y no 401, para que la web no lo tome por una sesión caducada (D-DELETEAPI). Solo `DELETE /me`, cuya pantalla vuelve a pedir la contraseña justo antes.
- **En `src`, el decorador va en el método,** no en el controlador, para que una ruta nueva del mismo controlador no herede sin querer lo público. Las rutas de las pruebas también pasan por el _guard_, y un controlador de prueba que no trata de sesiones puede ser `@Public()` entero.
- **La cuenta actual llega con `@CurrentAccount()`** (`shared/auth/current-account.decorator.ts`): `me(@CurrentAccount() account: SignedInAccount)`. El _handler_ se la pasa a su caso de uso, nunca el token. En una ruta pública no hay cuenta, y pedirla responde 500.
- **Cada endpoint nuevo entra en la matriz** (`shared/auth/authorization-matrix.ts`), en el mismo commit que su ruta, con lo que pide: `public`, `signed-in`, `verified`, `fresh-session` o `recent-sign-in`. Sin eso, `pnpm openapi:generate` falla y lo nombra. Una prueba compara la matriz con `openapi.json`, y otra envía a cada endpoint una petición sin sesión, una con el correo sin verificar, una verificada, una con la sesión revocada y una con un inicio de sesión viejo, y comprueba que el _guard_ responde lo que dice la matriz.
- **`checkRevoked` lo pide el _guard_, nunca un caso de uso** (D-FRESHSESSION): la ruta lleva `@RequireFreshSession()`, y el token no sale del _guard_. El caso de uso recibe la cuenta, como en cualquier otra ruta (ADR-0011).
- En cada caso de uso se comprueba quién es el dueño y qué es público. No se usan políticas por fila en la base de datos.
- Cada endpoint se prueba en integración según se crea, también con otra cuenta que intenta acceder a lo ajeno. `test/support/probe.controller.ts` tiene una ruta de prueba para cada clase de acceso, y el proveedor sustituto de `test/support/fakes.ts` sabe de una sesión revocada (`revokedSession`), que solo rechaza con `checkRevoked`, como Identity Platform.

## Recetas (ADR-0015)

- **La lista decide qué es cada ingrediente:** la petición trae el nombre, y el adaptador lo vincula al guardar por su clave (`ingredientKey`). Ninguna petición dice si un ingrediente está vinculado, ni le quita los alérgenos que le da la lista: solo puede sumar los que indica la persona (`addedAllergens` de cada línea, D-INGALLERGENS). La fila guarda también esa clave, y el _trigger_ `link_saved_recipes` vincula lo ya guardado cuando un nombre entra en la lista.
- **Los alérgenos de los ingredientes nunca se guardan en la receta:** se leen de la lista en cada lectura y los junta `declareAllergens`. Solo se guardan los que indica la persona, en la línea de su ingrediente. Los de una receta anterior, que valían para toda ella, los da `giveToUnknown` a sus ingredientes desconocidos al leerla (ADR-0018 § 3).
- **Cada método de `RecipeRepository` recibe la cuenta,** y la receta de otra persona responde el mismo 404 que una que no existe.
- **Una receta es pública si `published_at` tiene fecha** (ADR-0018). Quien cambie una bloquea antes su fila y comprueba lo guardado, nunca lo que cree la web. Solo una pública puede quedarse sin cuenta, y lo decide la base de datos al borrarla.
- **Una colección guarda el identificador de cada receta, nunca una copia** (ADR-0019). Qué recetas ve su dueño lo decide solo `visibleTo`, al guardar y al enseñar: lo público y lo suyo. La fila de una receta borrada se queda a propósito, sin clave foránea, y `cover_recipe_id` tampoco la tiene: la receta elegida cuenta solo mientras está dentro, es pública y tiene foto. El orden que la elige está en `KyselyPublicCollections` y en `covers()`, y tiene que ser el mismo.
- **Lo que lee cualquiera sale solo de las vistas** `public_recipes`, `public_recipe_ingredients`, `public_collections` y `public_collection_recipes`, por los puertos `PublicRecipes` y `PublicCollections`, nunca de una tabla: lo privado no está ahí, así que una consulta nueva no puede enseñarlo. Una columna entra en la vista solo si cualquiera puede verla. Lo que alguien busca va en el cuerpo, nunca en la dirección, que queda en los registros del servidor (ADR-0018 § 8). Cada ruta de `/public` responde con `Cache-Control: no-store`, y lo que no se puede ver responde siempre el mismo 404 (ADR-0018 § 1).
- **Un nombre de la lista no se quita:** una receta guardada apunta a su ingrediente. Para corregir la lista, una migración nueva.
- **Una lista que puede crecer va por páginas de 20,** con las piezas de `shared/database/pages.ts` y `pageQuerySchema` del contrato: el cursor lleva el instante y el identificador de la última fila vista, y las dos columnas se ordenan de mayor a menor.

## Marcas (ADR-0021)

- **Las decide el dominio** (`decideMark` y `canWithdrawMark`), con lo que el adaptador cuenta después de bloquear la fila de la cuenta. Quien añada otro cambio de las marcas empieza también por `lock`.
- **Una marca quitada no se borra:** `withdrawn_at` tiene fecha. Solo cuenta para las 15 del día y para la primera de la semana, así que cualquier otra consulta filtra `withdrawn_at is null`.
- **Son de su cuenta:** ninguna ruta dice qué ha cocinado otra persona, ni en una lista ni en un número con nombre.
- **El contador de una receta** son las personas distintas con una marca viva, sin su autor, más `recipe_former_cooks`, que solo escribe el disparador al borrar una cuenta.

## Migraciones y semillas

- Migraciones en SQL plano, en `apps/api/migrations`. También la lista curada de ingredientes. Se crean con `pnpm --filter @cocotta/api exec node-pg-migrate create <nombre> -j sql`, y cada una lleva su bajada. Sin `-j sql`, la herramienta crea un archivo de JavaScript (comprobado en M2, T3).
- **Las restricciones llevan nombre** (`accounts_alias_form`), para que una prueba y el adaptador sepan cuál falló. El dominio comprueba cada regla y dice cuál falló; las restricciones de la tabla solo paran un valor que ninguna regla admite, lo escriba quien lo escriba.
- **Cada tabla nueva entra en el tipo `Database`** (`shared/database/database.ts`) y en la lista de `test/integration/database/schema.test.ts`, que falla si el tipo y el esquema migrado no tienen las mismas tablas y columnas.
- **Un `date` llega como texto `AAAA-MM-DD`,** no como `Date`: es un día del calendario, y `pg` lo convertiría en la medianoche de la zona del servidor. Un instante es `timestamptz` y llega como `Date`.
- **El _pool_ es uno para toda la API:** `DatabaseModule.forRoot`, en `AppModule.forRoot`, lo abre y lo cierra al apagarse. Un adaptador de persistencia lo recibe con `@Inject(DATABASE)`, sin importar `DatabaseModule`.
- Datos de demo solo en `apps/api/seeds/demo`, y nunca en una migración: las migraciones pasan al producto. Los cargan Compose y la restauración nocturna.
- **Las cuentas de demo** viven en `seeds/demo/accounts.json` y las aplica `npm run demo:accounts`, no el ejecutor de las semillas, porque cada una necesita también su usuario en Identity Platform. Una cuenta de demo nueva entra en ese archivo, nunca en un `.sql`. La del README está marcada con `deletion_protected`: no se borra y su alias no cambia (`ACCOUNT_PROTECTED`, ADR-0011).
- Cada archivo de semillas se tiene que poder repetir (`ON CONFLICT DO NOTHING`), porque se aplica en cada `up`, y no lleva `BEGIN` ni `COMMIT`, porque el ejecutor ya abre una transacción. Detalle en [`seeds/demo`](../../apps/api/seeds/demo/README.md).
- Solo los adaptadores de persistencia usan `shared/database`. `application` llega a la base de datos por un puerto.

## El «hoy» de las marcas

- «Hoy» lo define la **zona horaria de la cuenta**, nunca la del servidor ni UTC. La cuenta la guarda desde M2.
- Una sola marca por receta y día, hasta la medianoche local de la cuenta. Es regla de servidor: la API rechaza la segunda (PO-22.1).
- Quitar una marca se rechaza pasados los 30 minutos que siguen a esa medianoche.
- El instante sale del puerto `Clock` (`shared/clock/clock.ts`, desde M2), para poder probar el cambio de día.

## Fotos

- Toda foto se recodifica con `sharp` antes de guardarse, para quitar el EXIF, que puede incluir la ubicación.
- No uses `keepMetadata()`, `keepExif()` ni `withMetadata()`, porque conservan metadatos.
- `sharp` también elimina por defecto la orientación del EXIF: aplícala antes de escribir o la foto saldrá girada.
- Se guardan detrás de `ObjectStorage` y se sirven con URL firmadas, que nunca se guardan ni se registran: quien tiene una ve la foto.
- **La foto llega como un flujo sin leer** (`photo-body.ts`), porque Fastify leería el cuerpo antes del _guard_. Se lee solo después de comprobar de quién es la receta, con su límite, y lo que sobra de una rechazada se descarta. Toda foto, de una receta o de una persona, entra por `ReceivePhoto`, que lleva los límites; una ruta nueva se añade a `PHOTO_ROUTES`.
- **Un cambio en cómo se abre una imagen se mide** en la imagen de la API con 512 MB, con fotos progresivas y varias seguidas: el tamaño del archivo no dice cuánta memoria ocupa (ADR-0016).
- **El formato lo decide el contenido,** con la lista de `SharpImageProcessor`, antes de que `libvips` vea la imagen. Ni la extensión ni el tipo de la petición cuentan.
- **Ningún código borra del almacén por su cuenta:** la base de datos apunta en `discarded_photos` la foto que se queda sin dueño, en la misma transacción, y `EmptyPhotoBin` la borra después, sin fallar nunca (ADR-0016).
- Una imagen abierta a la vez, por la memoria de la instancia. Subirlo pide medir otra vez.

## Antipatrones vistos

Se añade un antipatrón cuando el mismo error aparece dos veces en código real.
