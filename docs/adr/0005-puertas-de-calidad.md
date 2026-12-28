# ADR-0005 · Puertas de calidad, revisión y ramas

**Estado:** aceptada · **Fecha:** 2026-11-04 · **Decide:** Product Owner · **Registro:** TFM-6, TFM-10, TFM-11, TFM-12, TFM-13

## Decisión

- **Cobertura:** dominio al 100 % en una ejecución propia; conjunto al 80 % en líneas, sentencias y funciones, y al 70 % en ramas. Solo con Vitest.
- **Lo que bloquea son herramientas:** hooks de Git y CI. Una instrucción a la IA orienta, pero no impide nada.
- **Revisión de IA:** una sola por tramo de código. Informa, no bloquea.
- **Fusión:** nunca con la CI en rojo. Desde el 20/12/2026 lo impone GitHub, porque el repositorio es público. Antes era una regla de disciplina.
- **Ramas:** Git Flow reducido, siempre con commit de fusión.

Bajar un umbral requiere un ADR nuevo.

## Qué significa 100/80

### Dominio: 100 %

- **Qué mide:** `packages/domain/src/**`, en líneas, sentencias, funciones y ramas.
- **Qué excluye:** solo las pruebas, los datos de prueba y el `index.ts` que únicamente reexporta, porque no contienen reglas.
- **Desde cuándo:** desde el primer commit del dominio (T2).
- **Lo que no es dominio:** los casos de uso están en `apps/api` y cuentan para el 80 %.

### Conjunto: 80 % y ramas al 70 %

- **Qué mide:** el `src` de cada app y paquete, con las pruebas unitarias y las de integración, en una sola ejecución de Vitest: `pnpm test:coverage`. Las e2e de Playwright no suman, porque son otro proceso. Las comprobaciones de `tools/` y `.claude/hooks/` tampoco, porque revisan el repositorio y no forman parte de la aplicación.
- **Por qué ramas al 70 %:** detecta caídas sin forzar pruebas de relleno. El 100 % del dominio ya cubre lo crítico.
- **Desde cuándo:** bloquea desde T8, en la CI de cada push. Se adelanta al cierre de M0 porque el código ya cumple los umbrales.

Queda excluido, con el motivo escrito en la configuración:

| Excluido | Motivo |
| --- | --- |
| Código generado: cliente OpenAPI, salida de tokens, _service worker_ | No lo escribe nadie a mano |
| Declaraciones de tipos (`*.d.ts`) | No contienen código que se ejecute. El cliente OpenAPI es una de ellas |
| `*.stories.tsx` | Muestran cada componente y sus estados en Storybook, y axe los revisa en un navegador. Vitest no las ejecuta: lo que hace un componente lo prueban las pruebas de Testing Library de `apps/web/test/shared/ui`, que sí cuentan. Decidido en M1 (T4, [ADR-0009](0009-storybook-iconos-y-componentes.md)) |
| `main.ts` y `main.tsx` | Solo arrancan la aplicación. `main.tsx` busca el elemento raíz y monta la página con `rootOptions`, y los dos tienen pruebas. Su única condición, cargar Sentry o no, tiene que estar junto a su `import()` para que la compilación pueda quitarlo: la resuelve la compilación con `buildDefines`, que también tiene pruebas, y las e2e ejecutan la página compilada por Compose. Revisado en M1 (T1) |
| Otros puntos de entrada: `seed.ts`, `generate.ts`, `check.ts`, `create-invitation.ts` y `demo-accounts.ts` de la API, y `cli.ts` de los tokens | Solo arrancan un comando, y lo que arrancan tiene pruebas. Se ejecutan de verdad en otro sitio: Compose aplica las semillas y crea las cuentas de demo, la imagen de la web compila los tokens y la CI pasa `pnpm openapi:check` en cada push. El PO ejecuta el de las invitaciones, cuyo comando prueban las pruebas de integración contra Postgres. Añadido en T8; los dos de las cuentas, en M2 (T9) |
| `instrument.ts` de la API | Solo pasa el entorno a `startSentry`, que tiene sus pruebas, con DSN y sin él ([ADR-0006](0006-observabilidad.md)). Añadido en T9 |
| Envoltorios finos de APIs de navegador (_wake lock_, audio) | Se prueban con Playwright |

Las migraciones SQL no entran, porque no son código que mida Vitest.

### Por qué dos ejecuciones

Si el dominio se midiera dentro del conjunto, las pruebas de integración que lo atraviesan podrían darle el 100 % sin una sola prueba propia. Además, según la documentación de Vitest:

- los archivos con umbral propio cuentan también para el umbral global;
- `coverage` no se puede definir por proyecto, solo en la raíz.

Por eso el dominio lleva su propia configuración, con `thresholds: { 100: true }`. `coverage.include` debe estar definido, porque por defecto solo cuentan los archivos importados durante las pruebas y los que nadie prueba quedarían fuera.

### Cómo conviven las dos ejecuciones

Decidido en T3 y comprobado ejecutándolo.

| Comando | Qué configuración manda | Cobertura |
| --- | --- | --- |
| `pnpm test:domain` | `packages/domain/vitest.config.ts` | La mide y exige el 100 % |
| `pnpm test` | `vitest.config.ts` de la raíz, con `projects: ['packages/domain', 'packages/tokens', 'apps/api', 'apps/web', ...]` | No la mide |
| `pnpm test:coverage` | El mismo archivo, en modo `coverage` (`vitest run --mode coverage`), que añade el proyecto `api-integration` | La mide y exige el 80 % y el 70 % en ramas |

El archivo del dominio hace los dos papeles: manda cuando el dominio se ejecuta solo, y es un proyecto más cuando se ejecuta desde la raíz. Vitest no admite `coverage` en un proyecto, así que nada en la raíz puede aflojar el 100 %. Comprobado con un archivo sin pruebas: `pnpm test:domain` falla y `pnpm test` sigue en verde.

