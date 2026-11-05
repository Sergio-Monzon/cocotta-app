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
- `CLAUDE.md`, reglas por zona, ADR-0001 a ADR-0005, ESLint de capas con control negativo, dominio aislado, cobertura en dos ejecuciones, _gitleaks_ en el hook y en la CI, plantilla de PR.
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
- [x] T3 — API: NestJS sobre Fastify, endpoint de salud, OpenAPI generado, `packages/contracts`, primeras pruebas. Ruta: delegada.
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
  - Tramo 3, rama `feat/m0-api` (T3): `e59a3b1` (plantilla de PR), `635750e`, `6986f8e`, `ed9fbde`, `377d52a` y `72227e3`, más los commits que anotan el progreso. PR contra `develop`.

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
- 2026-11-04 · **T3 escrita y sin marcar** (ruta delegada), commits `6986f8e` (endpoint de salud, contrato y decisiones) y `ed9fbde` (OpenAPI). Queda sin marcar porque uno de los controles negativos no salta, como explica la entrada siguiente. Rojo observado contra un esqueleto. Salud: 3 de 3 fallan, porque el caso de uso no está implementado y `GET /health` da 404 en lugar de 200 y de 500. OpenAPI: 2 fallan, porque el documento no trae el esquema y el proveedor se ejecuta; la tercera, mismos bytes en dos generaciones, ya pasaba con el esqueleto. La regla nueva de `application` también se vio en rojo: `lint:control` no encontró 3 líneas. Verde: 6 de 6 en la API, 80 de 80 en `pnpm test` y 74 de 74 con el 100 % en `pnpm test:domain`. La compilación de producción, arrancada con `node` y un `PORT` libre, responde `200 {"status":"ok"}`, escucha en `0.0.0.0` y da 404 en `/docs`, `/api`, `/swagger`, `/docs-json` y `/api-json`.
- 2026-11-04 · **Controles negativos de T3.** Saltan: un caso de uso que importa `@nestjs/common` o `@cocotta/contracts`, en su ruta real, hace fallar `pnpm lint`; una respuesta fuera del contrato hace fallar 2 pruebas; un contrato cambiado sin regenerar hace fallar `pnpm openapi:check`; un caso de uso cuyo resultado deja de coincidir con el contrato no compila. **No salta:** quitar `unplugin-swc` deja 6 de 6 en verde, porque Vite 8 trae su propio transformador (Oxc), que emite los mismos metadatos de decoradores. Se comparó la salida con constructores, propiedades y métodos de muchas formas de tipos, y fue idéntica. Lo que sí hace fallar las pruebas es apagar `emitDecoratorMetadata`, con cualquiera de los dos compiladores: 2 fallan. O sea: las pruebas ejercitan la inyección de dependencias y hoy compilan con SWC, pero no demuestran que SWC haga falta. El detalle está en ADR-0005.
- 2026-11-04 · **Decisiones de T3,** con el motivo en cada ADR. Paquetes (ADR-0005): `exports` con una condición propia, `@cocotta/source`, hacia el código fuente, y las estándar hacia `dist`; `tsc` y Vitest leen el fuente sin compilar antes, y `node` lee la compilación. Se comprobó con `contracts` y, de forma temporal, con `domain`. Vitest (ADR-0005): `projects` en la raíz sin cobertura, y el 100 % del dominio solo en su ejecución propia; un archivo sin pruebas hace fallar `pnpm test:domain` y no `pnpm test`. Contrato (ADR-0004): los casos de uso no importan `packages/contracts`, ni siquiera tipos, y ESLint lo comprueba con control negativo. Regla: ADR-0004 ya nombra `@typescript-eslint/no-restricted-imports`, y se comprobó que no ve `import()`. OpenAPI (ADR-0005): `@nestjs/swagger` con Standard Schema, sin `nestjs-zod`, que no admite NestJS 12. El caso de uso es su propio _token_, como en el ejemplo de ADR-0004, y la salud no tiene puertos porque no depende de nada.
- 2026-11-04 · **Versiones de T3:** NestJS 12.3.2, `@nestjs/swagger` 12.1.0, Zod 4.6.7, `unplugin-swc` 2.0.0, `@swc/core` 1.16.21, `reflect-metadata` 0.2.2, `rxjs` 7.8.2 y `@types/node` 24.19.2. NestJS no va en 12.3.3 porque se publicó hoy: pnpm 11 no instala versiones con menos de un día salvo que se añadan a una lista de excepciones, y no se quiso abrir esa puerta. En `allowBuilds`, `@swc/core` queda permitido y `@scarf/scarf`, analítica de instalación que llega con `swagger-ui-dist`, denegado.
- 2026-11-04 · **Hallazgos de T3:** la caché de módulos de Vitest (`fsModuleCache`) viene activa en la versión 5.1, y su clave no incluye `tsconfig.json`. Al apagar y restaurar `emitDecoratorMetadata`, las pruebas siguieron fallando con la compilación antigua hasta desactivarla, así que la API la lleva desactivada; una prueba en rojo o en verde no debe depender de ella. La prueba del 500 pasaba también con la inyección rota, y por eso comprueba además que se llamó al caso de uso. El interceptor de NestJS no valida lo que no es un objeto: lo detecta la prueba HTTP, y queda anotado en las reglas de la API. **Sin explicar:** una ejecución de `pnpm test:domain` terminó con error y sin resumen de pruebas, y su salida no se guardó. No se repitió en 16 ejecuciones seguidas ni en un clon limpio, así que queda como posible inestabilidad que T11 debe vigilar.
- 2026-11-04 · **Para tareas siguientes.** T10: `pnpm --filter @cocotta/api deploy --prod --legacy` deja una carpeta que arranca y responde, aunque incluye también `src` y `test`, y después `pnpm exec` falla hasta volver a ejecutar `pnpm install`; se comprobó en un clon aparte. T5: la web debe declarar la condición `@cocotta/source`. T7: `vitest run --changed origin/develop` funciona desde la raíz. T8: `generate.ts` y `check.ts` no tienen pruebas propias, solo su control negativo, y ADR-0005 no los incluye entre las exclusiones de cobertura, así que hay que probarlos o añadirlos con su motivo.
- 2026-11-04 · **`unplugin-swc` retirado (TFM-14), T3 marcada.** El PO decide quitarlo a la vista del control que no saltaba. Antes, el control se repitió aparte del redactor, con una configuración temporal: sin el plugin, 6 de 6; sin el plugin y con `emitDecoratorMetadata` apagado, 2 fallan. Salen `unplugin-swc`, `@swc/core` y su permiso en `allowBuilds`; el lockfile solo pierde líneas. `fsModuleCache: false` se queda, con otro motivo: con la caché activa y sin el plugin, apagar esa opción sigue dando 6 de 6, porque Oxc también lee `tsconfig.json`. Comprobado tras el cambio: `pnpm install --frozen-lockfile`, `lint`, `lint:control`, `typecheck` y `check:no-coverage-ignore` pasan; `test:domain`, 74 de 74 al 100 %; `test:api`, 6 de 6; `pnpm test`, 80 de 80; `openapi:check`, al día. La compilación de producción, arrancada con `node`, responde `200 {"status":"ok"}` y da 404 en `/docs`. Apagar `emitDecoratorMetadata` sigue haciendo fallar 2 pruebas. ADR-0001 ya nombra `@typescript-eslint/no-restricted-imports`. Sigue sin explicar el fallo aislado de `test:domain`, y todo se ejecutó solo en Windows.
- 2026-11-04 · **Revisión nativa de T3:** riesgo medio, consentida por el PO, aprobada con la lente de fiabilidad (`review-fbe94c0177fe8cc2`, autoridad consumida). Cubre hasta `72227e3`, que pasa a ser la frontera revisada. Cuatro avisos que no bloquean, comprobados y sin cambios en este tramo. **T10:** `main.ts` no llama a `enableShutdownHooks()`, así que una parada de Cloud Run no cierra de forma ordenada; y con `PORT` vacío el servidor arranca sin avisar y no responde en el 3000 (comprobado), algo que la configuración debe rechazar. **T8:** si falta `openapi.json`, `check.ts` termina con error, así que falla cerrado, pero con la traza de Node en lugar de un mensaje propio (comprobado). **Antes de la skill `new-endpoint` (M2):** el `afterEach` de `health.http.test.ts` llama a `app.close()` aunque `app` no llegue a existir, lo que añadiría un segundo fallo; conviene corregirlo antes de que ese patrón se copie.

## Siguiente paso

T4, datos y entorno local, con un redactor delegado. Rama desde `develop`, o apilada sobre T3 si su PR sigue abierto. Frontera revisada: `72227e3`. Para T7: esta sesión no tiene _gitleaks_ en el PATH y necesita su ruta completa.
