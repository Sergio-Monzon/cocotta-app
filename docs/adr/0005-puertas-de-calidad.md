# ADR-0005 · Puertas de calidad, revisión y ramas

**Estado:** propuesta · **Fecha:** 2026-11-04 · **Decide:** Product Owner · **Registro:** TFM-6, TFM-10, TFM-11, TFM-12, TFM-13

## Decisión

- **Cobertura:** dominio al 100 % en una ejecución propia; conjunto al 80 % en líneas, sentencias y funciones, y al 70 % en ramas. Solo con Vitest.
- **Lo que bloquea son herramientas:** hooks de Git y CI. Una instrucción a la IA orienta, pero no impide nada.
- **Revisión de IA:** una sola por tramo de código. Informa, no bloquea.
- **Fusión:** nunca con la CI en rojo. Es una regla de disciplina, porque GitHub Free no la impone en un repositorio privado.
- **Ramas:** Git Flow reducido, siempre con commit de fusión.

Bajar un umbral requiere un ADR nuevo.

## Qué significa 100/80

### Dominio: 100 %

- **Qué mide:** `packages/domain/src/**`, en líneas, sentencias, funciones y ramas.
- **Qué excluye:** solo las pruebas, los datos de prueba y el `index.ts` que únicamente reexporta, porque no contienen reglas.
- **Desde cuándo:** desde el primer commit del dominio (T2).
- **Lo que no es dominio:** los casos de uso están en `apps/api` y cuentan para el 80 %.

### Conjunto: 80 % y ramas al 70 %

- **Qué mide:** unitarias e integración, con Vitest. Las e2e de Playwright no suman, porque son otro proceso.
- **Por qué ramas al 70 %:** detecta caídas sin forzar pruebas de relleno. El 100 % del dominio ya cubre lo crítico.
- **Desde cuándo:** bloquea desde el cierre de M0.

Queda excluido, con el motivo escrito en la configuración:

| Excluido | Motivo |
| --- | --- |
| Código generado: cliente OpenAPI, salida de tokens, _service worker_ | No lo escribe nadie a mano |
| `*.stories.tsx` | Son documentación de componentes |
| `main.ts` y `main.tsx` | Solo arrancan la aplicación |
| Envoltorios finos de APIs de navegador (_wake lock_, audio) | Se prueban con Playwright |

Las migraciones SQL no entran, porque no son código que mida Vitest.

### Por qué dos ejecuciones

Si el dominio se midiera dentro del conjunto, las pruebas de integración que lo atraviesan podrían darle el 100 % sin una sola prueba propia. Además, según la documentación de Vitest:

- los archivos con umbral propio cuentan también para el umbral global;
- `coverage` no se puede definir por proyecto, solo en la raíz.

Por eso el dominio lleva su propia configuración, con `thresholds: { 100: true }`. `coverage.include` debe estar definido, porque por defecto solo cuentan los archivos importados durante las pruebas y los que nadie prueba quedarían fuera.

### La trampa de la cobertura

La cobertura dice qué se ejecutó, no qué se comprobó. Una IA presionada por un umbral tiende a repetir la implementación en las pruebas, a añadir comentarios de ignorar o a excluir archivos. Por eso:

- las pruebas del dominio salen de la especificación y citan su regla;
- hay propiedades con fast-check en alias, marcas y alérgenos;
- hay mutación con Stryker en alérgenos: manual, al cerrar M3, sin bloquear la CI (TFM-12);
- los comentarios de ignorar están prohibidos en el dominio, y la CI los busca;
- no se escriben pruebas de relleno para llegar al 80.

## Del código escrito al despliegue

Los tiempos son **estimaciones** hasta medirlos en M0 (T11). Un paso se activa cuando existe la pieza que comprueba.

| Momento | Qué se ejecuta | Coste estimado | Tarea |
| --- | --- | --- | --- |
| **pre-commit** | `gitleaks git --pre-commit --staged`; _lint-staged_ con ESLint, Prettier y, desde M1, Stylelint | 5-15 s | T7 |
| **commit-msg** | _commitlint_ | Menos de 1 s | T7 |
| **pre-push** | Tipos; dominio al 100 %; pruebas afectadas sin Docker y sin cobertura | 30-90 s | T7 |
| **CI en cada push** | Lint, tipos, control negativo, búsqueda de comentarios de ignorar, _gitleaks_ con todo el historial, dominio al 100 %, integración con Testcontainers y cobertura global, migraciones desde cero, contrato OpenAPI y, desde M1, contraste | 6-10 min | T8 |
| **CI en PR y `main`** | Playwright y axe, en los cuatro temas desde M1; Snyk | 6-12 min más | T8-T9 |
| **Solo `main`** | Lighthouse y despliegue | Aparte | T10 |
| **Programado** | Snyk semanal; Dependabot | Sin intervención | T8-T9 |

Por qué está cada cosa donde está:

- **Si el pre-commit pasa de 15 s,** las reglas de ESLint con tipos se mueven al pre-push.
- **Sin integración en el pre-push:** tarda y exige Docker. Va en la CI.
- **Sin cobertura en el pre-push:** con `--changed`, el informe solo incluye lo relacionado con los cambios, así que el umbral global no significaría nada.
- **Las pruebas afectadas se calculan con `vitest run --changed origin/develop`.** La revisión original decía `origin/main`, pero es anterior a TFM-13: las ramas salen de `develop`. Contra `main` se volverían a probar todos los cambios aún sin publicar.
- **El historial completo en la CI (`fetch-depth: 0`):** un hook se salta con `--no-verify` o `HUSKY=0`. La CI detecta el secreto aunque se salte el hook.
- **Un hook de Git no lanza revisión de IA:** es lenta, gasta tokens y solo existe en la máquina del PO.

