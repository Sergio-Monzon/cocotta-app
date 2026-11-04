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
- El PO debe poder explicar cada parte en el vídeo y en la defensa: cada PR se puede leer en menos de 60 minutos y dice por dónde empezar a revisarlo. Lo que hay que preparar para la defensa se anota en la nota del hito, en la bóveda.

## Tareas

Ruta por tarea: las delegadas tocan 2 o más archivos no triviales, así que van con un único redactor. Cada tarea cierra con al menos un commit de unidad de trabajo.

- [x] T1 — Reglas del juego: commit raíz vacío, `.gitignore`, `.gitattributes`, `.editorconfig`, licencia MIT y aviso de marca, versión de Node, espacio de trabajo pnpm, TypeScript base, Prettier, README mínimo, `CLAUDE.md`, `.claude/rules/`, ADR-0001 a ADR-0005 y plantilla de PR. Ruta: delegada.
- [x] T2 — Dominio aislado y puertas: `packages/domain` con una pieza real y mínima, ejecución propia de Vitest al 100 %, ESLint de capas y pureza, control negativo en `tools/lint-fixtures/`. Ruta: delegada.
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
- La ejecución del dominio exige 100 % en líneas, sentencias, funciones y ramas, y falla si queda código sin ejecutar.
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
- **Autorización del PO (4/11/2026):** Claude sube la rama y abre un PR por tramo hasta cerrar M0, sin preguntar cada vez. Como máximo 2 PR sin fusionar: con 2 abiertos, el tramo siguiente espera. Fusionar es decisión del PO. Claude no toca `main` ni crea tags o versiones sin que se lo pida.
- **Tramos:** se anotan aquí según se cierren, con los commits de cada PR.
  - Tramo 1, rama `chore/m0-foundations` (T1): `6bc539f` y `7831d7c`, más el commit que anota este progreso. PR #1 contra `develop`, fusionado el 4/11/2026 (`6a15595`) con estos commits y con el de cierre del remoto.
  - Tramo 2, rama `feat/m0-domain-gates` (T2): `b4f7b17` y `4a39807`, más los commits que anotan este progreso. PR #2, fusionado en `develop` el 4/11/2026 (`17b2047`).
  - Tramo 3, rama `feat/m0-api` (T3): en curso, con PR contra `develop`.

## Progreso

