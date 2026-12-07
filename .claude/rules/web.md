---
paths:
  - 'apps/web/**'
---

# Reglas de la web

## Tokens

- Solo tokens de G1 (la guía de marca), compilados en `packages/tokens` como variables CSS.
- Ningún color escrito a mano. Si falta un valor, se propone el token al PO, no se escribe el color.
- Stylelint lo comprueba en el pre-commit y en la CI (`pnpm lint:css`, [ADR-0008](../../docs/adr/0008-puertas-de-la-web.md)): ningún color hexadecimal, con nombre o hecho con una función, y las propiedades de color, fuente, duración y curva solo con `var(--cc-…)`. Apagar una regla en una línea exige escribir el motivo tras `--`.
- Stylelint no ve los estilos en línea de JSX (`style={{…}}`). No se usan para ningún valor de G1.
- Los cinco roles con tamaño fluido de G1 (`display`, `h1`, `cook-step`, `cook-quantity` y `cook-timer`) usan `--cc-typography-<rol>-font-size-fluid`. `-font-size` es su tamaño fijo, el de la app nativa ([README de los tokens](../../packages/tokens/README.md)).

## Textos

- Todo texto visible sale del catálogo ICU, con `react-intl`. Sin cadenas literales en JSX: `formatjs/no-literal-string-in-jsx` las rechaza entre etiquetas y en `alt`, `label`, `placeholder`, `title` y los `aria-*` de texto.
- Un espacio o una puntuación entre dos mensajes también es texto. Se unen en el catálogo, como hace `estado.con_prefijo`.
- Los mensajes se reutilizan por su clave, como `receta.marca.otro_dia`. No se redactan de nuevo en el componente.

## Nada solo con color

Elegido, activo, pulsado, no vinculado y nivel de insignia llevan también forma, marca o texto. Quitar el color no puede quitar la información.

## Cuatro temas

- Claro, oscuro y sus dos versiones a 7:1 de contraste. Todo componente se comprueba en los cuatro.
- **Las elecciones de ACC-1** (tema, contraste, movimiento y tamaño del texto) solo las lee, guarda y aplica `public/theme.js`, antes del primer pintado ([ADR-0010](../../docs/adr/0010-preferencias-de-accesibilidad-en-el-dispositivo.md)). Lo demás pasa por `window.cocottaAccessibility`, con los tipos de `src/shared/preferences/`: nunca se lee `localStorage` ni se ponen `data-theme`, `data-contrast`, `data-motion`, `data-text-scale` o la letra raíz por su cuenta. Lo que el guion necesita de los tokens se lo da `index.html` al compilar, nunca escrito en el guion. `e2e/tests/accessibility-preferences.spec.ts` llega a los cuatro temas por la elección guardada y comprueba que los atributos están antes del primer pintado. La hoja de ajustes (`features/accessibility-settings/`) guarda cada elección con `window.cocottaAccessibility.save()`, al momento, salvo el tema y el contraste, que se aplican como mucho una vez cada `motion.limit.luminance-interval-min`, leído del token (D-ACCFLASH). Su botón «Accesibilidad» está en la cabecera de la página.
- La regla `color-contrast-enhanced` de axe está desactivada por defecto: hay que activarla en los dos temas a 7:1.
- `e2e/tests/accessibility.spec.ts` pasa axe en los cuatro temas y en cada estado de la página. Una página nueva entra ahí con sus estados.
- `pnpm test:stories` pasa axe por cada historia de Storybook en los cuatro temas, con la regla AAA a 7:1 ([ADR-0009](../../docs/adr/0009-storybook-iconos-y-componentes.md)). Un componente nuevo entra con una historia por estado, sin tocar la prueba. Si se pasan reglas a `AxeBuilder`, van todas en `options({ rules })`: `disableRules` sustituye esa opción y apaga la regla AAA.
- axe no mide el contraste de un control con `aria-disabled` ni del texto que lo nombra: WCAG exime a los inactivos, y G2 no (D-INACTIVE). Ese texto lo comprueban `tools/check-contrast.mjs` y los estilos calculados, así que pintar un color de `border.subtle` solo hace fallar las historias activas.
- `pnpm test:stories` también compara en Chromium, en los cuatro temas, los estilos calculados con el valor de su token en ese tema (`e2e/stories/computed-styles.spec.ts`): pasar el puntero y pulsar, el trazo, el subrayado, el campo de texto, la casilla, el interruptor, la opción de onboarding, la etiqueta de alérgeno, la barra de pestañas con su modo compacto, el diálogo, la hoja con su arrastre, el aviso breve con su tiempo y el movimiento, también reducido. Lo que jsdom no calcula, como `:hover`, `:active`, un alto o el teclado de un grupo de radio, se comprueba ahí, no solo a mano.
- `pnpm test` comprueba el contraste en los cuatro temas, con los tokens del repositorio (`tools/check-contrast.mjs`): los 22 pares de componente de G2, los 6 de los estados del botón secundario y del enlace (D-HOVER y D-LINKSTATE), los 12 de los controles de formulario (D-SWITCHOFF, D-STATETOKENS, D-FIELDERROR y D-INACTIVE) los 9 de la casilla, el interruptor y la opción de onboarding, los 2 del borde de la hoja y del diálogo (D-OVERLAYBORDER), solo en los temas oscuros, donde se ve, y el del relleno del aviso breve, que no tiene borde, frente a `surface.alt` (D-TOASTBORDER). Un par nuevo de G2 se añade a su lista, con su origen. Un fondo translúcido, como el velo `scrim.modal`, se mide compuesto sobre lo que tiene debajo, con sus capas de arriba abajo, y un par que no se dibuja en algún tema lleva los temas donde sí.

