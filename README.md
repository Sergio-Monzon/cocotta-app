# Cocotta

Aplicación web de recetas en comunidad: publicar con alias, explorar y buscar, declarar alérgenos, y cocinar con temporizadores. Es el Trabajo de Fin de Máster (TFM) de un máster de IA y la base de un futuro producto.

## Estado

**Hitos M0, M1, M2, M3 y M4 cerrados.** La demo pública, con la versión `v0.5.0`, está en [cocotta.pages.dev](https://cocotta.pages.dev). Hoy tiene:

- **Recetas:** crear, editar y borrar, con foto, dificultad y una lista de 905 ingredientes que declara sola los alérgenos. La lista está declarada, no verificada por ninguna persona experta. Son privadas hasta que su autor las publica con su alias.
- **La comunidad:** explorar, buscar y filtrar por tiempo, dificultad y alérgenos, también sin cuenta; el perfil público de cada alias, con su imagen; y colecciones privadas o públicas.
- **Cuentas con invitación:** alta, verificación del correo, inicio de sesión, contraseña olvidada, Ajustes y borrado de la cuenta.
- **Accesibilidad:** cuatro temas y ajustes que siguen a la persona en cada dispositivo.

Marcar las recetas cocinadas y cocinar con temporizadores llega en M5. Lo que se ha hecho en cada hito, con sus decisiones y sus pruebas, está en [`odd/tasks/`](odd/tasks/).

## Cuenta de prueba

Una cuenta compartida para probar la [demo](https://cocotta.pages.dev/sign-in) sin invitación:

- **Correo:** `demo@example.com`
- **Contraseña:** `tomate azul lunes cuchara`

Es una cuenta sin privilegios, con el alias `demo`, que nadie puede cambiar, y nadie la puede borrar. El correo es de `example.com`, un dominio reservado que no recibe mensajes, así que la cuenta nace ya verificada. Lo que cambie quien la use lo deshace el script de las cuentas de demo, que el PO vuelve a ejecutar cuando hace falta: la contraseña, el correo, la zona horaria, la respuesta del onboarding o las recetas marcadas como cocinadas ([ADR-0011](docs/adr/0011-identidad-y-sesiones.md#las-cuentas-de-demo-t9)). En el entorno local, Compose la crea en cada arranque.

## Stack previsto

| Pieza    | Elección                                                          |
| -------- | ----------------------------------------------------------------- |
| Lenguaje | TypeScript estricto sobre Node.js 24                              |
| API      | NestJS sobre Fastify, con puertos y adaptadores                   |
| Web      | React + Vite, instalable como PWA                                 |
| Datos    | PostgreSQL, Kysely y migraciones en SQL plano con node-pg-migrate |
| Contrato | REST con OpenAPI y validación con Zod                             |
| Pruebas  | Vitest, Testcontainers, Playwright y axe                          |

El motivo de cada elección está en [`docs/adr/`](docs/adr/README.md).

## Estructura

```text
apps/api             API (NestJS)
apps/web             Web (React + Vite)
packages/domain      Reglas de negocio en TypeScript puro
packages/contracts   Esquemas compartidos entre API y web
packages/tokens      Tokens de diseño
e2e                  Pruebas de extremo a extremo con Playwright y axe
docs/adr             Decisiones de arquitectura
docker               Imágenes propias del entorno local
tools                Comprobaciones propias de las puertas de calidad
.husky               Hooks de Git
.github              CI, Dependabot y plantilla de PR
compose.yaml         Entorno local con Docker Compose
```

Las capas de cada carpeta están en [ADR-0004](docs/adr/0004-capas-y-datos.md).

## Instalación

Requisitos: Node.js 24 (`.node-version`), pnpm 11.21.0 (fijado en `package.json`) y _gitleaks_, que necesita el hook de pre-commit (probado con la 8.30.1; véase [Hooks de Git](#hooks-de-git)).

```sh
pnpm install
```

Además de instalar las dependencias, instala los hooks de Git.

| Comando | Qué hace |
| --- | --- |
| `pnpm format` | Formatea el repositorio con Prettier |
| `pnpm format:check` | Comprueba el formato sin cambiar nada |
| `pnpm lint` | Pasa ESLint, con las reglas de capas y de pureza |
| `pnpm lint:control` | Comprueba que esas reglas siguen saltando con código que las incumple |
| `pnpm typecheck` | Comprueba los tipos, también que el dominio no ve DOM ni Node |
| `pnpm test` | Ejecuta las pruebas que no necesitan Docker, sin medir cobertura |
| `pnpm test:domain` | Prueba el dominio y falla si la cobertura baja del 100 % |
| `pnpm test:api` | Prueba la API sin Docker, con peticiones HTTP a través de Fastify |
| `pnpm test:integration` | Prueba migraciones y semillas contra un Postgres real. Necesita Docker, y falla si no lo encuentra |
| `pnpm test:coverage` | Ejecuta las pruebas unitarias y las de integración, y falla si la cobertura global baja del 80 % (70 % en ramas). Necesita Docker |
| `pnpm test:tokens` | Compila los tokens de diseño en memoria y comprueba los cuatro temas |
| `pnpm test:web` | Prueba la web con Testing Library, sin navegador y sin Docker |
| `pnpm test:e2e` | Arranca o actualiza el entorno local y prueba la web en Chromium, con Playwright y axe. Necesita Docker, falla sin él y deja el entorno en marcha |
| `pnpm test:e2e:install` | Descarga el Chromium de Playwright que usa `pnpm test:e2e`. Basta una vez por máquina |
| `pnpm test:stories` | Compila Storybook y pasa axe por cada historia en los cuatro temas, en ese Chromium y sin Docker |
| `pnpm dev:web` | Arranca la web en `http://localhost:5173`, contra la API de `127.0.0.1:3000` y el emulador de Auth de `127.0.0.1:9099` |
| `pnpm storybook` | Abre el catálogo de componentes en `http://localhost:6006`, con los cuatro temas en la barra de herramientas |
| `pnpm build:storybook` | Compila Storybook en `apps/web/storybook-static` |
| `pnpm build:api` | Compila para producción la API y los paquetes de los que depende |
| `pnpm build:web` | Compila la web para producción. Falla sin `VITE_API_BASE_URL`, que indica dónde está la API, sin `VITE_PHOTO_STORAGE_URL`, el almacén de las fotos, sin `VITE_FIREBASE_API_KEY` y `VITE_FIREBASE_PROJECT_ID`, la clave web y el proyecto de Identity Platform, con `VITE_FIREBASE_AUTH_EMULATOR_HOST` en un proyecto que no empieza por `demo-`, o con un DSN de Sentry sin el resto de su configuración. Todas son públicas ([ADR-0011](docs/adr/0011-identidad-y-sesiones.md#la-configuración-pública-t104)) |
| `pnpm tokens:build` | Compila los tokens de diseño a variables CSS, en `packages/tokens/dist` |
| `pnpm openapi:generate` | Compila la API y escribe `apps/api/openapi.json` desde el código |
| `pnpm openapi:check` | Compila la API y falla si ese archivo no coincide con el código |
| `pnpm client:generate` | Genera los tipos del cliente de la web desde `apps/api/openapi.json` |
| `pnpm client:check` | Falla si esos tipos no coinciden con ese archivo |
| `pnpm db:migrate` | Aplica las migraciones pendientes a la base de datos de `DATABASE_URL` |
| `pnpm db:migrate:down` | Deshace la última migración de esa base de datos |
| `pnpm db:seed` | Compila la API y aplica `apps/api/seeds/demo` a esa base de datos |
| `pnpm db:invitation` | Compila la API, crea una invitación en esa base de datos y enseña su código una sola vez. La base de datos solo guarda su SHA-256 |
| `pnpm db:demo-accounts` | Compila la API, y crea o restaura las cuentas de demo en esa base de datos y en Identity Platform. Necesita además `FIREBASE_PROJECT_ID` y unas credenciales, o el emulador ([ADR-0011](docs/adr/0011-identidad-y-sesiones.md#las-cuentas-de-demo-t9)) |
| `pnpm check:no-coverage-ignore` | Falla si el código que mide una puerta de cobertura tiene comentarios que la ignoran |
| `pnpm check:vendored-skills` | Falla si una skill de terceros de `.claude/skills/` ya no coincide byte a byte con su commit de origen. Necesita red |
| `pnpm check:setup-failure` | Comprueba que la API no arranca si fallan las migraciones, las semillas o las cuentas de demo. Necesita Docker y el proyecto parado, y borra lo que arranca |
| `pnpm check:deploy-config` | Decide si la CI de `main` puede desplegar: con ninguna variable del despliegue lo omite, y con solo algunas, o con una de otra forma, falla y las nombra ([ADR-0007](docs/adr/0007-despliegue.md)) |
| `pnpm check:deployment` | Comprueba la demo desplegada: la revisión de Cloud Run y sus ajustes de identidad y base de datos, `/health` y el 401 de `/me` con CORS, y que Pages sirve la compilación nueva, con su CSP y las cabeceras de `_headers`. Necesita red |

Para arrancar la API compilada, después de `pnpm build:api`:

```sh
pnpm --filter @cocotta/api start
```

Lee el puerto de `PORT` (3000 si no está definido) y responde en `GET /health`. Solo autoriza por CORS los orígenes de `CORS_ALLOWED_ORIGINS`, separados por comas, y sin esa variable no autoriza ninguno ([ADR-0002](docs/adr/0002-frontend-react-vite-pwa.md)).

## Errores en Sentry

Sentry está apagado mientras no tenga DSN: el SDK no se inicializa y no sale nada, y una web compilada sin DSN ni siquiera lo contiene. Cuando se activa, la API envía los errores que terminan en un 5xx, y la web los que React no puede manejar y los que nadie captura, siempre sin datos de la persona ni de la petición: ni cuerpo, ni parámetros, ni cookies, ni cabeceras, ni IP ([ADR-0006](docs/adr/0006-observabilidad.md)).

Cada una necesita cuatro variables. Con DSN, las cuatro son obligatorias: la API no arranca y la web no se compila si falta una.

| API | Web | Qué es |
| --- | --- | --- |
| `SENTRY_DSN` | `VITE_SENTRY_DSN` | La dirección del proyecto de Sentry. Vacía, Sentry queda apagado |
| `SENTRY_ENVIRONMENT` | `VITE_SENTRY_ENVIRONMENT` | El entorno, como `local` o `production` |
| `SENTRY_RELEASE` | `VITE_SENTRY_RELEASE` | La versión, como el commit |
| `SENTRY_SAMPLE_RATE` | `VITE_SENTRY_SAMPLE_RATE` | La proporción de errores que se envían, de 0 a 1 |

La API las lee al arrancar, del entorno. La web, al compilarse, y acaban en su JavaScript público: el DSN de la web es público por diseño, porque solo permite enviar eventos. Con Compose, se escriben en `.env`, que Git ignora, y la web se vuelve a compilar con `docker compose up -d --build --wait`; `.env.example` las lista vacías. Qué hay que crear en Sentry y dónde va cada valor está en [ADR-0006](docs/adr/0006-observabilidad.md#para-activarlo-p-38).

## Hooks de Git

`pnpm install` los instala con Husky, que hace que Git ejecute los scripts de `.husky/`. Paran en esta máquina lo que, si no, se descubriría más tarde ([ADR-0005](docs/adr/0005-puertas-de-calidad.md)).

| Hook | Cuándo | Qué hace |
| --- | --- | --- |
| `pre-commit` | Antes de cada commit | Busca secretos en los cambios preparados con _gitleaks_, y pasa ESLint y Prettier sobre los archivos preparados con _lint-staged_. Solo comprueba: no cambia ningún archivo |
| `commit-msg` | Al terminar el mensaje | Exige [Conventional Commits](https://www.conventionalcommits.org/es/) con _commitlint_ |
| `pre-push` | Antes de cada push | Comprueba los tipos, el dominio al 100 % y las pruebas afectadas por los cambios desde `origin/develop`, sin Docker y sin medir cobertura. Si esa rama no existe, ejecuta todas las pruebas |

Si falta _gitleaks_, el commit se detiene y dice cómo instalarlo. Después hay que abrir una terminal nueva, para que esté en el `PATH`:

```sh
winget install --id Gitleaks.Gitleaks --exact   # Windows
brew install gitleaks                           # macOS
```

En Linux, con los binarios de sus [versiones publicadas](https://github.com/gitleaks/gitleaks#installing).

Un comentario `gitleaks:allow` no silencia un hallazgo, ni aquí ni en la CI. Un falso positivo se anota en `.gitleaksignore` ([ADR-0005](docs/adr/0005-puertas-de-calidad.md#la-ci)).

Si el pre-commit rechaza el formato, `pnpm format` lo arregla. Saltarse un hook, con `--no-verify` o con `HUSKY=0`, está prohibido en este proyecto. Claude Code tampoco puede hacerlo: `.claude/settings.json` registra un hook suyo que rechaza esos comandos antes de ejecutarlos, en Bash y en PowerShell. Sus pruebas están en `.claude/hooks/` y forman parte de `pnpm test`.

## Integración continua

GitHub Actions ejecuta `.github/workflows/ci.yml`. Snyk usa un secreto, `SNYK_TOKEN`, y sin él se omite con un aviso, sin fallar ni pasar en silencio. El despliegue usa otro, `CLOUDFLARE_API_TOKEN`, y se omite igual mientras no exista ninguna de sus variables. Con un trabajo en rojo, GitHub no deja fusionar en `main` ni en `develop` ([ADR-0005](docs/adr/0005-puertas-de-calidad.md#la-ci)).

| Cuándo | Trabajo | Qué comprueba |
| --- | --- | --- |
| Cada push, a cualquier rama | `Quality gates` | _commitlint_ sobre los commits del push, _gitleaks_ sobre todo el historial, formato, lint y su control negativo, tipos, comentarios que ignoran cobertura, skills de terceros, OpenAPI y cliente generado, dominio al 100 % y, con Docker, pruebas unitarias y de integración con la cobertura global |
| Cada PR y cada push a `main` | `Component catalog` | `pnpm test:stories` en Chromium sobre Linux: cada componente, con axe en los cuatro temas. Si falla, guarda las trazas de Playwright 7 días |
| Cada PR y cada push a `main` | `End-to-end` | `pnpm test:e2e` en Chromium sobre Linux y, después, que la API no arranca si fallan las migraciones, las semillas o las cuentas de demo. Si falla, guarda las trazas de Playwright 7 días |
| Cada PR, cada push a `main` y cada lunes | `Dependency vulnerabilities` | Snyk sobre las dependencias de producción de la API y de la web, leídas del lockfile. Falla con una vulnerabilidad alta o crítica ([ADR-0005](docs/adr/0005-puertas-de-calidad.md#snyk)) |
| Cada push a `main`, si pasan los cuatro anteriores | `Deploy settings`, `Deploy the API` y `Deploy the web` | Despliega la demo, comprueba lo publicado y lo mide con Lighthouse. Sin ninguna variable del despliegue, se omite con un aviso ([ADR-0007](docs/adr/0007-despliegue.md)) |

Dependabot propone cada semana las versiones nuevas de npm, y cada mes las de las acciones y las imágenes de Docker (`.github/dependabot.yml`).

Para activar Snyk, el PO crea el _token_ en Snyk y lo da de alta como secreto `SNYK_TOKEN` en **Settings → Secrets and variables**, en **Actions** y en **Dependabot**, porque los PR de Dependabot solo reciben los secretos de Dependabot.

## Despliegue

La demo se despliega desde `main`: la API en Cloud Run, la base de datos en Neon y la web en Cloudflare Pages ([ADR-0007](docs/adr/0007-despliegue.md)). Lo que hay que crear una sola vez, en orden, está en [`docs/despliegue.md`](docs/despliegue.md).

## Entorno local

Solo hace falta Docker con Compose, ni siquiera un `.env`. Este comando construye las imágenes, arranca todo y espera a que esté listo. Después, abre `http://127.0.0.1:8080`:

```sh
docker compose up -d --build --wait
```

| Servicio        | Qué es                                                    | En esta máquina  |
| --------------- | --------------------------------------------------------- | ---------------- |
| `postgres`      | PostgreSQL 18                                             | `127.0.0.1:5432` |
| `minio`         | Almacenamiento compatible con S3                          | `127.0.0.1:9000` |
| `firebase-auth` | Emulador de Firebase Auth, con el proyecto `demo-cocotta` | `127.0.0.1:9099` |
| `photo-bucket`  | Crea el cubo de las fotos y termina                       | —                |
| `migrate`       | Aplica las migraciones pendientes y termina               | —                |
| `seed`          | Aplica las semillas de demo y termina                     | —                |
| `demo-accounts` | Crea o restaura las cuentas de demo y termina             | —                |
| `api`           | La API, en `GET /health`                                  | `127.0.0.1:3000` |
| `web`           | La web, compilada y servida como archivos estáticos       | `127.0.0.1:8080` |

Si la migración, las semillas o las cuentas de demo fallan, la API no arranca y el comando termina con error. `docker compose logs migrate` enseña el motivo. Volver a ejecutarlo no repite nada: las migraciones ya aplicadas se saltan, y las semillas se pueden repetir.

Las contraseñas son de usar y tirar, y los puertos solo escuchan en esta máquina. Para cambiarlos, copia `.env.example` en `.env`.

Las cuentas de demo están en el emulador y en Postgres: la [cuenta de prueba](#cuenta-de-prueba) y dos privadas, `pruebas_uno` y `pruebas_dos`, con las contraseñas de usar y tirar de `apps/api/seeds/demo/accounts.json`, que solo valen en el emulador. `docker compose down` conserva las filas, pero el emulador pierde sus usuarios cada vez que se para: el siguiente `up` los vuelve a crear con el mismo `uid`.

```sh
docker compose down     # Para todo y conserva los datos
docker compose down -v  # Para todo y borra los datos
```

Para ejecutar los comandos `db:*` desde esta máquina contra ese Postgres, define `DATABASE_URL` con el valor que aparece en `.env.example`.

`pnpm test:e2e` usa este mismo entorno: lo arranca con `--build`, para probar siempre el código actual, y no lo para al terminar ([ADR-0005](docs/adr/0005-puertas-de-calidad.md)).

## Licencia

El código es [MIT](LICENSE). El nombre «Cocotta», el logotipo, la mascota y la identidad visual están reservados: véase [`TRADEMARKS.md`](TRADEMARKS.md).

Los 19 iconos propios de la guía de marca también son identidad visual reservada, fuera de la licencia MIT: los archivos de `apps/web/src/shared/ui/atoms/icon/own/` y su dibujo en `own-icons.tsx`. También los de la aplicación, con el símbolo de Cocotta: `apps/web/public/icons/`, `favicon.ico` y `apple-touch-icon.png`, y la mascota: `apps/web/src/shared/ui/atoms/cocotte/`. Los iconos de Lucide conservan su licencia ISC, con la parte que hereda de Feather bajo MIT.

Los datos de Unicode de [`packages/domain/vendor/unicode-18.0.0/`](packages/domain/vendor/unicode-18.0.0/README.md), el cuadro de confusables de UTS #39, y el módulo que el dominio genera con ellos, `packages/domain/src/alias/confusables.generated.ts`, están bajo la [Unicode License v3](packages/domain/vendor/unicode-18.0.0/LICENSE.txt): Copyright © 1991-2026 Unicode, Inc. Su aviso de copyright y de permiso va con cada copia, como pide la licencia ([ADR-0013](docs/adr/0013-alias-uts39.md) § 5).

Las fotos se tratan con [`sharp`](https://sharp.pixelplumbing.com), con licencia Apache-2.0. Su motor, `libvips`, es LGPL-3.0: se instala como biblioteca aparte, sin modificar, dentro de la imagen de la API.

## Uso de IA

El máster es de IA y permite su uso completo. Este proyecto lo hacen una persona, el Product Owner, y Claude Code, sin más equipo.

- **Qué hace la IA:** ayuda a decidir, escribe código, pruebas y documentación, y revisa cambios.
- **Qué hace el Product Owner:** decide, revisa lo que se incorpora y debe poder explicar cada parte.
- **Commits:** no llevan atribución de IA, por decisión del proyecto. Este apartado es la declaración de uso.
- **Instrucciones:** las que recibe la IA son públicas junto al código, en [`CLAUDE.md`](CLAUDE.md) y [`.claude/rules/`](.claude/rules/).
- **Skills de terceros:** la IA usa ocho skills de diseño de Emil Kowalski, con licencia MIT, copiadas sin cambios en [`.claude/skills/`](.claude/skills/THIRD-PARTY.md). Aportan criterio sobre el movimiento y la interfaz; los valores siguen saliendo de la guía de marca.
