# Cocotta

Aplicación web de recetas en comunidad: publicar con alias, explorar y buscar, declarar alérgenos, y cocinar con temporizadores. Es el Trabajo de Fin de Máster (TFM) de un máster de IA y la base de un futuro producto.

## Estado

**Hito M0 en curso.** Hoy el repositorio contiene convenciones, documentación, decisiones y `packages/domain`, con su primera regla: el formato del alias. Todavía no hay aplicación que arrancar.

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

De todo esto, ya existen `packages/domain`, `docs/adr` y `tools`. Lo demás se crea durante M0.

## Instalación

Requisitos: Node.js 24 (`.node-version`) y pnpm 11.21.0 (fijado en `package.json`).

```sh
pnpm install
```

| Comando                         | Qué hace                                                      |
| ------------------------------- | ------------------------------------------------------------- |
| `pnpm format`                   | Formatea el repositorio con Prettier                          |
| `pnpm format:check`             | Comprueba el formato sin cambiar nada                         |
| `pnpm typecheck`                | Comprueba los tipos, también que el dominio no ve DOM ni Node |
| `pnpm test:domain`              | Prueba el dominio y falla si la cobertura baja del 100 %      |
| `pnpm check:no-coverage-ignore` | Falla si el dominio tiene comentarios que ignoran cobertura   |

## Licencia

El código es [MIT](LICENSE). El nombre «Cocotta», el logotipo, la mascota y la identidad visual están reservados: véase [`TRADEMARKS.md`](TRADEMARKS.md).

## Uso de IA

El máster es de IA y permite su uso completo. Este proyecto lo hacen una persona, el Product Owner, y Claude Code, sin más equipo.

- **Qué hace la IA:** ayuda a decidir, escribe código, pruebas y documentación, y revisa cambios.
- **Qué hace el Product Owner:** decide, revisa lo que se incorpora y debe poder explicar cada parte. Por eso cada PR indica qué debe saber explicar.
- **Commits:** no llevan atribución de IA, por decisión del proyecto. Este apartado es la declaración de uso.
- **Instrucciones:** las que recibe la IA son públicas junto al código, en [`CLAUDE.md`](CLAUDE.md) y [`.claude/rules/`](.claude/rules/).
