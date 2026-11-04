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

## Alternativas

| Alternativa | Por qué no |
| --- | --- |
| **Next.js ahora** | Evita migrar después, pero suma 1-2 semanas de aprendizaje a las de NestJS |
| **Expo Router** (propuesta de septiembre) | Daría también el móvil, pero el TFM no va a las tiendas y el PO no conoce React Native |

## Consecuencias

- **Una SPA de Vite no hace SSR.** Si el producto lo necesita (SEO, `og:image` dinámica), las pantallas se llevan a Next.js reutilizando componentes, tokens y el cliente de la API; se rehacen el enrutado y la carga de datos.
- La tarjeta tipográfica de las recetas sin foto (MKT-5) se hace solo en CSS.
- Las apps nativas, COM-7, la publicación en tiendas y la mascota en móvil quedan para después del TFM.
- **Solo mientras dure el TFM** sustituye a la web de Next.js; el roadmap del producto no cambia.
