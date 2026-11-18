# ADR-0009 · Storybook, iconos y los primeros componentes de `shared/ui`

**Estado:** propuesta · **Fecha:** 2026-11-14 · **Decide:** Product Owner · **Registro:** M1 (T4 a T6), D-COMP, D-ICON, D-ICONSIZE, las ocho decisiones del PO del 15/11/2026 sobre G1 y G2 y las catorce del 17/11/2026 sobre los controles de formulario, y D-SWITCHCHECK, del 18/11/2026 · **Completa:** [ADR-0002](0002-frontend-react-vite-pwa.md) (componentes en Storybook), [ADR-0004](0004-capas-y-datos.md) (`shared/ui`), [ADR-0005](0005-puertas-de-calidad.md) (cobertura) y [ADR-0008](0008-puertas-de-la-web.md) (axe y el código de `CodedError`)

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
| Componentes | `Icon`, `Button`, `Link` y `Checkbox` en `shared/ui/atoms/`, y `Status`, `TextField`, `Switch` y `OnboardingOptions` en `shared/ui/molecules/` |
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

- **`lucide-react` 1.73.0.** Es la biblioteca que eligió G1 (E4), con licencia ISC, y una parte de sus iconos, heredada de Feather, con MIT.
- **Solo entran en la compilación los iconos de `lucide-icons.ts`,** cada uno con su nombre de Lucide. Hoy son los cuatro de los estados, el de enlace externo y `check`, el visto de la casilla y del interruptor (D-CHECK). Pedir los iconos por nombre a la biblioteca entera metería todos en el JavaScript.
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
| `TextField` (T6, tramo 7, con la skill) | Un campo de una línea con su etiqueta del catálogo, que es siempre su nombre accesible aunque se oculte a la vista, su pista, su ayuda y su error. Mide lo que su contenido, nunca menos de 44 px. Al pasar el puntero y al pulsar, su borde toma los tokens de control. Inactivo, recibe el foco pero no se escribe en él. Con error, dice que no es válido y un `Status` «Error:» lo describe | G2 § 0.2, § 1 y anexo B, la clase `.field` de su tablero, y G1 § 3.1 y § 5 (`control.border-*`) |
| `Checkbox` (T6, tramo 8, con la skill) | Una casilla, como «Quiero empezar a usar Premium ya…» de 15b: la fila entera es un botón con el rol de casilla, su área táctil, y su texto del catálogo es su nombre. Nunca está marcada por defecto. Marcada, su caja muestra el visto `check` de Lucide | G2 § 0.2 y § 2, las clases `.cbx` y `.cbox` de su tablero, y G1 § 5 (`checkbox.*` e `icon.size.xs`) |
| `Switch` (T6, tramo 8, con la skill) | Un interruptor con su etiqueta y su ayuda al lado, como «Racha en riesgo» de 18a: la etiqueta visible es su nombre y la ayuda lo describe. Encendido, toma los colores del botón principal, con el círculo al final y el visto; apagado, la pista `surface.alt` y el círculo `text.secondary`. El círculo se mueve con `motion.duration.fast` | G2 § 0.2 y § 5, las clases `.switch` y `.swt` de su tablero, y G1 § 5 (`switch.*`) y § 6 |
| `OnboardingOptions` (T6, tramo 8, con la skill) | La pregunta obligatoria del onboarding: un grupo de radio con una tarjeta por opción, nombrado por el título de la pantalla, sin ninguna elegida al principio. La elegida tiene un borde más ancho de la marca y un punto. Se responde también solo con el teclado | G2 § 0.2 y § 4, las clases `.opt` y `.rdot` de su tablero, 17a y 17b, y G1 § 5 (`onboarding-option.*` y `radio.*`) |

