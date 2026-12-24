# ADR-0008 · Puertas de la web: tokens, textos, átomos y contraste

**Estado:** aceptada el 2026-11-24, al cerrar M1 (D-ADRACCEPT) · **Fecha:** 2026-11-14 · **Decide:** Product Owner · **Registro:** «Hueco 6» de la revisión de skills y calidad, M1 (T2) · **Completa:** [ADR-0004](0004-capas-y-datos.md) (la regla de los átomos), [ADR-0005](0005-puertas-de-calidad.md) (el pre-commit y la CI) y [ADR-0006](0006-observabilidad.md) (el código de `CodedError`)

## Contexto

- `.claude/rules/web.md` ya pedía tres cosas que nadie comprobaba: colores y valores solo de los tokens de G1, textos solo del catálogo ICU, y átomos que no piden datos. Una instrucción orienta, pero no impide nada (ADR-0005).
- La revisión de calidad de la bóveda las convierte en comprobaciones de máquina, para M1: Stylelint con `color-no-hex`, la regla de textos de formatjs, la regla de los átomos, la prueba de contraste de los pares de G2 y axe con la regla AAA en los dos temas a 7:1.
- T1 dejó avisos para T2: el código de un `CodedError` solo se escribía literal por convención, Vite avisaba de dos importaciones sin extensión, y su revisión nativa pidió dos pruebas más.
- `shared/ui`, donde vivirán los átomos, todavía no existe. Llega en T4 con los primeros componentes, así que la regla de los átomos tiene que estar antes que ellos.

## Decisión