### Las pruebas de integración

Decidido en T4 y comprobado ejecutándolo.

- **Ejecución propia:** `pnpm test:integration`, con `apps/api/vitest.integration.config.ts`. Viven en `apps/api/test/integration`, y `apps/api/vitest.config.ts` las excluye, así que `pnpm test`, `pnpm test:api` y el pre-push no necesitan Docker.
- **Sin Docker, fallan.** Testcontainers lanza un error en `beforeAll` y el proceso termina con código 1. El resumen de Vitest cuenta esas pruebas como omitidas, pero marca sus archivos como fallidos: nada se salta en silencio. Comprobado con `DOCKER_HOST` inalcanzable y en un contenedor Linux sin Docker.
- **Suman a la cobertura global.** Ese archivo es un proyecto más de Vitest, llamado `api-integration`. El `vitest.config.ts` de la raíz solo lo añade en modo `coverage`, el de `pnpm test:coverage`, así que `pnpm test` y el pre-push siguen sin pedir Docker. Se eligió el modo de Vite, una opción documentada de Vitest, en lugar de una variable de entorno propia o de un segundo archivo de configuración que repetiría la lista de proyectos (T8).
- **Una sola versión de Postgres.** Solo se escribe en `compose.yaml`. Las pruebas leen de ahí la imagen y fallan si no encuentran exactamente una, y una de ellas compara el número con el `server_version` real. Un archivo aparte con la versión sería una pieza más para guardar una línea.
- **`ssr.resolve.conditions` no nombra `import`.** Vitest pasa esa lista a Node como `--conditions`, así que un `require()` de CommonJS recibía la versión ES de los paquetes duales. `pg` no cargaba: `Class extends value [object Module]`.

### La trampa de la cobertura

La cobertura dice qué se ejecutó, no qué se comprobó. Una IA presionada por un umbral tiende a repetir la implementación en las pruebas, a añadir comentarios de ignorar o a excluir archivos. Por eso:

- las pruebas del dominio salen de la especificación y citan su regla;
- hay propiedades con fast-check en alias, marcas y alérgenos;
- hay mutación con Stryker en alérgenos: manual, al cerrar M3, sin bloquear la CI (TFM-12);
- los comentarios de ignorar están prohibidos en todo lo que mide una puerta de cobertura: el dominio entero y el `src` de cada app y paquete. `pnpm check:no-coverage-ignore` los busca;
- no se escriben pruebas de relleno para llegar al 80.

## Cómo se consumen los paquetes del espacio de trabajo

Decidido en T3. Cada paquete expone el código fuente con una condición propia y la compilación con las condiciones estándar:

```json
"exports": {
  ".": {
    "@cocotta/source": "./src/index.ts",
    "types": "./dist/index.d.ts",
    "default": "./dist/index.js"
  }
}
```

| Quién lee el paquete | Qué lee | Cómo |
| --- | --- | --- |
| `tsc` de `pnpm typecheck` y ESLint | Código fuente | `customConditions` en `apps/api/tsconfig.json` |
| Vitest | Código fuente | `ssr.resolve.conditions` en `apps/api/vitest.config.ts` |
| `tsc` de producción | `dist/*.d.ts` | `customConditions: []` en `apps/api/tsconfig.build.json` |
| `node` en producción | `dist/*.js` | No conoce la condición propia y usa `default` |
| `tsc` de la web y ESLint | Código fuente | `customConditions` en `apps/web/tsconfig.json` |
| Vitest en la web | Código fuente | `resolve.conditions` en `apps/web/vitest.config.ts`. Con jsdom, el entorno es `client`, no `ssr` |
| Vite, en desarrollo y al compilar | Código fuente | `resolve.conditions` en `apps/web/vite.config.ts` |

- **La web compila desde el código fuente, también para producción.** Vite ya transforma TypeScript y empaqueta el resultado, así que no necesita el `dist` de `packages/contracts`. Decidido en T5.
- **Comprobar tipos y probar no exigen compilar antes,** y nunca leen una compilación antigua. Comprobado borrando todos los `dist`.
- **La cobertura global de T8 medirá `src`,** no código compilado.
- **`node` no puede ejecutar el código fuente.** Con `exports` apuntando a `src`, el arranque falla con `ERR_MODULE_NOT_FOUND`, porque los imports relativos terminan en `.js`.
- **El coste:** hay que compilar los paquetes antes de la API. `pnpm build:api` lo hace en orden. Cada consumidor nuevo, como la web en T5, debe declarar la condición.

Comprobado con `@cocotta/contracts` y, de forma temporal, con `@cocotta/domain` importado desde la API: en `tsc`, en Vitest y en la compilación de producción arrancada con `node`.

## Lo generado: qué se sube y qué se compila

Decidido en T5. Depende de quién lee el resultado.

| Salida | Decisión | Motivo |
| --- | --- | --- |
| `packages/tokens/dist` | Se compila y no se sube | Solo lo lee Vite, así que comprobar tipos y probar no necesitan compilar antes. La fuente que se revisa son los JSON de `tokens/`, y subir también la salida repetiría cada cambio en otro archivo. Una prueba comprueba que dos compilaciones dan los mismos bytes |
| `apps/web/src/shared/api/schema.d.ts` | Se sube, y `pnpm client:check` falla si no coincide con `apps/api/openapi.json` | `tsc` lo necesita, y comprobar tipos no debe exigir compilar antes. Como `openapi.json`, hace visible en el diff del PR un cambio de contrato |

La comprobación del cliente solo compara con `openapi.json`. Que ese archivo coincida con el código lo comprueba `pnpm openapi:check`, así que la CI necesita las dos.

## El compilador de las pruebas de la API

