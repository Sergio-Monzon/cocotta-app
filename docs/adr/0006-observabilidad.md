# ADR-0006 · Observabilidad: errores en Sentry sin datos de salud

**Estado:** propuesta · **Fecha:** 2026-11-08 · **Decide:** Product Owner · **Registro:** regla 21, D-SS (P-38)

## Contexto

- Cocotta guardará los alérgenos y la dieta de cada persona. Para el RGPD son datos de salud, una categoría especial (art. 9).
- Un informe de error puede llevar lo que viaja con la petición: el cuerpo, los parámetros de la URL, las cookies, las cabeceras, la IP y lo que el código añada como contexto. Si eso sale hacia un tercero, el error se convierte en una fuga.
- El PO ya decidió, en la bóveda: Sentry en el plan gratuito, con la **región de datos de la UE (Fráncfort)**, que se elige al crear la organización, y la **regla 21**, «informes de error sin datos de salud»: `sendDefaultPii: false`, un `beforeSend` y filtrar las migas y el contexto (parámetros de recetas, perfil, cuerpos de petición).
- Las cuentas todavía no existen (P-38). Todo debe funcionar, y cada comprobación debe pasar, sin DSN.

Vocabulario:

- **DSN:** la dirección a la que el SDK envía los errores de un proyecto de Sentry. Solo permite enviar, no leer.
- **Evento:** un informe de error, tal como sale hacia Sentry.
- **Migas** (_breadcrumbs_): lo que pasó justo antes del error, como una petición saliente o una línea de registro.

## Decisión

- **Sentry 11.11.0,** con `@sentry/nestjs` en la API.
- **Apagado sin DSN.** Sin DSN, el SDK no se inicializa: no captura nada y no abre ninguna conexión. Es el estado de partida en local, en las pruebas y en la CI.
- **Con DSN, todo explícito.** El entorno, la versión (_release_) y la proporción de errores que se envían (_sample rate_) son obligatorios y no tienen valor por defecto: un valor que pasara por producción sería peor que no arrancar. Si falta uno o es imposible, la API no arranca, como con CORS.
- **Qué se informa:** en la API, solo los errores que terminan en una respuesta 5xx. Un 4xx es la respuesta esperada a una petición equivocada.
- **La regla 21, en dos barreras:** el SDK no recoge nada de la persona ni de la petición, y `beforeSend` reconstruye cada evento desde una lista de lo permitido. `beforeBreadcrumb` hace lo mismo con las migas.
- **Ni trazas, ni sesiones, ni grabación de sesiones** (_session replay_), **ni informes de eventos descartados.** Solo salen errores.

## La regla 21 en Sentry 11: `sendDefaultPii` ya no existe

La regla pide `sendDefaultPii: false`, pero **Sentry 11 quitó esa opción.** La sustituye `dataCollection`, que controla cada categoría por separado y, si no se configura, **lo recoge todo**: el usuario y su IP, las cookies, las cabeceras, los cuerpos de petición y respuesta, los parámetros de la URL y los valores de las variables locales. En la 10, no poner nada equivalía a `sendDefaultPii: false`; en la 11 equivale a `true` (guía de migración del SDK). Escribir `sendDefaultPii: false` en la 11 no haría nada, y TypeScript lo rechaza porque la opción ya no existe.

Se cumple la intención de la regla con su equivalente en la 11: **cada categoría de `dataCollection` apagada.**

| Categoría | Valor |
| --- | --- |
| `userInfo`, que incluye la IP | `false` |
| `cookies`, `httpHeaders`, `urlQueryParams` | `false` |
| `httpBodies` | `[]`, ninguno |
| `stackFrameVariables`, los valores de las variables locales | `false` |
| `graphQL`, `genAI`, `mcp`, `databaseQueryData`, `queues` | Todo `false`. Hoy no se usan, y así no empiezan a recogerse solas |

**Para el PO:** la regla 21, tal como está escrita en la bóveda, nombra una opción que ya no existe. Conviene reescribirla en términos de `dataCollection` (P-38).

## Qué sale en un evento