| Puerta | Herramienta | Bloquea | Dónde |
| --- | --- | --- | --- |
| Estilos solo con tokens | Stylelint, `pnpm lint:css` | Un color escrito a mano, o un color, fuente, duración o curva que no sea un token | Pre-commit y CI |
| Textos solo del catálogo | ESLint, `formatjs/no-literal-string-in-jsx` | Un texto literal en JSX, entre etiquetas o en una prop que se lee o se oye | Pre-commit y CI |
| Un átomo no pide datos | ESLint, con sus reglas de base y la de importaciones de typescript-eslint | En `shared/ui`: importar `shared/api`, `features`, `@cocotta/contracts` u `openapi-fetch`, usar `fetch` o llamar a un cliente | Pre-commit y CI |
| El código de un `CodedError` sale de `CODES` | ESLint, `no-restricted-syntax` | Un primer argumento de `new CodedError(...)` que no sea `CODES.ALGO`, en `apps/api/src` y `apps/web/src` (desde M1, T4; en T2, uno que no fuera un literal) | Pre-commit y CI |
| Firebase solo por su cargador | ESLint, la regla de importaciones de typescript-eslint y `no-restricted-syntax` | En `apps/web/src`: `firebase`, `firebase/*` o `@firebase/*` importados de forma estática, salvo los tipos, y con `import()` fuera de `shared/identity/identity-loader.ts` (M2, T10.4, [ADR-0011](0011-identidad-y-sesiones.md#cómo-lo-carga-la-web-t104)). Control negativo en `tools/lint-fixtures/web-identity.ts` | Pre-commit y CI |
| Las reglas siguen disparando | `pnpm lint:control` | Una regla de las anteriores que deja de detectar su fixture | CI |
| Contraste de los pares de G2 | `tools/check-contrast.mjs`, dentro de `pnpm test` | Un par por debajo de su umbral, un token que no se resuelve o que tiene transparencia, o el control negativo sin detectar | CI, y el pre-push si la prueba está afectada |
| Las pruebas de G1 sobre los tokens | Vitest en `packages/tokens/test`, dentro de `pnpm test` (M1, T3) | Capas, referencias, formato, PR-27, movimiento y la parte de los pies de foto que es un token; un aviso de Style Dictionary | CI, y el pre-push si la prueba está afectada |
| axe con AAA a 7:1 | Playwright y axe, en `pnpm test:e2e` y, por componente, en `pnpm test:stories` (M1, T4, [ADR-0009](0009-storybook-iconos-y-componentes.md)) | Un fallo de accesibilidad en cualquiera de los cuatro temas, en la página o en una historia de Storybook | CI en PR y `main` |

Todas bloquean con error, sin avisos: `--max-warnings=0` en ESLint y en Stylelint, y `log.warnings: 'error'` en Style Dictionary.

## Las pruebas de G1 sobre los tokens

Añadidas en M1 (T3). La tabla «Pruebas en integración continua» del README de los tokens de G1 pide diez pruebas. El script con el que G1 las validó no está en la bóveda, así que se escriben desde esa tabla, y cada una cita su fila o su apartado de G1. Qué prueba cada una, dónde vive y qué queda pendiente está en el [README de los tokens](../../packages/tokens/README.md#pruebas-de-g1).

- **En los JSON** (`g1-rules.test.ts`): capas, formato, PR-27 en la web con los tamaños fluidos, movimiento y `photo.caption.max-lines` por tema (T-8).
- **En la compilación** (`build-tokens.test.ts`): paridad de temas, referencias CSS y, con conjuntos de tokens propios de cada prueba, una referencia que no se resuelve, un ciclo, un token común que congela el valor de un tema y un aviso de Style Dictionary.
- **En el contraste** (`check-contrast.test.mjs`): T-7, el pie sobre la tarjeta sin foto a 13:1 en los cuatro temas. Con D-NOPHOTO, además, el autor sobre el mantel de cada plato vacío: 7:1 en los dos temas que lo piden y 4,5:1 en los otros, donde hoy da 6,6:1 o más.
- **Pendientes,** porque miden lo que todavía no existe: T-1 a T-6 y la tabla de verdad de T-8 (la tarjeta dibujada), el intervalo de luminancia (las animaciones de la mascota), la prueba de integración de que ninguna transición desplaza con «reducir movimiento», y los pares de `G1_contraste.txt` y de E3. La parte móvil de PR-27 no aplica: no hay app nativa.

## Bibliotecas nuevas

Dos dependencias de desarrollo de la raíz, con versión exacta. Las dos tenían más de un día publicadas, el mínimo que exige pnpm (comprobado el 14/11/2026: 11 y 6 días).

| Paquete | Versión | Para qué | Por qué esta |
| --- | --- | --- | --- |
| `stylelint` | 18.0.0 | Comprobar los CSS | Es el _linter_ de CSS más extendido, y se mantiene activamente. Se usa **sin preset**: solo las reglas que trae, y solo las que pide G1. Trae 17 paquetes al lockfile, contándose a sí mismo |
| `eslint-plugin-formatjs` | 8.1.4 | La regla de textos | Es del proyecto formatjs, el mismo de `react-intl`, y la nombra el Plan del TFM. Admite ESLint 10. Trae 13 paquetes, entre ellos los tipos de Babel que pide `@formatjs/ts-transformer` |

Las otras dos reglas, la de los átomos y la de `CodedError`, usan reglas que ya trae ESLint (`no-restricted-globals`, `no-restricted-properties` y `no-restricted-syntax`) y la de importaciones de typescript-eslint. No añaden nada.

Al añadir Stylelint, pnpm unificó `parse5` en la 8.1.1, que ya estaba en el lockfile, y el plugin cambió la resolución de una dependencia opcional de `@rollup/plugin-babel`, que ahora encuentra los tipos de Babel. Ninguno de los dos cambios llega al código de la web.

## Stylelint

La configuración está en `stylelint.config.mjs`.

- **Ningún color escrito a mano, en ninguna propiedad:** `color-no-hex`, `color-named: "never"` y `function-disallowed-list` con las funciones de color (`rgb()`, `hsl()`, `oklch()`, `color-mix()`, `light-dark()` y las demás). Así también se detecta un color dentro de un atajo como `border` o `box-shadow`. `color-mix()` también se rechaza aunque mezcle tokens, porque el resultado ya no es un token.
- **Solo un token en las propiedades de color, fuente, duración y curva:** `declaration-property-value-allowed-list` exige `var(--cc-…)`, sin valor de reserva, en las propiedades que terminan en `color`, en `fill` y `stroke`, en `font` y `font-family`, y en las duraciones, retrasos y curvas de `transition` y `animation`. Se admiten `currentcolor`, `transparent`, `inherit` y, en `fill` y `stroke`, `none`, porque no son colores propios.
- **En los atajos `transition` y `animation`,** que mezclan nombres y valores, se rechaza solo lo escrito a mano: un tiempo como `200ms` o una curva como `ease-in` o `cubic-bezier()`. Una parte del nombre de un token nunca coincide.
- **Apagar una regla exige el motivo:** `reportDescriptionlessDisables`, `reportInvalidScopeDisables` y `reportNeedlessDisables`. Hoy hay cuatro casos, en `shared/styles/fonts.css`: cada `@font-face` declara el nombre de la familia que usa el token de G1, y desde M1 (T3) hay dos por familia, `latin` y `latin-ext`.
- **Qué revisa:** `pnpm lint:css` revisa todos los `.css` del repositorio menos lo compilado o descargado, y el pre-commit, los `.css` preparados. Hoy son los cuatro de `apps/web/src`.

Quedan fuera, a propósito, los tamaños, los espacios y los radios: los tamaños fluidos llegan con T3, y obligar a usar un token antes de tenerlo solo traería excepciones.

## La regla de textos

`formatjs/no-literal-string-in-jsx`, en los `.tsx` de `apps/web/src`.

- **Qué detecta:** un texto entre etiquetas (`<p>Hola</p>`), una cadena o una plantilla en una expresión (`{'Hola'}`, ``{`Hola`}``), también dentro de una condición, y una cadena en una prop que se lee o se oye. El plugin ya revisa los `aria-*` de texto, `title` y `placeholder` de los elementos HTML y `alt` de `<img>`, y aquí se añaden `alt`, `label`, `placeholder` y `title` de cualquier componente.
- **Un espacio también es texto.** La vista de `api-status` ponía `{' '}` entre el prefijo y el mensaje. Ahora los une la clave `estado.con_prefijo` del catálogo, `<strong>{prefijo}</strong> {mensaje}`, porque el espacio y el orden dependen del idioma. El texto que se ve no cambia, y una prueba comprueba que el prefijo sigue en negrita.
- **Límite:** no ve una cadena que llega por una variable (`const titulo = 'Hola'`), ni una prop que no está en la lista. La revisión y `.claude/rules/web.md` cubren esos casos.

## Un átomo no pide datos

En `apps/web/src/shared/ui/**`, la regla de ADR-0004 pasa a ESLint:

- **Importaciones:** ni `shared/api` ni `features`, por cualquier ruta relativa, ni `@cocotta/contracts` ni `openapi-fetch`. Tampoco sus tipos: un átomo que conoce la forma de una respuesta de la API ya depende de ella.
- **`fetch`:** ni la función global (`no-restricted-globals`) ni como propiedad, como `window.fetch` (`no-restricted-properties`).
- **El cliente:** tampoco se llaman sus métodos (`GET`, `POST` y los demás de `openapi-fetch`), aunque el cliente llegue por props.
- **Límite:** como el resto de reglas de importación, no ve `import()` (ADR-0004).

Una configuración plana de ESLint sustituye las opciones de una regla cuando otro bloque la vuelve a definir. Por eso el bloque de `shared/ui` repite los patrones de Sentry y la regla de `CodedError`, que se escriben una sola vez como constantes al principio de `eslint.config.mjs`.

## El código de un `CodedError`, desde `CODES`

ADR-0006 manda que el código no lleve datos, porque llega a Sentry. ESLint lo comprueba en `apps/api/src` y `apps/web/src`. Se rechazan una variable, una plantilla y una suma, porque cualquiera de ellas puede llevar un identificador, un alias o un alérgeno. Las pruebas no entran: comprueban a propósito códigos inválidos.

**En T2** la regla solo aceptaba un literal. Su revisión nativa avisó de que eso obligaba a escribir `'API_CONTRACT_MISMATCH'` tres veces en `fetch-api-status.ts`, más una constante para que el contenedor pudiera comparar, sin nada que mantuviera iguales las cuatro.

**Desde M1 (T4), el código sale de un objeto congelado por app:** `CODES`, en `shared/errors/codes.ts`. La regla solo acepta `new CodedError(CODES.ALGO)`, un miembro de ese objeto escrito con su nombre. Rechaza también un literal, que sería un segundo sitio donde se escribe el código, un miembro calculado (`CODES[nombre]`) y el miembro de otro objeto.

- **Cada código se escribe en un solo sitio.** El compilador comprueba que cada valor de `CODES` es igual a su nombre, y `CODES.ALGO` no compila si ese código no existe.
- **El objeto está congelado,** así que nadie puede cambiar un código mientras la app funciona. Una prueba de cada app lo comprueba.
- **La API todavía no lanza ninguno,** así que su `CODES` está vacío. El primer `CodedError` de la API añade ahí su código, con el mismo tipo que la web.
- `fetchApiStatus` y `main.tsx` toman sus códigos de `CODES`, y el contenedor compara con `CODES.API_CONTRACT_MISMATCH`. La constante `OUTSIDE_THE_CONTRACT` desaparece.

**Límite:** la regla reconoce la clase y el objeto por su nombre. Un alias de la clase, una subclase o un objeto propio que se llame `CODES` la esquivan, y eso lo ve la revisión.

## Los controles negativos

Una regla que deja de disparar no hace ruido. `pnpm lint:control` pasa cada fixture de `tools/lint-fixtures/` con la configuración real, como si estuviera en la zona que prueba, y falla si una línea marcada no se detecta o si se detecta una que no lo está.

| Fixture | Se revisa como | Qué prueba |
| --- | --- | --- |
| `web-styles.css` | Un CSS de una funcionalidad | Las cinco reglas de Stylelint y el motivo obligatorio al apagar una, con un bloque de lo que sí se admite |
| `web-text.tsx` | Un componente de una funcionalidad | Texto entre etiquetas, en expresiones y en props |
| `web-atom.tsx` | Un átomo de `shared/ui` | Las importaciones, `fetch` y el cliente |
| `coded-error.ts` | Código de la API y, otra vez, de la web | Constante, variable, plantillas, suma, literal, miembro calculado y miembro de otro objeto como código, con `CODES.ALGO` como lo admitido |

El control de ESLint revisa ahora más de ocho rutas que no existen en disco, el límite de typescript-eslint para su proyecto por defecto. Se sube en `tools/lint-control.mjs`, porque son rutas exactas y no un patrón demasiado amplio.

Rojo y verde: con las reglas sin escribir, el control falló en las 11 líneas de estilos y en 28 de las 29 líneas nuevas de ESLint. La que faltaba es la importación de Sentry desde un átomo, que ya detectaba la regla de toda la web.

En M1 (T4), con el fixture nuevo y la regla de T2, el control falló 6 veces, 3 en cada app: el literal no se detectaba, y los dos `CODES.ALGO` se detectaban sin deber. Con la regla nueva pasa entero, y `pnpm lint` encontró los 4 sitios reales que escribían el código como literal.

## La prueba de contraste de G2

Se trae de la bóveda, sin reescribirla, desde el commit `11b9217` de la bóveda:

| Origen en la bóveda | Destino |
| --- | --- |
| `03-Marca/06_Guia_Marca_A/G2/herramientas/contraste_componentes.mjs` (G2, parte B, E09-1) | `tools/check-contrast.mjs` |
| `03-Marca/herramientas/contrast.mjs` | `tools/contrast/contrast.mjs` |

- **Los 22 pares son los de G2,** con su orden, sus umbrales y su control negativo. Texto a 4,5:1, y a 7:1 en los temas a 7:1; formas a 3:1, y a 4,5:1 en los temas a 7:1. El control negativo pinta el botón serio con `color.text.inverse`, y tiene que fallar en los dos temas oscuros.
- **Lee los tokens del repositorio,** `packages/tokens/tokens`, con la misma lista de archivos por tema que la compilación. Falta `brand.json`, que el repositorio no guarda y al que no apunta ningún color.
- **Qué cambia:** cada umbral compara la razón exacta, y no la redondeada a dos decimales como en la bóveda, así que solo puede ser más estricta. Las razones se calculan importando `contrast.mjs`, en lugar de ejecutarlo una vez por tema. Los textos del informe están en inglés, como el resto del código, y la comprobación es una función, para que una prueba le pase pares y temas que deben fallar.
- **Comprobado:** las 92 líneas de contraste, 23 por tema, son idénticas byte a byte a las de la herramienta de la bóveda, y pasan los 88 pares.
- **Dónde corre:** `tools/test/check-contrast.test.mjs` va en `pnpm test`, así que la CI lo comprueba en cada push. Las pruebas también le pasan un par que falla, un token que no existe, un color con transparencia, un control negativo que no falla y unos temas falsos que separan los dos umbrales. `pnpm check:contrast` imprime el informe completo.
- **Un color con transparencia** no tiene razón de contraste propia, porque depende de lo que haya debajo. Su par falla con el aviso `TRANSLUCENT` de la herramienta, como uno que no se resuelve, y el resto del tema se sigue comprobando (M1, T3).
- **Los temas a 7:1** se reconocen por su nombre exacto en una lista, como los oscuros, y no por cómo termina el nombre: un tema nuevo no recibe los umbrales de otro por llamarse parecido (M1, T3).
- **El pre-push** solo la ejecuta si cambia su código: Vitest no sabe que lee los JSON de los tokens. La CI la ejecuta siempre.

## axe con AAA en los temas a 7:1

Ya estaba desde M0 (T6). `e2e/tests/accessibility.spec.ts` pasa axe en los cuatro temas y en cada estado de la página, activa `color-contrast-enhanced` en los dos temas a 7:1 y comprueba que esa regla llegó a ejecutarse. T2 no lo cambia.

Desde M1 (T4), `e2e/stories/accessibility.spec.ts` hace lo mismo con cada historia de Storybook, con su propio control negativo ([ADR-0009](0009-storybook-iconos-y-componentes.md)).

## La extensión de las importaciones de `vite.config.ts`

Vite avisaba de que `vite.config.ts` y `src/app/build-defines.ts` importan archivos sin extensión, algo que su cargador nativo de configuración no admite. Vite prevé hacerlo el cargador por defecto. Las dos importaciones nombran ahora el archivo `.ts`, y los dos `tsconfig` de la web lo permiten con `allowImportingTsExtensions`, que exige `noEmit`, como ya tenían. `vite build` ya no avisa, y `vite build --configLoader native` compila.

## Alternativas

| Alternativa | Por qué no |
| --- | --- |
| `stylelint-config-standard` o `stylelint-config-recommended` | Añaden reglas de forma que ya cubre Prettier, o de errores que hoy no aparecen. Se pueden añadir después |
| `stylelint-declaration-strict-value` | Expande los atajos y exigiría variables en ellos, pero es otra dependencia. Las reglas que trae Stylelint ya detectan cualquier color escrito a mano dentro de un atajo |
| `react/jsx-no-literals`, de `eslint-plugin-react` | Hace lo mismo con un plugin mucho mayor, que la web no usa |
| `eslint-plugin-boundaries` para los átomos | Deniega por defecto, pero ADR-0004 ya eligió las importaciones restringidas con su control negativo |
| Una regla propia para `CodedError` que admita cualquier constante | Admitiría también una constante compuesta con datos en otro archivo. Se admite solo un miembro de `CODES`, que se comprueba con un selector y cuyos valores comprueba el compilador |
| Solo un literal, como en T2 | Repite el código en cada sitio que lo lanza o lo compara, sin nada que los mantenga iguales |
| Reescribir la prueba de contraste en TypeScript, dentro de `packages/tokens` | Sería otra prueba, no la de G2. Portada, se puede comparar línea a línea con la original |
| Silenciar el aviso de Vite con `VITE_CONFIG_NATIVE_IGNORE_WARNING` | El aviso volvería a ser un fallo el día que el cargador nativo sea el de por defecto |

## Posibles añadidos

No entran en T2 porque el plan no los nombra. Cada uno necesitaría su ADR:

- `eslint-plugin-jsx-a11y`, para errores de accesibilidad que axe solo ve en ejecución.
- Una regla para los estilos en línea de JSX (`style={{…}}`), que Stylelint no ve. Hoy no hay ninguno, y `.claude/rules/web.md` lo prohíbe para valores de G1.
- Tokens obligatorios para tamaños, espacios y radios, después de T3.

## Consecuencias

- Un color, una fuente, una duración o una curva que falte en G1 no se puede escribir: hay que proponer el token al PO, como ya pedía la regla.
- Cada texto nuevo de la interfaz pasa por `es-ES.json`, también la puntuación entre dos mensajes.
- Un átomo que necesite datos los recibe por props. Si no puede, no es un átomo, y va a su funcionalidad.
- Una prueba nueva de G2 se añade a `PAIRS` de `tools/check-contrast.mjs`, con su origen.
- El pre-commit añade Stylelint solo cuando el commit lleva un CSS. Con los de hoy tarda unos 0,3 s, medido en el equipo del PO.

## Fuentes

- Stylelint: [reglas](https://stylelint.io/user-guide/rules), [configuración](https://stylelint.io/user-guide/configure)
- formatjs: [`no-literal-string-in-jsx`](https://formatjs.github.io/docs/tooling/linter#no-literal-string-in-jsx)
- ESLint: [`no-restricted-syntax`](https://eslint.org/docs/latest/rules/no-restricted-syntax), [configuración plana](https://eslint.org/docs/latest/use/configure/configuration-files)
- typescript-eslint: [`allowDefaultProject`](https://typescript-eslint.io/packages/parser#allowdefaultproject)
- Vite: [`configLoader`](https://vite.dev/guide/cli)
- WCAG 2.2: [contraste mínimo](https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum) y [mejorado](https://www.w3.org/WAI/WCAG22/Understanding/contrast-enhanced)