NestJS descubre las dependencias con los metadatos de tipos que emite el compilador (`emitDecoratorMetadata`), así que las pruebas de la API necesitan un compilador que los emita. Las compila el transformador propio de Vite 8 (Oxc), que Vitest 5 usa por defecto y que lee esa opción de `tsconfig.json`. En producción compila `tsc`.

**Decidido en T3:** no se usa `unplugin-swc`, aunque lo indica la receta de NestJS y el plan lo fijaba. Sin él, las pruebas siguen en verde y Oxc emite los mismos metadatos que SWC en todas las formas de tipos comparadas. Apagar `emitDecoratorMetadata` hace fallar 2 pruebas, así que estas pruebas sí ejercitan la inyección de dependencias. Se ahorran dos dependencias de desarrollo y un script de instalación nativo. Si Oxc dejara de emitir esos metadatos, las pruebas fallarían, y volver a añadir el plugin es un cambio pequeño.

## El contrato OpenAPI

Decidido en T3. El documento se genera desde el código con `@nestjs/swagger`, así que sus rutas son las rutas reales, y sus esquemas salen de `packages/contracts` con `@ApiOkResponse({ standardSchema })`. NestJS 12 entiende Standard Schema y Zod 4 lo implementa, así que no hace falta ningún puente entre ellos.

- **Se guarda en `apps/api/openapi.json`,** y de ese archivo sale el cliente de la web en T5. Un cambio en la API se ve en el diff del PR.
- **Sin servidor ni secretos.** El modo `preview` de NestJS lee las rutas sin ejecutar ningún proveedor. Una prueba lo comprueba con un proveedor que simula conectarse a la base de datos.
- **`pnpm openapi:check` falla si el archivo no coincide con el código.** Compila antes la API, porque solo la compilación se puede ejecutar con `node`.
- **`@nestjs/swagger` va a producción,** porque los decoradores se ejecutan al cargar cada controlador. Por eso la imagen incluirá también `swagger-ui-dist`, aunque no se expone Swagger UI ni ninguna ruta de documentación.
- **El script de instalación de `@scarf/scarf` queda denegado** en `allowBuilds`: es analítica de instalación que llega con `swagger-ui-dist`.

## Las pruebas de extremo a extremo

Decidido en T6 y comprobado ejecutándolo.

- **Qué prueban:** la web en un navegador real, el Chromium de Playwright, contra el Compose completo y tal como la ve una persona. La página enseña la respuesta real de la API, y axe no encuentra fallos en ninguno de los cuatro temas ni en ningún estado de la página. El _service worker_ no guarda ni responde nada de la API, la página abre sin red y avisa del fallo, y CORS deja leer la respuesta a la web y no a otro origen.
- **Dónde viven:** en el paquete `e2e/`. `pnpm test` no las recoge, porque el `vitest.config.ts` de la raíz nombra sus proyectos uno a uno, y no suman a la cobertura.
- **`pnpm test:e2e` arranca el entorno y lo deja en marcha.** Ejecuta `docker compose up -d --build --wait` y después Playwright. Con `--build` prueba siempre el código del directorio de trabajo, nunca una imagen antigua. No lo para al terminar, para no cortar ni borrar el entorno de quien lo esté usando. Se para con `docker compose down -v`.
- **Sin entorno, falla.** Sin Docker, el `up` termina con error y Playwright no llega a ejecutarse. Si Playwright se lanza sin Compose, su preparación global lo dice y termina con 1. Ninguna prueba se omite.
- **La API inaccesible es la API parada** (`docker compose stop api`), porque así la conexión se rechaza de verdad. Interceptar la petición en el navegador solo lo simularía.
- **Una prueba cada vez** (`workers: 1`), porque la de la API parada detiene un servicio que las demás necesitan. Lo vuelve a arrancar al terminar, también si falla, y espera a que esté sano.
- **Sin red es el modo sin conexión del navegador** (`context.setOffline`), que es como está una persona sin red. La prueba enseña antes una respuesta real, para que sea eso lo que no puede volver.
- **El _service worker_ se comprueba en una carga en la que ya controla la página.** Antes de tomar el control no ve sus peticiones, así que en la primera carga la prueba pasaría aunque guardara la API. Se comprueban dos cosas: la Cache Storage no contiene nada de la API, y su respuesta no llega del worker (`fromServiceWorker()`).
- **El otro origen es `127.0.0.1:8081`:** la misma máquina con otro puerto, que ya es otro origen. Un origen público que llamara a esta máquina chocaría además con las reglas de red local de Chromium, y la prueba dejaría de ser solo de CORS. Con `mode: 'no-cors'` la petición llega y vuelve opaca, lo que demuestra que la API responde y que el navegador solo impide leerla.
- **Las pruebas de axe** activan `color-contrast-enhanced` en los dos temas a 7:1 y comprueban que la regla llegó a ejecutarse. Para tener quieto cada estado mientras axe lo mira, `page.route` retiene o rechaza la petición a la API. Lo que significa cada estado se prueba aparte y sin simular nada: la respuesta real y la API parada aquí, y la espera en `pnpm test:web`.
- **El navegador** se descarga una vez por máquina con `pnpm test:e2e:install`, desde la distribución de Playwright.

## Del código escrito al despliegue

Los tiempos de la tabla eran **estimaciones**. Los reales, medidos en M0 y en M1, van debajo, en «Tiempos medidos». Un paso se activa cuando existe la pieza que comprueba.