`beforeSend` no limpia el evento: construye uno nuevo con lo que esta lista nombra. Lo que no está aquí no sale, tampoco lo que añada en el futuro una versión del SDK, una integración o un `setContext` descuidado.

| Se envía | Para qué |
| --- | --- |
| El error: tipo, mensaje, módulo y cómo se capturó, también los errores que lo causaron | Saber qué falló |
| La pila: archivo, función, línea y columna de cada paso, y las líneas de código de alrededor | Saber dónde. El código es público |
| Las migas de peticiones salientes: método, estado y dirección **sin parámetros ni fragmento** | Saber qué pasó antes. En una URL firmada, la firma va en los parámetros |
| `environment` y `release` | Saber en qué entorno y en qué versión |
| `event_id`, `timestamp`, `level` y `platform` | Identificar el evento |
| Nombre y versión del SDK, y `infer_ip: never` | Una orden a Sentry: no deducir la IP de quien envía el evento |

No sale: la petición entera (URL, cuerpo, parámetros, cookies y cabeceras), el usuario y su IP, las etiquetas, los datos extra, los contextos (también el sistema y el nombre de la máquina), la transacción, la lista de módulos, los valores de las variables y cualquier miga que no sea una petición, como las líneas de registro, que pueden llevar cualquier texto.

**El mensaje del error sí sale.** Por eso un mensaje de error nunca lleva datos de una persona; es una regla de `.claude/rules/api.md`. Se comprobó el caso que ya existe: cuando una respuesta no cumple su contrato, el serializador de NestJS lanza `Serialization failed:` con los mensajes de Zod, que no incluyen el valor recibido.

## La API

- **`instrument.ts` se importa el primero en `main.ts`** y llama a `startSentry` con el entorno. Sin DSN, no hace nada.
- **Un filtro global propio, `ReportServerErrorsFilter`,** informa de todo lo que termina en 5xx y deja la respuesta a NestJS. Calcula el estado igual que `BaseExceptionFilter`, del que hereda. No se usa `SentryGlobalFilter`, el del SDK, porque no informa de ninguna `HttpException`, tampoco de un 500 o un 503.
- **Sin `node --import`.** Sentry lo pide en ESM para instrumentar los módulos antes de que se carguen, y eso solo hace falta para las trazas. Los errores llegan por el filtro y por los manejadores de errores no capturados.
- **Sin sesiones.** El SDK cuenta las peticiones y el proceso como sesiones y las envía sin que haya un error, y por fuera de `beforeSend`. Se quitan las dos integraciones que lo hacen.
- **Sin cabeceras de Sentry hacia fuera** (`tracePropagationTargets: []`): sin trazas, no aportan nada a quien las recibe.
- **El SDK lee `SENTRY_TRACES_SAMPLE_RATE` por su cuenta** y activaría las trazas, así que la API no arranca si está definida. Sin esa proporción, el SDK no registra ningún tramo. No se usa `beforeSendTransaction`: en la 11 está obsoleta y el SDK la ignora con su forma de enviar tramos por defecto, así que no protegería de nada.
- **Comprobado que solo sale el error:** en la prueba, el único elemento que llega al Sentry falso es el evento, sin sesiones, tramos, transacciones ni recuentos de eventos descartados.
- **Comprobado que importar el SDK no hace nada:** sin `init`, no añade manejadores al proceso, ni suscripciones a los canales de Node, ni temporizadores.

### El coste

Medido con el mismo `pnpm deploy --prod` que usa la imagen: las dependencias de producción pasan de 88,8 MB a 160 MB, **unos 71 MB más**, en 20 paquetes. Casi todo es `@sentry/server-utils` (24 MB), `sentry` (15 MB), que es la herramienta de línea de comandos de Sentry en JavaScript y llega con `@sentry/bundler-plugins`, y `@sentry/core` (9 MB). El SDK 11 no tiene un paquete de Node más ligero. Ninguno de los 20 tiene script de instalación, así que `allowBuilds` no cambia.

## Cómo se comprueba