## Componentes y datos

- Por funcionalidad, con diseño atómico para la interfaz compartida y separación entre contenedor y presentación (ADR-0004).
- Un átomo nunca pide datos: los recibe por props. Los pide el contenedor de la funcionalidad. ESLint lo comprueba en `shared/ui`: ni `shared/api`, ni `features`, ni `@cocotta/contracts`, ni `openapi-fetch`, ni `fetch`, ni los métodos de un cliente.
- El cliente de la API se genera desde el OpenAPI. No se escribe a mano. Si cambia el contrato, ejecuta `pnpm client:generate` y sube `schema.d.ts`.
- Las rutas de `apps/web/src` están en ADR-0004. Las pruebas repiten esa estructura en `apps/web/test`.

## Componentes de `shared/ui`

- **Cómo se crea uno:** con la skill [`new-component`](../skills/new-component/SKILL.md), que lleva de la lámina de G2 y los tokens de G1 a las pruebas, el componente, las historias y axe, con las comprobaciones de este repositorio.
- **Un valor cerrado desconocido falla con su código:** una prop con un conjunto fijo de valores, como el nombre de `Icon` o el tono de `Status`, lanza un `CodedError` con su código de `CODES` ante un valor que no conoce, como `ICON_NAME_UNKNOWN`.
- **Dónde:** `shared/ui/atoms/<nombre>/` o `shared/ui/molecules/<nombre>/`, con el componente, su `.module.css` y su `<nombre>.stories.tsx`. Sus pruebas, en la misma ruta dentro de `apps/web/test`.
- **Cada componente tiene:**
  - sus textos por id del catálogo, en props como `labelId`, nunca `label`, que la regla de textos lee como texto visible;
  - solo valores de los tokens de G1 y de G2;
  - una historia por estado;
  - pruebas de Testing Library de lo que hace, que son las que cuentan para la cobertura: las historias no cuentan.