- **El tamaño del icono es el del texto que lo rodea** (`1em`), así que siempre sale de un token de tipografía (D-ICONSIZE). Un icono suelto, sin texto al lado, usará los tokens `icon.size.xs` a `xl` de G1, de 1 a 3 rem, que entran el 17/11/2026, antes que la barra de pestañas, porque el visto de la casilla los necesita (D-CHECK). El del interruptor tiene su propio token en px, `switch.check-size`, porque el interruptor no crece con el texto (D-SWITCHCHECK).
- **El trazo es un token, `icon.stroke-width`,** que la clase de `Icon` pone como `stroke-width` (D-STROKE). Lucide escribe su propio trazo como atributo, 2 por defecto, y la clase manda sobre él, como ya hacía con su ancho y su alto. Una prueba pone en la página de jsdom los estilos de `Icon` y el token, y comprueba que el trazo calculado de un icono de Lucide y de uno propio es el del token, también si el token cambia.
- **El botón inactivo lleva `aria-disabled`, no `disabled`,** para que reciba el foco. Al pulsarlo no hace su acción: llama a `onInactiveClick`, para que la página muestre el error encima y lo enlace con `aria-describedby` (G2 § 0.2, E03-3). El borde discontinuo lo distingue sin color.
- **El botón serio** siempre mide 52 px, como manda G2, así que no admite otro tamaño. Va con el secundario neutro, sin color de marca.
- **Al pasar el puntero y al pulsar** (D-HOVER y D-LINKSTATE, G2 § 0.2): el principal cambia su relleno, y el secundario y el enlace, su texto y el contorno del secundario, a `brand.primary-hover` y a `brand.primary-pressed`. El neutro y el serio no cambian de color y solo se hunden 1 px. El color de pasar el puntero va dentro de `@media (hover: hover)`, para que un toque no lo deje puesto.
  - **Contraste:** `tools/check-contrast.mjs` comprueba los 6 pares de texto de esos dos colores frente a las tres superficies en las que G1 mide los enlaces, en los cuatro temas (`STATE_PAIRS`). El más bajo es 4,86:1, el texto pulsado sobre `surface.raised` en oscuro.
  - **Pruebas:** jsdom no tiene `:hover` ni `:active`, así que las pruebas de Testing Library leen las reglas del módulo de CSS: el color de cada estado, que el de pasar el puntero está dentro de `@media (hover: hover)` y que el neutro, el serio y el enlace visitado no tienen regla propia. Los colores calculados se comprueban en Chromium, en `pnpm test:stories` (ver «Estilos calculados en Chromium»).
- **El campo de texto** (T6, tramo 7, con las decisiones del 17/11/2026):
  - **Su nombre es siempre su etiqueta** (D-FIELDLABEL), un `<label>` del catálogo que puede ocultarse a la vista con `labelHidden` sin salir del árbol de accesibilidad. La pista (`placeholder`) nunca es el nombre: desaparece al escribir y muchos lectores no la leen.
  - **Mide lo que su contenido** (D-FIELDHEIGHT): la línea de `body` (24 px), el relleno de `space.stack-md` arriba, abajo y a los lados (D-SPACING14) y el borde de control, 51 px, con `size.touch-min` como mínimo. Solo se construye el de una línea: el de varias, de 72 px, llega con 14b.
  - **El borde, en el navegador** (D-BORDERS): G1 mantiene 1,5 px. Chromium 159 dibuja un borde de 1,5 px como 1 px con cualquier densidad de pantalla, comprobado a 1×, 2× y 3×, y uno de 2,5 px como 2 px, así que el campo mide 50 px en Chromium. Firefox y Safari pueden dibujar 1,5 px en pantallas densas. El contraste no depende del ancho, y las pruebas en el navegador suman lo que se dibuja.
  - **Límite de caracteres** (D-FIELDLIMIT): con `maxLength`, como los 500 de 14b que dice su ayuda, el navegador no deja pasar del límite, así que el campo no necesita un error para eso.
  - **Al pasar el puntero y al pulsar** (D-CONTROLSTATES y D-STATETOKENS), su borde toma `control.border-hover` y `control.border-pressed`. No se hunde al pulsar, porque recibe el foco. Inactivo o con error, conserva su borde.
  - **Inactivo,** lleva `aria-disabled` y `readOnly`: recibe el foco y no se escribe en él. Tiene el aspecto de todo control inactivo enfocable (D-INACTIVE), como el botón: borde discontinuo sobre `surface.alt` y `text.secondary`, a 5,83:1. G2 dibujaba antes el campo de 15e con `text.disabled`, exento.
  - **Con error** (D-FIELDERROR), lleva `aria-invalid`, el borde `status.error.border` y, debajo, un `Status` «Error:». La ayuda y el error lo describen, en ese orden, con `aria-describedby`. El `Status` está montado desde el principio, así que el error se anuncia al llegar.
  - **Contraste:** `tools/check-contrast.mjs` comprueba los 12 pares de los controles (`CONTROL_PAIRS`): 11 de interfaz, el interruptor apagado, el borde de un control al pasar el puntero y al pulsar y el borde con error frente a las tres superficies, y el texto de un control inactivo, `text.secondary` sobre `surface.alt`, medido como texto (5,83:1 como mínimo, y 9,08:1 en alto contraste). El más bajo es 3,27:1, el borde con error sobre `surface.raised` en oscuro.
  - **Sin icono delante:** G2 solo lo dibuja en el buscador de Explorar, que no es de este tramo.
  - **El texto llega de una sola forma** (T6, tramo 8, de la revisión del tramo 7): una página que guarda el texto pasa `value` y `onChange`; una que solo lo lee al final pasa, como mucho, `defaultValue`. Los tipos rechazan las dos mezclas, y unas props que llegan sin tipos lanzan `TEXT_FIELD_VALUE_AND_DEFAULT_VALUE` o `TEXT_FIELD_VALUE_WITHOUT_ON_CHANGE`, en lugar del aviso de React, que dejaría un texto que nadie puede cambiar o perdería uno de los dos.