## Revisión con IA

**Una sola revisión por tramo de código.** Las herramientas son globales de la máquina del PO, así que nada obligatorio depende de ellas. Todos los costes son estimaciones.

| Cuándo | Qué | Frecuencia | Coste |
| --- | --- | --- | --- |
| Tras cada commit de unidad de trabajo | Evaluación nativa de riesgo (`gentle-ai review assess`). Pasivo: nada. Medio: se acumula hasta unas 400 líneas. Alto: cuatro lentes, con consentimiento del PO | Automática | 1 min si no procede; 10-20 min si procede |
| Antes de esa revisión, si hay lógica nueva | `simplify`, que edita el código y por eso nunca va después de revisar | Máximo una por PR | 3-5 min |
| Antes de abrir el PR | `code-review` en nivel medio, solo si el tramo no pasó ya la revisión nativa | Una por PR | 3-8 min |
| PR de login, permisos, fotos, URL firmadas o secretos | `security-review` | Esos PR, y al cerrar M2, M3 y M4 | 3-5 min |
| Guard (M2), filtro de alérgenos (M3-M4), regla de marcas (M5), antes de entregar (M6) | `judgment-day`, una sola ronda | 4 en todo el TFM | 20-40 min |
| Cada PR | El PO lee la plantilla y el diff de puertos y permisos | Una por PR | 10-20 min |

Para evitar el bucle:

- una corrección como máximo por hallazgo;
- lo que quede abierto pasa a una tarea;
- no se repite una revisión sobre código sin cambios;
- la revisión de IA informa, solo la CI bloquea.

## Fusión en un repositorio privado (TFM-11)

El repositorio es privado en GitHub Free hasta publicarlo. La página de planes de GitHub lista las ramas protegidas en Pro y Team, no en Free, para repositorios privados. Por tanto, nada técnico impide fusionar en rojo y la regla es de disciplina del PO: **no se fusiona**.

Antes de hacerlo público, se escanea todo el historial en busca de secretos.

## Ramas (TFM-13)

```text
feature ──PR──> develop ──PR + tag──> main ──> despliegue
                   ^                   |
                   └── arreglo urgente ┘
```

| Caso | Flujo |
| --- | --- |
| Trabajo normal | Rama corta desde `develop`, con un PR por tramo contra `develop`, que es la rama por defecto |
| Versión | PR de `develop` a `main`, con un tag SemVer por hito (`v0.1.0` al cerrar M0) |
| Arreglo urgente | Rama desde `main`, entra en `main` y después se lleva a `develop` |
| Despliegue | Siempre desde `main` |

**Nunca _squash_: siempre commit de fusión.** Al aplastar `develop` en `main`, los commits de `main` son nuevos y Git no sabe que ya están en `develop`, así que las ramas divergen. La siguiente versión vuelve a mostrar los mismos cambios y puede repetir los mismos conflictos (documentación de GitHub sobre métodos de fusión).

## Alternativas

| Alternativa | Por qué no |
| --- | --- |
| Skills de arquitectura, patrones o pruebas | Solo orientan. Lo que frena un error es una herramienta que falla sola |
| Ramas al 80 % | Forzaría pruebas de relleno |
| El 80 % bloqueante desde el primer día, o solo en M6 | El primer día apenas hay código que medir. En M6 sería una carrera final. Se elige el cierre de M0 |
| Integración en el pre-push | Tiempo y Docker en cada push |
| Stryker en la CI | El PO lo decidió manual y acotado a los alérgenos (TFM-12) |
| Trabajar solo con `main` | El PO eligió Git Flow reducido: `develop` integra y `main` es lo que se despliega (TFM-13) |

## Consecuencias

- El PO tiene que respetar la regla de no fusionar en rojo sin ayuda técnica.
- Fusionar `develop` en `main` deja un historial con commits de fusión, menos lineal pero fiel a lo ocurrido.
- `origin/develop` no existe hasta crear el remoto. T7 tiene que resolver el pre-push mientras tanto.

## Supuestos sin verificar

Se comprueban en M0 (T11), salvo que se indique otra cosa.

- Todos los tiempos y costes son estimaciones.
- Cómo se combina la configuración propia del dominio con `projects` en la raíz, y si la API importa el dominio desde el código fuente o desde la compilación. Afecta a la cobertura global.
- Posibles ramas falsas de cobertura por los decoradores compilados con SWC. La receta de NestJS usa `unplugin-swc` para compilar las pruebas con Vitest.
- Si las historias de Storybook ejecutadas con Vitest suman a la cobertura. Si no suman, los componentes con lógica necesitan pruebas con Testing Library.
- Qué incluye exactamente GitHub Free en privado. Lo de las ramas protegidas se infiere de la página de planes, que no lo niega de forma expresa.
- Los 2.000 minutos de Actions al mes son un cálculo propio a partir del crédito de GitHub Free.
- Que se pueda dejar activa solo la fusión con commit en un repositorio privado de GitHub Free, para que el _squash_ tampoco se pueda elegir por error. Se comprueba al crear el repositorio.

## Fuentes

- Vitest: [coverage](https://vitest.dev/config/coverage), [projects](https://vitest.dev/guide/projects), [changed](https://vitest.dev/config/changed)
- Husky: [how-to](https://typicode.github.io/husky/how-to.html)
- gitleaks: [`cmd/git.go`](https://github.com/gitleaks/gitleaks/blob/master/cmd/git.go), [gitleaks-action](https://github.com/gitleaks/gitleaks-action)
- NestJS: [SWC](https://docs.nestjs.com/recipes/swc)
- GitHub: [planes](https://docs.github.com/en/get-started/learning-about-github/githubs-plans), [métodos de fusión](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/configuring-pull-request-merges/about-merge-methods-on-github)
