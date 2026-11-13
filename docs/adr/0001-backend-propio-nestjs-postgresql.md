# ADR-0001 · Backend propio (NestJS/Fastify + PostgreSQL, hexagonal) en lugar de Supabase

**Estado:** aceptada · **Fecha:** 2026-11-01 · **Decide:** Product Owner · **Registro:** PL-10, PL-11 (sustituye a PRD-1 en el backend) · **Fuente:** Plan del TFM § 3, § 4 y § 6; revisión del plan de lanzamiento (decisión del 01/11/2026)

> **Nota de traslado.** Este ADR se trasladó al repositorio el 4/11/2026 sin cambiar su decisión. Después, TFM-10 sacó los datos de demo de las migraciones: lo vigente sobre ese punto está en [ADR-0004](0004-capas-y-datos.md).

## Contexto

- El TFM es una demo web cerrada de Cocotta, hecha por una persona con Claude, que va antes del lanzamiento (TFM-1).
- El primer planteamiento del TFM, del 18/09/2026, usaba **Supabase** como backend (propuesta del TFM).
- El PO no quiere depender de un proveedor ni reescribir el backend después del TFM: quiere **código propio y migrable** hacia el destino del producto.
- El stack de destino ya ratificado (PRD-2) tiene el backend en **NestJS sobre Fastify** con **PostgreSQL** en Cloud SQL (informe de stack).
- El PO no ha hecho backend en el máster: hay una rampa de aprendizaje de NestJS, SQL, migraciones, Docker y autenticación.

## Decisión

El backend del TFM es el del stack original, reducido a lo que necesita una persona:

- **Ejecución:** Node.js LTS con TypeScript estricto.
- **Framework:** NestJS sobre Fastify, como **monolito modular** en un monorepo con pnpm: `apps/api`, `apps/web`, `packages/domain`, `packages/contracts` y `packages/tokens`. Solo se despliega la API.
- **Arquitectura hexagonal (puertos y adaptadores):** el dominio es TypeScript puro (alias, dificultad, alérgenos, marcas y celebración, temporizadores), sin NestJS ni base de datos. Los casos de uso dependen de puertos: `RecipeRepository`, `IdentityProvider`, `ObjectStorage`, `ImageProcessor` y `Clock`. typescript-eslint impide que el dominio importe adaptadores (`@typescript-eslint/no-restricted-imports`) y trata `switch-exhaustiveness-check` como error.
- **Contrato:** REST con OpenAPI generado desde el código; el cliente de la web se genera con `openapi-typescript`; validación con Zod; la CI comprueba que el contrato no cambia sin querer.
- **Datos:** PostgreSQL con `pg_trgm` y `unaccent`, Kysely para las consultas tipadas y node-pg-migrate con migraciones en SQL plano (también la lista curada de ingredientes y los datos de demo).
- **Autorización:** en el backend, en cada caso de uso (dueño y visibilidad pública), probada en integración. Sin políticas por fila en la base de datos.
- **Fotos:** subida a la API; `sharp` recodifica la imagen y quita el EXIF; almacenamiento compatible con S3 (R2 en la nube, MinIO en local) detrás de `ObjectStorage`, con URL firmadas.
- **En local:** Docker Compose con Postgres 18, MinIO, el emulador de Firebase Auth, la API y la web.

## Alternativas

| Alternativa | Por qué no |
| --- | --- |
| **Supabase** (Postgres gestionado, autenticación, almacenamiento y políticas por fila) | Unas 7-8 semanas menos (17-25,5 frente a 24-34), pero ata el producto a un proveedor y obliga a reescribir el backend después del TFM |
| Políticas por fila en la base de datos para la autorización | Se queda en el backend, en cada caso de uso, como en el stack original; se prueba en integración |

## Consecuencias

- **Plazo:** el TFM pasa a unas 24-34 semanas (420-595 h a 17,5 h por semana): la rampa (1,5-2,5 semanas), más base, autenticación, API de recetas y fotos.
- **Se reutiliza:** el backend, el esquema, las migraciones, el dominio y sus pruebas sirven para el producto sin reescribirlos. Pasar de Neon a Cloud SQL es cambiar la cadena de conexión; lo demás (balanceador, Secret Manager, OpenTofu, Cloud Tasks, Cloud Armor) entra como adaptadores e infraestructura nuevos.
- **Riesgos que hay que vigilar** (Plan del TFM, § 6): la rampa de backend (punto de control tras M2); la seguridad de un backend propio, con una prueba de integración por endpoint para el dueño y lo público, Zod y límites de peticiones; y Docker obligatorio en local y en la CI.
- **Queda fuera del TFM:** proxy de IA, _worker_, pasarela de moderación, SSE, versionado por cabecera, la tabla de hechos de la búsqueda facetada y las colas (Cloud Tasks).