- **La casilla, el interruptor y la opción de onboarding** (T6, tramo 8, con las decisiones del 17/11/2026):
  - **Son botones con su rol** (`checkbox`, `switch` y `radio`), no campos nativos: así reciben el foco y el área táctil de 44 px sin estilos propios del navegador, y el inactivo puede seguir recibiendo el foco sin cambiar. No envían un formulario: la página guarda su estado y lo devuelve en `checked` o `value`, y el componente solo dice qué pide cada pulsación con `onChange`.
  - **La casilla** es la fila entera, con su texto en `body-sm` como nombre. Su caja mide `checkbox.size` (1,5 rem, que crece con el texto) con el borde de 2 px y el radio de 6 px de G1 (D-CONTROLSCALE). Marcada, muestra el visto a `icon.size.xs` y al trazo de los iconos, sin relleno de color (D-CHECK). Su relleno vertical centra la caja de una línea en los 44 px, el de `.cbx`, a partir de los dos tokens.
  - **El interruptor** lleva al lado su etiqueta en `body` y su ayuda en `caption`, y su nombre es la etiqueta, con `aria-labelledby`, y no otro texto (D-SWITCHNAME). La pista de 52 × 32 está en px y no crece con el texto; el área táctil mide 44 de alto, y el círculo de 26, a 3 px del borde (D-CONTROLSIZES). El visto mide `switch.check-size`, 16 px fijos como el resto del interruptor, en la pista donde está el círculo apagado, así que cabe también con el texto grande (D-SWITCHCHECK). El borde interior de la pista lo dibuja un `::before`, para que el círculo no se mueva con el ancho del borde y el inactivo pueda ser discontinuo. El círculo se mueve en `motion.duration.fast` con la curva estándar, y al instante con movimiento reducido (G1 § 6). El anillo de foco rodea la pista, no el área táctil.
  - **La opción de onboarding** es un grupo de radio obligatorio, nombrado por el título de la pantalla, con dos tarjetas del mismo peso y ninguna elegida (UXP-6). Como un grupo de radio nativo, el tabulador se para una vez, en la elegida o en la primera, y las flechas pasan a la siguiente o a la anterior, dando la vuelta, y la eligen. El radio se centra en la primera línea del título, donde el tablero lo baja 2 px a mano, y entre el radio y el texto va `space.stack-md` (D-SPACING14). Elegida, el borde pasa a 2,5 `brand.primary-border` y el relleno pierde lo que gana el borde, así que la tarjeta no cambia de tamaño. El error de una pregunta sin responder va en el pie, encima de «Continuar» (17a), así que la opción no tiene aspecto de error.
  - **Al pasar el puntero y al pulsar** (D-CONTROLSTATES), el borde de la caja, de la pista apagada y de la opción sin elegir toma `control.border-hover` y `control.border-pressed`; la pista encendida toma los colores del botón principal; y los tres se hunden 1 px. La opción elegida conserva su borde de la marca, como el campo con error conserva el suyo.
  - **Inactivos** (D-INACTIVE), con `surface.alt`, el borde discontinuo de 1,5 `border.strong`, también en la caja de la casilla, cuyo borde propio es de 2 px, y `text.secondary`, también el visto, el círculo, el punto y la etiqueta del interruptor; reciben el foco y no cambian al pulsarlos. En la opción inactiva, las flechas siguen moviendo el foco, para que se puedan leer todas, pero no eligen.
  - **Contraste:** `tools/check-contrast.mjs` comprueba 9 pares de forma más (`CHOICE_PAIRS`): el círculo y el visto del interruptor encendido frente a su pista en reposo, al pasar el puntero y al pulsar (5,46:1 como mínimo); el borde de la marca del interruptor encendido y de la opción elegida frente a las tres superficies (4,54:1 como mínimo, sobre `surface.alt` en claro); el punto de la opción elegida sobre la tarjeta; el borde de la casilla sobre su fondo, y el anillo del radio sobre la tarjeta.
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
- **El servidor dice dónde escucha** con una línea, `Listening on http://127.0.0.1:<puerto>`, y acepta el puerto 0, con el que el sistema elige uno libre. La prueba del script lo arranca así y lee la dirección de esa línea, sin elegir antes un puerto que otro proceso podría ocupar (M1, T6, tramo 7, de la revisión del tramo 6).
- **El servidor falla con un mensaje claro** (M1, T5, de la revisión de T4): sin carpeta o sin puerto válido, sin compilación o con el puerto ocupado, termina con código 1 y dice por qué, y Playwright muestra esa salida. Un archivo que no se puede leer recibe un 500, y uno que falla a medias corta la conexión. Su defensa contra rutas fuera de la carpeta, también con `/` o `\` codificadas o hacia una carpeta hermana con el mismo prefijo, se prueba en `tools/test/static-server.test.mjs`, dentro de `pnpm test`. Ahí también se arranca el script como lo hace Playwright y se le pide un archivo, y el archivo que falla a medias manda su primera parte y espera a que la prueba lo haga fallar, así que el resultado no depende de cuándo llega cada trozo (M1, T6, de la revisión de T5).
- **Cada prueba comprueba** que la historia se pintó sin error y en el tema pedido antes de pasar axe, como `tests/accessibility.spec.ts`.
- **Las mismas reglas que en la página,** con `color-contrast-enhanced` en los dos temas a 7:1 y la comprobación de que esa regla se ejecutó. Solo se apagan las tres reglas que hablan de la página entera: `region`, `landmark-one-main` y `page-has-heading-one`. Esas siguen en las e2e de la página real.
- **El control negativo** es una historia de `.storybook/` con el texto en el color de un borde decorativo, a unos 1,3:1. axe tiene que encontrarlo en los cuatro temas. Si deja de encontrarlo, la prueba falla.
- **axe no mide el contraste de un control inactivo** (T6, tramo 8): su regla `color-contrast` salta los elementos con `aria-disabled` y el texto que los nombra con `aria-labelledby`, porque WCAG exime a los componentes inactivos. Se vio al pintar con `border.subtle` el texto de la casilla, del interruptor y de la opción: fallan las historias activas en los cuatro temas, y las inactivas pasan. G2 sí pide contraste a todo control inactivo enfocable (D-INACTIVE), así que ese texto lo comprueban `tools/check-contrast.mjs`, con `text.secondary` sobre `surface.alt`, y los estilos calculados en Chromium.
- **Dónde corre:** en el trabajo `End-to-end` de la CI, en cada PR y en cada push a `main`. Ese trabajo ya instala Chromium, y todo cambio llega a `develop` por un PR, así que es el sitio más barato que es correcto. En `Quality gates`, que corre en cada push, habría que instalar Chromium y sus bibliotecas en cada ejecución. Una historia que no compila también falla ahí.
- **Coste medido en local:** unos 6 s de compilación, con los tokens, y 65 pruebas en unos 17 s (T4). En el tramo 7 de T6 son 141 pruebas en unos 32 s, y en el tramo 8, 289 en unos 56 s.

### Estilos calculados en Chromium

`e2e/stories/computed-styles.spec.ts`, dentro de `pnpm test:stories`, abre historias de la compilación en los cuatro temas y compara cada valor calculado con el de su token en ese mismo tema, así que un token puede cambiar sin tocar la prueba, pero una regla que deja de leerlo falla (M1, T6, tramo 7, de la revisión del tramo 6, donde se midieron a mano):

- los colores del secundario y del enlace al pasar el puntero y al pulsar;
- el trazo de los iconos de Lucide y de los propios, 1,75;
- la separación del subrayado del enlace, 3 px;
- el enlace que sale de la app: su icono, la pestaña nueva y su nombre;
- el campo de texto: el borde al pasar el puntero, al pulsar y con error, que se queda al pasar el puntero, el borde discontinuo del inactivo y su alto, la suma de su línea, su relleno y su borde;
- el campo inactivo, que al pulsarlo conserva su aspecto y el foco y no deja escribir, y el límite de 500 caracteres de 14b, al escribir y al pegar, fuera del bucle de los temas (T6, tramo 8, de la revisión del tramo 7);
- la casilla: el tamaño de la caja, su borde y su radio, el visto a `icon.size.xs`, el alto de la fila, el borde al pasar el puntero y al pulsar, que se hunda, y el inactivo;
- el interruptor: la pista, el área táctil, el círculo a 3 px y su sitio encendido y apagado, el visto, también a 16 px con el texto al doble, fuera del bucle de los temas, donde el de la casilla crece (D-SWITCHCHECK), los colores de cada estado, la duración y la curva del movimiento, que con movimiento reducido es 0, el inactivo y el anillo de foco alrededor de la pista;
- la opción de onboarding: el alto, el relleno, el borde y el radio de la tarjeta, el radio en la primera línea del título, la elegida con el mismo tamaño que la otra, los bordes al pasar el puntero y al pulsar, el inactivo, el anillo de foco y, fuera del bucle de los temas, la pregunta respondida solo con el teclado.

En el tramo 8, estas pruebas fijan un comportamiento que ya existía o se escribieron justo después de su componente, así que se prueban rompiéndolo: sin `maxLength` y con el borde de pulsar en el campo inactivo, fallan 6 de 6; sin `readOnly`, 4 de 4; con una regla rota por prueba, fallan 16 de 16 en la casilla, 28 de 28 en el interruptor y 25 de 25 en la opción. Los archivos se restauraron.

Rojo: con cinco reglas rotas (el color del enlace al pasar el puntero, el trazo, el subrayado, y el borde al pasar el puntero y el relleno del campo), fallan 24 de las 32 pruebas. Con otras tres (el contorno del secundario al pasar el puntero, el icono del enlace externo y el borde del campo inactivo al pasar el puntero), fallan 12. Cada una de las ocho pruebas falla en una de las dos.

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
- **En T6 (tramo 6) entran otras dos, con el enlace que sale de la app:** la plantilla `comun.enlace_externo.a11y`, «{texto} (se abre fuera de la app)», que el PO añade al catálogo de G2 (D-EXTERNAL), y `pago.cancelar.ayuda_apple`, «Cómo cancelar con Apple», el ejemplo de G2, para su historia.
- **En el tramo 7 de T6 entran tres más, con el campo de texto:** `moderacion.reporte.detalles`, `.placeholder` y `.ayuda`, la etiqueta, la pista y la ayuda del campo de detalles de la hoja de reporte (14b), con los textos de G2 (D-FIELDLABEL). G2 no tiene todavía un mensaje de error para un campo de texto, así que la historia del error toma prestado `onboarding.error`, que ya estaba, y se llama «Error variant (example message)»: es un ejemplo de la variante, no un error de este campo, que con su límite no puede equivocarse. El primer formulario con validación trae sus mensajes al catálogo de G2 (D-FIELDLIMIT).
- **En el tramo 8 de T6 entran seis más, con los textos de G2:** `pago.pedido.empezar_ya`, la casilla de 15b; `racha.riesgo.ajuste` y `.ayuda`, el interruptor de 18a (D-SWITCHNAME); y `onboarding.pregunta`, `onboarding.opcion` y `onboarding.opcion.ayuda`, la pregunta y las dos opciones de 17a, `gusto` y `diario`.
- **Los prefijos son claves de G2** (D-PREFIX). En T4, el catálogo de G2 no las tenía: su cabecera dice que los prefijos los pone el componente de estado. Por eso se quedaron las de M0, `estado.prefijo.*` y `estado.con_prefijo`, y se añadió `estado.prefijo.aviso`, «Aviso:», con el texto de G1 § 3.4. El 15/11/2026 el PO las lleva al catálogo de G2 con los mismos textos, así que dejan de ser provisionales y la web no cambia. Las otras cuatro claves provisionales de M0, `app.name` y las tres de `api.estado.*`, siguen igual: G2 no tiene equivalente.

## Los códigos de `CodedError`

- **Cada app guarda sus códigos en `shared/errors/codes.ts`,** como un objeto congelado `CODES`. Cada código se escribe ahí una vez, y el compilador comprueba que su valor es su nombre.
- **ESLint solo acepta `new CodedError(CODES.ALGO)`.** Rechaza un literal, una variable, una plantilla, una suma, un miembro calculado y el miembro de otro objeto. El detalle está en [ADR-0008](0008-puertas-de-la-web.md).
- **La API todavía no lanza ninguno,** así que su `CODES` está vacío.

## Bibliotecas nuevas

Con versión exacta, y todas con más de un día publicadas, el mínimo de pnpm (comprobado el 14/11/2026). `lucide-react` 1.73.0 salió ese mismo día, así que se fijó la anterior, la 1.72.0. Dependabot la subió a la 1.73.0 con el PR #28, ya con más de un día publicada.

| Paquete | Versión | Dónde | Publicada | Para qué |
| --- | --- | --- | --- | --- |
| `storybook` | 10.6.7 | Desarrollo de la web | 10/11/2026 | El catálogo de componentes |
| `@storybook/react-vite` | 10.6.7 | Desarrollo de la web | 10/11/2026 | El constructor de React y Vite |
| `lucide-react` | 1.73.0 | Producción de la web | 14/11/2026 | Los iconos generales |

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
| Un tamaño de icono fijo en píxeles | Sería un valor escrito a mano. Junto a un texto manda el tamaño de ese texto, y el icono suelto tiene sus tokens en `rem` (D-ICONSIZE) |
| Una sola región viva que cambia de rol | Cuando el fallo llega, la región `alert` no estaba en la página, y G2 § 0.5 pide que lo estuviera. Que un lector anuncie un cambio de rol en el mismo nodo no está garantizado |

## Consecuencias

- Un componente nuevo de `shared/ui` necesita su historia por cada estado y sus pruebas de Testing Library. `pnpm test:stories` lo revisa con axe en los cuatro temas sin tocar la prueba.
- Un icono de Lucide nuevo es una línea en `lucide-icons.ts`. Uno propio nuevo, su archivo en `own/` y su entrada en `own-icons.tsx`, y la prueba comprueba que coinciden.
- Una página que use `Status` lo deja montado y cambia su mensaje. Si lo monta solo cuando hay algo que decir, el primer mensaje cortés no se anuncia.
- La compilación de Storybook pesa 1,2 MB de JavaScript, y Vite avisa por su tamaño. Es una herramienta de desarrollo y no llega a la web.

## Decisiones del PO sobre G1 y G2

T4 y T5 dejaron nueve preguntas sobre valores que G1 y G2 no daban, y el PO las responde el 15/11/2026. El 17/11/2026 decide otras once sobre los controles de formulario, de D-CHECK a D-SWITCHNAME, y el mismo día responde tres preguntas del tramo 7, D-INACTIVE, D-FIELDLIMIT y D-BORDERS. El 18/11/2026 responde la pregunta del tramo 8 con D-SWITCHCHECK. El tramo 7 de T6 las aplica en G1, G2 y los tokens, y en el campo de texto; la casilla, el interruptor y la opción de onboarding llegan en el tramo 8. De las del 15/11/2026, la primera es D-ICONSIZE y las otras ocho van en un mismo bloque, que T6 aplica en el tramo 6. Los cambios de G1 y G2 están en la bóveda (G1 § 3.1 y § 5, G2 § 0.2, § 0.4, § 1, § 3 y § 5, el tablero y el catálogo de G2).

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
| D-CHECK | **El visto de la casilla y del interruptor:** G2 hablaba de un «visto de 2 pt», y el tablero dibuja el del interruptor a 2,5 | El icono `check` de Lucide, dibujado con `Icon` al trazo de `icon.stroke-width` (1,75) y a 1 rem. Entran ya en G1 los tokens de tamaño del icono suelto de D-ICONSIZE, `icon.size.xs` a `xl`, de 1 a 3 rem. G2 § 0.2 se corrige |
| D-SWITCHOFF | **El interruptor apagado:** G2 solo dibujaba el encendido | Pista `surface.alt` con borde interior de 1,5 `border.strong` y círculo `text.secondary`, sin icono. Sus dos pares de interfaz pasan, a 3,55:1 y 5,83:1 como mínimo |
| D-CONTROLSIZES | **Medidas del interruptor y del radio:** el círculo del interruptor y el radio no tenían tokens | `switch.thumb-size` de 26 px, a 3 px del borde de la pista, y `radio.size` (22), `radio.border-width` (2) y `radio.dot-size` (10), para la opción de onboarding y las hojas |
| D-FIELDHEIGHT | **Alto del campo:** G2 decía «campo de 48 pt», que no es ningún token | El alto sale del contenido: relleno `space.stack-md`, línea de `body` y borde, 51 px, con `size.touch-min` como mínimo. Solo se construye el de una línea; el de varias, de 72 px (14b), espera a su primera pantalla |
| D-SPACING14 | **Los 14 px del tablero:** el relleno lateral del campo y el hueco entre el punto y el texto de la opción | `space.stack-md` (12), como en D-STATUS |
| D-CONTROLSCALE | **Escala de los controles:** la casilla y el radio se dibujan en el tablero como `24px*var(--e)`, pero el token de la casilla era de px | La casilla pasa a 1,5 rem y el radio va en rem, también su borde y su punto, así que crecen con el texto. El interruptor sigue en px. El borde y el radio de la casilla siguen en px, como todos los bordes y radios de G1 |
| D-CONTROLSTATES | **Estados de los controles:** G2 no daba pasar el puntero, pulsar ni inactivo para el campo, la casilla, el interruptor y la opción | Los tres para todos, en lugar de la recomendación mínima. Al pasar el puntero (dentro de `@media (hover: hover)`) y al pulsar, el borde toma los tokens de D-STATETOKENS; la casilla, la opción y el interruptor se hunden 1 px, y el campo no, porque recibe el foco; la pista del interruptor encendido toma los colores del botón principal. Inactivos, como el «Botón inactivo enfocable» de G2 (con D-INACTIVE, también el campo). El tramo 7 lo aplica al campo |
| D-STATETOKENS | **Colores de esos bordes:** G1 no tenía ninguno | Dos tokens semánticos nuevos en los cuatro temas, `control.border-hover` y `control.border-pressed`, alias de primitivos neutros. Frente a las tres superficies, el mínimo es 5,09:1 en claro, 5,48:1 en oscuro, 13,64:1 en alto contraste y 12,50:1 en oscuro con 7:1 |
| D-FIELDERROR | **El campo con error:** G2 no lo dibujaba | Texto en `text.primary`, `aria-invalid="true"`, borde `status.error.border` (3,27:1 como mínimo) y un `Status` «Error:» debajo, enlazado con `aria-describedby` junto a la ayuda. Se construye ya |
| D-FIELDLABEL | **La etiqueta del campo:** ¿puede faltar, o hacer de nombre la pista? | Siempre una etiqueta del catálogo, que puede ocultarse a la vista y sigue siendo el nombre accesible. La pista nunca es el nombre. Las historias usan las claves de 14b |
| D-SWITCHNAME | **El nombre del interruptor de 18a:** G2 le daba «Aviso de racha en riesgo», distinto de su etiqueta visible | Su etiqueta visible, «Racha en riesgo» (`racha.riesgo.ajuste`), y lo describe `racha.riesgo.ajuste.ayuda`. Se corrigen G2 y el tablero, sin clave nueva, y también el generador del tablero (`sheets2.mjs`) y la copia de 18a de G3, para que no vuelva el nombre anterior |
| D-INACTIVE | **El campo inactivo:** G2 lo dibujaba en 15e con `text.disabled`, exento, y el botón inactivo usa `text.secondary` | Todo control inactivo enfocable usa `text.secondary` (5,83:1), como el «Botón inactivo enfocable», también el campo. Se corrigen G2, el anexo B y el campo de 15e del tablero. La prueba de contraste mide ese texto sobre `surface.alt` en los cuatro temas |
| D-FIELDLIMIT | **El error del campo de 14b:** G2 no tenía ningún mensaje de error para un campo de texto | Ninguno nuevo: el campo de detalles lleva `maxLength` 500, así que no se puede pasar del límite. La historia del error conserva el mensaje prestado, marcado como ejemplo de la variante. El primer formulario con validación trae sus mensajes a G2 |
| D-BORDERS | **El borde de 1,5 px en Chromium:** se dibuja a 1 px, y el campo mide 50 px en lugar de 51 | Se acepta y G1 mantiene 1,5 px. Chromium 159 dibuja 1,5 px como 1 px y 2,5 px como 2 px con cualquier densidad (comprobado a 1×, 2× y 3×); Firefox y Safari pueden dibujar 1,5 px en pantallas densas. El contraste no depende del ancho, y las pruebas en el navegador suman lo que se dibuja. Lo dicen G1 § 5 y este ADR |
| D-SWITCHCHECK | **El visto del interruptor con el texto grande:** la pista está en px y no crece, pero el visto medía `icon.size.xs`, en rem, y con el texto al doble llegaría a 32 px en una pista de 32 | El token de componente `switch.check-size`, de 16 px, el valor del tablero, fijo como el resto del interruptor, así que el visto cabe siempre en la pista. Fuera del interruptor sigue D-CHECK. Entra en G1 § 5, en los tokens y en G2 § 0.2 (18/11/2026) |

## Fuentes

- Storybook: [configuración de `main`](https://storybook.js.org/docs/api/main-config/main-config), [globales y barra de herramientas](https://storybook.js.org/docs/essentials/toolbars-and-globals), [telemetría](https://storybook.js.org/docs/configure/telemetry), y los tipos de `storybook` y `@storybook/builder-vite` 10.6.7, leídos en `node_modules`.
- Lucide: [`lucide-react`](https://lucide.dev/guide/packages/lucide-react) y su `LICENSE` en la 1.73.0.
- axe: [`@axe-core/playwright`](https://github.com/dequelabs/axe-core-npm/tree/develop/packages/playwright), y su `dist/index.mjs` 4.14.0, donde `disableRules` sustituye la opción `rules`.
- WAI-ARIA: [regiones vivas](https://www.w3.org/WAI/ARIA/apg/practices/live-regions/) y los roles [`status`](https://www.w3.org/TR/wai-aria-1.2/#status) y [`alert`](https://www.w3.org/TR/wai-aria-1.2/#alert).
