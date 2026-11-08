# ADR-0006 · Observabilidad: errores en Sentry sin datos de salud

**Estado:** aceptada · **Fecha:** 2026-11-08 · **Decide:** Product Owner · **Registro:** regla 21, D-SS (P-38)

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

- **Sentry 11.11.0,** con `@sentry/nestjs` en la API y `@sentry/react` en la web, cada una en su proyecto de Sentry.
- **Apagado sin DSN.** Sin DSN, el SDK no se inicializa: no captura nada y no abre ninguna conexión. Es el estado de partida en local, en las pruebas y en la CI.
- **Con DSN, todo explícito.** El entorno, la versión (_release_) y la proporción de errores que se envían (_sample rate_) son obligatorios y no tienen valor por defecto: un valor que pasara por producción sería peor que no arrancar. Si falta uno o es imposible, la API no arranca, como con CORS, y la web no se compila.
- **Qué se informa:** en la API, solo los errores que terminan en una respuesta 5xx; un 4xx es la respuesta esperada a una petición equivocada. En la web, los errores que React no puede manejar y los que nadie captura en la página.
- **En la web, Sentry solo existe si hay DSN.** Va en un trozo aparte, que se carga con `import()`. Sin DSN, la compilación ni siquiera lo genera.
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

**Regla reescrita:** el 8/11/2026, al aceptar este ADR, el PO reescribió la regla 21 de la bóveda en términos de `dataCollection`, y le añadió que un mensaje de error nunca lleva datos de una persona.

## Qué sale en un evento

`beforeSend` no limpia el evento: construye uno nuevo con lo que esta lista nombra. Lo que no está aquí no sale, tampoco lo que añada en el futuro una versión del SDK, una integración o un `setContext` descuidado.

| Se envía | Para qué |
| --- | --- |
| El error: tipo, mensaje, módulo y cómo se capturó, también los errores que lo causaron | Saber qué falló |
| La pila: archivo, función, línea y columna de cada paso y, en la API, las líneas de código de alrededor. En la web, las direcciones de los scripts, sin parámetros | Saber dónde. El código es público |
| Las migas de peticiones salientes (método, estado y dirección) y, en la web, de los cambios de página (de dónde a dónde), siempre **sin parámetros ni fragmento** | Saber qué pasó antes. En una URL firmada, la firma va en los parámetros |
| `environment` y `release` | Saber en qué entorno y en qué versión |
| `event_id`, `timestamp`, `level` y `platform` | Identificar el evento |
| Nombre y versión del SDK, y `infer_ip: never`. Al preparar el envío, después de `beforeSend`, el SDK añade la lista de sus paquetes, como `npm:@sentry/react` | Una orden a Sentry: no deducir la IP de quien envía el evento |

No sale: la petición entera (URL, cuerpo, parámetros, cookies y cabeceras), el usuario y su IP, las etiquetas, los datos extra, los contextos (también el sistema, el nombre de la máquina y la zona horaria), la transacción, la lista de módulos, los valores de las variables y cualquier miga que no sea una petición o un cambio de página, como las líneas de registro o los clics, que pueden llevar cualquier texto. En la web, tampoco la dirección de la página, el navegador ni la página de origen.

**El mensaje del error sí sale.** Por eso un mensaje de error nunca lleva datos de una persona; es una regla de `.claude/rules/api.md` y de `.claude/rules/web.md`. Se comprobó el caso que ya existe: cuando una respuesta no cumple su contrato, el serializador de NestJS lanza `Serialization failed:` con los mensajes de Zod, que no incluyen el valor recibido.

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

## La web

- **Sentry va en un trozo propio, que solo existe con DSN.** `main.tsx` lo carga con `import()` si `VITE_SENTRY_DSN` no está vacía. `vite.config.ts` escribe esa variable en el código al compilar, y sin DSN escribe `''`: la compilación sabe entonces que la condición es falsa y deja fuera el `import()` y el trozo. Sin DSN, ningún archivo de la compilación menciona Sentry.
- **La compilación comprueba los valores:** `vite.config.ts` llama a la misma función que lee la configuración, así que un DSN sin el resto hace fallar `pnpm build:web`, no la página de alguien.
- **ESLint lo protege:** ningún archivo de `apps/web/src` puede importar `@sentry/*` ni `sentry.ts` de forma estática, salvo los tipos, que no dejan nada en el JavaScript. La regla no ve `import()`, y aquí esa es la idea: es la única puerta. Tiene su control negativo en `tools/lint-fixtures/web-observability.ts`.
- **Los errores de React** llegan por las tres funciones de `createRoot` (`onUncaughtError`, `onCaughtError` y `onRecoverableError`), que pasan el error a Sentry con la pila de componentes como causa. Con esas funciones React deja de escribir el error en la consola, así que lo escribe la nuestra. Los errores que nadie captura en la página llegan por los manejadores globales de Sentry.
- **Mientras el trozo se descarga,** los errores de React esperan en una cola, en orden y como mucho 20. Si el trozo no llega, por ejemplo sin red, la página sigue funcionando y esos errores solo quedan en la consola. Un error fuera de React antes de que Sentry termine de cargar se pierde.
- **El DSN es público por diseño:** acaba en el JavaScript, y solo permite enviar eventos. Un DSN con clave secreta se rechaza.
- **Sin sesiones, sin recuentos de eventos descartados y sin cabeceras de Sentry hacia la API,** que CORS rechazaría.
- **El _service worker_** guarda el trozo de Sentry en una compilación con DSN, así que se descarga una vez al instalarse. Sin DSN no cambia nada.
- **`@sentry/react` trae** `@sentry/browser`, la grabación de sesiones, el formulario de opiniones y `web-vitals` a `node_modules`, pero la compilación solo lleva lo que se usa: el trozo no contiene nada de grabación, opiniones, trazas ni `web-vitals` (comprobado buscando su código). Ninguno de los 7 paquetes nuevos tiene script de instalación.

