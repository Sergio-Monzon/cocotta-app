# ADR-0002 · Frontend React + Vite como PWA, solo web para el TFM

**Estado:** aceptada; enmendada el 2026-11-25 (CORS de M2), construida el 2026-11-30 (M2, T6) · **Fecha:** 2026-11-01 · **Decide:** Product Owner · **Registro:** TFM-2 (sustituye a PRD-1 en la interfaz y, solo durante el TFM, a la web y el móvil de PRD-2) · **Fuente:** Plan del TFM § 3 («El frontend») y § 6, decisión 2

> **Nota de traslado.** Este ADR se trasladó al repositorio el 4/11/2026 sin cambiar su decisión.

## Contexto

- El roadmap del producto tiene **Next.js** para la web (SSR para el SEO y `og:image`) y **Expo** para el móvil (PRD-2).
- El primer planteamiento del TFM proponía **Expo Router**, que daría web y móvil (PRD-1).
- El TFM es una demo web cerrada: **no va a las tiendas** (TFM-1).
- El PO domina React, TypeScript y Vite, y no conoce React Native. El backend ya concentra la rampa de aprendizaje (ADR-0001).
- El contrato OpenAPI separa la web de la API: el frontend se puede cambiar sin tocar el backend.

## Decisión

- **React + Vite** con TypeScript estricto, como **web instalable (PWA)** con `vite-plugin-pwa`. **Solo web**: sin apps nativas ni tiendas.
- Textos con el catálogo ICU de G2 y `react-intl`.
- Tokens de G1 compilados con Style Dictionary a variables CSS, con los cuatro temas.
- Componentes base de G2 en Storybook.
- Cliente de la API generado desde OpenAPI (`openapi-typescript`).

## Cómo llega el navegador a la API

Decidido en T5. En producción, la web está en Cloudflare Pages y la API en Cloud Run: son **orígenes distintos**, y un navegador no deja a una página leer la respuesta de otro origen salvo que el servidor la autorice. Eso es CORS.

- **Se usa CORS con una lista explícita, también en local.** En Compose, la web y la API tienen puertos distintos y, por tanto, orígenes distintos, así que un error de CORS aparece en local antes de desplegar.
- **La API lee la lista de `CORS_ALLOWED_ORIGINS`,** separada por comas. Sin la variable, no se autoriza ningún origen. Un `*` o un origen mal escrito (con ruta, barra final o mayúsculas) hacen que la API no arranque, porque abriría la API o no coincidiría nunca con lo que envía el navegador.
- **Solo `GET` y `HEAD`, sin credenciales.** Cada método nuevo se añade con su endpoint. Lo amplía la enmienda del 25/11/2026, al final de este apartado.
- **La web llama a la URL completa de la API,** que se fija al compilar con `VITE_API_BASE_URL`. Va dentro del JavaScript público, así que nunca es un secreto.
- **CORS no es control de acceso.** Solo lo aplica el navegador, y `curl` lee la respuesta igual. La autorización llega en M2.
- **`pnpm test:e2e` lo comprueba en Chromium:** la web lee la respuesta, y una página de otro origen no puede.

### Enmienda del 25/11/2026: los métodos y las cabeceras de M2

**Estado:** aceptada el 2026-11-25; construida el 2026-11-30 en T6, con el _guard_ (`corsOptions`, en `apps/api/src/shared/http/cors.ts`) · **Registro:** M2 (T2), con [ADR-0011](0011-identidad-y-sesiones.md).

