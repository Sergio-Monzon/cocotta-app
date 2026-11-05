# ADR-0002 · Frontend React + Vite como PWA, solo web para el TFM

**Estado:** aceptada · **Fecha:** 2026-11-01 · **Decide:** Product Owner · **Registro:** TFM-2 (sustituye a PRD-1 en la interfaz y, solo durante el TFM, a la web y el móvil de PRD-2) · **Fuente:** Plan del TFM § 3 («El frontend») y § 6, decisión 2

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
- **Solo `GET` y `HEAD`, sin credenciales.** Cada método nuevo se añade con su endpoint.
- **La web llama a la URL completa de la API,** que se fija al compilar con `VITE_API_BASE_URL`. Va dentro del JavaScript público, así que nunca es un secreto.
- **CORS no es control de acceso.** Solo lo aplica el navegador, y `curl` lee la respuesta igual. La autorización llega en M2.

## Alternativas

| Alternativa | Por qué no |
| --- | --- |
| **Next.js ahora** | Evita migrar después, pero suma 1-2 semanas de aprendizaje a las de NestJS |
| **Expo Router** (propuesta de septiembre) | Daría también el móvil, pero el TFM no va a las tiendas y el PO no conoce React Native |
| **Proxy en el origen de la web** (Pages Functions, o el servidor de Vite en local) | Evita CORS, pero añade una pieza al camino de cada petición, y local dejaría de comportarse como producción |

## Consecuencias

- **Una SPA de Vite no hace SSR.** Si el producto lo necesita (SEO, `og:image` dinámica), las pantallas se llevan a Next.js reutilizando componentes, tokens y el cliente de la API; se rehacen el enrutado y la carga de datos.
- La tarjeta tipográfica de las recetas sin foto (MKT-5) se hace solo en CSS.
- Las apps nativas, COM-7, la publicación en tiendas y la mascota en móvil quedan para después del TFM.
- **Solo mientras dure el TFM** sustituye a la web de Next.js; el roadmap del producto no cambia.
- La lista de CORS compara orígenes exactos, así que cada URL de vista previa de Pages tiene un origen propio y no puede llamar a la API si no se añade.