- **Catálogo:** el componente trae del catálogo de G2 solo las claves que usa, también las de sus historias, en el formato plano de `es-ES.json`.
- **Iconos:** siempre con `Icon`. Un icono de Lucide nuevo es una línea en `lucide-icons.ts`; importar Lucide entero mete todos sus iconos en el JavaScript. Los 19 propios de G1 son marca reservada, y su archivo de `own/` no se toca: la prueba compara cada dibujo con él. Un icono junto a su texto es decorativo; uno que va solo lleva `labelId`.
- **Estado:** `Status` pone el prefijo y el icono, así que el mensaje no los lleva. Una página lo deja montado y cambia su mensaje, porque sus dos regiones vivas tienen que estar en la página antes que el mensaje (G2 § 0.5). Por eso, en las pruebas, se espera al texto, no al rol `alert`.
- **Botón:** el inactivo lleva `inactive`, que usa `aria-disabled` y deja el foco, y la página muestra el error con `onInactiveClick`. Nunca `disabled`.
- **Al pasar el puntero y al pulsar:** el principal, el secundario y el enlace toman `brand.primary-hover` y `brand.primary-pressed`; el neutro y el serio solo se hunden 1 px (G2 § 0.2). Los controles de formulario (campo, casilla, interruptor y opción) cambian su borde a `control.border-hover` y `control.border-pressed`; al pulsar, todos se hunden 1 px menos el campo, que recibe el foco (D-CONTROLSTATES). El color de pasar el puntero va siempre dentro de `@media (hover: hover)`, y el de pulsar, después.
- **Controles inactivos:** como el botón inactivo, con `aria-disabled` y el foco, nunca `disabled`, y en `text.secondary` sobre `surface.alt` con el borde discontinuo (D-INACTIVE). El campo de texto inactivo es además `readOnly`.
- **Campo de texto:** `TextField` siempre lleva `labelId`, la etiqueta del catálogo que es su nombre accesible, aunque se oculte con `labelHidden`. La pista nunca es el nombre (D-FIELDLABEL). Con `errorId`, el campo dice que no es válido y un `Status` «Error:» lo describe, después de la ayuda. Un límite de caracteres va en `maxLength`, que el navegador no deja pasar, así que no necesita un error (D-FIELDLIMIT). El alias y la contraseña nueva ya traen el suyo, 24 y 4.096 (D-PASSWORDCAP), y un `maxLength` de la pantalla solo puede bajarlo. Con `lowercase`, el campo escribe y devuelve el texto en minúsculas (D-ALIASLOWER); con un método de entrada que compone, al terminar la composición, porque Chromium no envía ningún cambio después. Su texto llega con `value` y `onChange` o, como mucho, con `defaultValue`, nunca de las dos formas: los tipos lo rechazan y, sin tipos, lanza un `CodedError`.
- **Qué pide un campo:** `TextField` lo dice con `kind`, un conjunto cerrado (`text`, `email`, `current-password`, `new-password`, `code` y `alias`) que pone juntos el `type`, el `autocomplete` de la norma HTML y lo que hace el teclado, así que una pantalla nunca escribe esos atributos (G2 § 15, WCAG 1.3.5). Las dos contraseñas llevan dentro el botón «Mostrar la contraseña», con `aria-pressed`, que nunca envía el formulario ni cambia lo escrito (D-PASSWORDEYE).
- **Casilla, interruptor y opción de onboarding:** son `<button>` con el rol de `checkbox`, `switch` o `radio`, nunca campos nativos, así que no envían un formulario. La página guarda su estado y lo devuelve en `checked` o `value`; `onChange` solo dice qué pide cada pulsación. `checked` nunca llega sin `onChange`: los tipos lo rechazan y, sin tipos, la casilla y el interruptor lanzan un `CodedError`. Ninguno empieza marcado ni elegido. El interruptor se nombra por su etiqueta visible, con `aria-labelledby` (D-SWITCHNAME). `OnboardingOptions` es un grupo de radio con un solo alto del tabulador y las flechas, como uno nativo, y su error va en el pie de la pantalla, no en las opciones (17a). Sin opciones, o con una cuyo título deja vacío el catálogo, lanza un `CodedError`.
- **Grupo de radios:** `RadioGroup` es la excepción: radios nativos dentro de un `fieldset` con su `legend`, como pide G2 § 14, para que el navegador dé el alto único del tabulador, las flechas y Espacio. Su ayuda lo describe, y el anillo de foco rodea la fila entera. Sin opciones, o con una que el catálogo deja vacía, lanza un `CodedError`.
- **Etiqueta de alérgeno:** `AllergenTag` dice «Contiene: {lista}», con los alérgenos del anexo II que da la página y unidos con `Intl.ListFormat`, «Sin alérgenos…» con la misma forma neutra, nunca con un visto verde, o el picante, con su nivel (D-SPICE). El texto dice lo que es: la banda de patrón y el icono son `aria-hidden`. El patrón es el dibujo del tablero en `allergen.border`, y sus medidas no son tokens, como las de un icono.
- **Barra de pestañas:** `TabBar` es la navegación «Principal», con un enlace por pestaña y `aria-current="page"` en la abierta, nunca un `tablist`. La página le da la pestaña abierta y adónde va cada una, todas con destino: sin él, lanza un `CodedError`. En el modo compacto de G2 § 12, que marca `data-text-scale="compact"` en la raíz, las etiquetas se ocultan a la vista y siguen siendo el nombre (D-TABCOMPACT).
- **Diálogo y hoja:** `Dialog` y `Sheet` son el `<dialog>` del navegador, abierto con `showModal()`, que deja inerte la página y dibuja el velo; nunca un `div` con una trampa de foco propia. La página decide si están abiertos con `open`; Escape, «Cerrar», el velo de la hoja y su arrastre solo se lo piden. El foco vuelve a lo que los abrió (`shared/ui/modal/use-modal.ts`); al abrir, en el diálogo empieza en la opción que no cambia nada o, si el contenido se desplaza, en el título, y en la hoja siempre en el título (D-SHEETFOCUS). El diálogo es `alertdialog`, el velo no lo cierra, y sus dos opciones se apilan con `stacked` y en el modo compacto (D-DIALOGSTACK). La hoja solo se arrastra desde el asa o la cabecera (D-SHEETSWIPE y D-SWIPEVELOCITY). Los botones de icono de la cabecera, como «Cerrar», se comportan como el neutro: sin color al pasar el puntero y hundiéndose 1 px al pulsarlos (D-HEADERICONSTATE).
- **Botones de icono de la cabecera:** «Volver», «Cerrar», el cierre de la hoja y «Accesibilidad» son `IconButton`, nunca un `<button>` con estilos propios (D-HEADERICON y D-HEADERICONSTATE). Su nombre es el de su icono, desde el catálogo. Si abre algo que se cierra, como una hoja, la página le devuelve el foco con su `ref`, también en un navegador que no le da el foco al pulsarlo. El que lleva a otra pantalla, como «Perfil» o el «Volver» de Ajustes, que va a la portada, es `IconLink`, su variante de enlace, con las mismas reglas de `icon-button.module.css` y la navegación de wouter (punto abierto de G2 § 15, D-SETTINGSMIN).
- **Aviso breve:** `Toast` es una región viva cortés que la página monta antes de su primer aviso; cada aviso nuevo lleva un `id` nuevo. Dura exactamente `motion.duration.toast-min` y se detiene con el puntero encima (D-TOASTTIME); no tiene nada que reciba el foco. La página lo coloca (D-TOASTPLACE).
- **Un valor de G1 que manda en el guion,** como los 6 s del aviso o la velocidad de la hoja, se lee de la página con `shared/ui/tokens/read-token.ts`, nunca se escribe en el código.
- **Enlace:** `Link` solo lleva a otro sitio (`<a href>`). Lo que hace algo, como «Deshacer», es un botón, aunque G2 lo dibuje como un enlace. Un control que no es `<button>` necesita `box-sizing: border-box` para que sus 44 px incluyan el relleno.
- **Enlace que sale de la app:** con `external`, que lo abre en otra pestaña con `rel="noopener noreferrer"`, pone detrás el icono de enlace externo y dice en su nombre que sale, con `comun.enlace_externo.a11y`. Nunca un `target="_blank"` sin eso.
- **Rutas y pantallas:** un enlace a una ruta de la app navega con wouter, sin recargar la página: `Link` de `shared/ui` o, con otro aspecto, el `Link` de wouter, nunca un `<a href>` suelto. El título de cada pantalla es su único `h1`, `ScreenTitle`, que recibe el foco tras cambiar de pantalla y pone su texto en el título de la pestaña, «{pantalla} · Cocotta»; la portada lleva `home` y se queda con «Cocotta» ([ADR-0012](../../docs/adr/0012-rutas-de-la-web.md)).
- **Pantallas cargadas aparte y rutas con sesión:** toda pantalla menos la portada entra en `app.tsx` con `React.lazy`, dentro de su `Suspense`. Una pantalla con sesión va dentro de `RequireSession`, y una para quien no la tiene, como c1, dentro de `GuestRoute` (`app/route-guard.tsx`): mientras la sesión es `unknown`, ninguna pinta nada. Una cuenta sin el correo verificado solo ve c7: `UnverifiedEmailGate` la lleva a `/verify-email` desde cualquier otra dirección (D-PASSWORD), así que una pantalla que deba verla antes de verificar, como c9 o el alta, necesita su excepción en esa puerta. La vuelta tras iniciar sesión solo acepta una ruta de esta app (`features/sign-in/return-path.ts`). c15 no tiene dirección: `ExpiredSessionGate` la pinta en lugar de las pantallas, nunca en c1, y su título va dentro de `ScreenInPlace`, que le da el foco aunque la dirección no cambie. Lo que una pantalla hace tras una espera, como iniciar sesión o comprobar el correo, no navega ni cambia su estado si la persona ya se fue (`useOnScreen`). Una pantalla de formulario no añade margen a los lados: se lo da `FormPage`, y a las demás, la clase `.screen` de `app.module.css`.
- **Pantallas de formulario:** usan la plantilla `FormPage` de `shared/ui/templates/`, con sus grupos en `FormPageGroup`, y la envuelven en su propio `<form>`, porque enviarlo es cosa de la pantalla y no de la plantilla (D-FORMPAGE, [ADR-0009](../../docs/adr/0009-storybook-iconos-y-componentes.md)).