| Qué | Cómo |
| --- | --- |
| Sin DSN no se inicializa y no sale nada | Prueba con un 500 real: el SDK no tiene cliente, y los canales de Node no ven ninguna petición saliente |
| Con DSN se informa de un 500 y de un 503, y no de un 4xx | Prueba sobre un servidor real, con un DSN que apunta a un Sentry falso en `127.0.0.1` |
| El evento no lleva cuerpo, parámetros, cookies, cabeceras ni IP | La misma prueba envía todo eso y busca cada valor en el sobre tal como llegó |
| La lista de lo permitido | Pruebas de `scrubEvent` con un evento que lleva todo lo que el SDK o el código podrían añadir |
| Un caso de uso no importa Sentry | ESLint, con control negativo en `tools/lint-fixtures/application.ts`. El dominio ya lo impedía: no importa nada que no sea relativo |

Ninguna prueba ni comprobación local llega a sentry.io.

## Alternativas

| Alternativa | Por qué no |
| --- | --- |
| Sentry 10, con `sendDefaultPii: false` | Cumple la regla al pie de la letra, pero es la versión anterior, y con esa opción también recoge las cabeceras y los parámetros de la URL. La 11 con todo apagado es más estricta |
| `SentryGlobalFilter` | No informa de un 500 ni de un 503 lanzados como `HttpException` |
| Una lista de lo prohibido en `beforeSend` | Deja pasar lo que añada una versión nueva del SDK, una integración o el código |
| Trazas con una proporción baja | Un tramo puede llevar la URL completa y atributos de la petición, no hacen falta para encontrar errores y gastan la cuota gratuita |
| GlitchTip o Sentry en un servidor propio | Otra pieza que desplegar, mantener y explicar |
| Solo los registros de Cloud Run | No agrupan los errores ni avisan |

## Consecuencias

- Un evento dice qué falló y dónde, pero no qué petición lo provocó ni en qué máquina. Si hace falta más, se añade a la lista, en este ADR, con su motivo.
- Ningún mensaje de error lleva datos de una persona.
- Si una ruta llega a llevar datos de una persona, el filtro de las migas también tendrá que quitar la ruta.
- **T10** define las variables en Cloud Run, con el commit como versión.

## Para activarlo (P-38)

1. En sentry.io, crear la organización eligiendo la **región de datos de la UE** (Fráncfort). La región no se puede cambiar después.
2. Crear un proyecto de Node.js para la API, y copiar su DSN de **Client Keys (DSN)**.
3. En el proyecto, en **Security & Privacy**, activar **Prevent Storing of IP Addresses** y dejar activos los filtros de datos por defecto. Es una tercera barrera, en el servidor.
4. Definir `SENTRY_DSN`, `SENTRY_ENVIRONMENT`, `SENTRY_RELEASE` y `SENTRY_SAMPLE_RATE` en el entorno de la API: en Cloud Run (T10), o en `.env` para probarlo con Compose, con un entorno como `local`.

## Supuestos sin verificar

Solo se pueden comprobar con una cuenta real.

- Que Sentry respete `infer_ip: never` y no guarde la IP de quien envía. Por eso el paso 3.
- Que los datos se queden en Fráncfort. La documentación de la región da `de.sentry.io` como dominio de la UE, pero no la forma del DSN: se comprueba al copiarlo, que debe incluir `de.sentry.io`.
- Que la cuota gratuita baste para la demo.

## Fuentes

- Sentry JavaScript: [guía de migración de la 10 a la 11](https://github.com/getsentry/sentry-javascript/blob/develop/MIGRATION.md) (`sendDefaultPii` sustituida por `dataCollection`), y el código de `@sentry/nestjs` 11.11.0 (`setup.js`, `helpers.js`) y de `@sentry/core` 11.11.0 (`resolveDataCollectionOptions.js`), leídos en `node_modules`.
- Sentry: [NestJS](https://docs.sentry.io/platforms/javascript/guides/nestjs/), [región de datos](https://docs.sentry.io/organization/data-storage-location/), [datos sensibles](https://docs.sentry.io/security-legal-pii/scrubbing/).
- [RGPD, art. 9](https://eur-lex.europa.eu/legal-content/ES/TXT/?uri=CELEX:32016R0679): categorías especiales de datos.
