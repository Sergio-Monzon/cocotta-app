# ADR-0009 · Storybook, iconos y los primeros componentes de `shared/ui`

**Estado:** propuesta · **Fecha:** 2026-11-14 · **Decide:** Product Owner · **Registro:** M1 (T4 a T6), D-COMP, D-ICON, D-ICONSIZE y las ocho decisiones del PO del 15/11/2026 sobre G1 y G2 · **Completa:** [ADR-0002](0002-frontend-react-vite-pwa.md) (componentes en Storybook), [ADR-0004](0004-capas-y-datos.md) (`shared/ui`), [ADR-0005](0005-puertas-de-calidad.md) (cobertura) y [ADR-0008](0008-puertas-de-la-web.md) (axe y el código de `CodedError`)

## Contexto

- ADR-0002 promete los componentes base de G2 en Storybook, y el plan de M1 pide unos 12-15, cada uno con sus textos del catálogo, su historia, su prueba y axe en los cuatro temas.
- **D-COMP** fija la base de 12. T4 hace los tres primeros: el icono, el botón con su variante seria y el estado con su icono propio.
- **D-ICON** decide Lucide para los iconos generales y los 19 iconos propios de G1 dentro del repositorio, mientras sea privado.
- jsdom no calcula colores, así que el contraste de un componente solo se puede comprobar en un navegador real.
- La revisión nativa de T2 avisó de que la regla «solo un literal en `new CodedError`» obligaba a repetir el mismo código en varios sitios.

## Decisión

| Qué | Cómo |
| --- | --- |
| Catálogo de componentes | Storybook 10, con el constructor de React y Vite, en `apps/web/.storybook/` |
| Iconos generales | `lucide-react`, con versión exacta y solo los iconos que se usan |
| Iconos propios | Los 19 SVG de G1 copiados byte a byte en `shared/ui/atoms/icon/own/`, y dibujados en línea en `own-icons.tsx` |
| Componentes | `Icon` y `Button` en `shared/ui/atoms/`, y `Status` en `shared/ui/molecules/` |
| Cobertura | Cuentan las pruebas de Testing Library de `apps/web/test/shared/ui`. Las historias no cuentan |
| Accesibilidad por componente | axe en cada historia y en los cuatro temas, en Chromium, sobre la compilación estática de Storybook: `pnpm test:stories` |
| Textos | Cada componente trae del catálogo de G2 solo las claves que usa |
| Códigos de error | Un objeto congelado `CODES` por app, y ESLint solo acepta `new CodedError(CODES.ALGO)` |

## Storybook

- **`pnpm storybook`** abre el catálogo en `http://localhost:6006`, y **`pnpm build:storybook`** lo compila en `apps/web/storybook-static/`, que Git, Prettier, ESLint y Stylelint ignoran. Los dos compilan antes los tokens, como `pnpm dev:web`.
- **La vista previa carga lo mismo que la página:** los tokens, las fuentes, `base.css` y el proveedor de `react-intl` con el catálogo `es-ES`.
- **Dos controles en la barra de herramientas.** El tema tiene los cuatro de G1: claro, oscuro y sus dos versiones a 7:1. El movimiento puede ser completo o reducido. Escriben `data-theme`, `data-contrast` y `data-motion` en la raíz, como hace `public/theme.js` con las preferencias del sistema.
- **Su propia configuración de Vite,** muy corta: React y la condición `@cocotta/source`. La de la web pide una dirección de la API para compilar, lee los colores de superficie y añade el _service worker_, y nada de eso le sirve a una historia.
- **Nada sale de la máquina:** sin telemetría, sin informes de fallos y sin aviso de versiones nuevas. Tampoco hay páginas de documentación ni la herramienta de fondos, porque el fondo lo pone el tema.
- **Las historias viven junto a su componente** (`button.stories.tsx`) y siguen las reglas de `apps/web/src`: los textos salen del catálogo y los estilos, de los tokens.

## Iconos

### Lucide

- **`lucide-react` 1.72.0.** Es la biblioteca que eligió G1 (E4), con licencia ISC, y una parte de sus iconos, heredada de Feather, con MIT.
- **Solo entran en la compilación los iconos de `lucide-icons.ts`,** cada uno con su nombre de Lucide. Hoy son los cuatro de los estados y el de enlace externo. Pedir los iconos por nombre a la biblioteca entera metería todos en el JavaScript.
- **La compilación pierde el aviso de licencia** que lleva el código de Lucide, así que `vite.config.ts` copia su `LICENSE` a `licenses/lucide-ISC.txt`, junto a los de las fuentes.

