# Cocotta: guía para Claude

Aplicación web de recetas en comunidad. Es el TFM de un máster de IA y lo hacen el Product Owner (PO) y Claude. El PO no tiene experiencia en backend y debe poder explicar cada parte en la defensa: explica la jerga una vez y mantén cada PR legible en menos de 60 minutos.

## Mapa

| Ruta                 | Qué es                                             | Estado |
| -------------------- | -------------------------------------------------- | ------ |
| `docs/adr/`          | Decisiones de arquitectura. Fuente de verdad       | Existe |
| `.claude/rules/`     | Reglas que se cargan al tocar cada zona            | Existe |
| `odd/tasks/`         | Documento de cada funcionalidad: tareas y progreso | Existe |
| `packages/domain`    | Reglas puras, sin dependencias                     | Existe |
| `packages/contracts` | Esquemas Zod compartidos                           | Existe |
| `apps/api`           | NestJS sobre Fastify                               | Existe |
| `apps/web`           | React + Vite, PWA                                  | Existe |
| `packages/tokens`    | Tokens de diseño                                   | Existe |
| `e2e`                | Pruebas de extremo a extremo: Playwright y axe     | Existe |
| `tools/`             | Comprobaciones de las puertas de calidad           | Existe |
| `.husky/`            | Hooks de Git: pre-commit, commit-msg y pre-push    | Existe |
| `.claude/hooks/`     | Hook de Claude Code que impide saltarse los de Git | Existe |
| `.github/`           | CI, Dependabot y plantilla de PR                   | Existe |
| `compose.yaml`       | Entorno local con Docker Compose                   | Existe |
| `docker/`            | Imágenes propias del entorno local                 | Existe |

Las capas están en [ADR-0004](docs/adr/0004-capas-y-datos.md).

## Comandos que existen hoy

```sh
pnpm install
pnpm format
pnpm format:check
pnpm lint
pnpm lint:css
pnpm lint:control
pnpm typecheck
pnpm test
pnpm test:domain
pnpm test:api
pnpm test:integration
pnpm test:coverage
pnpm test:tokens
pnpm test:web
pnpm test:e2e
pnpm test:e2e:install
pnpm test:stories
pnpm dev:web
pnpm storybook
pnpm build:api
pnpm build:web
pnpm build:storybook
pnpm tokens:build
pnpm fonts:build
pnpm openapi:generate
pnpm openapi:check
pnpm client:generate
pnpm client:check
pnpm db:migrate
pnpm db:migrate:down
pnpm db:seed
pnpm db:invitation
pnpm db:demo-accounts
pnpm check:no-coverage-ignore
pnpm check:contrast
pnpm check:vendored-skills
pnpm check:setup-failure
pnpm check:deploy-config
pnpm check:deployment
docker compose up -d --build --wait
docker compose down -v
```

