# Registros de decisiones de arquitectura (ADR)

Un **ADR** guarda una decisión técnica con su contexto, las alternativas que se valoraron y sus consecuencias, para que dentro de unos meses se entienda por qué el código es como es. Esta carpeta es la fuente de verdad de las decisiones técnicas.

## Índice

| ADR | Decisión | Estado | Fecha | Registro |
| --- | --- | --- | --- | --- |
| [ADR-0001](0001-backend-propio-nestjs-postgresql.md) | Backend propio (NestJS/Fastify + PostgreSQL, hexagonal) en lugar de Supabase | aceptada | 2026-11-01 | PL-10 |
| [ADR-0002](0002-frontend-react-vite-pwa.md) | Frontend React + Vite como PWA, solo web para el TFM | aceptada; enmendada el 2026-11-25 (CORS de M2) | 2026-11-01 | TFM-2, M2 |
| [ADR-0003](0003-login-google-identity-platform.md) | Login con Google Identity Platform detrás de un puerto | aceptada | 2026-11-01 | TFM-3 |
| [ADR-0004](0004-capas-y-datos.md) | Capas del código y ubicación de los datos | aceptada; actualizada el 2026-11-25 (la guarda de las semillas) | 2026-11-04 | TFM-10, M2 |
| [ADR-0005](0005-puertas-de-calidad.md) | Puertas de calidad, revisión y ramas | aceptada | 2026-11-04 | TFM-10, TFM-11, TFM-13 |
| [ADR-0006](0006-observabilidad.md) | Observabilidad: errores en Sentry sin datos de salud | aceptada | 2026-11-08 | Regla 21, P-38 |
| [ADR-0007](0007-despliegue.md) | Despliegue de la demo en Cloud Run, Neon y Cloudflare Pages | aceptada | 2026-11-13 | D-P02, D-REG |
| [ADR-0008](0008-puertas-de-la-web.md) | Puertas de la web: tokens, textos, átomos y contraste | aceptada | 2026-11-24 | Hueco 6, M1, D-ADRACCEPT |
| [ADR-0009](0009-storybook-iconos-y-componentes.md) | Storybook, iconos y los primeros componentes de `shared/ui` | aceptada | 2026-11-24 | M1, D-COMP, D-ICON, D-ADRACCEPT |
| [ADR-0010](0010-preferencias-de-accesibilidad-en-el-dispositivo.md) | Preferencias de accesibilidad (ACC-1) en el dispositivo: «Sistema» por defecto y la elección explícita manda | aceptada | 2026-11-23 | M1, D-ACC |
| [ADR-0011](0011-identidad-y-sesiones.md) | Identidad y sesiones: el SDK web bajo demanda, el token en `Authorization` y el alta por la API | aceptada | 2026-11-25 | M2, D-REGISTRO, D-INVITE, D-INVITECODE, D-PASSWORD, D-DELETE, D-BRUTE, D-SIGNUPPASS, D-EMAILEXISTS, D-CODEATTEMPTS |
| [ADR-0012](0012-rutas-de-la-web.md) | Las rutas de la web: wouter | aceptada | 2026-11-25 | M2, D-ROUTER |
| [ADR-0013](0013-alias-uts39.md) | El alias: el esqueleto de UTS #39, sus claves y el cambio cada 30 días | aceptada | 2026-11-25 | M2, D-ALIASUTS39, D-ALIASLEN, D-ALIASCHANGE, D-ALIASFREQ, D-ALIASFIRST, P-39 |
| [ADR-0014](0014-politica-de-seguridad-de-contenido.md) | La política de seguridad de contenido (CSP): una `<meta>` generada al compilar y tres cabeceras fijas | aceptada | 2026-12-04 | M2, D-CSP |
| [ADR-0015](0015-recetas-ingredientes-y-alergenos.md) | Recetas: la lista curada de ingredientes y los alérgenos que se declaran solos | aceptada | 2026-12-18 | M3, D-INGLIST, D-INGLINE, D-RECIPELIMITS, D-ALLERGENLOCK, D-DIFFICULTYAUTHOR |
| [ADR-0016](0016-fotos-de-las-recetas.md) | Las fotos: se vuelven a codificar, se guardan en un almacén S3 y se ven con un enlace que caduca | aceptada | 2026-12-18 | M3, D-PHOTOS, D-READMEOPEN |
| [ADR-0017](0017-limites-de-peticiones-y-cuotas.md) | Los límites de peticiones y las cuotas diarias: en la API, en memoria y en la base de datos | aceptada | 2026-12-21 | M3, D-RATELIMIT |
| [ADR-0018](0018-recetas-publicas.md) | Lo público: quién lo lee, cómo se publica una receta y qué queda al borrar la cuenta | aceptada | 2026-12-23 | M4, D-PUBLICREAD, D-READMEPUBLISH, D-ALLERGENCHECK, D-INGALLERGENS, D-KEEPPHOTOS, D-AVATAR, D-HOMEBLOCKS |
| [ADR-0019](0019-colecciones.md) | Las colecciones: dónde está cada receta, y nunca una copia | aceptada | 2026-12-24 | M4, `M4_colecciones` |
| [ADR-0020](0020-temporizadores.md) | Los temporizadores: el tiempo se lee del texto del paso y se enseña a quien escribe | aceptada | 2026-12-29 | M5, `M5_temporizadores` |
| [ADR-0021](0021-marcas-de-cocinada.md) | Las marcas: qué se guarda de lo que cada persona cocina, y qué queda al borrar la cuenta | aceptada | 2026-12-29 | M5, COM-2, COM-3, PO-22.1, PO-23 |

## Referencias

Los ADR citan identificadores como `TFM-3`, `PL-10`, `PRD-2` o `P-02`, y documentos como el Plan del TFM. Pertenecen a la documentación privada del proyecto, que no está en este repositorio. Cada ADR se entiende sin ella.

G1 y G2 son las dos partes de la guía de marca: G1 define los tokens de diseño, y G2 las láminas de producto y el catálogo de textos.

## Cómo se escribe uno

1. Crea `docs/adr/000n-titulo-corto.md`, con el siguiente número libre.
2. Rellena contexto, decisión, alternativas y consecuencias. El estado empieza en _propuesta_ y pasa a _aceptada_ cuando el PO lo aprueba.
3. Un ADR aceptado no se reescribe: si la decisión cambia, se escribe uno nuevo y el antiguo pasa a _sustituida por ADR-000m_.
4. Añade la fila al índice.

**Estados:** propuesta · aceptada · sustituida por ADR-000m · obsoleta.