### Los 19 iconos propios

- **Se copian byte a byte** desde la guía de marca (E4) a `shared/ui/atoms/icon/own/`. No hizo falta normalizar nada: los 19 ya tenían `stroke="currentColor"` y `stroke-width="1.75"`.
- **Se dibujan en línea,** como un mapa de componentes de React con tipos (`own-icons.tsx`), sin ningún plugin de compilación. Una prueba compara cada dibujo con su archivo, elemento a elemento y atributo a atributo.
- **Qué cambia respecto al archivo:**
  - la raíz la escribe `Icon`, con la misma retícula, las mismas puntas y el mismo color, y sin `width`, `height` ni `xmlns`, que en línea sobran;
  - el trazo de la raíz, 1,75 en los 19 archivos, no va como atributo: lo pone la clase de `Icon` con el token `icon.stroke-width` de G1 (D-STROKE), y los trazos lo heredan;
  - el `id` de la máscara de «verificado» es único en cada copia, como pide E4 cuando un icono se inserta en línea varias veces.

  Ningún color ni trazo dibujado cambia. Los dos valores de la máscara, `#fff` y `#000`, dicen qué se recorta y no son colores que nadie vea.

- **Son marca reservada.** No los cubre la licencia MIT del código, y el README lo dice.
- **Consecuencia de D-ICON en el historial.** Entran ahora, mientras el repositorio es privado. Si al publicarlo no pueden ser públicos, hay que sacarlos de todo el historial de Git, no solo del último commit (P-41).

## Los componentes

| Componente | Qué hace | De dónde salen sus valores |
| --- | --- | --- |
| `Icon` | Un icono de Lucide o propio, con el trazo del token `icon.stroke-width` (1,75) y en el color del texto. Es decorativo y queda oculto (`aria-hidden`), salvo que reciba `labelId`, el id de su nombre accesible en el catálogo | E4 § 6, G2 § 1 y G1 § 5 (`icon.stroke-width`) |
| `Button` | Principal, secundario, el secundario neutro y el serio. Tamaños de 44, 52 y 60 px, el anillo de foco de cada tema y un estado inactivo que sigue recibiendo el foco | G1 § 3.5 y § 4, G2 § 0.2 y su tablero |
| `Status` | Información, hecho, aviso y error: fondo pálido, borde, un icono con forma propia y el prefijo escrito, que pone el componente, con las medidas de G2 § 0.4 | G1 § 3.4, G2 § 0.4 y § 0.5 |
| `Link` (T5, el primero hecho con la skill `new-component`) | Un enlace que va solo, como «Saltar»: lleva a otro sitio, en el color de los enlaces y subrayado a `link.underline-offset`, con 44 px de área táctil y el anillo de foco de cada tema. Al pasar el puntero y al pulsarlo cambia de color, como el secundario. Con `external`, sale de la app | G1, anexo A (`brand.primary-text`) y § 5 (`link.underline-offset`), G2 § 0.2 y § 0.5, y la clase `.btn-t` de su tablero |

- **El tamaño del icono es el del texto que lo rodea** (`1em`), así que siempre sale de un token de tipografía (D-ICONSIZE). Un icono suelto, sin texto al lado, usará los tokens de tamaño en `rem` que entran en G1 con la barra de pestañas.
- **El trazo es un token, `icon.stroke-width`,** que la clase de `Icon` pone como `stroke-width` (D-STROKE). Lucide escribe su propio trazo como atributo, 2 por defecto, y la clase manda sobre él, como ya hacía con su ancho y su alto. Una prueba pone en la página de jsdom los estilos de `Icon` y el token, y comprueba que el trazo calculado de un icono de Lucide y de uno propio es el del token, también si el token cambia.
- **El botón inactivo lleva `aria-disabled`, no `disabled`,** para que reciba el foco. Al pulsarlo no hace su acción: llama a `onInactiveClick`, para que la página muestre el error encima y lo enlace con `aria-describedby` (G2 § 0.2, E03-3). El borde discontinuo lo distingue sin color.
- **El botón serio** siempre mide 52 px, como manda G2, así que no admite otro tamaño. Va con el secundario neutro, sin color de marca.
- **Al pasar el puntero y al pulsar** (D-HOVER y D-LINKSTATE, G2 § 0.2): el principal cambia su relleno, y el secundario y el enlace, su texto y el contorno del secundario, a `brand.primary-hover` y a `brand.primary-pressed`. El neutro y el serio no cambian de color y solo se hunden 1 px. El color de pasar el puntero va dentro de `@media (hover: hover)`, para que un toque no lo deje puesto.
  - **Contraste:** `tools/check-contrast.mjs` comprueba los 6 pares de texto de esos dos colores frente a las tres superficies en las que G1 mide los enlaces, en los cuatro temas (`STATE_PAIRS`). El más bajo es 4,86:1, el texto pulsado sobre `surface.raised` en oscuro.
  - **Pruebas:** jsdom no tiene `:hover` ni `:active`, así que las pruebas leen las reglas del módulo de CSS: el color de cada estado, que el de pasar el puntero está dentro de `@media (hover: hover)` y que el neutro, el serio y el enlace visitado no tienen regla propia.
