# Cocotta

Aplicación web de recetas en comunidad: publicar con alias, explorar y buscar, declarar alérgenos, y cocinar con temporizadores. Es el Trabajo de Fin de Máster (TFM) de un máster de IA y la base de un futuro producto.

## Estado

**Hito M0 en curso.** Hoy el repositorio contiene convenciones, documentación, decisiones, `packages/domain` con su primera regla (el formato del alias), `packages/contracts` con el primer esquema, `apps/api` con un endpoint de salud, la primera migración, el ejecutor de semillas de demo, y las puertas de lint y cobertura del dominio. La API todavía no usa la base de datos, y no hay tablas de producto ni web.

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

## Estructura prevista

```text
apps/api             API (NestJS)
apps/web             Web (React + Vite)
packages/domain      Reglas de negocio en TypeScript puro
packages/contracts   Esquemas compartidos entre API y web
packages/tokens      Tokens de diseño
docs/adr             Decisiones de arquitectura
tools                Comprobaciones propias de las puertas de calidad
```

De todo esto, ya existen `apps/api`, `packages/domain`, `packages/contracts`, `docs/adr` y `tools`. Lo demás se crea durante M0.

## Instalación

Requisitos: Node.js 24 (`.node-version`) y pnpm 11.21.0 (fijado en `package.json`).

```sh
pnpm install
```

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
| `pnpm build:api` | Compila para producción la API y los paquetes de los que depende |
| `pnpm openapi:generate` | Compila la API y escribe `apps/api/openapi.json` desde el código |
| `pnpm openapi:check` | Compila la API y falla si ese archivo no coincide con el código |
| `pnpm db:migrate` | Aplica las migraciones pendientes a la base de datos de `DATABASE_URL` |
| `pnpm db:migrate:down` | Deshace la última migración de esa base de datos |
| `pnpm db:seed` | Compila la API y aplica `apps/api/seeds/demo` a esa base de datos |
| `pnpm check:no-coverage-ignore` | Falla si el dominio tiene comentarios que ignoran cobertura |

Para arrancar la API compilada, después de `pnpm build:api`:

```sh
pnpm --filter @cocotta/api start
```

Lee el puerto de `PORT` (3000 si no está definido) y responde en `GET /health`.

## Licencia

El código es [MIT](LICENSE). El nombre «Cocotta», el logotipo, la mascota y la identidad visual están reservados: véase [`TRADEMARKS.md`](TRADEMARKS.md).

## Uso de IA

El máster es de IA y permite su uso completo. Este proyecto lo hacen una persona, el Product Owner, y Claude Code, sin más equipo.

- **Qué hace la IA:** ayuda a decidir, escribe código, pruebas y documentación, y revisa cambios.
- **Qué hace el Product Owner:** decide, revisa lo que se incorpora y debe poder explicar cada parte.
- **Commits:** no llevan atribución de IA, por decisión del proyecto. Este apartado es la declaración de uso.
- **Instrucciones:** las que recibe la IA son públicas junto al código, en [`CLAUDE.md`](CLAUDE.md) y [`.claude/rules/`](.claude/rules/).