## Red y caché

- El _service worker_ guarda la estructura de la aplicación y nada de la API. No añadas `runtimeCaching` para la API: sin red, la página debe avisar del fallo, no enseñar una respuesta antigua (ADR-0002). `e2e/tests/service-worker.spec.ts` falla si lo hace.
- Las fuentes `latin-ext` se sirven, pero no entran en el precache (`globIgnores` de `vite.config.ts`): sin red solo se ven los textos del catálogo, en español, y el subconjunto `latin` los cubre. Si algún día se muestra sin red un contenido con otros caracteres, hay que revisarlo.
- Lo que empieza por `VITE_` acaba en el JavaScript público. Nunca lleva un secreto.
- La política de caché está en dos sitios: `public/_headers` para Cloudflare Pages y `docker/web/nginx.conf` para el entorno local. Cambiar uno exige cambiar el otro y `test/hosting/pages-headers.test.ts`.
- **La CSP** está en [ADR-0014](../../docs/adr/0014-politica-de-seguridad-de-contenido.md): la compilación la escribe en una `<meta>` de `index.html`, y sus tres cabeceras fijas siguen la regla de la caché. Un origen nuevo entra en `src/app/content-security-policy.ts`, con su prueba, y nunca con `unsafe-*`; Zod va con `jitless` (`src/app/zod-config.ts`), que `main.tsx` importa antes que nada.

