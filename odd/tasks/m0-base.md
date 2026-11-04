# M0 · Base del proyecto

**Objetivo:** dejar el monorepo de Cocotta listo para construir el producto: web y API que arrancan y se hablan, base de datos con migraciones, pruebas en todos los niveles, puertas de calidad que bloquean de verdad, y despliegue en la nube al final del hito.

**Problema:** no existe código. Todo lo que se construya de M1 a M7 hereda lo que quede aquí: capas, pruebas, hooks y CI. Arreglarlo después cuesta mucho más que hacerlo bien ahora.

**Por qué:** es el primer hito del Plan del TFM (`01-Producto/Plan_TFM.md` § 4 en la bóveda). El PO aprobó empezar el 4/11/2026, junto con las decisiones TFM-10 (conjunto de calidad), TFM-11 (privado en GitHub Free) y TFM-12 (Stryker manual en M3). Detalle en `07-Desarrollo/Revision_Skills_y_Calidad.md` de la bóveda.

## Alcance autorizado

Incluido (Plan del TFM, fila M0):

- Monorepo pnpm: `apps/api`, `apps/web`, `packages/domain`, `packages/contracts`, `packages/tokens`.
- Web con React + Vite y API con NestJS sobre Fastify.
- Docker Compose con Postgres 18, MinIO y el emulador de Firebase Auth; primera migración; semillas de demo aparte.
- Husky, Vitest, Testcontainers, Playwright con axe, CI con contenedores.
- OpenAPI y cliente generado, Sentry y Snyk, Style Dictionary y las fuentes.
- `CLAUDE.md`, reglas por zona, ADR-0001 a ADR-0005, ESLint de capas con control negativo, dominio aislado, cobertura en dos ejecuciones con `unplugin-swc`, _gitleaks_ en el hook y en la CI, plantilla de PR.
- Despliegue en Cloud Run, Neon y Pages con Workload Identity Federation, al final del hito.

Fuera de alcance: funcionalidad de producto (eso empieza en M1), las skills `new-component` y `new-endpoint` (M1 y M2), guard y matriz de autorización (M2), Stylelint y regla de textos (M1), publicar el repositorio (P-05 y P-36), Semgrep y OpenTelemetry.

## Restricciones

- El dominio es TypeScript puro: sin dependencias de ejecución, sin tipos de DOM ni de Node, sin `Date.now()`, `new Date()` sin argumentos ni `Math.random()`.
- Ningún secreto ni dato personal real en el repositorio: se hará público.
- Sin atribución de IA en los commits. Conventional Commits.
- El PO crea las cuentas y da de alta los secretos. Claude no introduce credenciales. El push y la creación del remoto los hace el PO, o Claude con su OK explícito.
- **Idioma:** código, identificadores, comentarios y mensajes de commit en inglés; README, ADR, `CLAUDE.md`, reglas y plantilla de PR en español, como el resto de la documentación del proyecto. Los textos de la interfaz salen del catálogo ICU de G2.
- El PO debe poder explicar cada parte en el vídeo y en la defensa: cada PR se puede leer en menos de 60 minutos e indica qué debe saber explicar.

## Tareas

Ruta por tarea: las delegadas tocan 2 o más archivos no triviales, así que van con un único redactor. Cada tarea cierra con al menos un commit de unidad de trabajo.

- [x] T1 — Reglas del juego: commit raíz vacío, `.gitignore`, `.gitattributes`, `.editorconfig`, licencia MIT y aviso de marca, versión de Node, espacio de trabajo pnpm, TypeScript base, Prettier, README mínimo, `CLAUDE.md`, `.claude/rules/`, ADR-0001 a ADR-0005 y plantilla de PR. Ruta: delegada.
- [ ] T2 — Dominio aislado y puertas: `packages/domain` con una pieza real y mínima, ejecución propia de Vitest al 100 %, ESLint de capas y pureza, control negativo en `tools/lint-fixtures/`. Ruta: delegada.
- [ ] T3 — API: NestJS sobre Fastify con `unplugin-swc`, endpoint de salud, OpenAPI generado, `packages/contracts`, primeras pruebas. Ruta: delegada.
- [ ] T4 — Datos y entorno local: Docker Compose, Kysely, node-pg-migrate con la primera migración (`pg_trgm`, `unaccent`), `apps/api/seeds/demo`, prueba de integración con Testcontainers. Ruta: delegada.
- [ ] T5 — Web y tokens: `apps/web` con React, Vite y PWA, `packages/tokens` con Style Dictionary a partir de G1, fuentes, cliente generado con `openapi-typescript` y llamada real a la API. Ruta: delegada.
- [ ] T6 — Extremo a extremo: Playwright con axe contra el Compose completo. Ruta: delegada.
- [ ] T7 — Hooks: Husky (pre-commit, commit-msg, pre-push), _lint-staged_, _commitlint_, _gitleaks_ con mensaje claro si falta, y `.claude/settings.json` con el hook que impide usar `--no-verify`. Ruta: delegada. Necesita D-GL.
- [ ] T8 — CI: `.github/workflows/ci.yml` según el flujo aprobado, cobertura global 80/70 que bloquea, _gitleaks_ con historial completo, Dependabot. Ruta: delegada. Necesita D-GH.
- [ ] T9 — Observabilidad y seguridad: Sentry en web y API, inactivo sin DSN; Snyk en la CI, omitido sin token. Ruta: delegada. Para activarlos necesita D-SS.
- [ ] T10 — Despliegue: imagen de la API, Cloud Run, Neon, R2 y Pages con Workload Identity Federation, alertas de presupuesto y máximo de instancias. Ruta: delegada. Necesita D-P02.
- [ ] T11 — Cierre: umbrales activos, tiempos reales de hooks y CI medidos, comprobación de los supuestos sin verificar de la revisión, nota del hito en la bóveda y actualización de los índices. Ruta: inline.