- **Los métodos: `GET`, `HEAD`, `POST`, `PATCH` y `DELETE`.** Son los de los endpoints de M2: el alta (`POST`), `GET /me`, `PATCH /me` y `DELETE /me`. Entran todos con el _guard_, en T6, y no uno por endpoint: llegan en el mismo hito, y permitir un método no crea ninguna ruta. Una petición sin endpoint responde 404, y una sin sesión, 401. Un método que no esté aquí, como `PUT`, se añade con su endpoint, como hasta ahora.
- **`PUT`, desde el 18/12/2026** (M3, T5): sustituye una receta entera (ADR-0015).
- **Las cabeceras: `Authorization` y `Content-Type`, y ninguna más.** `Authorization` lleva el token de ID (ADR-0011). `Content-Type` hace falta porque el cuerpo de `POST` y `PATCH` es JSON, y `application/json` no es uno de los tipos que el navegador envía a otro origen sin preguntar antes.
- **La lista se escribe entera.** Sin `allowedHeaders`, `@fastify/cors` devuelve las cabeceras que el navegador pida en `Access-Control-Request-Headers`, así que autorizaría cualquiera. Escrita, la API niega por defecto también las cabeceras, como ya hace con los orígenes.
- **Sigue sin credenciales.** El token va en una cabecera y no en una cookie, así que `Access-Control-Allow-Credentials` sigue sin enviarse: `@fastify/cors` solo lo envía con `credentials: true`. Por eso no hay CSRF (ADR-0011).
- **Ninguna cabecera expuesta.** La web solo lee el estado y el cuerpo de la respuesta.
- **Cada petición con `Authorization` pregunta antes** (_preflight_), porque esa cabecera nunca va sin preguntar. Es una petición `OPTIONS` más en cada llamada. `Access-Control-Max-Age`, que deja al navegador recordar la respuesta un tiempo, no se fija: lo decide la [medida del 15/12/2026](#medida-del-15122026-sin-access-control-max-age). Lo que cuesta es el tiempo de ida y vuelta entre el navegador y Cloud Run, que en local no se ve. Sin la cabecera, la norma Fetch deja que el navegador recuerde la respuesta 5 segundos.
- **La prueba de CORS** (`apps/api/test/shared/http/cors.http.test.ts`) comprueba, sobre un servidor real, que la pregunta previa con `Authorization` y `Content-Type` pasa con `GET`, `POST`, `PATCH` y `DELETE`, que la respuesta no nombra otra cabecera ni `PUT`, que ninguna respuesta lleva `Access-Control-Allow-Credentials`, `Access-Control-Expose-Headers` ni `Access-Control-Max-Age`, y que la web puede leer el 401 del _guard_. `@fastify/cors` nombra sus listas fijas a cualquier origen, también a uno que no está en la lista, pero solo los de la lista reciben `Access-Control-Allow-Origin`, sin la que el navegador rechaza la petición (comprobado en T6).
- **CORS sigue sin ser control de acceso,** como dice este apartado. Quien decide es el _guard_ (ADR-0011).

Fuentes: el [README de `@fastify/cors`](https://github.com/fastify/fastify-cors) (`methods`, `allowedHeaders`, `credentials`, `exposedHeaders` y `maxAge`), consultado el 25/11/2026, y la [norma Fetch](https://fetch.spec.whatwg.org/#cors-safelisted-request-header) (las cabeceras que no necesitan pregunta previa).

### Medida del 22/12/2026: la web lee `Retry-After`

**Estado:** aceptada por el PO el 2026-12-22 · **Registro:** M3 (cierre), con [ADR-0017](0017-limites-de-peticiones-y-cuotas.md).

- La API expone una sola cabecera, `Retry-After` (`exposedHeaders` en `corsOptions`), para que la web diga a qué hora vuelve a haber hueco en una cuota del día. Es un número de segundos y no dice nada de la persona. La prueba de CORS comprueba que la respuesta la expone y que siguen sin enviarse `Access-Control-Allow-Credentials` y `Access-Control-Max-Age`.

### Medida del 15/12/2026: sin `Access-Control-Max-Age`

**Estado:** propuesta de Claude del 2026-12-15 (M2, T14); la confirma el PO al fusionar el PR · **Registro:** M2 (T14).

**La API sigue sin enviar `Access-Control-Max-Age`.** Lo que cuesta una pregunta previa, medido el 15/12/2026 desde la máquina del PO contra la demo de Cloud Run, en Bélgica:

| Pregunta previa                              | Tiempo                       |
| -------------------------------------------- | ---------------------------- |
| La primera, que también abre la conexión TLS | 169 ms                       |
| Las seis siguientes, con la conexión abierta | 42, 43, 44, 52, 131 y 167 ms |

- **Es poco, y casi siempre menos:** la mitad de las seis tarda menos de 50 ms, y abrir la conexión hace falta con pregunta previa o sin ella.
- **El navegador ya la recuerda 5 segundos** sin la cabecera, así que las peticiones seguidas a la misma ruta la pagan una vez.
- **Lo que se evita al no fijarla:** una respuesta guardada durante horas seguiría valiendo en el navegador después de cambiar los métodos o las cabeceras que admite la API.
- **El límite de la medida:** son siete peticiones desde un solo sitio y una sola red. Desde más lejos tardarían más. Se vuelve a mirar si una pantalla encadena varias peticiones a rutas distintas y se nota.

## Qué guarda el _service worker_

Decidido en T5. Un _service worker_ es un programa que el navegador instala y que puede responder en lugar de la red.

- **Solo la estructura de la aplicación:** HTML, JavaScript, CSS, fuentes e iconos de la propia compilación, para que la página abra sin red.
- **Nada de la API.** No hay `runtimeCaching`, así que ninguna ruta coincide con otro origen y la petición va directa a la red. Además, el cliente pide `cache: 'no-store'`, para que tampoco responda la caché HTTP del navegador.
- **Sin red, la página muestra su estado de fallo,** nunca una respuesta antigua como si fuera actual. Comprobado en Edge sin interfaz: con la API parada, y con la API y la web paradas a la vez, la página abre y avisa del fallo. La caché tiene 12 entradas, y ninguna es de la API. Desde T6 lo comprueba `pnpm test:e2e` en cada ejecución ([ADR-0005](0005-puertas-de-calidad.md)).
- **Se actualiza sola** (`autoUpdate`): la versión nueva se aplica en la siguiente carga, sin pedir nada a la persona.

## Fuentes e iconos

Decidido en T5.

- **Fuentes autoalojadas** desde `@fontsource-variable/figtree` y `@fontsource-variable/fraunces`, con versión fijada. Ninguna petición a un CDN. La licencia OFL de cada una se copia a `licenses/` en la compilación.
- **`Alacena Serif` es un corte propio de Fraunces** (desde el 28/12/2026). Es el nombre que dan los tokens de G1, y Fraunces no declara nombre reservado. Una fuente variable lleva dentro todos sus grosores y formas; todos los títulos de G1 usan los mismos: grosor 600, `SOFT` 100 y `WONK` 0. El corte los deja fijos y conserva solo el tamaño óptico, que sí cambia de un título a otro. Así `latin` pasa de 121 kB a 33 kB con todos sus caracteres, y ninguna hoja de estilos escribe ya los ejes.
  - **Lo hace `pnpm fonts:build`** (`tools/build-title-font.mjs`, con `subset-font`), y los dos archivos se guardan en `apps/web/src/shared/styles/fonts/`, así que ninguna compilación necesita la herramienta. Una prueba repite el corte y lo compara: subir la versión de Fraunces pide un corte nuevo.
  - **Lo que cambia a la vista:** 15 de las 19 reglas de títulos, como la de las tarjetas, no pedían `SOFT` 100, y ahora lo tienen, como manda G1. Son hasta un 0,5 % más anchos en su tamaño, así que alguna palabra salta de línea, y con el texto al 200 % se ven con el trazo algo más grueso. Los que ya lo pedían, como «Cocotta» y los títulos de pantalla, no cambian.
  - **Otro grosor o una cursiva** en un título pide volver a cortar. Una prueba compara el grosor del archivo con el de los tokens.
- **Los subconjuntos `latin` y `latin-ext`** (desde T3 de M1): el primero cubre el español y el portugués, y el segundo, caracteres como ş u ő. El navegador solo descarga `latin-ext` cuando una página lo necesita, y no entra en la precaché. El resto de caracteres cae en la siguiente fuente del token.
- **Los iconos son las exportaciones de G3** (`G3/web`), sin retocar. Son marca reservada, fuera de la licencia MIT ([`TRADEMARKS.md`](../../TRADEMARKS.md)).
- **Los iconos de la interfaz** son los de Lucide y los 19 propios de G1, que también son marca reservada (desde M1, T4, [ADR-0009](0009-storybook-iconos-y-componentes.md)).

## Alternativas

| Alternativa | Por qué no |
| --- | --- |
| **Next.js ahora** | Evita migrar después, pero suma 1-2 semanas de aprendizaje a las de NestJS |
| **Expo Router** (propuesta de septiembre) | Daría también el móvil, pero el TFM no va a las tiendas y el PO no conoce React Native |
| **Proxy en el origen de la web** (Pages Functions, o el servidor de Vite en local) | Evita CORS, pero añade una pieza al camino de cada petición, y local dejaría de comportarse como producción |

## Consecuencias

- **Una SPA de Vite no hace SSR.** Si el producto lo necesita (SEO, `og:image` dinámica), las pantallas se llevan a Next.js reutilizando componentes, tokens y el cliente de la API; se rehacen el enrutado y la carga de datos.
- Las recetas sin foto llevan el dibujo de un plato vacío, que sustituye a la tarjeta tipográfica de MKT-5 ([ADR-0009](0009-storybook-iconos-y-componentes.md#ampliación-del-23122026-el-plato-de-una-receta-sin-foto-d-nophoto)).
- Las apps nativas, COM-7, la publicación en tiendas y la mascota en móvil quedan para después del TFM.
- **Solo mientras dure el TFM** sustituye a la web de Next.js; el roadmap del producto no cambia.
- **Con la enmienda del 25/11/2026,** cada petición con sesión lleva una pregunta previa, que el navegador recuerda 5 segundos. Medida el 15/12/2026, no compensa dejar que la recuerde más.
- La lista de CORS compara orígenes exactos, así que cada URL de vista previa de Pages tiene un origen propio y no puede llamar a la API si no se añade.
- **Los iconos se publican antes del informe de color y silueta** (D-PUBLICREPO, decisión del PO del 20/12/2026). G3 pedía esperarlo, salvo en la prueba cerrada. La demo ya los enseña desde `v0.1.0`, y siguen fuera de la licencia MIT ([`TRADEMARKS.md`](../../TRADEMARKS.md)). **Riesgo que se asume:** si el informe pide cambiarlos, los antiguos quedarán en el historial.