- **Los iconos de los estados** son los de Lucide que dibuja el tablero de G2: un círculo con «i», un círculo con ✓, un triángulo con «!» y un octógono con ✕.
- **El enlace que sale de la app** (D-EXTERNAL, G2 § 0.2 y § 2) lleva `external`:
  - se abre en otra pestaña, con `rel="noopener noreferrer"`, para que la página nueva no pueda tocar esta ni saber de dónde viene;
  - pone detrás de su texto el icono de enlace externo de Lucide, decorativo y a 8 px del texto (`space.stack-sm`, el hueco de `.btn` en el tablero);
  - su nombre accesible es la plantilla `comun.enlace_externo.a11y` con su texto, como «Cómo cancelar con Apple (se abre fuera de la app)», así que empieza por lo que se ve (WCAG 2.5.3).
- **Las dos regiones vivas del estado están siempre en la página,** una cortés (`role="status"`) y otra que interrumpe (`role="alert"`), también sin mensaje. Un lector de pantalla solo anuncia un cambio en una región que ya estaba, como pide G2 § 0.5. Así se anuncia también un error que sigue a un mensaje cortés en el mismo sitio, como en el estado de la API.
  - **La consecuencia para las pruebas:** buscar el rol `alert` ya no espera al fallo, porque la región está desde el principio. Las pruebas esperan al texto del fallo.
- **`api-status`** usa `Status` en lugar de sus estilos propios. Eso cierra el aviso de M0 de que el estado no tenía un icono de forma propia.
- **`labelId` y no `label`:** la regla de textos lee cualquier prop llamada `label` como un texto visible, y aquí la prop recibe un id del catálogo. Con otro nombre, la regla sigue protegiendo los `label` de verdad.
- **Un valor desconocido falla con su código** (M1, T5, de la revisión de T4): un nombre que `Icon` no conoce lanza `ICON_NAME_UNKNOWN`, y un tono que `Status` no conoce, `STATUS_TONE_UNKNOWN`. Los tipos ya lo impiden, pero un valor puede llegar sin tipos, desde un control de Storybook o desde datos, y antes fallaba con un error de React o de desestructuración que no decía qué pasaba.

## Cobertura

- **Cuentan las pruebas de Testing Library** de `apps/web/test/shared/ui/`, que prueban lo que hace cada componente: su nombre accesible, su región viva, el foco del botón inactivo o cada icono frente a su archivo.
- **Las historias (`*.stories.tsx`) quedan fuera,** con el motivo en el `vitest.config.ts` de la raíz y en ADR-0005. Muestran los estados y axe las revisa, pero Vitest no las ejecuta. Se cierra el supuesto de ADR-0005 sobre si sumarían.

## axe en cada componente