## Sesión (ADR-0011)

- **Firebase solo por `shared/identity`:** solo `identity-loader.ts` lo carga, y solo con `import()`. ESLint rechaza `firebase`, `firebase/*` y `@firebase/*` en cualquier otro archivo, y una importación estática también en el cargador; los tipos sí se pueden importar. Cada fallo del SDK se convierte en un `CodedError` sin causa, porque un `FirebaseError` puede llevar el correo de la persona.
- **La sesión, por `shared/session`:** `main.tsx` crea una sola, con el cargador, y las pantallas la leen con `useSession()` e inician o cierran sesión con `useSessionActions()`, nunca con el SDK. El SDK se carga en el efecto de `SessionProvider`, nunca al pintar.
- **Iniciar sesión no dice qué falló:** cualquier rechazo de las credenciales de Identity Platform, y un usuario sin cuenta en la API, dan el mismo error neutro, sin marcar ningún campo. La contraseña se lee del formulario al enviarlo y va directa al SDK: nunca se guarda en el estado ni se escribe.
- **El token, solo en `Authorization`:** lo pone el _middleware_ del cliente de la API, con `getIdToken()` antes de cada petición y sin forzarlo. Nunca se guarda, ni se escribe en la consola, ni entra en un error o en `reportError`. Un 401 a una petición con sesión marca la sesión `expired`, que es c15. El token nuevo tras verificar el correo lo pide la sesión, con `refreshEmailVerification`, nunca el cliente.
- **Cerrar sesión, con `useSignOut`** (`features/session/`): cierra sesión antes de abrir c1, porque `GuestRoute` manda a la portada a quien sigue dentro. Lo que c1 tiene que decir al llegar, como «has cerrado la sesión», va en el estado del historial (`SIGNED_OUT_STATE`), nunca en la dirección.
- **El código de un enlace del correo** (c9) solo vive en memoria: `EmailLinkRoute` (`features/email-action/`) lo lee de la dirección al llegar y la sustituye por `/auth/action` antes del primer pintado y de pedir la pantalla; nunca entra en el historial, un error, un registro ni `reportError`, y `continueUrl` no se sigue (ADR-0011). Lo que una pantalla rellena al llegar, como el correo que c1 lleva a c8 o el que c4 lleva a c1 cuando crea la cuenta y no puede iniciar sesión (D-SIGNUPAFTER201), va en el estado del historial (`typedEmailState`), y la pantalla lo quita en cuanto lo lee (ADR-0012).
- **El correo de la persona** solo se pinta en c7, desde `email()` de la sesión, aislado entre FSI y PDI. Nunca entra en el estado de la página, en un error, en un registro ni en `reportError`.
- **El texto de un error de la API** sale de su código, leído con `apiErrorCode` de `shared/api`, nunca del cuerpo.
- **El alta (c4)** comprueba las reglas del dominio antes de enviar, como c8 y c9, y lee la contraseña del formulario al enviarlo: va en `POST /accounts` y a `signIn` de la sesión, y nunca entra en el estado, un resultado, un error ni `reportError` (D-SIGNUPPASS). El primer correo de verificación lo pide el alta, nunca c7.