| Momento | Qué se ejecuta | Coste estimado | Tarea |
| --- | --- | --- | --- |
| **pre-commit** | `gitleaks git --pre-commit --staged`; _lint-staged_ con ESLint, Stylelint y Prettier | 5-15 s | T7; Stylelint en M1 (T2, [ADR-0008](0008-puertas-de-la-web.md)) |
| **commit-msg** | _commitlint_ | Menos de 1 s | T7 |
| **pre-push** | Tipos; dominio al 100 %; pruebas afectadas sin Docker y sin cobertura | 30-90 s | T7 |
| **CI en cada push** | _commitlint_, _gitleaks_ con todo el historial, formato, lint, Stylelint, control negativo de los dos, tipos, búsqueda de comentarios de ignorar, skills de terceros, contrato OpenAPI, cliente generado, dominio al 100 %, integración con Testcontainers y cobertura global, migraciones desde cero, y el contraste de los pares de G2 dentro de las pruebas | 6-10 min | T8; Stylelint y contraste en M1 (T2, ADR-0008) |
| **CI en PR y `main`** | Playwright y axe en los cuatro temas (`pnpm test:e2e`); Storybook compilado y axe en cada historia, en los cuatro temas (`pnpm test:stories`); un fallo en `migrate` o `seed` deja la API parada; Snyk sobre las dependencias de producción, que bloquea con una vulnerabilidad alta o crítica | 6-12 min más | T8-T9; las historias en M1 (T4, [ADR-0009](0009-storybook-iconos-y-componentes.md)) |
| **Solo `main`** | Lighthouse y despliegue | Aparte | T10 |
| **Programado** | Snyk cada lunes, sobre `develop`; Dependabot: npm cada semana, Actions e imágenes cada mes | Sin intervención | T8-T9 |

### Tiempos medidos (T11, 13/11/2026)

Los hooks se midieron en el equipo del PO con la traza de Git, el 6/11/2026. La CI, con las ejecuciones con éxito de GitHub Actions del 7 al 13/11/2026; cada trabajo corre en paralelo con los demás de su ejecución.

| Momento | Estimado | Medido |
| --- | --- | --- |
| **pre-commit** | 5-15 s | 5,7-5,9 s en un commit típico; 2,3 s solo con documentación; 7,3 s tocando dominio, API, web y e2e |
| **commit-msg** | Menos de 1 s | 1,0 s, casi todo el arranque de _commitlint_ |
| **pre-push** | 30-90 s | 11,9 s en un push típico; 13,7 s si cambia `package.json` |
| **CI en cada push** (`Quality gates`) | 6-10 min | 2 min 19 s de mediana (20 ejecuciones; de 1 min 39 s a 2 min 36 s) |
| **CI en PR y `main`** | 6-12 min más | `End-to-end`, 3 min 1 s de mediana (15; hasta 3 min 34 s). `Dependency vulnerabilities`, 24 s (13; 5 s cuando se omite sin _token_) |
| **Solo `main`** | Aparte | `Deploy settings`, 8 s; `Deploy the API`, 2 min 16 s; `Deploy the web`, con Lighthouse, 2 min 4 s. Es una sola ejecución, la primera |

- **Todo queda por debajo de lo estimado.** Un push a `main` tarda unos 8 minutos de principio a fin, porque las puertas corren en paralelo y el despliegue va detrás.
- **Minutos de Actions:** del 7 al 13/11/2026 hubo 44 ejecuciones, con unos 156 minutos facturables, redondeando cada trabajo al minuto. Es un ritmo de cierre de hito, con 11 PR en una semana; aun así serían unos 720 minutos al mes, por debajo de los 2.000 del plan gratuito.
- **El pre-commit sigue por debajo de 15 s,** así que las reglas de ESLint con tipos se quedan en él.

**En M1 (T8, 24/11/2026).** Los hooks se midieron en el equipo del PO orden a orden, sin commits ni push: _gitleaks_ y `lint-staged --diff` sobre commits de M1 ya hechos, `commitlint --edit` sobre un archivo con un mensaje, y, en el pre-push, `pnpm typecheck`, `pnpm test:domain` y `vitest related` con los archivos de un tramo. No cuentan el arranque de Git ni el de Husky. La CI, con las 55 ejecuciones de CI del 14 al 24/11/2026, leídas con `gh api`; solo los trabajos que terminaron bien.

| Momento | Estimado | Medido en M1 |
| --- | --- | --- |
| **pre-commit** | 5-15 s | 2,8 s solo con documentación; 8,2-12,1 s con código, de 2 a 11 archivos; 18 s con ESLint en frío |
| **commit-msg** | Menos de 1 s | 1,1 s; 3,5 s en frío |
| **pre-push** | 30-90 s | Unos 35 s en un tramo como T7.3, con 24 archivos y 340 pruebas afectadas; unos 52 s si cambia `package.json`, que hace ejecutar las 991 pruebas |
| **CI en cada push** (`Quality gates`) | 6-10 min | 3 min 1 s de mediana (31 ejecuciones; de 2 min 2 s a 4 min 6 s) |
| **CI en PR y `main`** | 6-12 min más | `End-to-end`, 6 min 16 s de mediana (18), 11 min 23 s en las 5 últimas y 12 min 47 s como máximo. `Dependency vulnerabilities`, 25 s (17) |
| **Solo `main`** | Aparte | Sin despliegue en M1: `main` sigue en `v0.1.0` |

- **`End-to-end` pasó una vez de su máximo estimado,** con 12 min 47 s en el PR #35, por `pnpm test:stories`: axe en cada historia en los cuatro temas y los estilos calculados en Chromium crecieron con los 15 componentes de M1. El trabajo pasó de 2 min 49 s en el tramo 2 a 11 min 57 s en la última ejecución del #35, de los que 8 min 17 s son de `pnpm test:stories`. Se vigila con los componentes de M2.
- **El pre-commit sigue por debajo de 15 s,** salvo en frío, así que las reglas de ESLint con tipos se quedan en él.
- **Minutos de Actions en M1:** 271 facturables en 10,8 días, redondeando cada trabajo al minuto: unos 750 al mes, y unos 850 con las 3 actualizaciones de Dependabot. Por debajo de los 2.000 del plan gratuito.
- **Snyk:** las dependencias de producción las cubre el trabajo `Dependency vulnerabilities` de la CI, que bloquea con una vulnerabilidad alta o crítica. El check de la aplicación de Snyk en los PR (`security/snyk`) falla desde el PR #32 por el límite de pruebas privadas del plan gratuito; no bloquea, y se deja así (D-SNYKAPP, 24/11/2026).