## Dependencias del PO

| ID | Qué | Cuándo | Bloquea |
| --- | --- | --- | --- |
| D-ID | **Resuelta (4/11/2026):** el PO decide usar su correo personal en los commits, sabiendo que quedará visible al publicar el historial | — | — |
| D-GH | **Resuelta (4/11/2026):** repositorio privado creado con el OK del PO (P-37), con `develop` por defecto y solo fusión con commit | — | — |
| D-GL | **Resuelta (4/11/2026):** _gitleaks_ 8.30.1 instalado y comprobado (P-35). Las terminales nuevas lo encuentran; una sesión anterior a la instalación necesita su ruta completa | — | — |
| D-SS | Cuentas de Sentry y Snyk, y sus secretos (P-38) | Durante T9 | Activar T9, no escribirla |
| D-P02 | Cuentas de GCP, Neon y Cloudflare (P-02) | Antes de T10 | T10 |

## Criterios de aceptación

- `docker compose up` deja web, API, Postgres, MinIO y emulador funcionando, y la web muestra la respuesta real de la API.
- La ejecución del dominio exige 100 % en líneas, sentencias, funciones y ramas, y falla si se quita una prueba.
- La cobertura global exige 80/80/80 y 70 en ramas, medida solo con Vitest.
- ESLint falla con el archivo de control negativo; si no falla, falla la CI.
- Un commit con un secreto de prueba es rechazado por el hook, y la CI lo detecta aunque se salte el hook.
- La CI pasa en verde en GitHub, y la demo vacía responde en la URL pública.

## Comprobaciones

- Por tarea: lint, tipos y pruebas de lo tocado, con el resultado observado.
- Política de pruebas: primero en rojo cuando haya ejecutor y resultado esperado claro (dominio, API). La configuración sin comportamiento se comprueba ejecutándola, y se explica la excepción.
- Revisión nativa: `gentle-ai review assess` tras cada commit de unidad de trabajo, con el nivel y el resultado anotados en el progreso.

## Entrega

- **Previsión:** unas 3.000-4.500 líneas escritas a mano, sin lockfile ni código generado. Supera con creces las 400 por PR.
- **Estrategia:** `ask-on-risk`. **Cadena:** tramos independientes, cada uno con su PR contra `develop` (Git Flow reducido, TFM-13). Equivale a `stacked-to-main` con `develop` como base.
- **Ramas:** ramas cortas desde `develop`. Cada versión es un PR de `develop` a `main` con su tag (`v0.1.0` al cerrar M0). Un arreglo urgente sale de `main`, entra en `main` y se lleva a `develop`. Nunca _squash_.
- **Tramos:** se anotan aquí según se cierren, con los commits de cada PR.
  - Tramo 1, rama `chore/m0-foundations` (T1): `6bc539f` y `7831d7c`, más el commit que anota este progreso. PR contra `develop`, abierto con estos commits y con el de cierre del remoto.

## Progreso

- 2026-11-04 · Documento creado; repositorio local iniciado, todavía sin commits. Delegación: T1-T10 cumplen el criterio de 2 o más archivos no triviales.
- 2026-11-04 · **T1 hecha** (ruta delegada), commits `6bc539f` y `7831d7c`. Sin rojo posible: es configuración y documentación. Comprobado: `pnpm install --frozen-lockfile` y `pnpm format:check` pasan, también en un clon limpio; `tsc --showConfig` lee la configuración base; un archivo de prueba que la extiende falla con `noUncheckedIndexedAccess`, como debe; `CLAUDE.md` tiene 85 líneas; la búsqueda de rutas personales, correos y wikilinks no encuentra nada, con control positivo. Sin comprobar: ninguna puerta automática existe aún (T2, T7 y T8). ADR-0004 y ADR-0005 quedan en _propuesta_ hasta que el PO los apruebe.
- 2026-11-04 · **Decisiones de T1:** TypeScript fijado en 5.9.3 y no en 7.0.2, porque typescript-eslint admite `<6.1.0` y openapi-typescript `^5.x`. Sin `.npmrc`: pnpm 11 solo lee de él autenticación, registro, TLS y proxy; las versiones exactas se fijan con `savePrefix` en `pnpm-workspace.yaml`. El pre-push compara con `origin/develop`, no con `origin/main` como decía la revisión, anterior a TFM-13.
- 2026-11-04 · **Remoto creado** antes de lo previsto (estaba en T8), para abrir un PR por tramo desde T1. _gitleaks_ sobre todo el historial antes de subir: sin hallazgos. Comprobado con `gh repo view`: privado, `develop` por defecto, solo fusión con commit.
- 2026-11-04 · **ADR-0004 y ADR-0005 aceptados por el PO**, incluida la decisión de que los casos de uso no usen `@Injectable()`.
- 2026-11-04 · **Revisión nativa de T1:** riesgo medio, consentida por el PO, aprobada sin hallazgos con la lente de fiabilidad (`review-9955bd829694694e`, autoridad consumida). Cubre hasta `d5bd7f5`, que pasa a ser la frontera revisada. Alcance real: T1 no tiene código ejecutable, así que no dice nada sobre comportamiento. El primer intento falló porque el comando `claude` del equipo no tenía sesión; se relanzó tras iniciarla el PO.

## Siguiente paso

T2, dominio aislado y puertas, con un redactor delegado. Rama apilada sobre `chore/m0-foundations` hasta que el PO fusione T1. Para T7: esta sesión no tiene _gitleaks_ en el PATH y necesita su ruta completa.