`pnpm test:integration` y `pnpm test:coverage` necesitan Docker, y fallan si no lo encuentran. `pnpm test` no lo necesita. `pnpm test:e2e` levanta Compose con `--build`, lo deja en marcha y necesita el Chromium de `pnpm test:e2e:install`. `pnpm test:stories` compila Storybook y pasa axe por cada historia en los cuatro temas, con ese mismo Chromium y sin Docker. `pnpm storybook` abre Storybook en `http://localhost:6006`, y `pnpm build:storybook` lo compila en `apps/web/storybook-static`; los dos compilan antes los tokens. Los `db:*` leen `DATABASE_URL` del entorno. `pnpm db:invitation` enseña una sola vez el código de una invitación nueva. `pnpm db:demo-accounts` necesita además `FIREBASE_PROJECT_ID` y las credenciales de Identity Platform de quien lo ejecuta, o el emulador con `FIREBASE_AUTH_EMULATOR_HOST`; contra la demo pública lo ejecuta el PO desde su máquina, nunca como job de Cloud Run, porque enseña las contraseñas que sortea ([ADR-0011](docs/adr/0011-identidad-y-sesiones.md#las-cuentas-de-demo-t9)). `pnpm build:web` falla sin `VITE_API_BASE_URL`, `VITE_PHOTO_STORAGE_URL`, `VITE_FIREBASE_API_KEY` o `VITE_FIREBASE_PROJECT_ID`, que son públicas, con `VITE_FIREBASE_AUTH_EMULATOR_HOST` en un proyecto que no empieza por `demo-`, y con un `VITE_SENTRY_DSN` sin el resto de su configuración; sin ese DSN, la web se compila sin Sentry. `pnpm dev:web` usa el emulador de Auth de Compose si faltan las de Firebase ([ADR-0011](docs/adr/0011-identidad-y-sesiones.md#la-configuración-pública-t104)). `docker compose down -v` borra los datos locales, y solo los de este proyecto. `pnpm fonts:build` corta la fuente de los títulos, y solo hace falta al cambiar de versión de Fraunces ([ADR-0002](docs/adr/0002-frontend-react-vite-pwa.md)). `pnpm check:contrast` imprime el contraste de los pares de G2 en los cuatro temas; `pnpm test` ya lo comprueba. `pnpm check:vendored-skills` necesita red, y `pnpm check:setup-failure` necesita Docker y el proyecto parado. `pnpm check:deploy-config` lee del entorno las variables del despliegue, y `pnpm check:deployment` comprueba una demo ya desplegada y, sin argumentos, dice cuáles necesita; los dos son para la CI de `main` ([ADR-0007](docs/adr/0007-despliegue.md)). `pnpm install` instala también los hooks de Git; el pre-commit necesita _gitleaks_ en el `PATH` y se detiene sin él.

No inventes otros. Cuando una tarea añada uno, lo añade también aquí.

## Prohibido

- Bajar un umbral de cobertura sin un ADR.
- Usar `--no-verify` o `HUSKY=0`. Un hook de Claude Code rechaza esos comandos: si un hook de Git falla, arregla lo que dice; si el hook está roto, para y avisa al PO.
- Añadir comentarios que ignoren cobertura (`v8 ignore`, `c8 ignore`, `istanbul ignore`).
- Excluir archivos de la cobertura sin escribir el motivo en la configuración.
- Escribir pruebas de relleno para llegar a un umbral.
- Subir secretos, datos personales reales o rutas de una máquina concreta. El repositorio se hará público.
- Lanzar desde nuestro código un error que no sea un `CodedError`, salvo los de configuración al arrancar, o tomar su código de otro sitio que `CODES` (`shared/errors/codes.ts` de cada app). El texto de los errores no sale hacia Sentry, y el código sí (D-SENTRY).
- Ampliar lo que se envía a Sentry sin pasar por [ADR-0006](docs/adr/0006-observabilidad.md).
- Añadir atribución de IA a los commits, incluido `Co-Authored-By`.
- Fusionar con la CI en rojo.
- Hacer _squash_ al fusionar.
- Crear el remoto o hacer push sin el OK explícito del PO. Las cuentas y los secretos los gestiona el PO.

## Versiones

Las dependencias van con versión exacta. TypeScript sigue en 5.9.x: typescript-eslint y openapi-typescript no admiten la 7 en sus rangos (comprobado el 4/11/2026). Vuelve a comprobarlo antes de subirlo.

## Idioma

- En inglés: código, identificadores, comentarios y mensajes de commit.
- En español: README, ADR, este archivo, reglas, plantilla de PR y documentos de `odd/`.
- La interfaz solo usa textos del catálogo ICU.

## Ramas y commits

- `develop` es la rama por defecto. Las ramas cortas salen de `develop`, con un PR por tramo contra `develop`.
- Cada versión es un PR de `develop` a `main` con un tag SemVer por hito (`v0.1.0` al cerrar M0). Se despliega desde `main`.
- Un arreglo urgente sale de `main`, entra en `main` y se lleva a `develop`.
- Siempre con commit de fusión. El motivo está en [ADR-0005](docs/adr/0005-puertas-de-calidad.md).
- Conventional Commits. Cada commit es una unidad de trabajo, con sus pruebas y su documentación.

## Pruebas

- Con ejecutor y resultado esperado claros, primero en rojo y después en verde.
- Las pruebas salen de la especificación, no de la implementación.
- Dominio al 100 % en ejecución propia. Conjunto al 80 % y ramas al 70 %. Definición en ADR-0005.

## Qué revisión usar

La revisión de IA informa; solo la CI bloquea. **Una sola revisión por tramo de código.** Estas herramientas están en la máquina del PO y no en el repositorio, así que nada obligatorio depende de ellas.

| Cuándo | Qué |
| --- | --- |
| Tras cada commit de unidad de trabajo | Evaluación nativa de riesgo: `gentle-ai review assess` |
| Antes de esa revisión, si hay lógica nueva | `simplify`, como máximo una vez por PR |
| Antes de abrir el PR | `code-review` en nivel medio, si el tramo no pasó ya la revisión nativa |
| PR de login, permisos, fotos, URL firmadas o secretos | `security-review`, también al cerrar M2, M3 y M4 |
| Guard (M2), filtro de alérgenos (M3-M4), marcas (M5), entrega (M6) | `judgment-day`, una sola ronda |

Sin bucles: una corrección como máximo por hallazgo, lo que quede abierto pasa a una tarea, y no se repite una revisión sobre código sin cambios.

## Dónde mirar

- Decisiones: [`docs/adr/`](docs/adr/README.md). Una decisión técnica nueva necesita un ADR.
- Reglas por zona: [`domain`](.claude/rules/domain.md), [`api`](.claude/rules/api.md) y [`web`](.claude/rules/web.md).
- Skills de diseño de terceros: dan criterio, y los valores salen de G1 y G2 ([regla](.claude/rules/web.md), [origen y licencia](.claude/skills/THIRD-PARTY.md)).
- Skill propia [`new-component`](.claude/skills/new-component/SKILL.md): para cada componente nuevo de `shared/ui`. Parte de la lámina de G2 y de los tokens de G1, escribe primero las pruebas y termina con las historias y axe en los cuatro temas.
- Skill propia [`new-endpoint`](.claude/skills/new-endpoint/SKILL.md): para cada endpoint nuevo de la API. Parte de los cuatro de M2, el alta y `/me`: decide la ruta, el nivel de acceso y los códigos, escribe primero las pruebas en tres capas y termina con la matriz, el OpenAPI y el cliente.
- Trabajo en curso: `odd/tasks/`.