## Errores y Sentry (ADR-0006)

- Sentry solo entra en la web por `shared/observability/sentry.ts`, y `main.tsx` lo carga con `import()` cuando la compilación tiene DSN. No importes `@sentry/*` ni ese archivo en ningún otro sitio: ESLint lo rechaza, porque metería Sentry en el JavaScript de todos. Los tipos sí se pueden importar.
- **El texto de un error no sale nunca hacia Sentry** (D-SENTRY): `scrubEvent` envía el tipo y la pila de cada excepción, y quita su texto, también el de la copia que React enlaza con la pila de componentes.
- **Los errores de nuestro código son `CodedError`,** de `shared/errors/coded-error.ts`, con un código fijo en mayúsculas y guiones bajos, como `API_CONTRACT_MISMATCH`. Ese código es todo su mensaje y lo único del error que llega a Sentry: solo en el error capturado, nunca en su causa. El archivo es idéntico al de la API, y una prueba lo comprueba.
- **El código sale de `CODES`, en `shared/errors/codes.ts`, y nunca se compone con datos:** ni alérgenos, ni dieta, ni alias, ni lo que escribió la persona. Un código nuevo se añade a ese objeto congelado, y el compilador comprueba que su valor es su nombre. El constructor rechaza lo que no tiene forma de código, sin repetirlo, y ESLint rechaza en `new CodedError(...)` todo lo que no sea `CODES.ALGO`: un literal, una variable, una plantilla o un miembro calculado ([ADR-0008](../../docs/adr/0008-puertas-de-la-web.md)).
- Si Sentry falla al arrancar o al recibir un error, la web deja de informar hasta recargar, escribe el fallo en la consola y sigue funcionando (`shared/observability/report-errors.ts`).
- **Un contenedor solo informa de lo que es un fallo de código,** como una respuesta correcta de la API que no cumple su contrato, con el `reportError` que recibe por props. La falta de red, un estado de error o una respuesta que no llega son el estado de la API: la vista los muestra y no se informan.
- Lo que sale está en una lista de lo permitido, en `shared/observability/scrub-event.ts`. Añadir algo exige escribir el motivo en ADR-0006 y una prueba.
- Las pruebas usan el Sentry falso de `test/shared/observability/fake-sentry.ts`, nunca sentry.io.

## Skills de diseño de terceros

Las de [`THIRD-PARTY.md`](../skills/THIRD-PARTY.md) dan criterio: si algo debe animarse, qué propiedad mover, qué revisar. Los valores no salen de ellas.

- Todo valor sale de los tokens de G1 o de G2: color, fuente, tamaño, espacio, duración, curva y texto. Los ejemplos de una skill no se copian con sus valores.
- Si una skill recomienda un valor que los tokens no tienen, se propone el token al PO. Nunca se escribe a mano.
- El movimiento reducido ya está en los tokens de `[data-motion="reduce"]`. Se usan esos tokens, no valores propios dentro de `@media (prefers-reduced-motion)`.
- Si una skill propone una biblioteca, o remite a una skill que no está instalada, no se instala nada: una dependencia nueva necesita un ADR.

## Antipatrones vistos

Se añade un antipatrón cuando el mismo error aparece dos veces en código real.
