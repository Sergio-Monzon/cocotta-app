# ADR-0006 · Observabilidad: errores en Sentry sin datos de salud

**Estado:** aceptada, enmendada el 2026-11-14 · **Fecha:** 2026-11-08 · **Decide:** Product Owner · **Registro:** regla 21, D-SS (P-38), D-SENTRY (M1)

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
| El error: tipo, módulo y cómo se capturó, también los errores que lo causaron. Su texto no; en su lugar, el código de un `CodedError` (ver la enmienda) | Saber qué falló |
| La pila: archivo, función, línea y columna de cada paso y, en la API, las líneas de código de alrededor. En la web, las direcciones de los scripts, sin parámetros | Saber dónde. El código es público |
| Las migas de peticiones salientes (método, estado y dirección) y, en la web, de los cambios de página (de dónde a dónde), siempre **sin parámetros ni fragmento**, y en la web también sin el alias de un perfil público: `/@…` ([ADR-0018](0018-recetas-publicas.md) § 7) | Saber qué pasó antes. En una URL firmada, la firma va en los parámetros |
| `environment` y `release` | Saber en qué entorno y en qué versión |
| `event_id`, `timestamp`, `level` y `platform` | Identificar el evento |
| Nombre y versión del SDK, y `infer_ip: never`. Al preparar el envío, después de `beforeSend`, el SDK añade la lista de sus paquetes, como `npm:@sentry/react` | Una orden a Sentry: no deducir la IP de quien envía el evento |

No sale: la petición entera (URL, cuerpo, parámetros, cookies y cabeceras), el usuario y su IP, las etiquetas, los datos extra, los contextos (también el sistema, el nombre de la máquina y la zona horaria), la transacción, la lista de módulos, los valores de las variables y cualquier miga que no sea una petición o un cambio de página, como las líneas de registro o los clics, que pueden llevar cualquier texto. En la web, tampoco la dirección de la página, el navegador ni la página de origen.

Hasta el 14/11/2026 el texto del error sí salía, protegido solo por una regla escrita. La enmienda que sigue lo quita.

## Enmienda del 14/11/2026: el texto de los errores no sale (D-SENTRY)

**Decide:** el PO, el 14/11/2026, en la decisión D-SENTRY de `odd/tasks/m1-marca-accesibilidad.md`. Se aplica en la API y en la web desde T1 de M1.

**Por qué:** un filtro nunca es completo frente a un dato de salud en texto libre. El texto de un error (`exception.values[].value`) lleva lo que el código pusiera en él, también lo que envió o escribió una persona, y ninguna lista de palabras lo detecta todo. Se descartaron:

- **Solo el tipo:** no distingue dos fallos distintos con el mismo tipo, como dos `Error`.
- **El texto filtrado:** es el filtro incompleto que motiva la decisión.

**Qué se envía en su lugar:**

- **El tipo y la pila, como hasta ahora.** El texto de cada excepción se quita, también el de los errores enlazados como causa y el de la copia que React enlaza en la web con la pila de componentes.
- **El código de un `CodedError`.** Los errores de nuestro código son `CodedError`, de `shared/errors/coded-error.ts`, con un código fijo en mayúsculas y guiones bajos, como `RECIPE_NOT_FOUND`. El código es todo su mensaje. El constructor rechaza lo que no tiene esa forma o pasa de 64 caracteres, sin repetirlo, porque lo rechazado puede ser un dato.
- **El código va en `value`,** el campo del texto. Sentry ya lo muestra como título del problema, junto al tipo, y lo usa para agrupar, así que la lista de lo permitido no gana ninguna clave.

**Cuándo sale el código.** `beforeSend` recibe, junto al evento, el error que se lanzó (`hint.originalException`). El código sale solo si se cumplen las cuatro condiciones:

- ese error es un `CodedError` cuyo código sigue teniendo forma de código;
- la excepción es la última del evento, la que el SDK construye a partir de ese error, porque pone antes las causas;
- la excepción no está enlazada a otra como causa;
- su texto es exactamente ese código.

**Lo que no sale.** El texto de una causa enlazada no sale, aunque repita el código, porque nada demuestra de dónde viene. Un texto con forma de código que no viene de un `CodedError` tampoco sale, como `new Error('RECIPE_NOT_FOUND')`.

**Lo que el constructor no puede impedir.** Un dato en mayúsculas, como un número pegado al código, tiene forma de código. Por eso la regla de `.claude/rules/api.md` y de `.claude/rules/web.md` cambia:

- antes decía que un mensaje de error nunca lleva datos de una persona;
- ahora dice que nuestros errores son `CodedError` y que el código se escribe literal, nunca compuesto con datos.

**Los errores de configuración al arrancar,** como los de `parsePort` o de `readSentryConfig`, siguen con un mensaje que nombra la variable. Paran la API, o la compilación de la web, antes de atender a nadie, y su texto tampoco sale.

**Las dos apps tienen el mismo archivo.** `coded-error.ts` es igual en la API y en la web, y una prueba de la web compara los dos. Un paquete compartido sería más pieza que el archivo, que tiene unas 50 líneas.

**Lo que sigue saliendo de la pila.** En la API salen las líneas de código alrededor de cada paso de la pila. Un texto escrito tal cual en el código puede aparecer ahí. El valor de una variable no aparece, porque esas líneas son código y el código es público.