Por qué está cada cosa donde está:

- **Si el pre-commit pasa de 15 s,** las reglas de ESLint con tipos se mueven al pre-push.
- **Sin integración en el pre-push:** tarda y exige Docker. Va en la CI.
- **Sin cobertura en el pre-push:** con `--changed`, el informe solo incluye lo relacionado con los cambios, así que el umbral global no significaría nada.
- **Las pruebas afectadas se calculan con `vitest run --changed origin/develop`.** La revisión original decía `origin/main`, pero es anterior a TFM-13: las ramas salen de `develop`. Contra `main` se volverían a probar todos los cambios aún sin publicar.
- **El historial completo en la CI (`fetch-depth: 0`):** un hook se salta con `--no-verify` o `HUSKY=0`. La CI detecta el secreto aunque se salte el hook.
- **Un hook de Git no lanza revisión de IA:** es lenta, gasta tokens y solo existe en la máquina del PO.

### Los hooks de Git

Decidido en T7 y comprobado ejecutándolo en un clon aparte.

- **Husky los instala con `pnpm install`,** desde el script `prepare`, y apunta `core.hooksPath` a `.husky/_`. Las imágenes de Docker no copian `.git`, así que allí Husky avisa de que no lo encuentra y la instalación sigue: comprobado con las dos imágenes.
- **Sin _gitleaks_, el commit se detiene** con un mensaje que dice cómo instalarlo. Saltarse el análisis en silencio dejaría pasar justo lo que tiene que parar. Con `--redact`, el secreto no aparece en la terminal ni en ningún registro que la guarde.
- **_lint-staged_ solo comprueba:** `eslint --max-warnings=0` y `prettier --check`, sin `--fix` ni `--write`. El commit lleva exactamente lo que se preparó, y lo revisado es lo que se sube. Arreglarlo es un comando: `pnpm format` o `eslint --fix`.
- **_commitlint_ usa `@commitlint/config-conventional`, sin reglas propias.** Los 50 commits que había al añadirlo la cumplen, con sus cuerpos de varias líneas; las fusiones de GitHub las ignora.
- **Sin `origin/develop`, el pre-push ejecuta todas las pruebas,** no ninguna. Sin la rama de partida no se puede saber qué está afectado, y un push nunca debe llevar menos pruebas de las debidas. Un cambio en `package.json` o en la configuración de Vitest también hace que `--changed` las ejecute todas.
- **El pre-push prueba el directorio de trabajo,** no exactamente los commits que se suben: un cambio sin commit cuenta, y un push de otra rama prueba la actual. Lo subido lo prueba la CI.

### El hook de Claude Code

Decidido en T7. Quien más commits hace es Claude, y un hook de Git se salta con una opción. `.claude/settings.json` registra un hook `PreToolUse`, que Claude Code ejecuta antes de cada comando de sus herramientas Bash y PowerShell. En `.claude/hooks/`, `split-commands.mjs` separa el comando y `find-hook-bypass.mjs` decide. Sus pruebas van en `pnpm test`.

- **Qué rechaza:** `--no-verify` en cualquier subcomando de `git`, también abreviado, porque Git acepta cualquier comienzo sin ambigüedad (`--no-veri`); `-n` en `git commit`, también agrupado (`-anm`), pero no en `git push`, donde es una prueba en seco; dar valor a `HUSKY`; y cambiar `core.hooksPath`.
- **Lee el comando como un shell, no como texto:** quita las comillas, separa en `;`, `&&`, `||`, `|`, saltos de línea y paréntesis, revisa lo que hay dentro de `$(...)`, de las comillas invertidas, de `bash -c`, `pwsh -Command`, `cmd /c` y `eval`, y se salta el cuerpo de los _here-documents_. Así pasa un mensaje que solo menciona `--no-verify`, también el que Claude escribe con `$(cat <<'EOF' ...)`. Como control, una búsqueda de texto rechaza 14 de los 22 comandos legítimos de las pruebas.
- **Si no sabe, rechaza.** Una entrada que no puede leer termina con código 2, que también bloquea: un guardián roto no debe dejar pasar nada. Un _here-document_ sin cierre se lee como comandos.
- **La respuesta** es la decisión `deny` en JSON, con código 0. Su motivo le dice a Claude qué hacer: arreglar lo que dice el hook o, si el hook está roto, parar y avisar.
- **Se registra en la forma con shell,** `node "$CLAUDE_PROJECT_DIR/..."`, que Claude Code ejecuta con Git Bash en Windows. La forma sin shell (`args`) y `onFailure: "block"`, que bloquea también si el hook no arranca, no se usan: no se han podido probar, y `onFailure` pide Claude Code 2.1.295, más nuevo que el de esta máquina (2.1.261).
- **No lo cubre todo:** un alias de Git (`git ci -n`), un script que haga el commit, `git` dentro de una variable, `pwsh -EncodedCommand`, editar `.git/config` o borrar `.husky/_`, y `~/.config/husky/init.sh`, que Husky ejecuta antes de mirar `HUSKY`. Por eso la CI repite las comprobaciones.

### La CI

Decidido en T8. Está en `.github/workflows/ci.yml`. Desde T9, el paso de Snyk usa un secreto, y sin él se omite con un aviso. Desde T10, también usa uno el paso que sube la web a Pages ([ADR-0007](0007-despliegue.md)).