- **`pnpm test:stories`** compila Storybook y abre cada historia en Chromium, con Playwright y `@axe-core/playwright`, en los cuatro temas. Lo sirve un servidor estático mínimo, `e2e/support/static-server.ts`, en `127.0.0.1:6007`. No necesita Compose ni ningún paquete nuevo.
- **El servidor falla con un mensaje claro** (M1, T5, de la revisión de T4): sin carpeta o sin puerto válido, sin compilación o con el puerto ocupado, termina con código 1 y dice por qué, y Playwright muestra esa salida. Un archivo que no se puede leer recibe un 500, y uno que falla a medias corta la conexión. Su defensa contra rutas fuera de la carpeta, también con `/` o `\` codificadas o hacia una carpeta hermana con el mismo prefijo, se prueba en `tools/test/static-server.test.mjs`, dentro de `pnpm test`. Ahí también se arranca el script como lo hace Playwright y se le pide un archivo, y el archivo que falla a medias manda su primera parte y espera a que la prueba lo haga fallar, así que el resultado no depende de cuándo llega cada trozo (M1, T6, de la revisión de T5).
- **Cada prueba comprueba** que la historia se pintó sin error y en el tema pedido antes de pasar axe, como `tests/accessibility.spec.ts`.
- **Las mismas reglas que en la página,** con `color-contrast-enhanced` en los dos temas a 7:1 y la comprobación de que esa regla se ejecutó. Solo se apagan las tres reglas que hablan de la página entera: `region`, `landmark-one-main` y `page-has-heading-one`. Esas siguen en las e2e de la página real.
- **El control negativo** es una historia de `.storybook/` con el texto en el color de un borde decorativo, a unos 1,3:1. axe tiene que encontrarlo en los cuatro temas. Si deja de encontrarlo, la prueba falla.
- **Dónde corre:** en el trabajo `End-to-end` de la CI, en cada PR y en cada push a `main`. Ese trabajo ya instala Chromium, y todo cambio llega a `develop` por un PR, así que es el sitio más barato que es correcto. En `Quality gates`, que corre en cada push, habría que instalar Chromium y sus bibliotecas en cada ejecución. Una historia que no compila también falla ahí.
- **Coste medido en local:** unos 6 s de compilación, con los tokens, y 65 pruebas en unos 17 s.
- **Rojo y verde:**
  - con todas las historias tratadas igual, falla el control en los cuatro temas y pasa todo lo demás;
  - con un `Button` sin texto, fallan las 7 historias del botón en los cuatro temas (`button-name`) y el control: 32 de 65;
  - con el código real, pasan las 65.
- **Lo que encontró la prueba de que la regla se ejecutó:** `AxeBuilder.disableRules` sustituye entera la opción `rules`, así que apagaba otra vez `color-contrast-enhanced`. Durante una ejecución, los temas a 7:1 solo se comprobaron con la regla AA, y aun así todo pasaba. Las reglas apagadas van ahora en la misma opción.

## El catálogo, por componente

- **Cada componente trae del catálogo de G2 solo las claves que usa,** también las de sus historias, en el formato plano de `es-ES.json`. Los tipos de `message-ids.d.ts` hacen que un id que no existe no compile.
- **En T4 entran nueve claves de G2:**
  - `cocinar.atras` y `cocinar.siguiente`;
  - `comun.cancelar`;
  - `moderacion.bloquear.confirmar`, `moderacion.reporte.recibido` y `moderacion.aviso.estado`;
  - `onboarding.continuar` y `onboarding.error`;
  - `publicar.hecho`.
- **En T5 entran dos más, con `Link`:** `onboarding.saltar` y `celebrar.comentar.enlace`.
- **En T6 entran otras dos, con el enlace que sale de la app:** la plantilla `comun.enlace_externo.a11y`, «{texto} (se abre fuera de la app)», que el PO añade al catálogo de G2 (D-EXTERNAL), y `pago.cancelar.ayuda_apple`, «Cómo cancelar con Apple», el ejemplo de G2, para su historia.
- **Los prefijos son claves de G2** (D-PREFIX). En T4, el catálogo de G2 no las tenía: su cabecera dice que los prefijos los pone el componente de estado. Por eso se quedaron las de M0, `estado.prefijo.*` y `estado.con_prefijo`, y se añadió `estado.prefijo.aviso`, «Aviso:», con el texto de G1 § 3.4. El 15/11/2026 el PO las lleva al catálogo de G2 con los mismos textos, así que dejan de ser provisionales y la web no cambia. Las otras cuatro claves provisionales de M0, `app.name` y las tres de `api.estado.*`, siguen igual: G2 no tiene equivalente.

## Los códigos de `CodedError`

- **Cada app guarda sus códigos en `shared/errors/codes.ts`,** como un objeto congelado `CODES`. Cada código se escribe ahí una vez, y el compilador comprueba que su valor es su nombre.
- **ESLint solo acepta `new CodedError(CODES.ALGO)`.** Rechaza un literal, una variable, una plantilla, una suma, un miembro calculado y el miembro de otro objeto. El detalle está en [ADR-0008](0008-puertas-de-la-web.md).
- **La API todavía no lanza ninguno,** así que su `CODES` está vacío.

## Bibliotecas nuevas

Con versión exacta, y todas con más de un día publicadas, el mínimo de pnpm (comprobado el 14/11/2026). `lucide-react` 1.73.0 salió ese mismo día, así que se fija la anterior.

| Paquete | Versión | Dónde | Publicada | Para qué |
| --- | --- | --- | --- | --- |
| `storybook` | 10.6.7 | Desarrollo de la web | 10/11/2026 | El catálogo de componentes |
| `@storybook/react-vite` | 10.6.7 | Desarrollo de la web | 10/11/2026 | El constructor de React y Vite |
| `lucide-react` | 1.72.0 | Producción de la web | 11/11/2026 | Los iconos generales |

- **Al lockfile llegan 134 paquetes.** De ellos, 65 son binarios por plataforma (`esbuild`, `oxc-parser` y `oxc-resolver`), y cada máquina instala solo el suyo. Otros 68 llegan con Storybook, y uno es `lucide-react`.
- **El script de instalación de `esbuild` queda denegado** en `allowBuilds`. Solo enlaza el binario de su paquete de plataforma, que pnpm ya instala, y comprueba su versión. Sin él, `esbuild` usa ese mismo binario. Storybook compila y arranca igual.
- **La compilación de la web** pasa de 341,94 kB a 352,20 kB de JavaScript (de 104,62 a 108,17 kB con gzip), de 30,29 a 30,67 kB de CSS, y su precache, de 503,28 a 513,67 KiB. Storybook no llega a ella.

## Alternativas

| Alternativa | Por qué no |
| --- | --- |
| Historias ejecutadas con Vitest en el navegador (`@storybook/addon-vitest`) | Añade el modo navegador de Vitest y otro complemento. Las pruebas de Testing Library ya cubren el comportamiento, y Playwright y axe ya están en el repositorio |
| `@storybook/addon-a11y` | Pasa axe solo cuando alguien abre la historia. Lo que bloquea es una prueba que falla sola |
| axe sobre el servidor de desarrollo de Storybook o sobre Compose | El primero compila al vuelo y es más lento. Compose no tiene nada que ver con una historia |
| Un paquete para servir archivos estáticos | Son unas 50 líneas con `node:http`, sin otra dependencia |
| Los iconos propios como un _sprite_ SVG | Es un archivo más que servir y enlazar con `<use>`. El mapa de componentes se escribe con tipos, y una prueba lo compara con los archivos |
| Los iconos propios con un plugin, como SVGR | Es una dependencia y un paso de compilación más, para 19 archivos que no cambian |
| Todo Lucide por nombre (`icons` o `DynamicIcon`) | Mete todos los iconos en el JavaScript, o los carga por la red uno a uno |
| Un tamaño de icono fijo en píxeles | Sería un valor escrito a mano. Junto a un texto manda el tamaño de ese texto, y el icono suelto tendrá sus tokens en `rem` (D-ICONSIZE) |
| Una sola región viva que cambia de rol | Cuando el fallo llega, la región `alert` no estaba en la página, y G2 § 0.5 pide que lo estuviera. Que un lector anuncie un cambio de rol en el mismo nodo no está garantizado |

## Consecuencias

- Un componente nuevo de `shared/ui` necesita su historia por cada estado y sus pruebas de Testing Library. `pnpm test:stories` lo revisa con axe en los cuatro temas sin tocar la prueba.
- Un icono de Lucide nuevo es una línea en `lucide-icons.ts`. Uno propio nuevo, su archivo en `own/` y su entrada en `own-icons.tsx`, y la prueba comprueba que coinciden.
- Una página que use `Status` lo deja montado y cambia su mensaje. Si lo monta solo cuando hay algo que decir, el primer mensaje cortés no se anuncia.
- La compilación de Storybook pesa 1,2 MB de JavaScript, y Vite avisa por su tamaño. Es una herramienta de desarrollo y no llega a la web.

## Decisiones del PO sobre G1 y G2

T4 y T5 dejaron nueve preguntas sobre valores que G1 y G2 no daban. El PO las responde el 15/11/2026: la primera como D-ICONSIZE y las otras ocho en un mismo bloque, que T6 aplica en el tramo 6. Los cambios de G1 y G2 están en la bóveda (G1 § 5, G2 § 0.2 y § 0.4, y el catálogo de G2).

| ID | Pregunta | Decisión |
| --- | --- | --- |
| D-ICONSIZE | **Tamaños de icono:** G1 no tenía tokens. E4 habla de 16, 20, 24 y 32-48 px, y G2 usa 18, 20 y 22 | Junto a un texto, el icono mide lo que ese texto (`1em`). Suelto, usa tokens en `rem` con la escala de E4, que entran en G1 con la barra de pestañas |
| D-STROKE | **Trazo:** la tarea T0-41 hablaba del «trazo del token (1,75)», pero era una constante del código, `STROKE_WIDTH` | El token de componente `icon.stroke-width`, 1,75 y sin unidad. `Icon` lo toma por su clase y la constante desaparece |
| D-STATUS | **Medidas del estado:** el tablero de G2 dibuja `body-sm`, radio 8, borde de 1, relleno de 10 y 12, hueco de 10 e icono de 18, casi nada con tokens | Se quedan las del estado de M0, todas tokens: `body`, `radius.control`, `border-width.control`, `space.stack-md` de relleno y `space.stack-sm` de hueco, con el icono al tamaño del texto. G2 § 0.4 las escribe como las oficiales. El código no cambia |
| D-PREFIX | **Prefijos en el catálogo:** ¿a G2, o se quedan las claves de la web? | A G2, con los textos de la web: `estado.prefijo.info`, `.hecho`, `.aviso` y `.error`, y `estado.con_prefijo`. Dejan de ser provisionales |
| D-HOVER | **Colores al pasar el puntero y al pulsar:** solo los tenía el botón principal | El secundario toma `brand.primary-hover` al pasar el puntero, dentro de `@media (hover: hover)`, y `brand.primary-pressed` al pulsarlo, en su contorno y su texto. El neutro y el serio no cambian de color: solo se hunden 1 px. Los pares de texto pasan en los cuatro temas |
| D-SECONDARY | **El secundario fuera de las superficies serias:** el texto de G2 solo definía el neutro de esas superficies | El del tablero, con contorno y texto de marca, como ya hacía `Button`. El neutro se queda en las superficies serias. Solo cambia el texto de G2 |
| D-UNDERLINE | **Separación del subrayado del enlace:** el tablero dibuja 3 px, y se usaba `space.stack-2xs`, de 4 px | El token de componente `link.underline-offset`, 3 px |
| D-LINKSTATE | **El enlace al pasar el puntero, al pulsarlo y ya visitado:** ni G1 ni G2 lo definían | Como el secundario: `brand.primary-hover` y `brand.primary-pressed`. Ya visitado, no cambia. Los pares pasan sobre las tres superficies de los enlaces de G1, en los cuatro temas |
| D-EXTERNAL | **El enlace que sale de la app:** el catálogo no tenía el texto «(se abre fuera de la app)» que G2 pide en el nombre accesible | La plantilla `comun.enlace_externo.a11y`, «{texto} (se abre fuera de la app)», en el catálogo de G2 y en la web. `Link` gana `external`, con el icono de enlace externo, otra pestaña y `rel="noopener noreferrer"` |

## Fuentes

- Storybook: [configuración de `main`](https://storybook.js.org/docs/api/main-config/main-config), [globales y barra de herramientas](https://storybook.js.org/docs/essentials/toolbars-and-globals), [telemetría](https://storybook.js.org/docs/configure/telemetry), y los tipos de `storybook` y `@storybook/builder-vite` 10.6.7, leídos en `node_modules`.
- Lucide: [`lucide-react`](https://lucide.dev/guide/packages/lucide-react) y su `LICENSE` en la 1.72.0.
- axe: [`@axe-core/playwright`](https://github.com/dequelabs/axe-core-npm/tree/develop/packages/playwright), y su `dist/index.mjs` 4.14.0, donde `disableRules` sustituye la opción `rules`.
- WAI-ARIA: [regiones vivas](https://www.w3.org/WAI/ARIA/apg/practices/live-regions/) y los roles [`status`](https://www.w3.org/TR/wai-aria-1.2/#status) y [`alert`](https://www.w3.org/TR/wai-aria-1.2/#alert).