**La regla 21 de la bóveda** pedía, desde el 8/11/2026, que un mensaje de error nunca llevara datos de una persona. Con esta enmienda el mensaje ya no sale. Actualizar el texto de la regla en la bóveda le corresponde al PO.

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
- **La compilación comprueba los valores:** `vite.config.ts` llama a `buildDefines` (`src/app/build-defines.ts`), que usa la misma función que lee la configuración, así que un DSN sin el resto hace fallar `pnpm build:web`, no la página de alguien. Desde T1 de M1, `buildDefines` tiene sus pruebas, también la de que sin DSN escribe `''`.
- **ESLint lo protege:** ningún archivo de `apps/web/src` puede importar `@sentry/*` ni `sentry.ts` de forma estática, salvo los tipos, que no dejan nada en el JavaScript. La regla no ve `import()`, y aquí esa es la idea: es la única puerta. Tiene su control negativo en `tools/lint-fixtures/web-observability.ts`.
- **Los errores de React** llegan por las tres funciones de `createRoot` (`onUncaughtError`, `onCaughtError` y `onRecoverableError`), que pasan el error a Sentry con la pila de componentes como causa. Con esas funciones React deja de escribir el error en la consola, así que lo escribe la nuestra. Los errores que nadie captura en la página llegan por los manejadores globales de Sentry. Las tres funciones salen de `rootOptions` (`src/app/root-options.ts`), probada con una raíz de React real.
- **Los errores que la página maneja** y que son un fallo de código se informan como manejados (`handledError`). Hoy es uno: cada contenedor informa de una respuesta correcta de la API que no cumple su contrato, también si no es JSON, como la de una dirección equivocada. Lo hace con el código `API_CONTRACT_MISMATCH` y con lo que rompió el contrato como causa. No informa de la falta de red, de un estado de error ni de una respuesta que no llega, porque eso es el estado de la API y la página ya lo muestra. El primero fue `api-status`, el aviso de M0 en la portada, retirado en T5 de M4.
- **El trozo espera a que la página tenga lo que enseña** (desde el 28/12/2026, [ADR-0007](0007-despliegue.md#lo-que-la-portada-pide-primero)), a que la persona haga algo o a que pasen 3 s, para no quitarle red.
- **Hasta que llega,** los errores esperan en una cola, en orden y como mucho 20. Si el trozo no llega, por ejemplo sin red, la página sigue funcionando y esos errores solo quedan en la consola. Un error fuera de React antes de que Sentry termine de cargar se pierde, y con la espera ese hueco crece, como mucho, 3 s.
- **Si Sentry falla** al arrancar o al recibir un error, la web deja de informar hasta recargar, escribe el fallo en la consola y sigue funcionando. No queda ninguna promesa rechazada sin capturar (corregido en T1 de M1).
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
| Sin DSN, tras T1 de M1 | 341,79 (104,58 con gzip) | No existe | 12 |
| Con DSN, tras T1 de M1 | 345,26 (105,97 con gzip) | 93,71 (32,29 con gzip), aparte | 13 |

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
| El texto de un error no sale, y el código de un `CodedError` sí | Pruebas de `scrubEvent` en las dos apps: un texto con datos, una causa, una copia enlazada y un texto con forma de código que no viene de un `CodedError`. En la API, una petición real cuyo error lleva en su texto la dieta del cuerpo, y otra con un `CodedError` y una causa con un alérgeno. En la web, el SDK real con un error de React, uno con código y uno manejado |
| Las dos copias de `coded-error.ts` son iguales | Una prueba de la web compara los dos archivos |
| La web sigue funcionando si Sentry falla | Pruebas de `startErrorReporting`: falla al arrancar, al enviar un error que esperaba y al enviar uno después. Ninguna promesa queda rechazada |
| `api-status`, hasta T5 de M4, solo informa de lo que rompe el contrato | Pruebas del contenedor contra un servidor real: sin nada escuchando, con un 500, sin respuesta, fuera del contrato y con HTML |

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
- Ningún texto de error sale hacia Sentry. Un evento dice qué tipo de error fue y dónde ocurrió y, si el error es nuestro, su código.
- El texto de un error sigue en los registros de la API, porque el filtro de NestJS escribe el texto y la pila de un error que no es una `HttpException`. Esos registros no salen hacia Sentry. Un `CodedError` tampoco lleva datos ahí.
- Si una ruta llega a llevar datos de una persona, el filtro de las migas también tendrá que quitar la ruta.
- La configuración, la lista de lo permitido y el Sentry falso de las pruebas están repetidos en la API y en la web, adaptados a cada una. Un paquete compartido los juntaría; queda fuera de T9 y de T1 de M1. `coded-error.ts` también está repetido, pero idéntico y comprobado por una prueba.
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

- Sentry JavaScript: [guía de migración de la 10 a la 11](https://github.com/getsentry/sentry-javascript/blob/develop/MIGRATION.md) (`sendDefaultPii` sustituida por `dataCollection`), y el código de `@sentry/nestjs` 11.11.0 (`setup.js`, `helpers.js`) y de `@sentry/core` 11.11.0 (`resolveDataCollectionOptions.js`), leídos en `node_modules`. Para la enmienda: `utils/aggregate-errors.js` y `utils/eventbuilder.js` de `@sentry/core` 11.11.0, que ponen el error capturado el último y toman su texto de `message`, y `error.js` de `@sentry/react` 11.11.0, que enlaza como causa una copia del error con la pila de componentes.
- Sentry: [NestJS](https://docs.sentry.io/platforms/javascript/guides/nestjs/), [región de datos](https://docs.sentry.io/organization/data-storage-location/), [datos sensibles](https://docs.sentry.io/security-legal-pii/scrubbing/).
- React: [`createRoot`](https://react.dev/reference/react-dom/client/createRoot), con `onUncaughtError`, `onCaughtError` y `onRecoverableError`. Sentry: [React](https://docs.sentry.io/platforms/javascript/guides/react/).
- [RGPD, art. 9](https://eur-lex.europa.eu/legal-content/ES/TXT/?uri=CELEX:32016R0679): categorías especiales de datos.