- **Tres trabajos.** `Quality gates` se ejecuta en cada push a cualquier rama, con todo lo de la fila «CI en cada push». `Component catalog` y `End-to-end` se ejecutan en cada PR y en cada push a `main`.
- **El catálogo, aparte desde el 20/12/2026** (decisión del PO). Dentro de `End-to-end`, `pnpm test:stories` tardaba 16 de los 27 minutos, con 1.071 comprobaciones de una en una, y las pantallas de M3 lo suben a 1.275: habría pasado del límite de 30.
  - **En dos trabajos a la vez,** la espera es la del más largo. Cuesta preparar el entorno dos veces, uno o dos minutos facturables más.
  - **Dentro de cada trabajo no cambia nada.** [La guía de Playwright](https://playwright.dev/docs/ci) aconseja repartir en varios trabajos antes que abrir más procesos en la misma máquina, por estabilidad. El catálogo son archivos estáticos que no comparten nada, y usa los procesos que Playwright elige: la mitad de los núcleos. Los recorridos sí comparten la API y su base de datos, y van de uno en uno.
- **Un PR desde una rama de este repositorio no repite las puertas,** porque ya pasaron con el push de esa rama; uno desde un _fork_ sí, porque aquí no hay push.
- **El despliegue, desde T10,** en tres trabajos más, solo en los push a `main` y después de `Quality gates`, `Component catalog`, `End-to-end` y `Dependency vulnerabilities`: `Deploy settings` comprueba que existe la configuración, y sin ninguna omite el despliegue con un aviso; `Deploy the API` sube la imagen, migra y despliega en Cloud Run con Workload Identity Federation, sin claves; y `Deploy the web` compila la web y la sube a Cloudflare Pages. Los dos últimos comprueban lo publicado, no un modelo. El detalle está en [ADR-0007](0007-despliegue.md).
- **Lighthouse, desde T10,** al final de `Deploy the web`: tres ejecuciones contra la dirección pública, y la mediana de cada categoría frente a los umbrales de ADR-0007. Un fallo hace fallar la ejecución, pero no puede deshacer el despliegue: la versión nueva sigue publicada. Los informes quedan 30 días como artefacto de la ejecución.
- **Migraciones desde cero, sin paso propio.** Las pruebas de integración aplican todas las migraciones a una base de datos vacía con el mismo script que ejecuta Compose, las deshacen y las vuelven a aplicar. Van dentro de `pnpm test:coverage`.
- **Un fallo en `migrate` o `seed` deja la API parada.** Tras las e2e, `pnpm check:setup-failure` cambia el comando de cada paso por uno que falla, con un archivo de Compose temporal, y exige que `up --wait` falle y que la API no llegue a arrancar. Reutiliza las imágenes ya construidas y tarda unos 15 s. Comprobado: falla si la API depende de `service_started` o si no tiene `depends_on`.
- **_commitlint_ sobre los commits del push,** porque los commits hechos en la web de GitHub no pasan por el hook: desde el commit anterior del push o, en una rama nueva, desde donde sale de `develop`; en un PR desde un _fork_, desde su base. Los de Dependabot no se comprueban: su título sigue la convención (`.github/dependabot.yml`), pero los enlaces de su cuerpo pueden pasar de los 100 caracteres por línea que exige la configuración.
- **_gitleaks_ con la imagen oficial de la misma versión que el hook,** fijada por _digest_, sobre todo el historial (`fetch-depth: 0`). Dependabot no actualiza imágenes usadas en un `run`, así que se sube a mano, junto con la del hook.
- **`gitleaks:allow` no silencia nada,** ni en el hook ni en la CI (`--ignore-gitleaks-allow`). Ese comentario es un salto que cualquiera escribe en la misma línea del secreto, y en un diff pasa desapercibido. Un falso positivo va en `.gitleaksignore`, con su huella exacta: es un archivo aparte que se ve en el PR, y es la única forma de excluir un hallazgo de un commit antiguo. Hoy no hace falta: el historial no tiene hallazgos con la opción activa.
- **Skills de terceros:** `pnpm check:vendored-skills` compara cada archivo copiado con su commit de origen, con la API de GitHub. Usa el _token_ de solo lectura de la ejecución, que solo sirve para no chocar con el límite de peticiones anónimas.
- **Linux para las e2e:** Chromium se instala con `--with-deps`, que añade las bibliotecas del sistema. Un paso comprueba antes que los puertos de Compose y el 8081 de la prueba de CORS están libres. Si algo falla, se guardan las trazas de `e2e/test-results` 7 días y se imprimen los registros de Compose.
- **Seguridad del flujo:** cada acción de terceros fijada por commit, con la versión en un comentario; permisos `contents: read`, y `id-token: write` solo en el trabajo que despliega la API; `persist-credentials: false`; y un push nuevo a la misma rama cancela la ejecución anterior, salvo en `main`, donde espera para no cortar un despliegue a medias.
- **Coste estimado:** unos 4-5 min por push y unos 11-13 min por actualización de un PR (push más e2e), sin caché de capas de Docker. Se mide con la primera ejecución real y en T11.
- **Dependabot:** npm cada lunes, con las versiones menores y de parche en un solo PR y cada mayor aparte, salvo Storybook, cuyos paquetes van siempre juntos en su propio PR porque solo funcionan en la misma versión. El grupo de las menores y de parche los excluye por nombre: listar antes el de Storybook no bastó, y Dependabot volvió a repartirlos entre los dos PR (#66 y #67). Actions, Dockerfiles y Compose una vez al mes. Espera 3 días tras cada versión, más que el día que exige pnpm. No propone TypeScript 7, ni una versión mayor de Node, de sus tipos o de Postgres, porque cada una es una decisión.
- **Sin insignia en el README** mientras el repositorio sea privado: GitHub no las sirve fuera de él.

### Snyk

Decidido en T9. Snyk compara las dependencias con su base de datos de vulnerabilidades conocidas. Va en un trabajo propio, `Dependency vulnerabilities`, en cada PR, en cada push a `main` y cada lunes a las 06:00 UTC sobre la rama por defecto, porque una vulnerabilidad se publica aunque nadie haga push. En la ejecución semanal solo corre este trabajo.

- **Qué prueba:** las dependencias de producción de cada proyecto del espacio de trabajo, leídas de `pnpm-lock.yaml` con `snyk test --all-projects`. No instala nada, así que ningún script de una dependencia se ejecuta junto al _token_. Las de desarrollo quedan para Dependabot: no llegan a nadie, y Snyk no las mira por defecto.
- **`packages` y `e2e` quedan fuera** (`--exclude=packages,e2e`). Las apps ya incluyen lo que esos paquetes llevan a producción, como Zod a través de `contracts`, y cada proyecto cuenta como una prueba en el plan gratuito, que da 200 pruebas de código abierto. Así cada ejecución cuesta 3 pruebas en lugar de 7: unas 80 al mes con la previsión de la CI, y unas 100 con los PR de Dependabot.
- **Bloquea con una vulnerabilidad alta o crítica** (`--severity-threshold=high`). Son las que Snyk considera explotables con un efecto serio. Las medias y bajas aparecen a menudo sin arreglo publicado, y bloquear por ellas enseñaría a ignorar la puerta. Dependabot ya propone cada semana las versiones nuevas. Una excepción va en el `.snyk` de su aplicación, con su motivo y su fecha de caducidad, como un falso positivo de _gitleaks_ va en `.gitleaksignore`. Hoy hay una.
- **La excepción de `node-fetch`** (D-NODEFETCH, decisión del PO del 28/12/2026), en `apps/api/.snyk`: SNYK-JS-NODEFETCH-24785707, publicada ese día y sin versión corregida.
  - **Qué permite:** quien controle el servidor al que se llama puede parar el proceso con una redirección preparada. No da acceso a ningún dato.
  - **Por qué no nos alcanza:** la API solo llega a `node-fetch` por `firebase-admin`, cuando pide a Google sus credenciales. La excepción vale solo para ese camino: si otra librería la usara, Snyk volvería a bloquear.
  - **Hasta cuándo:** cada lunes, la ejecución semanal mira si hay una versión nueva y falla cuando la haya, para que se actualice y se quite la excepción. Si no la hay, caduca el 27/01/2027 y hay que decidirlo otra vez.
  - **Descartado:** forzar `node-fetch` 2.7.0, que no tiene el aviso, porque `gaxios` pide la 3 y es el camino de las credenciales de la API.
- **Sin _token_, se omite con un aviso.** Un paso mira si existe el secreto `SNYK_TOKEN`, sin leer su valor. Si falta, el trabajo termina en verde, pero escribe un aviso en la ejecución y en su resumen, y los pasos de Snyk aparecen como omitidos. Con el _token_, cualquier código de salida de Snyk distinto de 0 hace fallar el trabajo: una vulnerabilidad, un error o no encontrar ningún proyecto. El _token_ solo llega, como variable, al paso que lo usa, y nunca se imprime.
- **Un PR desde un _fork_ no recibe secretos, y uno de Dependabot solo los de Dependabot.** Para que Snyk pruebe también los PR de Dependabot, el mismo _token_ debe darse de alta en los dos sitios (P-38).
- **La CLI de Snyk se instala con `snyk/actions/setup`,** fijada por commit, y su versión, también: v1.1308.4. La acción comprueba la descarga con su suma de control.
- **Admite este espacio de trabajo,** comprobado sin red hacia Snyk: la v1.1308.4 analiza pnpm con `snyk-nodejs-lockfile-parser` 2.10.4, y esa versión lee nuestro `pnpm-lock.yaml` como formato 9, con la comprobación estricta de que coincide con cada `package.json`, y encuentra los 7 proyectos. Con `--exclude=packages,e2e` quedan la raíz, la API (197 paquetes de producción) y la web (28). La documentación de Snyk lista pnpm de la 7 a la 10 y los formatos 5.4, 6 y 9. pnpm 11 no aparece, pero escribe el formato 9.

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

## La fusión y el repositorio público (TFM-11, D-PUBLICREPO)

**Público desde el 20/12/2026,** por decisión del PO: el TFM lo pide, y quita el límite de minutos de la CI. Hasta entonces era privado, y GitHub Free no protege ramas en un repositorio privado, así que no fusionar en rojo dependía de la disciplina del PO.

Un _ruleset_ protege `main` y `develop`, sin excepciones para nadie, tampoco para el PO:

- solo cambian con un PR, y solo con commit de fusión. No pide la aprobación de otra persona, porque no la hay;
- no se fusiona si `Quality gates`, `End-to-end` o `Dependency vulnerabilities` no han pasado. `Component catalog` se añade al fusionar el PR que lo crea, porque antes ningún PR lo tendría;
- no se pueden borrar ni reescribir.

Los _actions_ de cualquier persona de fuera esperan la aprobación del PO. Un PR desde un _fork_ recibe además un _token_ de solo lectura y ningún secreto, y no puede desplegar: Google solo acepta la identidad de `main` en este repositorio ([ADR-0007](0007-despliegue.md)).

**Antes de publicarlo** se buscaron secretos en todo lo que quedaba a la vista:

- los 535 commits de todas las ramas, los textos de los PR y los registros de las seis ejecuciones de `main`, que son las que despliegan. Ningún secreto: las coincidencias eran identificadores de commits y la clave web de Identity Platform, que es pública ([ADR-0011](0011-identidad-y-sesiones.md));
- los correos son de ejemplo y no hay rutas de una máquina. El del PO está en los commits, como autor.

**No se deshace del todo:** al volver a privado, las copias que otros hayan hecho siguen siendo públicas.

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
| `exports` solo a `dist` | Obliga a compilar antes de cada comprobación de tipos o prueba, y una compilación antigua daría resultados falsos |
| `exports` solo a `src` | `node` no arranca: `ERR_MODULE_NOT_FOUND` |
| `nestjs-zod` para el OpenAPI | La versión 5.5.0 solo declara compatibilidad con NestJS 10 y 11, y ya no hace falta |
| `zod-openapi` con las rutas escritas a mano | El documento y las rutas reales podrían separarse sin que nadie lo notara |
| Empaquetar la API con un _bundler_ | Otra herramienta que aprender y explicar, para resolver lo que ya resuelven las condiciones de `exports` |
| `eslint --fix` y `prettier --write` en el pre-commit | El commit dejaría de llevar exactamente lo que se preparó y se revisó |
| Buscar `--no-verify` en el texto del comando | Rechazaría también los mensajes de commit que solo lo mencionan |
| `gitleaks-action` en la CI | Desde la versión 2 no tiene licencia MIT, sino una propia, y pediría una clave si el repositorio pasara a una organización. La imagen oficial hace lo mismo que el hook |
| Repetir las puertas en cada PR desde una rama propia | Su push ya las pasó: costaría unos 5 min más por actualización |
| `snyk/actions/node` | Ejecuta la imagen `snyk/snyk:node`, cuya etiqueta cambia sin aviso: fijar la acción no fija lo que se ejecuta |
| El paquete `snyk` de npm como dependencia | Descarga la CLI en un script de instalación, que habría que permitir en `allowBuilds`, y depende de paquetes con la versión `*` |
| Snyk en cada push | Gastaría la cuota gratuita en unas semanas. Los PR y la ejecución semanal cubren lo que llega a `develop` y a `main` |
| Bloquear también con las vulnerabilidades medias | Ruido sin arreglo publicado, que acostumbra a ignorar la puerta |

## Consecuencias

- El PO tiene que respetar la regla de no fusionar en rojo sin ayuda técnica.
- Fusionar `develop` en `main` deja un historial con commits de fusión, menos lineal pero fiel a lo ocurrido.
- Solo está activa la fusión con commit: GitHub no ofrece _squash_ ni _rebase_ en este repositorio (comprobado al crearlo, 4/11/2026).

## Supuestos sin verificar

Se comprueban en M0 (T11), salvo que se indique otra cosa.

- Todos los tiempos y costes son estimaciones.
- Posibles ramas falsas de cobertura por los decoradores compilados con Oxc.
- Qué incluye exactamente GitHub Free en privado. Lo de las ramas protegidas se infiere de la página de planes, que no lo niega de forma expresa.
- Los 2.000 minutos de Actions al mes son un cálculo propio a partir del crédito de GitHub Free.
- Que Dependabot actualice todos los paquetes del espacio de trabajo desde la entrada de la raíz. Lo dirán sus primeros PR.
- Que Claude Code ejecute el hook de `.claude/settings.json` tal como está registrado. Se probó su comando con Git Bash y la entrada que documenta Claude Code, no dentro de una sesión.
- Que Snyk funcione en el ejecutor con un _token_ real: la descarga de la CLI, la lectura del espacio de trabajo por la CLI y no solo por su analizador, `--exclude` con pnpm, y cómo cuenta las pruebas el plan gratuito. Solo lo dirá la primera ejecución con el secreto.

## Fuentes

- Vitest: [coverage](https://vitest.dev/config/coverage), [projects](https://vitest.dev/guide/projects), [changed](https://vitest.dev/config/changed), [condiciones propias](https://vitest.dev/guide/common-errors)
- TypeScript: [`customConditions`](https://www.typescriptlang.org/tsconfig/#customConditions)
- Husky: [how-to](https://typicode.github.io/husky/how-to.html); [_lint-staged_](https://github.com/lint-staged/lint-staged); [_commitlint_](https://commitlint.js.org/)
- Claude Code: [hooks](https://code.claude.com/docs/en/hooks)
- gitleaks: [`cmd/git.go`](https://github.com/gitleaks/gitleaks/blob/master/cmd/git.go), [gitleaks-action](https://github.com/gitleaks/gitleaks-action)
- NestJS: [SWC](https://docs.nestjs.com/recipes/swc), [OpenAPI y Standard Schema](https://docs.nestjs.com/openapi/introduction)
- GitHub: [planes](https://docs.github.com/en/get-started/learning-about-github/githubs-plans), [métodos de fusión](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/configuring-pull-request-merges/about-merge-methods-on-github), [insignias](https://docs.github.com/en/actions/how-tos/monitor-workflows/add-a-status-badge)
- Dependabot: [ecosistemas](https://docs.github.com/en/code-security/dependabot/ecosystems-supported-by-dependabot/supported-ecosystems-and-repositories) (pnpm de la 7 a la 12; `docker://` no), [opciones](https://docs.github.com/en/code-security/dependabot/working-with-dependabot/dependabot-options-reference)
- Acciones: [checkout](https://github.com/actions/checkout), [setup-node](https://github.com/actions/setup-node), [pnpm/action-setup](https://github.com/pnpm/action-setup), [upload-artifact](https://github.com/actions/upload-artifact), [snyk/actions](https://github.com/snyk/actions)
- Snyk: [JavaScript y pnpm](https://docs.snyk.io/supported-languages/supported-languages-list/javascript/javascript-for-open-source), [planes](https://snyk.io/plans/), [CLI](https://github.com/snyk/cli) (`package.json` de la v1.1308.4); GitHub: [secretos de Dependabot](https://docs.github.com/en/code-security/dependabot/working-with-dependabot/automating-dependabot-with-github-actions)