- 2026-11-04 · Documento creado; repositorio local iniciado, todavía sin commits. Delegación: T1-T10 cumplen el criterio de 2 o más archivos no triviales.
- 2026-11-04 · **T1 hecha** (ruta delegada), commits `6bc539f` y `7831d7c`. Sin rojo posible: es configuración y documentación. Comprobado: `pnpm install --frozen-lockfile` y `pnpm format:check` pasan, también en un clon limpio; `tsc --showConfig` lee la configuración base; un archivo de prueba que la extiende falla con `noUncheckedIndexedAccess`, como debe; `CLAUDE.md` tiene 85 líneas; la búsqueda de rutas personales, correos y wikilinks no encuentra nada, con control positivo. Sin comprobar: ninguna puerta automática existe aún (T2, T7 y T8). ADR-0004 y ADR-0005 quedan en _propuesta_ hasta que el PO los apruebe.
- 2026-11-04 · **Decisiones de T1:** TypeScript fijado en 5.9.3 y no en 7.0.2, porque typescript-eslint admite `<6.1.0` y openapi-typescript `^5.x`. Sin `.npmrc`: pnpm 11 solo lee de él autenticación, registro, TLS y proxy; las versiones exactas se fijan con `savePrefix` en `pnpm-workspace.yaml`. El pre-push compara con `origin/develop`, no con `origin/main` como decía la revisión, anterior a TFM-13.
- 2026-11-04 · **Remoto creado** antes de lo previsto (estaba en T8), para abrir un PR por tramo desde T1. _gitleaks_ sobre todo el historial antes de subir: sin hallazgos. Comprobado con `gh repo view`: privado, `develop` por defecto, solo fusión con commit.
- 2026-11-04 · **ADR-0004 y ADR-0005 aceptados por el PO**, incluida la decisión de que los casos de uso no usen `@Injectable()`.
- 2026-11-04 · **Revisión nativa de T1:** riesgo medio, consentida por el PO, aprobada sin hallazgos con la lente de fiabilidad (`review-9955bd829694694e`, autoridad consumida). Cubre hasta `d5bd7f5`, que pasa a ser la frontera revisada. Alcance real: T1 no tiene código ejecutable, así que no dice nada sobre comportamiento. El primer intento falló porque el comando `claude` del equipo no tenía sesión; se relanzó tras iniciarla el PO.
- 2026-11-04 · **T2 hecha** (ruta delegada), commits `b4f7b17` (dominio y su puerta de cobertura) y `4a39807` (ESLint y control negativo). Rojo observado contra un esqueleto sin reglas: 72 pruebas fallan y 2 pasan, porque esas 2 propiedades solo miran lo aceptado y el esqueleto no acepta nada. Verde: 74 de 74, con 100 % en líneas, sentencias, funciones y ramas. Comprobado con controles temporales: un archivo con `document` y `process` no compila en el dominio; quitar las pruebas que llegan a `too_long` o añadir un archivo sin pruebas hace fallar la cobertura; desactivar la regla de `Math.random` o la de `application` hace fallar `lint:control`, mientras `lint` sigue en verde; un comentario `v8 ignore` hace fallar `check:no-coverage-ignore`.
- 2026-11-04 · **Límite de la puerta de cobertura:** quitar una sola prueba no siempre la hace fallar. Al quitar la del alias vacío se mantiene el 100 %, porque las propiedades de fast-check también recorren esa rama. La puerta detecta código sin ejecutar, no pruebas redundantes. Por eso el criterio pasa de «falla si se quita una prueba» a «falla si queda código sin ejecutar».
- 2026-11-04 · **Revisión nativa de T2:** riesgo medio, consentida por el PO, aprobada con la lente de fiabilidad (`review-d2f445ba1f3cc24f`, autoridad consumida). Tres avisos que no bloquean, valorados sin cambios: fast-check sin semilla fija es deliberado, porque explora entradas distintas e imprime la semilla al fallar; `check-no-coverage-ignore` termina con error si falta la carpeta, así que falla cerrado; y `lint-control` no tiene pruebas propias, pero su caso «no encuentra ninguna marca» ya falla por la comprobación de que cada regla tiene un archivo de control. Frontera revisada: `534ed0f`.
- 2026-11-04 · **Decisiones de T2:** regla implementada, solo la parte de formato de PO-15 y PO-21.2: de 1 a 24 caracteres, a-z, ñ, 0-9, «\_» y «.», y solo A-Z y Ñ se pasan a minúsculas. Fuera, porque dependen de la clave _skeleton_ de UTS #39 o de la base de datos: confusables, reservados, unicidad y no liberar alias (M2). El «@» se rechaza si llega dentro del texto: es un prefijo de la interfaz. Sin NFKC ni recorte de espacios, porque COM-1 dice que solo se convierten las mayúsculas. El signo Kelvin (U+212A), cuya minúscula es «k», se rechaza. Las pruebas viven en `packages/domain/test/`, con su propio tsconfig, para que `src` no vea tipos de Node. La regla es `@typescript-eslint/no-restricted-imports`, la versión de `no-restricted-imports` que también ve `import x = require()`. `new Date()` se amplía a `Date()` sin `new`, que también lee el reloj. Sin `eslint-config-prettier`: los conjuntos usados no traen reglas de formato. `exports` del dominio apunta al código fuente de forma provisional, hasta decidirlo en T3 (supuesto abierto de ADR-0005).
- 2026-11-04 · **Para M2, preguntas abiertas al PO:** qué significa «simplificadas» en PO-21.2 (el Plan del TFM no lo define); si hay longitud mínima (E07 recomendó 3, pero PO-15 y PO-21.2 solo fijan el máximo; hoy solo se rechaza el vacío); y si se admite un alias como «marta...», que finge un corte con puntos normales pese a que se prohíbe «…».
- 2026-11-04 · **PR #1 y PR #2 fusionados por el PO** (`6a15595` y `17b2047`). Los commits de T2 cambiaron de hash al reaplicarse sobre la fusión del #1: `29b430c` es `b4f7b17`, `e25bc59` es `4a39807` y `e7e6143` es `534ed0f`. `git diff dd3bcd5 17b2047` sale vacío, así que lo fusionado es lo revisado. Este documento ya usa los hashes nuevos.
- 2026-11-04 · **Plantilla de PR:** a petición del PO, «Qué debe saber explicar el PO» pasa a ser «Cómo revisarlo», porque desde fuera no se entendía. Lo que hay que preparar para la defensa se guarda en la nota de M0 de la bóveda.

## Siguiente paso

T3, API con NestJS sobre Fastify, con un redactor delegado, en la rama `feat/m0-api`. Frontera revisada: `17b2047`. Para T7: esta sesión no tiene _gitleaks_ en el PATH y necesita su ruta completa.