### El tamaño

Medido con `pnpm build:web`, en kB como los da Vite.

| Compilación | JavaScript inicial | Trozo de Sentry | Entradas del _service worker_ |
| --- | --- | --- | --- |
| Antes de T9 | 341,06 (104,26 con gzip) | — | 12 |
| Sin DSN | 341,13 (104,30 con gzip) | No existe | 12 |
| Con DSN | 344,17 (105,57 con gzip) | 93,53 (32,23 con gzip), aparte | 13 |

Sin DSN, la página crece 0,07 kB: las opciones de `createRoot`. Con DSN, el JavaScript inicial crece 3 kB, el lector de la configuración y la cola, y el SDK llega después, sin retrasar la primera pintura.

## Cómo se comprueba

| Qué | Cómo |
| --- | --- |
| Sin DSN no se inicializa y no sale nada | Prueba con un 500 real: el SDK no tiene cliente, y los canales de Node no ven ninguna petición saliente |
| Con DSN se informa de un 500 y de un 503, y no de un 4xx | Prueba sobre un servidor real, con un DSN que apunta a un Sentry falso en `127.0.0.1` |
| El evento no lleva cuerpo, parámetros, cookies, cabeceras ni IP | La misma prueba envía todo eso y busca cada valor en el sobre tal como llegó |
| La lista de lo permitido | Pruebas de `scrubEvent` con un evento que lleva todo lo que el SDK o el código podrían añadir |
| Un caso de uso no importa Sentry | ESLint, con control negativo en `tools/lint-fixtures/application.ts`. El dominio ya lo impedía: no importa nada que no sea relativo |
| En la web, sin DSN no se carga nada | Prueba de la cola: sin DSN no llama a la carga del trozo. Y la compilación sin DSN no contiene Sentry |
| En la web, el evento no lleva la página, las cookies ni lo que se registró | Prueba con el SDK y su transporte reales en jsdom, contra el mismo Sentry falso: una página con parámetros, una cookie, una línea de registro, un cambio de página y una petición |
| En la web, Sentry solo entra por `import()` | ESLint, con control negativo en `tools/lint-fixtures/web-observability.ts` |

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
- La configuración, la lista de lo permitido y el Sentry falso de las pruebas están repetidos en la API y en la web, adaptados a cada una. Un paquete compartido los juntaría; queda fuera de T9.
- **T10** define las variables en Cloud Run y en la compilación de Pages, con el commit como versión. Subir los _source maps_ de la web, para leer su pila sin minificar, necesita un _token_ de Sentry; si se hace con identificadores de depuración, `debug_meta` tendrá que entrar en la lista, con su motivo.

## Para activarlo (P-38)

1. En sentry.io, crear la organización eligiendo la **región de datos de la UE** (Fráncfort). La región no se puede cambiar después.
2. Crear dos proyectos: uno de Node.js para la API y uno de React para la web. Copiar el DSN de cada uno de **Client Keys (DSN)**.
3. En el proyecto, en **Security & Privacy**, activar **Prevent Storing of IP Addresses** y dejar activos los filtros de datos por defecto. Es una tercera barrera, en el servidor.
4. En el proyecto de la web, limitar los dominios que pueden enviar eventos (**Allowed Domains**) al de Pages, porque su DSN es público.
5. Definir `SENTRY_DSN`, `SENTRY_ENVIRONMENT`, `SENTRY_RELEASE` y `SENTRY_SAMPLE_RATE` en el entorno de la API: en Cloud Run (T10), o en `.env` para probarlo con Compose, con un entorno como `local`.
6. Definir `VITE_SENTRY_DSN`, `VITE_SENTRY_ENVIRONMENT`, `VITE_SENTRY_RELEASE` y `VITE_SENTRY_SAMPLE_RATE` donde se compila la web: en Pages (T10), o en `.env` y con `docker compose up -d --build --wait` para probarlo con Compose.

## Supuestos sin verificar

Solo se pueden comprobar con una cuenta real.

- Que Sentry respete `infer_ip: never` y no guarde la IP de quien envía. Por eso el paso 3.
- Que los datos se queden en Fráncfort. La documentación de la región da `de.sentry.io` como dominio de la UE, pero no la forma del DSN: se comprueba al copiarlo, que debe incluir `de.sentry.io`.
- Que la cuota gratuita baste para la demo.
- El nombre exacto de los ajustes de los pasos 3 y 4 en la interfaz actual de Sentry.

## Fuentes

- Sentry JavaScript: [guía de migración de la 10 a la 11](https://github.com/getsentry/sentry-javascript/blob/develop/MIGRATION.md) (`sendDefaultPii` sustituida por `dataCollection`), y el código de `@sentry/nestjs` 11.11.0 (`setup.js`, `helpers.js`) y de `@sentry/core` 11.11.0 (`resolveDataCollectionOptions.js`), leídos en `node_modules`.
- Sentry: [NestJS](https://docs.sentry.io/platforms/javascript/guides/nestjs/), [región de datos](https://docs.sentry.io/organization/data-storage-location/), [datos sensibles](https://docs.sentry.io/security-legal-pii/scrubbing/).
- React: [`createRoot`](https://react.dev/reference/react-dom/client/createRoot), con `onUncaughtError`, `onCaughtError` y `onRecoverableError`. Sentry: [React](https://docs.sentry.io/platforms/javascript/guides/react/).
- [RGPD, art. 9](https://eur-lex.europa.eu/legal-content/ES/TXT/?uri=CELEX:32016R0679): categorías especiales de datos.
