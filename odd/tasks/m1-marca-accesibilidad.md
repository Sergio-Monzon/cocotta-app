# M1 · Marca y accesibilidad

**Objetivo:** que la web tenga la marca y la accesibilidad del producto:

- los cuatro temas, la tipografía y los iconos de G1;
- unos 12-15 componentes de G2 en Storybook;
- el perfil de accesibilidad (ACC-1) en el dispositivo;
- las comprobaciones de frontend que impiden salirse de G1 y G2.

**Problema:** M0 dejó la base, pero la web solo tiene la pantalla de estado de la API. No hay componentes, ni Storybook, ni Stylelint, ni regla de textos. Los temas solo siguen al sistema, y Sentry recibe el texto de los errores sin filtrar. Todo lo que se construya de M2 en adelante usará estos componentes y estas puertas.

**Por qué:** es el segundo hito del Plan del TFM (`01-Producto/Plan_TFM.md` de la bóveda, fila M1, 2-3 semanas). El PO lo arranca el 14/11/2026, al cerrar M0 con la versión `v0.1.0`.

## Alcance autorizado

Plan del TFM, fila M1, y «Hueco 6» de `07-Desarrollo/Revision_Skills_y_Calidad.md`:

- **Temas y tokens:** los cuatro temas con todas las pruebas de G1, los tamaños fluidos, y las fuentes con `latin-ext`.
- **Iconos:** Lucide más los propios de G1, con un icono de forma propia por estado.
- **Componentes:** unos 12-15 de G2 en `apps/web/src/shared/ui`, cada uno con:
  - sus textos del catálogo ICU de G2;
  - su historia en Storybook;
  - su prueba;
  - axe en los cuatro temas.
- **La skill `new-component`,** después de 3 componentes reales.
- **Comprobaciones de frontend:**
  - Stylelint (`color-no-hex` y solo tokens) en el pre-commit y la CI;
  - la regla de textos (`formatjs/no-literal-string-in-jsx`);
  - la regla «un átomo no pide datos»;
  - la prueba de contraste de los pares de G2 en la CI;
  - axe con la regla AAA en los dos temas a 7:1.
- **ACC-1:** tema claro u oscuro, contraste, tamaño del texto y movimiento, guardados en el dispositivo. Cada ajuste empieza en «Sistema», una elección explícita manda sobre la preferencia del sistema y todo se aplica antes de pintar (D-ACCTHEME y D-ACCSYSTEM).
- **Lo primero de los avisos abiertos de M0:** el texto de los errores que llega a Sentry. Los demás avisos del grupo M1 entran cuando tocan su zona.

**Fuera de alcance:**

- **La sincronización de ACC-1 con la cuenta:** necesita cuentas (T1-18 depende de AUTH-1), que llegan en M2. El índice de Desarrollo de la bóveda ya la deja fuera de M1. En M1, ACC-1 vive solo en el dispositivo.
- La regresión visual.
- La pantalla «Licencias» (P-13, antes de publicar). Los archivos OFL ya se publican con la web.
- La paleta de reserva.
- Chef IA, pagos y nutrición, que están fuera del TFM.

## Restricciones

- G1 y G2 mandan sobre cualquier skill de diseño. Un valor que falta se propone al PO como token (`.claude/rules/web.md`).
- Una biblioteca nueva necesita un ADR: Storybook, Lucide, Stylelint y el plugin de formatjs.
- Ningún secreto ni dato personal real en el repositorio. Sin atribución de IA en los commits. Conventional Commits.
- **Idioma:**
  - en inglés: código, identificadores, comentarios y commits;
  - en español: ADR, reglas, README y este documento;
  - los textos de la interfaz salen del catálogo ICU de G2.
- Lo heredado de M0 sigue igual: un PR por tramo contra `develop`, como mucho 2 sin fusionar, revisión nativa por tramo, y _gitleaks_ antes de cada push.

## Tareas

Ruta por tarea: las delegadas tocan 2 o más archivos no triviales, así que van con un único redactor.

- [x] T1 — Errores sin datos personales en Sentry: la API y la web dejan de enviar el texto de las excepciones (`value`), con la forma que decida el PO y una enmienda a ADR-0006. También los avisos de M0 sobre la web y Sentry: la promesa rechazada de `startSentry`, las pruebas de `readSentryConfig` en `vite.config.ts` y del cableado de `main.tsx`, y `api-status`, que se traga la causa. Ruta: delegada. Necesita D-SENTRY.
- [x] T2 — Puertas de la web:
  - Stylelint en el pre-commit y la CI;
  - la regla de textos de formatjs;
  - la regla «un átomo no pide datos»;
  - la prueba de contraste de G2 portada desde la bóveda a la CI;
  - axe en los cuatro temas, con AAA a 7:1;
  - el ADR de las bibliotecas nuevas;
  - de T1: una regla de ESLint que solo acepte un literal en `new CodedError(...)`, con su caso en el control negativo; el aviso de Vite sobre importaciones sin extensión con `configLoader: 'native'`; y `shared/errors/` y `shared/observability/` en el árbol de la web de ADR-0004.

  Ruta: delegada.

- [x] T3 — Tokens completos: los tamaños fluidos, los avisos de Style Dictionary activados, las pruebas de G1 que faltan (alias T-1 a T-8, capas, referencias, formato y movimiento) y `latin-ext`. De la revisión de T2: `isHighContrast` en `tools/check-contrast.mjs` debe consultar los temas en lugar de buscar un sufijo, y un color con transparencia debe dar el aviso propio de la herramienta en lugar de una excepción. Ruta: delegada.
- [x] T4 — Storybook y `shared/ui`: Storybook con los cuatro temas, la política de cobertura de los componentes, Lucide y los iconos propios, y los tres primeros componentes. Ruta: delegada. Necesita D-COMP.
- [x] T5 — La skill `new-component`, a partir de esos tres componentes. De la revisión de T4: el servidor estático de `pnpm test:stories` necesita manejar el error de `listen` y el del flujo de lectura, fallar si falta el puerto, probar su defensa contra rutas fuera de la carpeta y mostrar su salida en Playwright; `Icon` y `Status` deben fallar con un error propio ante un nombre o un tono desconocido. Ruta: delegada.
- [x] T6 — Las decisiones del PO sobre G1 y G2 y el resto de componentes de G2, con la skill, en cinco tramos. `Link`, el primero de los nueve componentes, ya se hizo en T5 con la skill. Ruta: delegada. Los cinco tramos están hechos y revisados: el 8 se fusionó como PR #31, el 9 como PR #32 y el 10 como PR #33 (`9bc1b4c`).
  - **Tramo 6:** las ocho decisiones del 15/11/2026 (D-STROKE a D-EXTERNAL), en la bóveda y en el código. De la revisión de T5: probar las ramas `alias` y `eliminada` de `celebrar.comentar.enlace`, dar a la prueba del flujo cortado del servidor estático un resultado determinista, y probar que el script del servidor arranca y sirve un archivo. Hecho y revisado (`review-119dc888b6713ddc`, aprobada sin correcciones).
  - **Tramo 7:** las once decisiones del 17/11/2026 sobre los controles de formulario (D-CHECK a D-SWITCHNAME): todos sus tokens y sus cambios de G1 y G2, también los de la casilla, el interruptor y la opción, y el campo de texto. De la revisión del tramo 6: los estilos calculados en Chromium dentro de `pnpm test:stories`, `stylePage` ante una clase que no existe, la prueba del script del servidor sin un puerto elegido antes y las menciones a `lucide-react` 1.73.0 en ADR-0009. Hecho y revisado (`review-cb4594a75393cded`, aprobada sin correcciones).
  - **Tramo 8:** la casilla, el interruptor y la opción de onboarding, solo los componentes: sus tokens y su texto de G2 ya están, y D-SWITCHCHECK, la respuesta del PO al tramo. Hecho y revisado en tres partes, todas aprobadas sin correcciones. De la revisión del tramo 7, también hecho:
    - probar en Chromium que el campo no admite más caracteres que su límite, al escribir y al pegar;
    - que `TextField` falle si recibe `value` y `defaultValue` a la vez, o `value` sin `onChange`;
    - probar en Chromium que el campo inactivo no cambia al pulsarlo.
  - **Tramo 9:** las diecisiete decisiones del 18/11/2026 (D-NAVKEYS a D-OVERLAYWIDTH): todos sus tokens y sus cambios de G1, G2 y el catálogo, también los de la hoja, el diálogo y el aviso breve; la etiqueta de alérgeno, con su forma de picante, y la barra de pestañas. Hecho y revisado en dos partes, las dos aprobadas sin correcciones. De la revisión del tramo 8, también hecho:
    - que `Checkbox` y `Switch` fallen si reciben `checked` sin `onChange`, como `TextField`, y probar el clic sin `onChange`;
    - que `OnboardingOptions` falle con una lista vacía, y probar los grupos de una sola opción;
    - que una opción sin texto en el catálogo falle en lugar de quedar sin nombre;
    - quitar de `e2e/stories/computed-styles.spec.ts` las comprobaciones con valores escritos a mano que repiten las de los tokens (los tamaños del interruptor y `0.2s`), y comprobar `data-motion` solo donde importa;
    - añadir al anexo B de G2 los 9 pares de contraste del tramo 8 (`CHOICE_PAIRS`).
  - **Tramo 10:** el diálogo, la hoja y el aviso breve, con las cuatro respuestas del PO del 19/11/2026 a las preguntas del tramo 9 (D-TOASTANDROID, D-SWIPEVELOCITY, D-OVERLAYMEASURES y D-TOASTBORDER) y el token nuevo `motion.velocity.dismiss`, y después las respuestas del PO a sus cinco preguntas (D-SHEETFOCUS, D-DIALOGSTACK y D-HEADERICONSTATE, «Cancelar» en 14b y la nota de 14d del tablero). Hecho y revisado en cuatro partes: la 1 quedó sin cerrar por decisión del PO, y las otras tres, aprobadas sin correcciones. De la revisión del tramo 9, también hecho:
    - probar las ramas que faltaban de las defensas de `AllergenTag`: `allergens` ausente, un alérgeno que no es texto y un nivel de picante que no es número;
    - que `TabBar` falle si `hrefs` falta, le falta una pestaña o trae una vacía.
- [x] T7 — ACC-1 en el dispositivo, en tres pasos, hechos y comprobados. Necesitaba D-ACC, que el PO resolvió el 23/11/2026 con seis decisiones, de D-ACCTHEME a D-ACCSTORAGE, y después con D-ACCFLASH. El mismo día aprobó los textos de G2 § 14 y ADR-0010 pasó a _aceptada_.
  - [x] **T7.1 — Las decisiones y el borrador de G2:** las seis decisiones, en este documento, en G1, en sus tokens y en la historia de ACC-1; la lámina de la hoja de ajustes (G2 § 14) y sus 14 claves en el catálogo de G2, con su prueba; [ADR-0010](../../docs/adr/0010-preferencias-de-accesibilidad-en-el-dispositivo.md), en estado _propuesta_; y el cierre de T6. Sin código de la app. Ruta: delegada.
  - [x] **T7.2 — Las preferencias guardadas y el guion previo a pintar:** el guardado en el dispositivo; `public/theme.js` con la elección guardada, el tamaño, `data-text-scale` y `<meta name="theme-color">`; y las e2e que llegan a los cuatro temas por la preferencia guardada, no solo por el sistema. No usa ningún texto. Los textos de T7.1 ya están aprobados. Ruta: delegada. Hecho, con todas sus comprobaciones; la revisión nativa queda para el padre.
  - [x] **T7.3 — La hoja de ajustes y su botón de entrada:** sus 14 claves en `es-ES.json`; la hoja con los cuatro grupos de radios y el límite de D-ACCFLASH para el tema y el contraste; el botón «Accesibilidad» de la cabecera; sus historias y sus pruebas en Chromium; y la e2e del zoom pendiente desde el 14/11/2026 («Tamaños fluidos, decisión del PO»). Ruta: delegada. Hecho, con todas sus comprobaciones; la revisión nativa queda para el padre.

- [x] T8 — Cierre: medidas, avisos abiertos, nota del hito en la bóveda y la versión `v0.2.0`, en cinco pasos, como T11 de M0. Ruta: delegada, un único redactor para T8.1 a T8.4, porque toca dos repositorios y lee más de 4 archivos; T8.5 es del PO. M1 cerrado el 24/11/2026 con la versión `v0.2.0`.
  - [x] **T8.1 — Medidas:** tiempos reales de la CI y de los hooks frente a ADR-0005, minutos de Actions al mes, la compilación de la web frente a T3, los recuentos de pruebas e historias y la cobertura. Lighthouse espera al despliegue de `v0.2.0`. Ruta: delegada. Hecho el 24/11/2026 (progreso de ese día).
  - [x] **T8.2 — Criterios de aceptación:** cada criterio de M1 con su prueba. Cumplen cinco; Sentry, en el código y no aún en la demo; la demo espera a T8.5. Ruta: delegada. Hecho el 24/11/2026.
  - [x] **T8.3 — Avisos abiertos:** los de M1 y los del grupo M1 de M0, comprobados uno a uno, en una sola lista con su destino («Avisos abiertos al cerrar M1»). Ruta: delegada. Hecho el 24/11/2026.
  - [x] **T8.4 — Nota del hito e índices:** `07-Desarrollo/M1/M1_Marca_Accesibilidad.md` en la bóveda, el índice de Desarrollo, `00-Inicio.md`, `08-Pendientes.md`, el índice de ADR del repositorio y el de la bóveda. Ruta: delegada. Hecho el 24/11/2026; el índice de ADR de la bóveda, con las respuestas del PO a las preguntas del cierre (progreso de ese día).
  - [x] **T8.5 — La versión `v0.2.0`:** un PR de `develop` a `main` y el tag anotado `v0.2.0` sobre su commit de fusión, como el #20 y `v0.1.0`. Los dos los decide el PO. Ruta: la del PO. Hecho el 24/11/2026: el #39 y el tag, por Claude con la autorización del PO (progreso de ese día).

## Decisiones del PO

| ID | Qué | Cuándo | Bloquea |
| --- | --- | --- | --- |
| D-SENTRY | **Resuelta (14/11/2026):** el texto de los errores no sale nunca. Se envían el tipo y la pila, y los errores de nuestro código llevan además un código fijo sin datos, como `RECIPE_NOT_FOUND`. Se descartan «solo el tipo» y «texto filtrado», porque un filtro nunca es completo frente a un dato de salud en texto libre | — | — |
| D-COMP | **Resuelta (14/11/2026):** la base de 12:<br>– botón con su variante seria;<br>– campo de texto, casilla e interruptor;<br>– enlace;<br>– estado con icono propio;<br>– hoja o diálogo, y aviso;<br>– icono;<br>– etiqueta de alérgeno;<br>– barra de pestañas;<br>– opción de onboarding.<br>Se descartan añadir tres piezas de recetas (15), que adelantaban M3, y la ola 0-1 sola (9) | — | — |
| D-ACCTHEME | **Resuelta (23/11/2026), de D-ACC:** ACC-1 elige también claro u oscuro, con «Sistema», «Claro» u «Oscuro», como proponía E5 § 1.4. Por eso el guion previo a pintar mantiene también `<meta name="theme-color">` con la superficie del tema que se ve (T7.2). Entra en G1, en sus tokens, en la historia y en G2 § 14 | — | — |
| D-ACCSYSTEM | **Resuelta (23/11/2026), de D-ACC:** cada ajuste tiene «Sistema» por defecto, y una elección explícita manda sobre el sistema. Tema: Sistema, Claro y Oscuro. Contraste: Sistema, Normal y Más contraste (7:1), con los dos niveles de los tokens, sin un tercero. Movimiento: Sistema, Completo y Reducido. «Sistema» es también la manera de volver. Mantiene el criterio de M1 («manda sobre la preferencia del sistema») y sustituye la lectura «o» de G1 (§ 3.2 y § 6) y del README de sus tokens, donde ACC-1 solo podía añadir: se corrigen los dos | — | — |
| D-ACCSIZE | **Resuelta (23/11/2026), de D-ACC:** el tamaño del texto va en pasos de 100, 125, 150, 175 y 200 %. 100 % es el tamaño propio del navegador y hace de «Sistema». Ninguno baja de 100 % (PR-27, 13 px como mínimo). El modo compacto empieza en 150 % (`cook.compact-from-scale`) | — | — |
| D-ACCSHEET | **Resuelta (23/11/2026), de D-ACC:** la hoja de ajustes usa la `Sheet` que ya existe, con un grupo de radios por ajuste: filas de 44 px como mínimo con los tokens del radio, que se comportan como un grupo de radios nativo, dentro de un `fieldset` con su `legend`. Cada elección se aplica al momento, sin «Guardar». Los textos van antes al catálogo de G2, y el PO los aprueba antes de construir | — | — |
| D-ACCENTRY | **Resuelta (23/11/2026), de D-ACC:** la hoja se abre con un botón de icono de 24 px de la cabecera (D-HEADERICON y D-HEADERICONSTATE), arriba a la derecha de la página en la que se esté, con el icono `accessibility` de Lucide y el nombre accesible «Accesibilidad». Pasa a Perfil › Ajustes cuando exista el perfil | — | — |
| D-ACCSTORAGE | **Resuelta (23/11/2026), de D-ACC; el nombre es de este documento:** los ajustes viven en el almacenamiento local del dispositivo, nunca en cookies (PR-36), y la sincronización con la cuenta espera a M2. **Nota legal, pendiente de confirmar por Legal** (G2-N17), como los nombres de los alérgenos: la guía de cookies de la AEPD trata como técnicas, exentas de consentimiento, las preferencias de interfaz que elige la propia persona, aunque no sean de sesión, y el art. 22.2 de la LSSI cubre cualquier almacenamiento en el equipo, así que vale también para el local. Fuentes: la [nota de la AEPD](https://www.aepd.es/es/prensa-y-comunicacion/notas-de-prensa/aepd-actualiza-guia-cookies-para-adaptarla-a-nuevas-directrices-cepd) (11/07/2023) y el [artículo de Cuatrecasas](https://www.cuatrecasas.com/es/spain/tecnologia-medios-digitales/art/cookies-repaso-actualidad-nuevas-obligaciones) (15/01/2024). Las dos confirman la exención de las de personalización que elige la persona, como el idioma; ninguna habla de su duración ni del almacenamiento local, que quedan para Legal | — | — |
| D-ACCFLASH | **Resuelta (23/11/2026), cierra G2-N18 con la propuesta:** el tema y el contraste se aplican como mucho una vez cada `motion.limit.luminance-interval-min` (800 ms). El primer cambio se aplica al momento; si llegan más dentro del intervalo, el último elegido se aplica al acabarlo. El tamaño del texto y el movimiento se aplican siempre al momento, porque no cambian la luminancia. Motivo: en un grupo de radios nativo, una flecha mantenida da la vuelta al grupo y cambia el tema varias veces por segundo (WCAG 2.3.1). Entra en G2 § 14 y en ADR-0010; lo construye la hoja (T7.3) | — | — |
| D-ICON | **Resuelta (14/11/2026):** los 19 iconos propios de G1 entran ya en el repositorio de la app, mientras es privado, y Lucide cubre el resto. Si al publicar no pueden ser públicos, hay que sacarlos de todo el historial de Git (anotado en P-41). Se descartan «solo Lucide» y cargarlos en la compilación desde un paquete privado aparte | — | — |
| D-STROKE | **Resuelta (15/11/2026):** el trazo de 1,75 de los iconos pasa a ser el token de componente `icon.stroke-width` de G1, un número sin unidad. `Icon` lo toma por su clase, y la constante `STROKE_WIDTH` desaparece | — | — |
| D-STATUS | **Resuelta (15/11/2026):** el estado se queda con sus medidas, todas tokens: `body`, `radius.control`, `border-width.control`, relleno `space.stack-md` y hueco `space.stack-sm`. G2 § 0.4 las escribe como las oficiales, en lugar de las del tablero, que no son tokens. El código no cambia | — | — |
| D-PREFIX | **Resuelta (15/11/2026):** las claves de los prefijos del estado y `estado.con_prefijo` entran en el catálogo de G2 con los textos de la web, y dejan de ser provisionales | — | — |
| D-HOVER | **Resuelta (15/11/2026):** el botón secundario toma `brand.primary-hover` al pasar el puntero, dentro de `@media (hover: hover)`, y `brand.primary-pressed` al pulsarlo, en su contorno y su texto. El neutro y el serio no cambian de color: solo se hunden 1 px | — | — |
| D-SECONDARY | **Resuelta (15/11/2026):** fuera de las superficies serias, el secundario oficial es el del tablero de G2, con contorno y texto de marca, como ya hace `Button`. El neutro se queda en las superficies serias. Solo cambia el texto de G2 | — | — |
| D-UNDERLINE | **Resuelta (15/11/2026):** la separación del subrayado del enlace es el token de componente `link.underline-offset` de G1, de 3 px, en lugar de `space.stack-2xs` | — | — |
| D-LINKSTATE | **Resuelta (15/11/2026):** el enlace toma `brand.primary-hover` al pasar el puntero, dentro de `@media (hover: hover)`, y `brand.primary-pressed` al pulsarlo, como el secundario. Ya visitado, no cambia | — | — |
| D-EXTERNAL | **Resuelta (15/11/2026):** el catálogo de G2 y la web ganan la plantilla `comun.enlace_externo.a11y`, «{texto} (se abre fuera de la app)», el ejemplo de G2. `Link` gana una variante que sale de la app, con el icono `external-link` de Lucide, otra pestaña y `rel="noopener noreferrer"` | — | — |
| D-CHECK | **Resuelta (17/11/2026):** el visto de la casilla marcada y del interruptor encendido es `check` de Lucide, dibujado con `Icon` al trazo de D-STROKE (1,75) y a 1 rem. Entran ya en G1 y en `packages/tokens` los tamaños del icono suelto de D-ICONSIZE, `icon.size.xs` a `xl`, de 1 a 3 rem, y G2 § 0.2 deja el «visto de 2 pt». El visto se construye en el tramo 8 | — | — |
| D-SWITCHOFF | **Resuelta (17/11/2026):** el interruptor apagado tiene la pista `surface.alt` con borde interior de 1,5 `border.strong` y el círculo `text.secondary`, sin icono. Sus dos pares de interfaz pasan, a 3,55:1 y 5,83:1 como mínimo | — | — |
| D-CONTROLSIZES | **Resuelta (17/11/2026):** tokens de componente nuevos: `switch.thumb-size` (26 px, a 3 px de la pista), `radio.size` (22), `radio.border-width` (2) y `radio.dot-size` (10), para la opción de onboarding y los radios de las hojas | — | — |
| D-FIELDHEIGHT | **Resuelta (17/11/2026):** el alto del campo sale de su contenido (relleno `space.stack-md`, línea de `body` y borde: 51 px), con `size.touch-min` como mínimo. G2 deja el «campo de 48 pt». Solo se construye el de una línea; el de varias (72 px, 14b) espera a su primera pantalla | — | — |
| D-SPACING14 | **Resuelta (17/11/2026):** los dos 14 px del tablero, el relleno lateral del campo y el hueco entre el punto y el texto de la opción, son `space.stack-md` (12), como en D-STATUS | — | — |
| D-CONTROLSCALE | **Resuelta (17/11/2026):** la casilla pasa a 1,5 rem y los tokens del radio van en rem, también su borde y su punto, así que crecen con el texto, como los dibuja el tablero. El interruptor sigue en px. El borde (2 px) y el radio (6 px) de la casilla siguen en px, como todos los bordes y radios de G1 | — | — |
| D-CONTROLSTATES | **Resuelta (17/11/2026):** el PO elige que el campo, la casilla, el interruptor y la opción tengan pasar el puntero, pulsar e inactivo, en lugar de la recomendación mínima. El borde toma los tokens de D-STATETOKENS; al pulsar, todos se hunden 1 px menos el campo, que recibe el foco; la pista del interruptor encendido toma los colores del botón principal. Inactivos, como el «Botón inactivo enfocable» de G2, también el campo (D-INACTIVE). En el tramo 7 solo se aplica al campo | — | — |
| D-STATETOKENS | **Resuelta (17/11/2026):** dos tokens semánticos nuevos en los cuatro temas, `control.border-hover` y `control.border-pressed`, alias de primitivos neutros (claro: 41 y 27; oscuro: 65 y 77; 7:1 claro: 14 y 7; 7:1 oscuro: 88 y 94). Frente a las tres superficies, el mínimo es 5,09:1, 5,48:1, 13,64:1 y 12,50:1 | — | — |
| D-FIELDERROR | **Resuelta (17/11/2026):** el campo con error se construye ya: texto en `text.primary`, `aria-invalid="true"`, borde `status.error.border` (3,27:1 como mínimo) y un `Status` «Error:» debajo, enlazado con `aria-describedby` junto a la ayuda | — | — |
| D-FIELDLABEL | **Resuelta (17/11/2026):** el campo siempre lleva una etiqueta del catálogo (`labelId`), que puede ocultarse a la vista y sigue siendo su nombre accesible. La pista nunca es el nombre. Las historias usan las claves de 14b | — | — |
| D-SWITCHNAME | **Resuelta (17/11/2026):** el nombre accesible del interruptor es su etiqueta visible, «Racha en riesgo» (`racha.riesgo.ajuste`), y lo describe `racha.riesgo.ajuste.ayuda`. Se corrigen G2 y el tablero, sin clave nueva. El PO aprueba también corregir el generador del tablero (`G2/herramientas/sheets2.mjs`) y la copia de 18a de G3, sin cambiar el trazo de 2,5 del visto | — | — |
| D-INACTIVE | **Resuelta (17/11/2026):** todo control inactivo enfocable usa `text.secondary` (5,83:1), como el «Botón inactivo enfocable» de G2, también el campo de texto. Se corrigen G2 (15e, § 0.2 y el anexo B, que daba el campo de 15e en `text.disabled`, exento) y el campo de 15e del tablero. La prueba de contraste mide ese texto sobre `surface.alt` en los cuatro temas | — | — |
| D-FIELDLIMIT | **Resuelta (17/11/2026):** ningún mensaje de error nuevo. El campo de detalles de 14b lleva `maxLength` 500, así que no se puede pasar del límite ni hace falta un error para eso. La historia del error conserva el mensaje prestado, marcado como ejemplo de la variante. El primer formulario con validación trae sus propios mensajes al catálogo de G2 | — | — |
| D-BORDERS | **Resuelta (17/11/2026):** se aceptan los bordes como los dibuja el navegador, y G1 mantiene 1,5 px. Chromium 159 dibuja un borde de 1,5 px como 1 px con cualquier densidad de pantalla (comprobado a 1×, 2× y 3×) y uno de 2,5 px como 2 px; Firefox y Safari pueden dibujar 1,5 px en pantallas densas. El contraste no depende del ancho, y las pruebas en el navegador siguen sumando lo que se dibuja. Lo dicen G1 § 5, ADR-0009 y este documento | — | — |
| D-SWITCHCHECK | **Resuelta (18/11/2026), la opción recomendada:** el visto del interruptor encendido tiene su token de componente, `switch.check-size`, de 16 px, el valor del tablero, fijo en px como el resto del interruptor, así que cabe siempre en la pista, también con el texto grande. Fuera del interruptor sigue D-CHECK (`icon.size.xs`). Entra en G1 § 5, en los tokens de la bóveda y de `packages/tokens` y en G2 § 0.2 | — | — |
| D-NAVKEYS | **Resuelta (18/11/2026):** el catálogo de G2 y `es-ES.json` ganan `nav.principal` «Principal», `nav.explorar` «Explorar», `nav.buscar` «Buscar», `nav.recetario` «Recetario» y `nav.perfil` «Perfil» | — | — |
| D-ALLERGENKEYS | **Resuelta (18/11/2026):** 14 claves `alergeno.<id>` con los nombres del Reg. (UE) 1169/2011, anexo II: las formas del anexo en minúscula, como el tablero las escribe en «Contiene: …», con la fuente en cada `uso`. La lista se une con `Intl.ListFormat` como conjunción («gluten, huevo y leche»): el PO lo confirma el 18/11/2026 frente a las listas solo con comas del tablero, que no se redibuja. La prueba del catálogo de G2 sigue pasando y comprueba las claves. **La redacción está pendiente de revisión de Legal** | — | — |
| D-OVERLAYCLOSE | **Resuelta (18/11/2026):** Escape hace lo que la opción que no cambia nada («Cancelar» o «Cerrar»), en la hoja y en el diálogo; tocar el velo cierra solo la hoja; la hoja también se cierra arrastrándola hacia abajo, y el botón de cerrar y el velo son sus alternativas de un solo puntero (WCAG 2.5.1). Texto de G2 ya; se construye en el tramo 10 | — | — |
| D-SHEETSWIPE | **Resuelta (18/11/2026):** al soltarla, la hoja se cierra si se arrastró hacia abajo más de un tercio de su alto, o con un gesto rápido hacia abajo; si no, vuelve en `motion.duration.fast`. El arrastre solo empieza en el asa o en la cabecera. Texto de G2 | — | — |
| D-TOASTTIME | **Resuelta (18/11/2026):** el aviso breve dura 6 s exactos (`motion.duration.toast-min`); con el puntero encima se detiene, y al salir vuelve a empezar desde 6 s; sin botón de cerrar; uno nuevo sustituye al que se ve, en la misma región viva. Texto de G2 | — | — |
| D-OVERLAYBORDER | **Resuelta (18/11/2026):** token semántico `color.overlay.border` en los cuatro temas: alias de `surface.raised` en claro y claro a 7:1 (no se ve, como en el tablero), `ref.color.neutral.48` en oscuro y `.62` en oscuro a 7:1; y el token de componente `overlay.border-width`, 1,5 px. Sus pares, frente al velo compuesto sobre `surface.default` y frente a `surface.raised`: 3,65 y 3,02 en oscuro, 6,52 y 5,84 en oscuro a 7:1 | — | — |
| D-SHEETTALL | **Resuelta (18/11/2026):** con `e` ≥ 1,5, la hoja sigue la regla del diálogo: llega como mucho a 12 px (`stack-md`) de arriba, su contenido se desplaza, sus botones van al final y el foco inicial va al título. Texto de G2 | — | — |
| D-TABCOMPACT | **Resuelta (18/11/2026):** en el modo compacto de G2 (`e` ≥ 1,5), las etiquetas de las pestañas se ocultan a la vista y siguen siendo su nombre accesible; quedan los iconos de 24 px y la barra indicadora | — | — |
| D-CARDALLERGEN | **Resuelta (18/11/2026):** la línea de alérgenos de la tarjeta de receta espera a M3. Solo se construye la etiqueta suelta | — | — |
| D-OVERLAYMOTION | **Resuelta (18/11/2026):** la hoja sube desde abajo, con `duration.slow` al entrar y `base` al salir; el diálogo y el aviso breve se funden y suben `distance.screen-enter`, con `base` al entrar y `fast` al salir; todo con `easing.standard`. Con movimiento reducido, un fundido de 150 ms o nada, como dan los tokens. Texto de G2 | — | — |
| D-SAFEAREA | **Resuelta (18/11/2026):** debajo de la hoja, `stack-lg` más `env(safe-area-inset-bottom)`; debajo de la barra de pestañas, `stack-xs` más `env(safe-area-inset-bottom)` | — | — |
| D-TABSTATE | **Resuelta (18/11/2026):** el icono de la pestaña abierta mantiene el trazo de 1,75, sin relleno. Pasar el puntero y pulsar no cambian el color, como en el botón neutro; al pulsar, se hunde 1 px. Toda pestaña tiene el anillo de foco. La abierta se distingue por la barra indicadora (`tabbar.indicator-*`), el peso 800 y `aria-current="page"` | — | — |
| D-SPICE | **Resuelta (18/11/2026):** la etiqueta gana la forma del picante, con tres niveles: los iconos propios `calor-1` a `calor-3`, el texto `picante.nivel` y los patrones `.alg spice` del tablero | — | — |
| D-TOASTPLACE | **Resuelta (18/11/2026):** la página coloca el aviso breve a `stack-lg` por encima de lo que haya abajo, la barra de pestañas o la zona segura, sin token propio. Texto de G2 | — | — |
| D-HEADERICON | **Resuelta (18/11/2026):** los botones de icono de la cabecera («Volver», «Cerrar» y el cierre de la hoja) usan `icon.size.md` (24). Cierra D-ICONSIZE. Entra en G2 | — | — |
| D-SMALLMEASURES | **Resuelta (18/11/2026):** con tokens que existen: el hueco entre los botones de la hoja y del diálogo y dentro del aviso, de 10, es `stack-sm`; el relleno del diálogo, de 22 y 20, `stack-lg`; el hueco de la etiqueta de alérgeno, de 7, `stack-sm`, y su relleno del final, de 10, `stack-md`; el hueco entre el icono y la etiqueta de una pestaña, de 3, `stack-2xs`. Tokens nuevos: `sheet.handle-width` (40) y `sheet.handle-height` (5), con el radio `radius.chip`, y `border-width.hairline` (1 px). La barra indicadora usa `radius.chip`. El patrón de la banda de alérgeno es un dibujo en `allergen.border`, decorativo y `aria-hidden` | — | — |
| D-OVERLAYWIDTH | **Resuelta (18/11/2026):** el token `overlay.max-width`, 30 rem, compartido por la hoja, el diálogo y el aviso breve, centrados en las pantallas anchas. La barra de pestañas sigue a todo el ancho | — | — |
| D-TOASTANDROID | **Resuelta (19/11/2026):** el aviso breve dura 6 s exactos en todas las plataformas, con la pausa del puntero. Una PWA no puede leer «Tiempo para actuar» de Android (`getRecommendedTimeoutMillis`); si algún día hay una app nativa de Android, respetará ese ajuste del sistema. Se corrige la línea de Android de G2. La región viva ya anuncia el texto | — | — |
| D-SWIPEVELOCITY | **Resuelta (19/11/2026):** un token nuevo de G1, `motion.velocity.dismiss`, de 0,5 px/ms (500 px/s), cerca de lo que usan las hojas nativas. Al soltarla, la hoja se cierra si se arrastró hacia abajo más de un tercio de su alto, o con un gesto rápido hacia abajo a esa velocidad o más. Entra en `packages/tokens`, con su prueba, en G1 y en sus tokens, y el gesto se prueba en Chromium con un arrastre simulado | — | — |
| D-OVERLAYMEASURES | **Resuelta (19/11/2026):** solo tokens que ya existen. Del aviso breve: relleno `stack-md` (el 14 del tablero pasa a 12), texto `body-sm` con `font-weight.semibold` (el «`body-sm` 600» de G2, 14/20 a 600) e icono de `1em` (D-ICONSIZE), en lugar del 18 del tablero. De la hoja: relleno `stack-sm` arriba y `gutter` a los lados, y el asa con `stack-2xs` debajo. De la hoja y del diálogo: `stack-md` entre sus partes. Del diálogo: `gutter` a los lados. G2 los escribe donde da los valores del tablero | — | — |
| D-SHEETFOCUS | **Resuelta (19/11/2026), respuesta del tramo 10:** la hoja abre siempre con el foco en su título (`tabindex="-1"`, con el anillo de G1), con cualquier tamaño de texto, como dicen 14b y el tablero. La regla «primero la opción que no cambia nada, y el título si se desplaza» es solo del diálogo. Al cerrar, el foco vuelve a lo que la abrió. Se aclara en G2 § 0.2 y en D-SHEETTALL | — | — |
| D-DIALOGSTACK | **Resuelta (19/11/2026), respuesta del tramo 10:** los dos botones del diálogo van uno al lado del otro, como 14c y 16f, y se apilan a todo el ancho y del mismo ancho con la opción `stacked`, para 15d, y siempre en el modo compacto (`e` ≥ 1,5), para que un texto largo no se parta dentro de medio botón. Apilados, en el orden y con el hueco de 15d: arriba la opción que no cambia nada, a `space.stack-sm`. Entra en G2 | — | — |
| D-HEADERICONSTATE | **Resuelta (19/11/2026), respuesta del tramo 10:** los botones de icono de la cabecera (el cierre de la hoja, y después «Volver» y «Cerrar») se comportan como el botón neutro: no cambian de color al pasar el puntero, y al pulsarlos se hunden 1 px, como D-HOVER y D-TABSTATE. Entra en G2, junto a D-HEADERICON | — | — |
| D-TOASTBORDER | **Resuelta (19/11/2026):** el aviso breve no lleva borde. Su relleno, `action.serious-bg` (`text.primary`), está a 12,64:1 como mínimo de las superficies en todos los temas (claro 13,07, oscuro 12,64, claro a 7:1 15,94 y oscuro a 7:1 16,31). `color.overlay.border` es solo de la hoja y del diálogo. Entra en G2 | — | — |
| D-ADRACCEPT | **Resuelta (24/11/2026), respuesta del cierre (T8):** ADR-0008 y ADR-0009 pasan a _aceptada_, con fecha 2026-11-24, en cada ADR, en el índice del repositorio y en el de la bóveda, que gana también ADR-0010 | — | — |
| D-DEMO | **Resuelta (24/11/2026), respuesta del cierre (T8):** la demo de M1 enseña los componentes con Storybook en local (`pnpm storybook`) y ACC-1 en la web desplegada. Storybook no se publica por ahora; publicarlo queda como aviso abierto, más adelante y del PO. El criterio «La demo» se reescribe así, y sigue sin cumplirse hasta que T8.5 despliegue `v0.2.0` | — | — |
| D-SNYKAPP | **Resuelta (24/11/2026), respuesta del cierre (T8):** el check de la aplicación de Snyk en los PR (`security/snyk`) se queda como está: falla por el límite de pruebas privadas del plan gratuito y no bloquea. Las dependencias de producción las cubre el trabajo `Dependency vulnerabilities` de la CI, como dice ADR-0005 junto a los tiempos medidos. P-44 sigue abierto en la bóveda, con esta decisión | — | — |

Decisiones por defecto, que el PO puede cambiar:

- **Cobertura de los componentes:** las pruebas con Testing Library cuentan para la cobertura. Las historias de Storybook sirven para documentar y para axe, pero no cuentan.
- **El catálogo de G2:** se importa por componente, a la vez que cada uno, no entero.
- **Las 7 claves provisionales de M0:** las tres de los prefijos del estado ya están en G2, con el mismo texto, y dejan de serlo (D-PREFIX). Las otras cuatro, `app.name` y las tres de `api.estado.*`, siguen hasta que el catálogo de G2 las sustituya.

## Criterios de aceptación

- **Temas:** la web usa los cuatro temas, la tipografía y los iconos de G1. axe pasa en los cuatro temas, con la regla AAA en los dos a 7:1.
- **Componentes:** 12-15 componentes de G2 están en Storybook. Cada uno tiene sus textos del catálogo, su prueba y axe en los cuatro temas.
- **La skill:** `new-component` existe y se usó al menos en un componente.
- **Puertas:** Stylelint y la regla de textos bloquean en el pre-commit y en la CI, y la CI comprueba el contraste de los pares de G2.
- **ACC-1:** el tema, el contraste, el tamaño y el movimiento se guardan en el dispositivo, mandan sobre el sistema salvo con «Sistema» y se aplican sin parpadeo al cargar.
- **Sentry:** no recibe el texto de ningún error.
- **La demo:** en la versión `v0.2.0`, la web desplegada muestra los temas y ACC-1, y los componentes se enseñan con Storybook en local (`pnpm storybook`). Así lo decide el PO el 24/11/2026 (D-DEMO); antes decía «muestra todo lo anterior».

## Comprobaciones

- **Por tarea:** lint, tipos y pruebas de lo tocado, con el resultado observado.
- **Política de pruebas:** primero en rojo cuando haya un ejecutor y un resultado esperado claro. La configuración sin comportamiento se comprueba ejecutándola, y se explica la excepción.
- **Revisión nativa:** `gentle-ai review assess` tras cada commit de unidad de trabajo, con el nivel y el resultado anotados en el progreso.

## Entrega

- **Previsión:** unas 4.000-6.000 líneas escritas a mano, sin lockfile ni código generado, casi la mitad de ellas pruebas e historias. Supera con creces las 400 por PR.
- **Estrategia:** `ask-on-risk`, con tramos independientes contra `develop`, como en M0. El PR de la versión va de `develop` a `main`, con el tag `v0.2.0`.
- **Tramos:** se anotan aquí según se cierren, con los commits de cada PR.
  - Tramo 1, rama `feat/m1-error-reporting` (T1): `c84405f` (API), `a694dc4` (web), `e4e9759` (web, `api-status` y cableado) y `38d421f` (la enmienda de ADR-0006, que incluye este progreso), más los commits que anotan los pendientes y la revisión. PR #22, fusionado en `develop` como `7de208a`.
  - Tramo 2, rama `feat/m1-web-gates` (T2): `db05959` (Stylelint), `6054678` (reglas de ESLint), `fe57dc5` (contraste de G2), `e52b804` (Vite y pruebas de T1), `72d898e` (ADR-0008, que incluye este progreso), `373fd73` (el README de los tokens y las reglas de la API) y `b4fa615` (la corrección de la revisión), más el commit que anota la revisión. PR #23, fusionado en `develop` como `269ab2e`.
  - Tramo 3, rama `feat/m1-tokens` (T3), apilada sobre la del tramo 2: `045d58e` (la herramienta de contraste), `beb920e` (tamaños fluidos y avisos de Style Dictionary), `d56aadc` (pruebas de G1) y `09cf645` (`latin-ext`, que incluye este progreso), más `4f2590c` (D-COMP, D-ICON y ADR-0002). Después, `20b5727` (colores de sombra en hexadecimal) y `bdea0e8` (el formato `cocotta/css/block`, que incluye su progreso), más el commit que anota la revisión. PR #24, que GitHub cambió solo a `develop` al fusionarse el #23, y fusionado como `966b756`.
  - Tramo 4, rama `feat/m1-storybook` (T4): `213d42c` (códigos de `CodedError`), `e835817` (Storybook), `3598451` (`Icon`), `dc59f74` (`Button` y `Status`), `514e766` (axe en cada historia) y el commit de ADR-0009, que incluye este progreso. Después, `64954f9` (reglas de la API, `TRADEMARKS.md` y `.dockerignore`), `f92450f` (el alias `TriangleAlert`, de la revisión) y `2fedf72` (la corrección de la revisión), más el commit que anota la revisión. PR #25, fusionado en `develop` como `a907b0b`.
  - Tramo 5, rama `feat/m1-new-component` (T5), apilada sobre la del tramo 4: `c27032f` (errores de `Icon` y `Status`), `3e3d7da` (el servidor estático), `a92da88` (la skill), `ac762bd` (`Link`) y el commit que incluye este progreso. Después, `e781d81` (D-ICONSIZE), más el commit que anota la revisión. PR #26, fusionado en `develop` como `3d9fb3f`.
  - Tramo 6, rama `feat/m1-po-decisions` (T6, las decisiones del PO del 15/11/2026), desde `develop` en `3d9fb3f`: `27adbc6` (los dos tokens), `3c552c2` (trazo y subrayado desde los tokens), `cfd8136` (pasar el puntero y pulsar), `f09702a` (el enlace que sale de la app), `4b0abf0` (los avisos de la revisión de T5), `436f509` (ADR-0009) y el commit que incluye este progreso. Después, `05efd4f` (los recuentos de `packages/tokens/README.md`) y el commit que anota la revisión. En la bóveda, `9b301ed` (G1), `7dd8c92` (G2 y su catálogo) y `fa9a662` (la copia del catálogo que lee su prueba, y la prueba de las claves nuevas). PR #29, fusionado en `develop` como `5dbe25e`.
  - Tramo 7, rama `feat/m1-form-controls` (T6, las decisiones del PO del 17/11/2026), desde `develop` en `5dbe25e`: `fa36678` (los tokens), `bd3939f` (los pares de contraste), `bb681a6` (`stylePage`), `004f0e1` (el puerto del servidor estático), `2fbcf47` (el campo de texto), `6245b48` (los estilos calculados en Chromium) y `dfb1183` (la documentación, con este progreso). Después, con las respuestas del PO: `cb1babc` (el texto inactivo en la prueba de contraste), `c5acd53` (el campo inactivo en `text.secondary`), `764b662` (`maxLength`) y el commit que incluye su progreso. En la bóveda, `05e3973` (G1 y sus tokens), `2f8cabb` (G2) y `3a1d1ec` (el nombre del interruptor en el tablero y su prueba); después, `de8551f` (el inactivo de 15e), `5ee23ea` (el generador del tablero y la copia de G3) y `2ce514f` (los bordes en G1), y `3b05cc2` (el campo de 15e en el generador del tablero, `sheets1.mjs`). Después, el commit que anota la revisión (`b0ccdac`). PR #30 contra `develop`, abierto.
  - Tramo 8, rama `feat/m1-choice-controls` (T6, la casilla, el interruptor y la opción de onboarding), apilada sobre la del tramo 7 en `b0ccdac`: `6fa297b` (el texto del campo, de una sola forma), `f60038b` (el límite y el campo inactivo en Chromium), `41ac286` (los pares de contraste), `e5869d9` (`Checkbox`), `bbee4d9` (`Switch`), `01e9428` (`OnboardingOptions`), `87014da` (el borde de la casilla inactiva) y `64fe63d` (la documentación). Después, con la respuesta del PO: `c97f798` (`switch.check-size`), `ed57d58` (el visto del interruptor a ese tamaño) y el commit de la documentación, que incluye su progreso. En la bóveda, `4cda155` (el token, en G1 y sus tokens) y `2a51d1e` (G2). Después, el commit que anota la revisión. El tramo 7 (PR #30) se fusionó como `7fb35c9`, así que el PR del tramo 8 va contra `develop`: es el PR #31, fusionado en `develop` como `6226fcc`.
  - Tramo 9, rama `feat/m1-tags-tabs` (T6, las decisiones del PO del 18/11/2026, la etiqueta de alérgeno y la barra de pestañas), apilada sobre la del tramo 8 en `2fd738b`: `a4468f3` (el estado de la casilla y del interruptor, y la pregunta sin respuesta), `e48f7fe` (los estilos calculados del interruptor, solo desde sus tokens), `254aaa4` (los tokens), `c14e028` (el borde de las hojas frente al velo), `c297cb8` (`AllergenTag`), `e287860` (`TabBar`) y el commit de la documentación, que incluye este progreso. En la bóveda, `8db7f1d` (G1 y sus tokens), `c927035` (G2) y `33f84ef` (el catálogo de G2, su copia y su prueba), y después `c66f8e3` (la conjunción de las listas, en G2). Después, `b402cc6` (la conjunción, en el documento y en ADR-0009) y `119e033`, que anota la revisión. Es el PR #32, fusionado en `develop` como `4ad8f48`.
  - Tramo 10, rama `feat/m1-overlays` (T6, las respuestas del PO del 19/11/2026, el diálogo, la hoja y el aviso breve), apilada sobre la del tramo 9 en `119e033`: `9e2c48b` (`motion.velocity.dismiss` y las cuatro respuestas), `571dd80` (los avisos de la revisión del tramo 9), `40a1b28` (el diálogo), `63997ef` (la hoja), `7e84a34` (el aviso breve), `21a9e41` (la rama que faltaba en la cobertura de la hoja) y `c986a8b` (la documentación). Después, con las respuestas del PO: `a50141b` (las decisiones), `07543e2` (el foco de la hoja), `0dd20c3` (las opciones apiladas del diálogo), `597e3c2` («Cerrar» al pulsarlo), `f291e6c` («Cancelar» en 14b) y el commit de la documentación, que incluye su progreso. En la bóveda, `1462af6` (G1 y sus tokens) y `6f2449b` (G2 y su catálogo), ya publicados en `origin/main`, y después `e1dbc9b` (G2) y `9f02582` (la nota de 14d del tablero). Es el PR #33, fusionado en `develop` como `9bc1b4c`, que cierra T6; la bóveda está publicada en `origin/main` hasta `9f02582`.
  - Tramo 11, rama `feat/m1-acc1` (T7.1, las decisiones D-ACC y el borrador de G2), desde `develop` en `9bc1b4c`: `82c3f12` (ADR-0010) y `8bbebbd` (este documento). En la bóveda, `4ae41aa` (G1 y sus tokens), `88d042f` (la historia de ACC-1), `cc7dd41` (G2 y su catálogo) y `3d96357` (la prueba del catálogo), sin publicar. Después, T7.2: `2bf247d` (las respuestas del PO y ADR-0010 aceptada), `39d2b6d` (el guion, sus tipos y sus pruebas), `1f6bf05` (las e2e) y `670e99a` (su progreso). En la bóveda, `5b46276` (las respuestas del PO en G2) y `ae304ab` (las elecciones de la construcción, en los tokens y en G2), sin publicar. Después, T7.3: `7663b58` (la revisión de T7.2), `1947aad` (`RadioGroup` y los textos), `710870d` (`IconButton` y la hoja), `bb6b9e8` (la hoja de ajustes y D-ACCFLASH), `ddbdb7f` (las duraciones del CSS minificado), `be40deb` (el botón «Accesibilidad» y sus e2e), `af074c3` (la e2e del zoom) y el commit que incluye su progreso. En la bóveda, `0ffffce` (el catálogo aprobado) y `04fb867` (lo que fija la construcción, en G2), ya publicados en `origin/main`. Es el PR #35, fusionado en `develop` como `2a9c4c1`, que cierra T7.
  - Fuera de los tramos, con la CI de `develop`: el PR #34 de Dependabot (14 subidas menores), fusionado como `01e4452`; el #37, rama `fix/develop-ci` (`db99a62`, la regla de ESLint apagada para la API, y `f88ce5e`, el _override_ de `@fastify/middie`), fusionado como `972ddac`; y el #36, rama `fix/api-glob-advisories` (`cb4112f`, el _override_ de `glob` bajo `node-pg-migrate`), fusionado como `8d44b2c`.
  - Tramo 12, rama `docs/m1-close` (T8.1 a T8.4), desde `develop` en `2a9c4c1`: este documento, con `3da3324` (las medidas y los criterios), `f0804bb` (los avisos abiertos) y `a186829` (la nota del hito y el siguiente paso). Después, con las respuestas del PO: `4f849dd` (ADR-0005, ADR-0008, ADR-0009 y su índice) y el commit que las anota aquí. En la bóveda, `7174db1` (la nota del hito y el índice de Desarrollo), `6f69f56` (`00-Inicio.md` y `08-Pendientes.md`) y `85ec953` (las respuestas del PO, en el índice de ADR, la nota del hito y P-44), sin publicar.
  - **Versión `v0.2.0`,** de `develop` a `main` (T8.5): PR #39, abierto por Claude y fusionado por Claude con la autorización del PO cuando la CI estuvo en verde, salvo el check de la aplicación de Snyk (`4f7e200`). El tag anotado `v0.2.0` está sobre ese commit, creado y subido por Claude después de un despliegue en verde. Después, la rama `docs/m1-release`, con el commit que anota aquí la versión.

## Progreso

- 2026-11-14 · **Documento creado.** Se basa en un mapa delegado de la bóveda y del código, porque abarca más de 4 archivos:
  - el Plan del TFM (fila M1 y § 2);
  - `Revision_Skills_y_Calidad.md` («Hueco 6» y la skill);
  - G1, G2 y su catálogo ICU (246 mensajes);
  - la historia de ACC-1 y las tareas T0-19 y T1-18 del backlog;
  - los avisos abiertos de M0;
  - el código de la web, los tokens, las e2e y Sentry.

  **Hallazgos:**
  - **La sincronización de ACC-1:** la fila M1 del Plan la incluye, pero necesita cuentas, que son de M2. El índice de Desarrollo ya la dejaba fuera.
  - **ADR-0006 permite el texto de los errores:** quitarlo exige enmendarlo.
  - **Falta lo prometido para M1:** Storybook, Stylelint y los plugins de lint de React y formatjs no existen todavía.
  - **El catálogo de G2** vive solo en la bóveda, y con otra forma que el de la web.
  - **Los componentes de M1:** ninguna nota los nombra.

- 2026-11-14 · **T1, tramo 1, con un redactor delegado.** Ruta: delegada, porque toca más de 2 archivos no triviales en la API y en la web.

  **D-SENTRY aplicada en las dos apps:**
  - El texto de los errores no sale hacia Sentry. Salen el tipo y la pila.
  - Los errores de nuestro código son `CodedError`, de `shared/errors/coded-error.ts`, con un código fijo en mayúsculas y guiones bajos que comprueba el constructor. El archivo es idéntico en la API y en la web, y una prueba lo compara.
  - `scrubEvent` envía ese código en `value`, y solo para el error capturado, nunca para una causa enlazada.
  - Enmienda de ADR-0006. También se cambiaron las reglas de `.claude/rules/` y `CLAUDE.md`.

  **Avisos de M0 cerrados:**
  - `startErrorReporting` ya no deja promesas rechazadas: si Sentry falla, la web deja de informar y sigue funcionando.
  - `buildDefines` (`src/app/build-defines.ts`) saca de `vite.config.ts` la guarda de `VITE_API_BASE_URL` y la llamada a `readSentryConfig`, con pruebas. No va en `apps/web/build/`, porque `.gitignore` y `.prettierignore` ignoran `build/`.
  - `rootOptions` (`src/app/root-options.ts`) saca de `main.tsx` el cableado de los tres avisos de error de React, probado con una raíz de React real.
  - El motivo para excluir `main.tsx` de la cobertura se reescribió en `vitest.config.ts` y en ADR-0005.
  - `api-status` informa solo de una respuesta correcta fuera del contrato, también si no es JSON, con `API_CONTRACT_MISMATCH` y su causa. Nunca informa de un fallo de red, de un estado de error ni de una respuesta que no llega.

  **Rojo y verde:**
  - `CodedError`: la suite falla sin el módulo; luego, 21 pruebas en la API y 22 en la web en verde.
  - API, observabilidad: 10 de 48 en rojo; luego, el proyecto `api` entero en verde, 115 de 115.
  - Web, texto y Sentry: 11 de 46 en rojo; luego, el proyecto `web` en verde, 91 de 91.
  - Web, `api-status` y cableado: 14 de 95 en rojo, más dos suites sin su módulo; luego, 110 de 110.

  **Comprobaciones observadas:**
  - `format:check`, `lint`, `lint:control`, `typecheck` y `check:no-coverage-ignore`.
  - `pnpm test`, con 33 archivos y 537 pruebas, y `pnpm test:integration`, con 4 y 20.
  - Cobertura: 99,39 % de sentencias, 95,11 % de ramas, 100 % de funciones y 99,66 % de líneas.
  - `build:api`.
  - `build:web` sin DSN, que no contiene Sentry. Con un DSN falso, Sentry va en un trozo aparte de 93,71 kB y `CodedError` está una sola vez, compartido con ese trozo. Con un DSN sin el entorno, la compilación falla.
  - `openapi:check` y `client:check`.

  **Pendiente:**
  - `pnpm test:e2e` no ejecutó ninguna prueba: en esta máquina falta el Chromium 1254 que pide Playwright 1.65.0. Compose sí construyó las imágenes, y la API quedó sana. Por eso T1 sigue sin marcar.
  - La revisión nativa no se ejecutó, porque el encargo del redactor la excluye.

  **Tamaño:** unas 1.400 líneas escritas a mano, más de la mitad pruebas. Supera la guía de 400 porque junta D-SENTRY en dos apps y tres avisos de M0, cada uno con sus pruebas.

- 2026-11-14 · **La regla 21 de la bóveda,** reescrita con D-SENTRY: el texto de un error no sale nunca; solo su tipo, su pila y, en los errores propios, un código fijo sin datos. Commit `0fb546f` en la bóveda.
- 2026-11-14 · **Revisión nativa del tramo 1:** riesgo medio, por `.claude/rules/api.md`, con 1.541 líneas, así que había que revisarlo por tamaño. Consentida por el PO, aprobada sin correcciones con la lente de fiabilidad (`review-3d3d7c4f4f152b9a`, autoridad consumida). Cubre desde `fa98d53` hasta `2e20712`. Dos avisos:
  - **Refutado:** que una respuesta de error con JSON roto se informe como error de contrato. `openapi-fetch` 0.17.0 solo convierte en JSON el cuerpo de una respuesta correcta sin protegerlo. El de una de error lo intenta dentro de un `try/catch` (`dist/index.mjs`, líneas 196-200), así que ahí nunca lanza `SyntaxError`, y el resultado es `API_ERROR_STATUS`, que no se informa. **Para T2:** una prueba que fije ese comportamiento, por si la biblioteca cambia.
  - **Para T2:** ninguna prueba acepta un código de exactamente 64 caracteres, el límite de `CodedError`; solo hay una que rechaza el de 65.

- 2026-11-14 · **T1 cumplida:** las e2e pasan en la CI del PR #22 (`End-to-end`, 3 min 6 s, con Chromium instalado por la propia CI), junto a `Quality gates` y Snyk. El PO autoriza descargar en su equipo el Chromium 1254 de Playwright 1.65 (Chrome for Testing 158, desde `cdn.playwright.dev`), que sustituye al 1248. Las e2e en local quedan para T2, cuando Docker Desktop vuelva a estar en marcha.

- 2026-11-14 · **T2, tramo 2, con un redactor delegado.** Ruta: delegada, porque toca más de 2 archivos no triviales en la web, la API, `tools/` y la CI. Las decisiones y sus motivos están en [ADR-0008](../../docs/adr/0008-puertas-de-la-web.md), en estado _propuesta_.

  **Puertas nuevas,** todas en el pre-commit y en la CI, salvo el contraste, que va en `pnpm test`, y axe, en las e2e:
  - Stylelint 18.0.0, sin preset: ningún color escrito a mano, y solo tokens en las propiedades de color, fuente, duración y curva. Se ejecuta con `pnpm lint:css`.
  - `formatjs/no-literal-string-in-jsx`, de `eslint-plugin-formatjs` 8.1.4. La vista de `api-status` une el prefijo y el mensaje con la clave `estado.con_prefijo`, en lugar de un espacio literal.
  - «Un átomo no pide datos» en `shared/ui`, con reglas que ya trae ESLint.
  - Solo un literal en `new CodedError(...)`, en la API y en la web. `fetchApiStatus` escribe ahora `'API_CONTRACT_MISMATCH'`.
  - La prueba de contraste de G2, portada desde el commit `11b9217` de la bóveda a `tools/check-contrast.mjs` y `tools/contrast/contrast.mjs`, con sus 22 pares y su control negativo, y leyendo `packages/tokens`. `pnpm check:contrast` imprime el informe.
  - axe con AAA a 7:1 ya estaba desde M0 (T6), con la comprobación de que la regla se ejecutó. No cambia.

  **Avisos de T1 cerrados:**
  - una prueba fija cómo lee `openapi-fetch` un cuerpo de error con JSON roto;
  - otra acepta un código de 64 caracteres, en las dos apps;
  - el aviso de Vite, con las importaciones en `.ts` y `allowImportingTsExtensions`;
  - `shared/errors/` y `shared/observability/` en el árbol de ADR-0004.

  **Rojo y verde:**
  - Stylelint: sin sus reglas, el control negativo no detecta ninguna de las 11 líneas marcadas; con ellas, las 11 y ninguna más. `pnpm lint:css` encontró 2 fallos reales, los nombres de `@font-face`, que se apagan con su motivo.
  - ESLint: sin las reglas, el control no detecta 28 de las 29 líneas nuevas. La que sí detecta es la importación de Sentry desde un átomo, que ya cubría la regla de toda la web. Con ellas, todas. `pnpm lint` encontró 3 fallos reales: el espacio literal de la vista y los dos códigos escritos con una constante.
  - Contraste: la suite falla sin el módulo; luego, 11 de 11. Las 92 líneas de contraste son idénticas byte a byte a las de la herramienta de la bóveda, y pasan los 88 pares.
  - Pruebas de T1: fijan un comportamiento que ya existe, así que pasan a la primera. Con el límite cambiado de `<=` a `<`, fallan las 2 de 64 caracteres y ninguna otra. Las de JSON roto fijan lo que hace la biblioteca, y no tienen rojo posible sin cambiarla.
  - Vite: el aviso aparecía en `build:web`. Ya no aparece, y `vite build --configLoader native` compila.

  **Comprobaciones observadas:**
  - `install --frozen-lockfile`, `format:check`, `lint`, `lint:css`, `lint:control` (14 reglas), `typecheck` y `check:no-coverage-ignore`.
  - `pnpm test`, con 35 archivos y 553 pruebas. `pnpm test:coverage`, con 39 y 573: 99,39 % de sentencias, 95,11 % de ramas, 100 % de funciones y 99,67 % de líneas.
  - `build:web` sin el aviso de Vite, y `build:api`.
  - `@action-validator/cli` 0.6.0 sobre `ci.yml`, desde una carpeta fuera del repositorio.
  - `pnpm test:e2e`, 18 de 18 con Docker Desktop en marcha, y después `docker compose down --volumes`.

  **Pendiente:**
  - La revisión nativa no se ejecutó, porque el encargo del redactor la excluye.
  - `packages/tokens/README.md` dice aún que la prueba de contraste queda para M1. Ese archivo estaba fuera del encargo, y T3, que toca los tokens, lo corrige.
  - En el lockfile, pnpm unificó `parse5` en la 8.1.1, y una dependencia opcional de `@rollup/plugin-babel` encuentra ahora los tipos de Babel. Nada de eso llega al código de la web.

  **Tamaño:** unas 1.230 líneas escritas a mano, sin el lockfile. Supera la guía de 400 porque junta cinco puertas, cada una con su fixture de control, y los avisos de T1. De ellas, 357 son la herramienta portada de la bóveda, sobre todo los 22 pares, y 189 son pruebas.

- 2026-11-14 · **Revisión nativa del tramo 2:** riesgo alto, por el paso nuevo de `ci.yml`. El PO la consiente, con cuatro lentes (`review-389bb5f6bfa8890c`), y se aprueba tras una corrección. Cubre desde `2e20712` hasta `b4fa615`, autoridad consumida.
  - **Hallazgo crítico (legibilidad):** si un token no se resolvía en un tema, `tools/check-contrast.mjs` saltaba todos los pares de ese tema, y el resumen daba los totales como si los hubiera revisado. La CI seguía fallando, pero el fallo escondía otras regresiones de ese tema.
  - **Corrección (`b4fa615`, 44 líneas sobre las 60 previstas):** cada par se juzga por separado. Uno sin resolver falla por sí solo, el resto del tema se sigue comprobando y el resumen cuadra.
    - **En rojo:** fallan 2 pruebas. Con un token roto se aprobaban 0 pares en lugar de 88, y el par malo quedaba escondido.
    - **En verde:** pasan las 136 pruebas de `tools`, y la comprobación real sigue en 88 de 88.
    - El validador de la revisión la aprueba.
  - **Avisos que no bloquean:**
    - **Para T4, cuando haya más códigos:** tres lentes señalan que la regla «solo un literal en `new CodedError`» obliga a escribir `'API_CONTRACT_MISMATCH'` tres veces en `fetch-api-status.ts`, sin nada que las mantenga iguales. Hay que buscarle una fuente única que la regla acepte, por ejemplo un objeto de códigos congelado.
    - **Para T3:**
      - `isHighContrast` reconoce los temas a 7:1 por un sufijo de su nombre;
      - un color con transparencia hace saltar una excepción en `parseHex`, en lugar del aviso propio de la herramienta.
    - **Sin destino fijo:**
      - la regla «un átomo no llama al cliente» reconoce cualquier propiedad llamada `GET`, `POST`, etc., y puede dar falsos positivos;
      - ninguna prueba automática fija que `vite build` funcione con el cargador nativo de configuración; `build:web` de la CI lo cubre solo en parte.

- 2026-11-14 · **T3, tramo 3, con un redactor delegado.** Ruta: delegada, porque toca más de 2 archivos no triviales en los tokens, la web y `tools/`. La rama `feat/m1-tokens` está apilada sobre la del tramo 2.

  **Tamaños fluidos:** los cinco de G1 (`display`, `h1`, `cook-step`, `cook-quantity` y `cook-timer`) salen como `--cc-typography-<rol>-font-size-fluid`, copiados tal cual de `$extensions.cocotta.web.fontSizeFluid`. El tamaño fijo se queda, porque es el `$value` de G1. Un preprocesador de Style Dictionary crea un token por rol. Las variables comunes pasan de 367 a 372, y el CSS compilado solo gana esas cinco líneas. `.claude/rules/web.md` dice qué variable usa la web.

  **Avisos de Style Dictionary:** todos detienen la compilación (`log.warnings: 'error'`). El único que daban los tokens, «filtered out token references», era el esperado: los tokens comunes apuntan a propósito al bloque del tema. No se apaga entero: el formato `cocotta/css/block` busca las referencias en los dos bloques de la pasada, así que ese caso ya no avisa, y una referencia a un token que no sale en el CSS sigue deteniendo la compilación.

  **El aviso de M0 sobre los tokens comunes que difieren entre temas:** `buildTokens` recibe la carpeta de los tokens, y una prueba compila un token común que mezcla un primitivo y un color del tema. Otras tres le pasan un aviso, una referencia que no se resuelve y un ciclo.

  **Pruebas de G1,** según la tabla «Pruebas en integración continua» del README de los tokens de G1. G1 dice que las validó con un script propio, pero no está en la bóveda, así que no había nada que portar: cada prueba cita su fila o su apartado de G1.
  - **Automatizadas ahora:**
    - capas;
    - formato: tokens `color` y `$description` en la raíz;
    - PR-27 en la web, con los tamaños fluidos;
    - movimiento: el bucle de dormitar, y la superposición reducida sin claves nuevas, sin desplazamiento y sin fundidos de más de 150 ms;
    - referencias: la compilación falla;
    - T-7: el pie sobre la tarjeta sin foto a 13:1. Reproduce las cifras de G1: 13,07, 13,99, 15,94 y 17,17;
    - la parte de T-8 que es un token: `photo.caption.max-lines`.
  - **Ya estaban:** paridad de temas, referencias CSS, ninguna variable de marketing y los 22 pares de G2.
  - **Pendientes:** T-1 a T-6 y la tabla de verdad de T-8, que miden la tarjeta dibujada; el intervalo de luminancia, del validador de la PoC de la mascota; la prueba de integración de que ninguna transición desplaza con «reducir movimiento»; y los pares de `G1_contraste.txt` y de E3. La parte móvil de PR-27 no aplica: no hay app nativa.

  **`latin-ext`:** Figtree y Fraunces, que sigue sin modificar como «Alacena Serif», tienen ya los subconjuntos `latin` y `latin-ext`, con los rangos de `unicode.json` de cada paquete. ş y ő ya no caen en la fuente siguiente. Los dos archivos `latin-ext` no entran en el precache: sin red solo se ven los textos del catálogo, en español.

  | Compilación de la web | Antes | Después |
  | --- | --- | --- |
  | Precache | 12 entradas, 502,20 KiB | 12 entradas, 503,28 KiB |
  | CSS | 29,18 kB, 4,88 kB con gzip | 30,29 kB, 5,11 kB con gzip |
  | JavaScript | 341,94 kB | Igual |
  | Fuentes servidas | 141,16 kB | 256,68 kB. Los 115,52 kB nuevos (`latin-ext`) solo se descargan si la página los usa |

  Con `latin-ext` en el precache serían 14 entradas y 616,10 KiB.

  **De la revisión de T2:** `isHighContrast` busca el tema en una lista, como los oscuros, y un color con transparencia hace fallar su par con el aviso `TRANSLUCENT`, sin detener la comprobación.

  **Rojo y verde:**
  - Contraste: con `isHighContrast` exportada sin cambios, fallan 2 de 14. El sufijo aceptaba `notHighContrast`, y el velo de la foto lanzaba `Colour not supported`. Luego, 14 de 14.
  - Compilación: fallan 6 de 17. Con solo la carpeta y los tamaños fluidos, la prueba del aviso sigue fallando; con los avisos activados, 17 de 17. Sin el formato `cocotta/css/block`, la compilación real se detiene con el aviso de referencias filtradas.
  - Pruebas de G1: los tokens ya cumplen G1, así que el rojo sale de romperlos. Con una regla rota por archivo, fallan 10 de las 11, y la del `$description` en la raíz falla con su propia mutación. Los archivos se restauraron.
  - Fuentes: fallan 3 de 3, y después pasan las 3.

  **Comprobaciones observadas:**
  - `format:check`, `lint`, `lint:css`, `lint:control` (14 reglas), `typecheck` y `check:no-coverage-ignore` (53 archivos).
  - `pnpm test:tokens`, con 2 archivos y 27 pruebas; `pnpm test`, con 37 y 575; `pnpm check:contrast`, 88 de 88.
  - `pnpm test:coverage`, con 41 archivos y 595 pruebas: 99,71 % de sentencias, 95,37 % de ramas, 100 % de funciones y 100 % de líneas.
  - `build:web`, con las medidas de la tabla.
  - `pnpm test:e2e`, 18 de 18 con Docker Desktop, y después `docker compose down --volumes`.

  **Pendiente:**
  - La revisión nativa no se ejecutó, porque el encargo del redactor la excluye.
  - `docs/adr/0002-frontend-react-vite-pwa.md` dice aún «Solo el subconjunto `latin`». Ese archivo estaba fuera del encargo.
  - En `build-tokens.ts` queda sin cubrir la rama de respaldo `?? args.dictionary.tokens`, porque Style Dictionary siempre pasa `unfilteredTokens`. Las otras dos ramas sin cubrir del archivo ya lo estaban.
  - **Preguntas para el PO sobre G1:**
    - La tabla de § 4 solo marca como fluidos `display` y `cook-step`, pero los tokens dan también tamaño fluido a `h1`, `cook-quantity` y `cook-timer`. ¿Cuál manda?
    - `elevation.card` del tema claro escribe sus colores con `rgba()`, y la regla de formato pide hexadecimal. ¿La regla cubre también los colores de una sombra?

  **Tamaño:** unas 810 líneas escritas a mano, contando este progreso. De ellas, 35 son los tamaños copiados de G1 y unas 450 son pruebas. Supera la guía de 400 porque junta seis piezas, cada una con sus pruebas: tamaños fluidos, avisos, pruebas de G1, `latin-ext`, la revisión de T2 y la documentación.

- 2026-11-14 · **T3, seguimiento: los colores de las sombras y dos avisos de la revisión.** Ruta: delegada, con un redactor para los tokens, sus pruebas, este documento y la copia de G1 en la bóveda.

  **Decisión del PO:** la regla de formato de G1 («los colores, en hexadecimal») cubre también los colores dentro de una sombra. Responde a la segunda pregunta de T3 sobre G1. La de los tamaños fluidos de § 4 sigue abierta.

  **Conversiones,** en `elevation.card` del tema claro, la única sombra con `rgba()` o `hsla()` en `packages/tokens/tokens/`. El RGB se copia, y la transparencia pasa a `round(a × 255)` en dos dígitos:
  - `rgba(43, 33, 28, 0.07)` → `#2B211C12` (0,07 × 255 = 17,85 → 18);
  - `rgba(43, 33, 28, 0.09)` → `#2B211C17` (0,09 × 255 = 22,95 → 23).

  El mismo cambio, y nada más, va en la copia de G1 de la bóveda: `03-Marca/06_Guia_Marca_A/tokens/semantic/light.json`, commit `bc753e7`. Los 15 archivos de `packages/tokens/tokens/` siguen con los mismos `$value` y `$type` que G1. En `dist/tokens.css` solo cambia una línea, `--cc-elevation-card` del tema claro, y solo el formato de esos dos colores. `surface-colors.json` no cambia.

  **Pruebas:**
  - **Formato de las sombras:** una prueba nueva lee cada color dentro de una sombra o de otro valor compuesto, y pide hexadecimal de 6 u 8 dígitos o una referencia. Una sombra escrita como una sola cadena se lee entera. Encuentra exactamente 4: las dos capas de `elevation.card`, la placa de la imagen OG y `card.elevation`, que apunta a `elevation.card`.
  - **R3-003:** la prueba de los tokens `color` pide exactamente 390, en lugar de más de 300: 128 primitivos, 54 por tema (README de los tokens de G1), 14 alias y 32 de componentes.
  - **R3-001:** el formato `cocotta/css/block` ya no vuelve a `args.dictionary.tokens`. Sin `unfilteredTokens`, lanza un error que lo nombra. Una prueba llama al formato directamente sin ese campo. Queda cubierta la rama que T3 dejó sin cubrir.

  **Rojo y verde:**
  - Sombras: con los `rgba()`, falla 1 de las 11 pruebas de G1 y nombra los dos valores. Tras la conversión, pasan las 11.
  - Recuento: con la cota de 300, quitar dos tokens `color` de `component/components.json` no hace fallar nada (10 de 10). Con el recuento exacto, falla con 388 en lugar de 390. El archivo se restauró.
  - Formato sin `unfilteredTokens`: con la función exportada pero sin cambios, falla 1 de 29 («expected [Function] to throw an error»). Tras el cambio, pasan las 29.

  **Comprobaciones observadas:**
  - `pnpm format:check`, `pnpm lint` y `pnpm typecheck`.
  - `pnpm test:tokens`, con 2 archivos y 29 pruebas; `pnpm test`, con 37 y 577; `pnpm check:contrast`, 88 de 88.
  - `pnpm test:coverage`, con 41 archivos y 597 pruebas: 99,71 % de sentencias, 95,79 % de ramas, 100 % de funciones y 100 % de líneas.
  - `VITE_API_BASE_URL=http://127.0.0.1:3000 pnpm build:web`: las mismas medidas que en T3, con el CSS en 30,29 kB y el precache en 12 entradas y 503,28 KiB.

  **Pendiente:** la revisión nativa no se ejecutó, porque el encargo del redactor la excluye.

  **Tamaño:** unas 120 líneas escritas a mano, contando este progreso.

- 2026-11-14 · **Revisión nativa del tramo 3:** riesgo medio, por `.claude/rules/web.md`, con 831 líneas, así que había que revisarlo por tamaño. Consentida por el PO, aprobada sin correcciones con la lente de fiabilidad (`review-f36971692fd91a0d`, autoridad consumida). Cubre desde `b4fa615` hasta `4f2590c`.
  - **Sus tres avisos los resuelven `20b5727` y `bdea0e8`:**
    - la prueba de formato no miraba los colores de las sombras;
    - el recuento de colores solo exigía «más de 300»;
    - el formato `cocotta/css/block` podía volver en silencio al aviso de Style Dictionary.
  - **Esos dos commits no tienen revisión propia:** riesgo medio y 112 líneas, por debajo del presupuesto (`under_budget`). Según el protocolo, quedan pendientes y entran en la revisión del tramo siguiente, que sale de esta rama con `4f2590c` como frontera.
  - **Sigue abierta** la pregunta al PO sobre qué roles son fluidos. La recomendación es los cinco de los tokens, porque todos tienen límites en `rem` y el máximo no pasa de 1,6 veces el mínimo.

- 2026-11-14 · **Tamaños fluidos, decisión del PO:** los cinco roles con tamaño fluido en los tokens de G1 lo son también en la web: `display`, `h1`, `cook-step`, `cook-quantity` y `cook-timer`. La tabla de § 4 de G1 solo marcaba dos, y se corrige en la bóveda (`2056b5a`). Los motivos:
  - todos tienen los límites en `rem`, así que siguen al zoom y a ACC-1;
  - el máximo es de 1,29 a 1,56 veces el mínimo, por debajo de la pauta de 2,5 para WCAG 1.4.4;
  - en el móvil, los títulos se parten menos, y en una tableta, los números del modo cocina se leen a distancia.

  **Para T7:** una e2e que compruebe que, con zoom al 200 %, esos cinco roles duplican su tamaño.

- 2026-11-14 · El PO fusiona el #23 (`269ab2e`) y el #24 (`966b756`).

- 2026-11-14 · **T4, tramo 4, con un redactor delegado.** Ruta: delegada, porque toca más de 2 archivos no triviales en la web, la API, las e2e, `tools/` y la CI. Las decisiones y sus motivos están en [ADR-0009](../../docs/adr/0009-storybook-iconos-y-componentes.md), en estado _propuesta_.

  **Storybook 10.6.7** en `apps/web/.storybook/`, con su propia configuración de Vite. La vista previa carga los tokens, las fuentes, `base.css` y el catálogo `es-ES`. Dos controles de la barra de herramientas escriben `data-theme`, `data-contrast` y `data-motion`: los cuatro temas y el movimiento. Sin telemetría. `pnpm storybook` y `pnpm build:storybook` compilan antes los tokens.

  **Los componentes:**
  - `Icon`, en `shared/ui/atoms/icon/`: Lucide (`lucide-react` 1.72.0) o uno de los 19 iconos propios, a 1,75 de trazo, en el color y al tamaño del texto. Es decorativo salvo que reciba `labelId`.
    - Los 19 SVG se copian byte a byte de E4 en `own/`. Ya tenían `currentColor` y 1,75, así que no cambia ningún atributo de color ni de trazo. Solo cambia el `id` de la máscara de «verificado», que es único en cada copia. Una prueba compara cada dibujo con su archivo.
    - El README dice que los iconos propios son marca reservada, fuera de la licencia MIT. La compilación copia la licencia ISC de Lucide a `licenses/`.
  - `Button`, en `shared/ui/atoms/button/`: principal, secundario, el secundario neutro y el serio; 44, 52 y 60 px; el anillo de foco de cada tema; y el inactivo enfocable, con `aria-disabled` y `onInactiveClick`.
  - `Status`, en `shared/ui/molecules/status/`: fondo, borde, un icono de Lucide con forma propia por estado y el prefijo escrito, que pone el componente. Sus dos regiones vivas están siempre en la página, como pide G2 § 0.5.
  - `api-status` usa `Status`. **Se cierra el aviso de M0** de que el estado no tenía un icono de forma propia. Las pruebas que esperaban al rol `alert` esperan ahora al texto del fallo, porque la región ya está desde el principio.

  **Cobertura:** cuentan las pruebas de Testing Library de `apps/web/test/shared/ui`; las historias quedan fuera, con su motivo en `vitest.config.ts` y en ADR-0005.

  **axe en cada historia:** `pnpm test:stories` compila Storybook y pasa axe por cada historia en los cuatro temas, en Chromium, con un servidor estático propio en `127.0.0.1:6007` y sin Compose. Activa la regla AAA en los temas a 7:1 y comprueba que se ejecutó. En la CI va en `End-to-end`, que ya instala Chromium.

  **El catálogo:** entran nueve claves de G2, las que usan los componentes y sus historias, y `estado.prefijo.aviso`, «Aviso:», con el texto de G1 § 3.4. G2 no tiene claves para los prefijos ni para la API, así que **ninguna clave provisional de M0 se sustituye**.

  **De la revisión de T2:** cada app guarda sus códigos en un objeto congelado `CODES` (`shared/errors/codes.ts`), y el compilador comprueba que cada valor es su nombre. ESLint solo acepta `new CodedError(CODES.ALGO)`. `fetch-api-status.ts`, el contenedor y `main.tsx` usan `CODES`, y `OUTSIDE_THE_CONTRACT` desaparece. El `CODES` de la API está vacío, porque todavía no lanza ninguno.

  **Rojo y verde:**
  - Regla de `CodedError`: con el fixture nuevo y la regla de T2, el control falla 6 veces, 3 por app. Con la regla nueva pasa, y `pnpm lint` encuentra los 4 sitios reales con un literal.
  - `CODES`: sin `Object.freeze`, fallan 2 de 4 pruebas; luego, 4 de 4. Con un código distinto de su nombre, `tsc` falla.
  - `Icon`: con los módulos vacíos, fallan 24 de 26; luego, 26 de 26.
  - `Button` y `Status`: con los componentes vacíos, fallan 11 de 11 y 12 de 12; luego, todas.
  - La vista de `api-status`: la prueba nueva del icono falla con la vista de M0 y pasa con `Status`.
  - axe por historia: con todas las historias tratadas igual, falla el control en los cuatro temas. Con un `Button` sin texto, fallan 32 de 65 (`button-name`). Con el código real, 65 de 65.
  - **Lo que encontró la comprobación de que la regla AAA se ejecutó:** `AxeBuilder.disableRules` sustituye la opción `rules` y apagaba la regla AAA. Ahora van todas en `options({ rules })`, y así lo dice `.claude/rules/web.md`.

  **Comprobaciones observadas:**
  - `install --frozen-lockfile`, `format:check`, `lint`, `lint:css`, `lint:control` (14 reglas), `typecheck` y `check:no-coverage-ignore` (86 archivos).
  - `pnpm test`, con 42 archivos y 631 pruebas, y `pnpm check:contrast`, 88 de 88.
  - `pnpm test:coverage`, con 46 archivos y 651 pruebas: 99,74 % de sentencias, 96,25 % de ramas, 100 % de funciones y 100 % de líneas.
  - `build:storybook` y `pnpm test:stories`, 65 de 65: 16 historias en 4 temas, contando el control, y la prueba de que hay historias.
  - `build:api` y `@action-validator/cli` 0.6.0 sobre `ci.yml`, desde una carpeta fuera del repositorio.
  - `pnpm test:e2e`, 18 de 18 con Docker Desktop, y después `docker compose down --volumes`.

  | Compilación de la web | Antes                         | Después                       |
  | --------------------- | ----------------------------- | ----------------------------- |
  | JavaScript            | 341,94 kB, 104,62 kB con gzip | 352,20 kB, 108,17 kB con gzip |
  | CSS                   | 30,29 kB, 5,11 kB con gzip    | 30,67 kB, 5,23 kB con gzip    |
  | Precache              | 12 entradas, 503,28 KiB       | 12 entradas, 513,67 KiB       |

  **Preguntas para el PO sobre G1 y G2,** con detalle en ADR-0009:
  - ¿Tokens de tamaño de icono? G1 no tiene; hoy el icono mide lo que su texto.
  - ¿Un token para el trazo de 1,75? Hoy es una constante del código.
  - ¿Qué medidas lleva el estado? El tablero de G2 usa valores que no son tokens; se mantienen las de M0.
  - ¿Se añaden a G2 las claves de los prefijos?
  - ¿Solo el botón principal cambia de color al pasar el puntero y al pulsar?
  - ¿El secundario fuera de las superficies serias es el del tablero, con contorno y texto de marca?

  **Pendiente:**
  - La revisión nativa no se ejecutó, porque el encargo del redactor la excluye. Incluye `20b5727` y `bdea0e8`, pendientes del tramo 3.
  - **Fuera del encargo, ya resuelto en `64954f9`:** la fila de los iconos propios y la de Lucide en `TRADEMARKS.md`; la regla de `CodedError` en `.claude/rules/api.md`, que solo acepta un miembro de `CODES`; y `**/storybook-static` en `.dockerignore`.
  - D-ICON: si al publicar los iconos propios no pueden ser públicos, hay que sacarlos de todo el historial de Git (P-41).

  **Tamaño:** unas 2.000 líneas escritas a mano, sin el lockfile ni los SVG, contando este progreso. De ellas, unas 570 son pruebas, unas 210 historias, 131 el dibujo de los iconos copiado de E4 y 157 el ADR. Supera la guía de 400 porque junta Storybook, tres componentes con sus pruebas e historias, la prueba de axe por historia y los códigos de `CodedError`.

- 2026-11-15 · **Revisión nativa del tramo 4, en cuatro partes.** La revisión entera, de 3.626 líneas con el lockfile de Storybook, superaba el límite de contexto (`lens_context_budget_exceeded`), sin crear nada que deshacer. El PO elige partirla en cuatro, con un consentimiento para cada una. Cada parte se revisa con la rama situada en su último commit.
  - **Parte 1** (`4f2590c` a `213d42c`, 289 líneas: lo pendiente de T3 y `CODES`): fiabilidad, aprobada sin correcciones (`review-eb748513300df9e5`). Dos sugerencias de pruebas: el tipo `SelfNamed` de `CODES` y el camino correcto de `blockFormat`.
  - **Parte 2** (`213d42c` a `e835817`, 1.535 líneas: Storybook y su lockfile): fiabilidad, aprobada sin correcciones (`review-ca60425784cac15b`). Dos avisos: el decorador de temas de `preview.tsx` no tiene pruebas, y `esbuild: false` en `allowBuilds` solo lo respalda un comentario.
  - **Parte 3** (`e835817` a `dc59f74`, `Icon`, `Button` y `Status`):
    - **Primer intento** (`review-24d519dd09138342`): hallazgo crítico **falso**. Afirmaba que `TriangleExclamationPoint` no existe en `lucide-react`, pero en la 1.72.0 instalada es el nombre canónico, y `TriangleAlert` y `AlertTriangle` son alias del mismo componente, comprobado importándolos. La corrección obligatoria fue una prueba que fija el nombre (`7c83af3`, fuera de la rama), y el validador la rechazó con la misma premisa falsa: parada nativa, sin recibo.
    - **Decisión del PO:** usar el alias `TriangleAlert`, que el revisor reconoce, y repetir la parte. `73ecaaa` cambia el mapa de iconos y `Status` a `triangle-alert`, con una prueba que falla si el alias deja de ser el triángulo de aviso.
    - **Segundo intento** (`review-75e61f613b4a9e2c`): aprobada sin correcciones. Avisos: un nombre o un tono desconocidos en `Icon` y `Status` rompen al dibujar en vez de dar un error propio, y `vite.config.ts` resuelve las licencias al cargar la configuración.
    - El cambio se lleva a la rama como `f92450f`.
  - **Parte 4** (`dc59f74` a `f92450f`: axe por historia, la CI, ADR-0009 y el alias): cuatro lentes (`review-acd40f4f6a3f9c22`), aprobada tras **una corrección** (`2fedf72`, 7 líneas).
    - **Los dos hallazgos eran ciertos:** las reglas de la API decían, por un error del commit `64954f9`, que ESLint acepta un literal en `new CodedError`, cuando la regla solo acepta un miembro de `CODES`, como dice ADR-0009; y este progreso daba por pendientes tres cosas ya resueltas en `64954f9`.
    - **Avisos que no bloquean,** casi todos sobre el servidor estático de `pnpm test:stories`. Pasan a T5. Además, la prueba usa una clase interna de Storybook (`sb-show-errordisplay`) y no tiene reintentos.
  - **Frontera revisada:** `2fedf72`.

- 2026-11-15 · **T5, tramo 5, con un redactor delegado.** Ruta: delegada, porque toca más de 2 archivos no triviales en la web, las e2e, `tools/` y `.claude/`.

  **La skill `new-component`,** en `.claude/skills/new-component/`, es propia del proyecto y está en inglés, como instrucciones para la IA. Se escribió a partir de `Icon`, `Button` y `Status`, con la guía de estilo de `skill-creator`:
  - parte de la lámina de G2 y de los tokens de G1, que mandan sobre cualquier skill de diseño, y nunca inventa un valor: lo pregunta al PO;
  - toma los textos del catálogo, por `labelId`, y decide entre átomo y molécula;
  - escribe primero las pruebas, después el componente y una historia por estado;
  - termina con las comprobaciones del repositorio y axe en los cuatro temas;
  - lleva las fuentes de la bóveda y del repositorio, los esqueletos de prueba, componente e historia, y la plantilla de esta entrada;
  - está en `CLAUDE.md` y en las reglas de la web.

  **`Link`, el primero de los nueve componentes de T6, hecho con la skill:**
  - **Dónde:** `shared/ui/atoms/link/`, con sus pruebas en `apps/web/test/shared/ui/atoms/link/`. Es un enlace que va solo, como «Saltar» o «Ver mis insignias», y siempre un `<a href>`: lo que hace algo, como «Deshacer», es un botón.
  - **De dónde salen sus valores:**
    - el color de los enlaces, `brand.primary-text` (G1, anexo A; G2 § 0.2);
    - la tipografía del rol `button` (G1 § 4, y la clase `.btn` del tablero);
    - 44 px de área táctil, `size.touch.min` (G2 § 0.5, y la clase `.tap`);
    - el relleno, `space.stack-sm`, y el radio, `radius.control` (`.btn-t`);
    - el anillo de foco de G1 § 3.5;
    - el subrayado del tablero.
  - **Catálogo:** `onboarding.saltar` y `celebrar.comentar.enlace`.
  - **Historias:** la de por defecto, una con un valor ICU, una con el foco, y otra sobre las tres superficies donde G1 mide el color de los enlaces.
  - **En el navegador,** sobre la compilación de Storybook: el color de cada tema coincide con G1, y el enlace mide 44 px en los cuatro.
  - **Fuera, a propósito:**
    - el enlace dentro de una frase (`.lnk` del tablero), porque ningún mensaje del catálogo de G2 para la web lleva un enlace dentro;
    - el enlace que sale de la app, porque falta su texto (ver las preguntas).

  **Lo que cambió en la skill al usarla con `Link`:**
  - Un `<a>` necesita `box-sizing: border-box` para que sus 44 px incluyan el relleno. Medía 60 px, porque solo `<button>` lo trae del navegador. jsdom no calcula medidas, así que la skill pide medir en el navegador, y explica cómo.
  - Cómo pasar del tablero a los tokens: `--c-<nombre>` es `--cc-color-<nombre>`, y la tipografía es la del rol de G1, no la de otro componente.
  - Una variante cuyo texto no está en el catálogo de G2 no se construye: queda abierta o como pregunta.
  - Una historia sobre cada superficie, y la prueba de romper un color para ver que axe falla.

  **De la revisión de T4:**
  - **`Icon` y `Status`:** ante un nombre o un tono desconocidos lanzan un `CodedError` con `ICON_NAME_UNKNOWN` o `STATUS_TONE_UNKNOWN`. Antes fallaban con el error de React («Element type is invalid») o con uno de desestructuración. Los dos códigos están en `CODES`, y lo dicen ADR-0009 y las reglas de la web.
  - **El servidor estático de `pnpm test:stories`:**
    - sin carpeta o sin un puerto válido, termina con su uso y código 1. Antes se quedaba sirviendo la carpeta actual en un puerto cualquiera;
    - con el puerto ocupado, termina con «Cannot listen on 127.0.0.1:…», sin traza;
    - un archivo que no se puede leer recibe un 500, y uno que falla a medias corta la conexión.
  - **Playwright muestra la salida del servidor** (`stdout` y `stderr` en `pipe`). Comprobado a mano: con el puerto 6007 ocupado, la ejecución para con `[WebServer] Cannot listen on 127.0.0.1:6007`.
  - **Dónde vive la prueba del servidor:** en `tools/test/static-server.test.mjs`, dentro del proyecto `tools` de Vitest.
    - `pnpm test` la ejecuta deprisa y sin navegador, como las demás comprobaciones de las puertas.
    - El paquete `e2e` solo tiene Playwright, que necesita una compilación o Compose, y su `tsconfig` no incluye una carpeta de pruebas.
    - `fileFor` y `createStaticServer` se exportan, y el arranque solo corre con `import.meta.main`, como en `tools/`.

  **Rojo y verde:**
  - `CODES`: sin los dos códigos nuevos, falla 1 de 3; luego, 3 de 3.
  - `Icon` y `Status`: fallan 2 de 55, con los errores de React y de desestructuración; luego, todas.
  - El servidor estático: fallan 19 de 20; luego, 20 de 20, tres veces seguidas.
    - La que pasaba es la de la carpeta que no existe, que ya se comprobaba.
    - La del puerto ocupado pasaba al principio, porque Node también termina con 1. Ahora exige el mensaje y que no haya traza, y falla con el código anterior.
  - `Link`: con el componente vacío, fallan 5 de 5; luego, 5 de 5. Con el color de un borde decorativo, `pnpm test:stories` falla en las 16 ejecuciones de `Link`, 4 historias en 4 temas; con el real, pasan.

  **Comprobaciones observadas:**
  - `format:check`, `lint`, `lint:css`, `lint:control` (14 reglas), `typecheck` y `check:no-coverage-ignore` (90 archivos).
  - `pnpm test`, con 44 archivos y 659 pruebas.
  - `pnpm test:coverage`, con 48 archivos y 679 pruebas: 99,75 % de sentencias, 96,3 % de ramas, 100 % de funciones y 100 % de líneas.
  - `build:storybook` y `pnpm test:stories`, 81 de 81: 20 historias en 4 temas y la prueba de que hay historias.
  - `pnpm test:e2e`, 18 de 18 con Docker Desktop, y después `docker compose down --volumes`.

  **Preguntas para el PO sobre G1 y G2,** con detalle en ADR-0009:
  - ¿Un token para la separación del subrayado? El tablero dibuja 3 px; hoy se usa `space.stack-2xs`, de 4 px, el token de espacio más cercano.
  - ¿El enlace cambia al pasar el puntero, al pulsarlo o ya visitado? Ni G1 ni G2 lo dicen, y hoy no cambia.
  - ¿Se añade al catálogo «(se abre fuera de la app)», el nombre accesible que G2 pide para un enlace que sale de la app? Hasta entonces, `Link` no abre nada fuera.

  **Pendiente:**
  - La revisión nativa no se ejecutó, porque el encargo del redactor la excluye.
  - El enlace dentro de una frase, cuando G2 tenga un mensaje con el enlace dentro.

  **Tamaño:** unas 750 líneas escritas a mano, sin contar este progreso. De ellas, 255 son pruebas, unas 240 la skill y 133 `Link` con sus historias. Supera la guía de 400 porque junta la skill, su primer componente y los avisos de la revisión de T4, cada uno con sus pruebas.

- 2026-11-15 · **Tamaño de los iconos, decisión del PO (D-ICONSIZE):**
  - **Junto a un texto,** el icono mide `1em`, como ahora: tiene el tamaño de su texto y crece con el zoom y con ACC-1.
  - **Suelto, sin texto al lado** (barra de pestañas, botón solo con icono, estado vacío), usa tokens nuevos en `rem` con la escala de E4: 1, 1,25, 1,5, 2 y 3 rem, es decir, 16, 20, 24, 32 y 48 px.
  - **Cuándo:** los tokens entran en G1 cuando los necesite el primer componente, la barra de pestañas de T6. Entonces se decide si sus 22 px de G2 pasan a 24, porque G2 usa 18 y 22, que no están en la escala.
  - **Se descartan:** solo tokens, porque obligaría a elegir un tamaño en cada lugar con texto, y solo `1em`, porque no sirve sin un texto que marque el tamaño.

- 2026-11-15 · **Revisión nativa del tramo 5:** riesgo medio, por `.claude/rules/web.md`, y 843 líneas, así que había que revisarlo por tamaño. Consentida por el PO, aprobada sin correcciones con la lente de fiabilidad (`review-8089da7b8b90eab2`, autoridad consumida). Cubre desde `2fedf72` hasta `e781d81`, que pasa a ser la frontera revisada. Sus tres avisos pasan a T6:
  - solo se prueba la rama `propia` de `celebrar.comentar.enlace`;
  - la prueba del flujo cortado del servidor estático depende de cuándo llega el primer trozo;
  - ninguna prueba arranca el script del servidor con argumentos válidos.

- 2026-11-15 · **El PO responde las ocho preguntas sobre G1 y G2** que seguían abiertas en ADR-0009: D-STROKE, D-STATUS, D-PREFIX, D-HOVER, D-SECONDARY, D-UNDERLINE, D-LINKSTATE y D-EXTERNAL, en la tabla de decisiones. T6 pasa a tener tres tramos: el 6, con esas decisiones y los avisos de la revisión de T5, y el 7 y el 8, con los ocho componentes que quedan.

- 2026-11-17 · El PO fusiona el #25 (`a907b0b`) y el #26 (`3d9fb3f`).

- 2026-11-17 · **T6, tramo 6, con un redactor delegado.** Ruta: delegada, porque toca más de 2 archivos no triviales en dos repositorios: la bóveda (G1, G2 y su catálogo) y el código (tokens, `Icon`, `Button`, `Link`, `tools/`, ADR-0009 y las reglas).

  **En la bóveda,** en `main`, sin tocar `.obsidian/graph.json`:
  - `9b301ed`, G1: los tokens de componente `icon.stroke-width` (1,75, sin unidad) y `link.underline-offset` (3 px), en `tokens/component/components.json`, en G1 § 5 y en el README de los tokens. La compilación pasa a 485 tokens por tema y 369 variables comunes.
  - `7dd8c92`, G2: las medidas del estado (§ 0.4); el secundario fuera de las superficies serias; el botón y el enlace al pasar el puntero y al pulsar, con sus pares (§ 0.2); y el enlace que sale de la app. En el catálogo, los cuatro prefijos, `estado.con_prefijo` y `comun.enlace_externo.a11y`, con 252 mensajes.

  **En el código:**
  - **Tokens** (`27adbc6`): los dos tokens, copiados de G1 solo con su valor y su tipo. El bloque común pasa de 372 a 374 variables.
  - **Trazo y subrayado** (`3c552c2`):
    - `Icon` pierde `STROKE_WIDTH`, y su clase pone `stroke-width: var(--cc-icon-stroke-width)`. Los iconos propios ya no escriben el trazo en su raíz, y la clase manda sobre el atributo que escribe Lucide.
    - `Link` subraya a `--cc-link-underline-offset`.
    - Un ayudante de pruebas, `test/shared/ui/page-styles.ts`, pone en la página de jsdom las reglas de un módulo y los tokens que lee. jsdom resuelve `var()`, así que las pruebas comprueban el trazo y la separación calculados, y que el trazo sigue al token si cambia.
  - **Pasar el puntero y pulsar** (`cfd8136`):
    - el secundario cambia su contorno y su texto, y el enlace su texto, a `brand.primary-hover`, dentro de `@media (hover: hover)`, y a `brand.primary-pressed`;
    - el neutro y el serio solo se hunden 1 px, y el enlace visitado no cambia;
    - `tools/check-contrast.mjs` gana `STATE_PAIRS`, los 6 pares de texto de esos dos colores sobre las tres superficies de los enlaces de G1, que se comprueban con los 22 de G2. El más bajo es 4,86:1, el texto pulsado sobre `surface.raised` en oscuro.
  - **El enlace que sale de la app** (`f09702a`): `Link` gana `external`, con el icono `external-link` de Lucide detrás del texto, a `space.stack-sm`, otra pestaña con `rel="noopener noreferrer"` y el nombre de `comun.enlace_externo.a11y`. Entran esa clave y `pago.cancelar.ayuda_apple`, el ejemplo de G2, para la historia `External`.
  - **Avisos de la revisión de T5** (`4b0abf0`):
    - `celebrar.comentar.enlace` se prueba en sus cuatro ramas;
    - el archivo que falla a medias manda su primera parte y espera a que la prueba lo haga fallar, así que la prueba lee el 200 y esa parte antes del corte, sin depender de cuándo llega cada trozo;
    - una prueba arranca `e2e/support/static-server.ts` como Playwright y le pide un archivo.
  - **ADR-0009** (`436f509`): las nueve preguntas son ahora una tabla de decisiones, con D-ICONSIZE. Las claves de los prefijos dejan de ser provisionales. También se actualizan las reglas de la web y las fuentes de la skill.

  **Rojo y verde:**
  - Tokens: fallan 2 de 30 (el recuento de 372 en lugar de 374, y la variable del trazo, que no existía); luego, 30 de 30.
  - `Icon`: con el `Icon` anterior, fallan 22 de 30, porque el trazo calculado era el inicial, `1px`, y no el del token; luego, 30 de 30.
  - `Link`, subrayado: falla 1 de 6 (`auto` en lugar de `3px`); luego, 6 de 6.
  - Pasar el puntero y pulsar: fallan 5 de 24 en `Button` y `Link` (las reglas no existían), y 2 de 17 en el contraste (`STATE_PAIRS` no existía, y el total era 88 en lugar de 112); luego, todas.
  - Enlace que sale de la app: fallan 4 de 13; luego, 13 de 13.
  - Avisos de T5: fijan un comportamiento que ya existe, así que pasan a la primera. Con dos ramas quitadas del mensaje, fallan las de `alias` y `eliminada`, 2 de 16. Con el servidor terminando la respuesta en lugar de cortarla, falla la prueba del corte. Sin arrancar `main`, falla la del script («The script ended with 0»). La del servidor pasa 21 de 21 tres veces seguidas.
  - **Pasar el puntero y pulsar no tienen rojo en jsdom,** que no tiene `:hover` ni `:active`. La prueba es estructural: las reglas del módulo, leídas con el CSSOM de jsdom, y los pares de contraste.
  - **Medido a mano en Chromium,** sobre la compilación de Storybook y en los cuatro temas, con un script fuera del repositorio: el color del secundario y del enlace al pasar el puntero y al pulsar es el de su token en cada tema; el trazo calculado del icono de Lucide y del propio es 1,75; el subrayado está a 3 px; el icono externo mide 16 px; el enlace, 44 px; y su nombre es «Cómo cancelar con Apple (se abre fuera de la app)».

  **Comprobaciones observadas:**
  - `format:check`, `lint`, `lint:css`, `lint:control` (14 reglas), `typecheck` y `check:no-coverage-ignore` (90 archivos).
  - `pnpm test`, con 44 archivos y 680 pruebas. `pnpm check:contrast`: 112 de 112.
  - `pnpm tokens:build`, con `--cc-icon-stroke-width: 1.75` y `--cc-link-underline-offset: 3px`.
  - `build:storybook` y `pnpm test:stories`, 85 de 85: 21 historias en 4 temas y la prueba de que hay historias.
  - En la bóveda, `node prueba_catalogo.mjs`: 0 fallos.

  **Pendiente:**
  - **Docker Desktop no está en marcha,** así que no se ejecutaron `pnpm test:e2e` ni las pruebas de integración de `pnpm test:coverage`, que fallan en sus 4 archivos con «Could not find a working container runtime strategy». Sin ese proyecto, la cobertura es del 92,57 % de sentencias, 92,7 % de ramas, 94,73 % de funciones y 92,78 % de líneas, por encima de los umbrales. Los archivos tocados están al 100 %.
  - **La prueba del catálogo de la bóveda no lee `catalogo_G2.json`,** sino `G2/herramientas/icu_g2.json`, una copia que era idéntica. Esa copia y la prueba quedaban fuera del encargo, así que la copia no tiene las seis claves nuevas y la prueba no las comprueba.
  - **Fuera del encargo, con datos que quedan atrás:** `packages/tokens/README.md` dice aún «las 367 de G1» y «los 22 pares de G2», y `odd/tasks/m0-base.md` sigue contando como provisionales las tres claves de los prefijos.
  - La revisión nativa no se ejecutó, porque el encargo del redactor la excluye.

  **Tamaño:** unas 730 líneas escritas a mano en el código, sin contar este documento, y 65 en la bóveda. De ellas, unas 500 son pruebas, con el ayudante de estilos. Supera la guía de 400 porque junta ocho decisiones en dos repositorios, cada una con sus pruebas y su documentación, y los tres avisos de la revisión de T5.

- 2026-11-17 · **T6, tramo 6: lo pendiente y la revisión nativa.**
  - **Lo pendiente del redactor, resuelto en línea:**
    - la copia del catálogo que lee la prueba de la bóveda (`G2/herramientas/icu_g2.json`) vuelve a ser idéntica a `catalogo_G2.json`, y la prueba comprueba los cuatro prefijos, `estado.con_prefijo` y el nombre accesible del enlace de Apple, también en el tablero (`fa9a662`, en la bóveda). Con la copia anterior, la prueba falla; con la nueva, 0 fallos;
    - `packages/tokens/README.md` cuenta 374 variables comunes, las 369 de G1 más los 5 tamaños fluidos, y los 6 pares de pasar el puntero y pulsar (`05efd4f`);
    - `odd/tasks/m0-base.md` no se toca: es el registro cerrado de M0, y las claves de los prefijos pasan a G2 con D-PREFIX.
  - **Con Docker Desktop en marcha:** `pnpm test:coverage`, 48 archivos y 700 pruebas, con 99,75 % de sentencias, 96,35 % de ramas, 100 % de funciones y 100 % de líneas; `pnpm test:e2e`, 18 de 18.
  - **Revisión nativa** (`review-119dc888b6713ddc`, riesgo medio, desde `3d9fb3f`): aprobada sin correcciones con la lente de fiabilidad. Quedan cuatro avisos que no bloquean:
    - la copia del catálogo de la bóveda, ya resuelta en `fa9a662`;
    - la prueba en el navegador de pasar el puntero y pulsar, del trazo, del subrayado y del enlace externo, que solo se midieron a mano;
    - `stylePage`, que escribe `.undefined` ante una clase que no existe;
    - el puerto libre que elige la prueba del script del servidor antes de arrancarlo.
  - **Al tramo 7:** los tres últimos avisos, con las menciones a `lucide-react` 1.72.0, que el PR #28 de Dependabot subió a 1.73.0.

- 2026-11-17 · El PO fusiona el #28 (`1783967`) y el #29 (`5dbe25e`), y responde once preguntas sobre los controles de formulario, de D-CHECK a D-SWITCHNAME, en la tabla de decisiones. T6 pasa a tener cuatro tramos: el 7 con esas decisiones, sus tokens y el campo de texto; el 8 con la casilla, el interruptor y la opción; y el 9 con la hoja o el diálogo, el aviso breve, la etiqueta de alérgeno y la barra de pestañas.

- 2026-11-17 · **T6, tramo 7, con un redactor delegado.** Ruta: delegada, porque toca más de 2 archivos no triviales en dos repositorios: la bóveda (G1, sus tokens, G2, su tablero y la prueba del catálogo) y el código (tokens, contraste, el campo de texto, las e2e de las historias, el servidor estático, ADR-0009, las reglas y la skill).

  **En la bóveda,** en `main`, sin tocar `.obsidian/graph.json`:
  - `05e3973`, G1 y sus tokens: `icon.size.xs` a `xl` (1 a 3 rem), `color.control.border-hover` y `border-pressed` en los cuatro temas, `switch.thumb-size`, los tres de `radio` y `checkbox.size` en rem. G1 § 3.1 y § 5 y el README de los tokens los cuentan: 496 tokens por tema, 378 variables comunes y 59 por tema.
  - `2f8cabb`, G2: en § 0.2, la casilla con el visto de Lucide y filas nuevas para el interruptor, el campo de texto y los estados de los controles; la opción con sus tokens de radio y el hueco de `space.stack-md`; el campo del compositor de § 3, el interruptor de § 5 nombrado por su etiqueta, y los pares de M1 en el anexo B. Como en D-STATUS, el texto dice qué valores del tablero sustituye (los 14 px, el alto de 48 y el trazo de 2,5 del visto) y el tablero no se redibuja.
  - `3a1d1ec`, el tablero: el interruptor de 18a se nombra con `aria-labelledby` por «Racha en riesgo» y lo describe su ayuda. La prueba del catálogo lo comprueba, y también la etiqueta, la pista y la ayuda del campo de 14b. La copia del catálogo sigue idéntica, porque el catálogo no cambia.

  **En el código:**
  - **Tokens** (`fa36678`): los de la bóveda, solo con su valor y su tipo. El bloque común pasa de 374 a 383 variables, cada tema de 57 a 59, y los tokens `color` de 390 a 398.
  - **Contraste** (`bd3939f`): `CONTROL_PAIRS`, 11 pares de interfaz: el interruptor apagado (3,55:1 y 5,83:1 como mínimo), el borde de un control al pasar el puntero y al pulsar frente a las tres superficies (5,09, 5,48, 13,64 y 12,50) y el borde con error frente a las tres (3,27, sobre `surface.raised` en oscuro). Las pruebas fijan esos mínimos. `pnpm check:contrast`: 156 de 156.
  - **`stylePage`** (`bb681a6`): ante una clase que el módulo no exporta, lanza «The module has no class» antes de tocar la página. En Vitest, el módulo de CSS es un `Proxy` que responde a cualquier nombre, así que el caso solo aparece con un mapa de clases escrito a mano.
  - **El servidor estático** (`004f0e1`): acepta el puerto 0 y escribe `Listening on http://127.0.0.1:<puerto>` al escuchar. La prueba del script lo arranca en el puerto 0 y lee la dirección, sin elegir antes un puerto ni esperar en bucle. Playwright lo arranca igual, y ahora muestra esa línea.
  - **`TextField`, con la skill `new-component`** (`2fbcf47`):
    - **Dónde:** `shared/ui/molecules/text-field/`, porque une la etiqueta, el campo, la ayuda y un `Status`, con sus pruebas en `apps/web/test/shared/ui/molecules/text-field/`.
    - **De dónde salen sus valores:** el borde 1,5 `border.strong` y el radio `radius.control`, el fondo `surface.raised`, el texto `body` en `text.primary` y la pista en `text.secondary` (G2 § 1, `.field`); la etiqueta `typography.label` con `space.stack-xs` debajo (`.flabel`); la ayuda `caption` en `text.secondary` con `space.stack-2xs` encima (14b); el relleno `space.stack-md` (D-SPACING14) y el alto del contenido con `size.touch-min` como mínimo (D-FIELDHEIGHT); el anillo de foco de G1 § 3.5; los bordes `control.border-*` (D-STATETOKENS) y `status.error.border` (D-FIELDERROR); el inactivo de 15e.
    - **Catálogo:** `moderacion.reporte.detalles`, `.placeholder` y `.ayuda`, con los textos de G2.
    - **Historias:** vacío, con la etiqueta oculta, con el foco, inactivo, con error y sobre las tres superficies. Pasar el puntero y pulsar no pueden ser una historia: los comprueban los estilos calculados.
    - **Sin icono delante:** G2 solo lo dibuja en el buscador de Explorar, que no es de este tramo.
  - **Estilos calculados en Chromium** (`6245b48`): `e2e/stories/computed-styles.spec.ts`, dentro de `pnpm test:stories`, compara en los cuatro temas cada valor calculado con el de su token en ese tema: los colores del secundario y del enlace al pasar el puntero y al pulsar, el trazo de los iconos, el subrayado, el enlace externo, y los bordes y el alto del campo. Los cuatro temas pasan a `e2e/stories/themes.ts`, que también lee la prueba de axe.
  - **Documentación:** ADR-0009 con las once decisiones, el campo, los estilos calculados, el servidor y `lucide-react` 1.73.0; las reglas de la web y la skill, con los estados de los controles, el campo y la nueva prueba.

  **Medido en Chromium:** el campo mide 50 px, no 51. Chromium 159 dibuja el borde de 1,5 px como 1 px, también con dos píxeles de pantalla por px, así que la prueba suma lo que el navegador dibuja: 24 de línea, 2 × 12 de relleno y 2 × 1 de borde. Con un borde de 1,5 px serían los 51 de G2.

  **Rojo y verde:**
  - Tokens: fallan 5 de 33 (374 variables comunes en lugar de 383, ningún tamaño de icono, `24px` en lugar de `1.5rem`, ningún borde de control y 390 colores en lugar de 398); luego, 33 de 33.
  - Contraste: fallan 6 de 22, porque `CONTROL_PAIRS` no existía y el total era 112 en lugar de 156; luego, 22 de 22.
  - `stylePage`: falla 1 de 2 («expected [Function] to throw an error»); luego, 2 de 2.
  - Servidor estático: falla 1 de 21 («The script ended with 1»: el puerto 0 era un error de uso); luego, 21 de 21, tres veces seguidas.
  - `TextField`: con el componente vacío, fallan 15 de 15; luego, 15 de 15. Con la ayuda en `border.subtle`, axe falla en las 24 ejecuciones del campo, 6 historias en 4 temas; con el color real, pasan.
  - Estilos calculados: fijan un comportamiento que ya existe, así que se prueban rompiéndolo. Con cinco reglas rotas (el color del enlace al pasar el puntero, el trazo, el subrayado, y el borde al pasar el puntero y el relleno del campo), fallan 24 de 32; con otras tres (el contorno del secundario, el icono externo y el borde del campo inactivo), fallan 12. Cada prueba falla en una de las dos. Los archivos se restauraron.
  - Bóveda: con el tablero anterior, la prueba del catálogo da 4 fallos; luego, 0.

  **Comprobaciones observadas:**
  - `format:check`, `lint`, `lint:css`, `lint:control` (14 reglas), `typecheck` y `check:no-coverage-ignore` (94 archivos).
  - `pnpm test`, con 46 archivos y 705 pruebas. `pnpm check:contrast`: 156 de 156. `pnpm tokens:build`.
  - Con Docker Desktop en marcha, `pnpm test:coverage`, con 50 archivos y 725 pruebas: 99,75 % de sentencias, 96,62 % de ramas, 100 % de funciones y 100 % de líneas; `TextField`, al 100 %.
  - `build:storybook`, con el aviso de tamaño de siempre, y `pnpm test:stories`, 141 de 141: 27 historias en 4 temas, la prueba de que hay historias y 32 de estilos calculados.
  - `pnpm test:e2e`, 18 de 18, y después `docker compose down`, sin borrar los volúmenes.
  - En la bóveda, `node prueba_catalogo.mjs`: 0 fallos.

  **Elecciones dentro de las decisiones:**
  - Los tamaños del icono suelto se llaman como los espacios de G1: `xs` (1 rem), `sm`, `md` (1,5 rem, el tamaño por defecto de E4), `lg` y `xl`.
  - El borde y el radio de la casilla siguen en px, como todos los bordes y radios de G1 y como los dibuja el tablero. El borde del radio sí va en rem, porque así lo decide D-CONTROLSCALE.
  - Con error, el campo conserva su borde de error al pasar el puntero y al pulsar, para que el error no desaparezca mientras se corrige. El error va a la distancia de la ayuda, `space.stack-2xs`, y la describe después de ella.

  **Preguntas para el PO:**
  - **El campo inactivo:** G2 lo dibuja en 15e con `text.disabled` (anexo B, exento), y el patrón del «Botón inactivo enfocable» usa `text.secondary`. Se conserva el de 15e, como pide D-CONTROLSTATES. ¿Se queda así, o se unifica con el botón?
  - **El mensaje de error de un campo:** G2 no tiene ninguno. La historia del error toma prestado `onboarding.error`. ¿Qué error lleva el campo de detalles de 14b, por ejemplo al pasar de 500 caracteres?
  - **El borde de 1,5 px en Chromium:** se dibuja a 1 px, así que el campo mide 50 px y los bordes de control son más finos que en G1. ¿Se acepta, o G1 revisa `border-width.control`?

  **Pendiente:**
  - La revisión nativa no se ejecutó, porque el encargo del redactor la excluye.
  - **Fuera del encargo, en la bóveda:** el generador del tablero, `G2/herramientas/sheets2.mjs`, y la copia de G3 en `G3/_fuente/g2/pantalla-18a.html` siguen escribiendo `aria-label="Aviso de racha en riesgo"` y el visto de 2,5. Si se regenera el tablero, vuelve el nombre anterior, y la prueba del catálogo lo detecta.
  - ADR-0009 nombra aún la 1.72.0 en una frase, como historia: se fijó por ser la última con más de un día publicada, hasta que Dependabot subió a la 1.73.0.

  **Tamaño:** unas 1.240 líneas escritas a mano en el código, sin contar este documento, y unas 180 en la bóveda, sin la salida de su prueba. De las del código, unas 640 son pruebas. Supera la guía de 400 porque junta once decisiones en dos repositorios, con sus tokens, pares y pruebas, un componente con sus historias, la prueba nueva en el navegador y tres avisos de la revisión del tramo 6.

- 2026-11-17 · **T6, tramo 7: las respuestas del PO.** Responde las tres preguntas anteriores con D-INACTIVE, D-FIELDLIMIT y D-BORDERS, y aprueba corregir el generador del tablero y la copia de G3 como parte de D-SWITCHNAME, todo en la tabla de decisiones. Ruta: delegada, con el mismo redactor, en las mismas ramas.

  **En el código:**
  - **Contraste** (`cb1babc`): la prueba ya medía `text.secondary` sobre `surface.alt`, pero solo como forma, el círculo del interruptor apagado. Ahora lo mide también como texto, el de todo control inactivo enfocable: 5,83:1 en claro, 8,93 en oscuro, 9,08 en alto contraste y 13,16 en oscuro con 7:1. `pnpm check:contrast`: 160 de 160.
  - **El campo inactivo** (`c5acd53`): `text.secondary` en lugar de `text.disabled`. Su pista ya era `text.secondary`, así que el inactivo deja de tener una regla propia para ella. La prueba en Chromium comprueba el texto, la pista, el fondo y el borde del campo inactivo.
  - **`maxLength`** (`764b662`): `TextField` lo pasa al campo, y las historias le dan los 500 de 14b. La historia del error se llama «Error variant (example message)» y explica que su mensaje es un ejemplo de la variante, no un error de este campo. El primer formulario con validación trae sus propios mensajes al catálogo de G2.
  - **ADR-0009 y las reglas de la web:** las tres decisiones, el inactivo en `text.secondary`, el límite de caracteres y cómo dibuja Chromium los bordes.

  **En la bóveda:**
  - `de8551f`: el campo de 15e del tablero pasa de `.btn-d` (`text.disabled`) a `.btn-a` (`text.secondary`), y G2 lo dice en § 0.2, en la fila de 15e y en el anexo B, con el límite de caracteres de D-FIELDLIMIT. La prueba del catálogo lo comprueba.
  - `5ee23ea`: el generador del tablero (`sheets2.mjs`) y la copia de 18a de G3 nombran el interruptor como el tablero. El trazo de 2,5 del visto no cambia.
  - `2ce514f`: G1 § 5 explica cómo dibuja Chromium los bordes de 1,5 y 2,5 px.
  - **El tablero no se regenera.** `build.mjs` escribe directamente en `G2_Tablero.html`, así que se compiló sobre una copia de seguridad y se restauró en el acto. Con el generador corregido, el interruptor coincide, pero quedan tres diferencias que no son de este cambio: la ruta del generador en el comentario de la cabecera, las variables de tema que los tokens de G1 ganaron desde la última compilación, y el campo de 15e, que `sheets1.mjs`, fuera del encargo, escribe aún con `.btn-d`.

  **Bordes en Chromium,** comprobado con Playwright: un borde de 1,5 px se dibuja como 1 px a 1×, 2× y 3×, y uno de 2,5 px como 2 px. El campo mide 50 px en las tres densidades.

  **Rojo y verde:**
  - Contraste: fallan 4 de 23 (la lista, el total de 44 en lugar de 48, el mínimo del texto inactivo y el total general de 156 en lugar de 160); luego, 23 de 23.
  - El campo inactivo: con `text.disabled`, falla 1 de 15 en Testing Library, y 4 de 32 en Chromium, el campo inactivo en cada tema; luego, todas.
  - `maxLength`: falla 1 de 17 (`maxLength` era -1) y `tsc` rechaza la prop; luego, 17 de 17.
  - Bóveda: con `.btn-d` en 15e, la prueba del catálogo da 1 fallo; luego, 0.

  **Comprobaciones observadas:**
  - `format:check`, `lint`, `lint:css` y `typecheck`.
  - `pnpm test`, con 46 archivos y 708 pruebas. `pnpm check:contrast`: 160 de 160.
  - Con Docker Desktop en marcha, `pnpm test:coverage`, con 50 archivos y 728 pruebas: 99,75 % de sentencias, 96,62 % de ramas, 100 % de funciones y 100 % de líneas.
  - `pnpm test:stories`, 141 de 141.
  - En la bóveda, `node prueba_catalogo.mjs`: 0 fallos.

  **Pendiente:**
  - La revisión nativa no se ejecutó, porque el encargo del redactor la excluye.
  - **Fuera del encargo, en la bóveda:** `G2/herramientas/sheets1.mjs` escribe aún el campo de 15e con `.btn-d`, y el tablero conserva la clase `.btn-d`, ya sin uso. El icono de enviar de 15e, oculto y sin foco, sigue en `text.disabled`.

  **Tamaño:** unas 150 líneas escritas a mano en el código, sin contar este documento, y unas 30 en la bóveda.

- 2026-11-17 · **T6, tramo 7: la revisión nativa.**
  - **Inline, antes de la revisión:** el generador del tablero (`G2/herramientas/sheets1.mjs`) escribía aún el campo de 15e con `.btn-d`, en `text.disabled`; ahora usa `.btn-a`, como el tablero (`3b05cc2`, en la bóveda).
  - **Revisión nativa** (`review-cb4594a75393cded`, riesgo medio, desde `5dbe25e`, unas 1.430 líneas en 30 archivos): aprobada sin correcciones con la lente de fiabilidad, sin partir el tramo. Quedan tres avisos que no bloquean, y pasan al tramo 8:
    - la prueba del límite de 500 solo comprueba la propiedad `maxLength`, no que el navegador corte al escribir o al pegar;
    - `TextField` no se protege de recibir `value` y `defaultValue` a la vez, ni `value` sin `onChange`;
    - la prueba en Chromium del campo inactivo pasa el puntero, pero no lo pulsa.

- 2026-11-18 · **T6, tramo 8, con un redactor delegado.** Ruta: delegada, porque toca más de 2 archivos no triviales: tres componentes con sus pruebas e historias, `TextField`, las e2e de las historias, la prueba de contraste, ADR-0009, las reglas y la skill. El PR #30 del tramo 7 sigue abierto, así que la rama `feat/m1-choice-controls` sale de la del tramo 7 en `b0ccdac`. En la bóveda no cambia nada: ningún componente contradice G2.

  **De la revisión del tramo 7:**
  - **El texto del campo, de una sola forma** (`6fa297b`): `TextField` recibe `value` con `onChange`, o como mucho `defaultValue`. Los tipos rechazan las dos mezclas, y unas props sin tipos lanzan `TEXT_FIELD_VALUE_AND_DEFAULT_VALUE` o `TEXT_FIELD_VALUE_WITHOUT_ON_CHANGE`, dos códigos nuevos de `CODES`. La comprobación lee las props en una función aparte, con los tipos abiertos, porque ESLint marca como imposible la misma comprobación sobre los tipos cerrados. Es la protección que piden las reglas de errores: un `CodedError` con su código, como `ICON_NAME_UNKNOWN`.
  - **El límite y el campo inactivo, en Chromium** (`f60038b`): el campo de 14b se para en 500 caracteres al escribir y al pegar, con el portapapeles real de Chromium, y el campo inactivo, al pulsarlo, conserva su aspecto y el foco y no deja escribir.

  **Contraste** (`41ac286`): `CHOICE_PAIRS`, 9 pares de forma más: el círculo y el visto del interruptor encendido sobre su pista en reposo, al pasar el puntero y al pulsar (5,46:1 como mínimo); `brand.primary-border`, el borde del interruptor encendido y de la opción elegida, frente a las tres superficies (4,54:1, sobre `surface.alt` en claro); el punto de la opción elegida sobre la tarjeta; el borde de la casilla sobre su fondo, y el anillo del radio sobre la tarjeta. `pnpm check:contrast`: 196 de 196.

  **`Checkbox`, con la skill `new-component`** (`e5869d9` y `87014da`):
  - **Dónde:** `shared/ui/atoms/checkbox/`, porque es un solo elemento con un `Icon`, con sus pruebas en `apps/web/test/shared/ui/atoms/checkbox/`.
  - **De dónde salen sus valores:** G2 § 0.2 y § 2 y las clases `.cbx` y `.cbox` del tablero. La caja, de `checkbox.size` (1,5 rem), con el borde `checkbox.border-width` (2 px) `checkbox.border`, el radio `checkbox.radius` (6 px) y el fondo `checkbox.background` (D-CONTROLSCALE). El visto `check` de Lucide en `checkbox.check`, a `icon.size.xs` y con `icon.stroke-width` (D-CHECK). La fila, de `checkbox.hit-min-height` (44 px), con el texto en `body-sm`, `space.stack-md` entre la caja y el texto y un relleno vertical de `(hit-min-height − checkbox.size) / 2`, los 10 px de `.cbx`. Los bordes de pasar el puntero y pulsar, `control.border-*`, y el hundimiento de `button.pressed-offset` (D-CONTROLSTATES). El inactivo, con el borde discontinuo de 1,5 `border.strong` de «Estados de los controles» (D-INACTIVE). El anillo de foco de G1 § 3.5.
  - **Catálogo:** `pago.pedido.empezar_ya`.
  - **Historias:** sin marcar, marcada, con el foco, inactiva, inactiva y marcada, y sobre las tres superficies. Las historias cambian al pulsarlas, como en una página.

  **`Switch`, con la skill** (`bbee4d9`):
  - **Dónde:** `shared/ui/molecules/switch/`, porque une la etiqueta, la ayuda y el control.
  - **De dónde salen sus valores:** G2 § 0.2 y § 5, las clases `.switch` y `.swt` y la fila de 18a. La pista de `switch.width` × `switch.height` (52 × 32 px), en un área táctil de `switch.hit-height` (44 px); el círculo de `switch.thumb-size` (26 px) a `(switch.height − switch.thumb-size) / 2` (3 px) de cada borde (D-CONTROLSIZES); el radio `radius.chip`. Apagado, la pista `surface.alt` con el borde interior de `border-width.control` `border.strong` y el círculo `text.secondary` (D-SWITCHOFF). Encendido, `brand.primary` con el borde `brand.primary-border`, el círculo `brand.on-primary` al final y el visto `check` a `icon.size.xs`, donde está el círculo apagado (D-CHECK). Al pasar el puntero y al pulsar, la pista encendida toma `brand.primary-hover` y `-pressed`, y el borde de la apagada, `control.border-*`. El movimiento, `motion.duration.fast` con `motion.easing.standard` (G1 § 6). La etiqueta en `body` y la ayuda en `caption` `text.secondary`, con `space.stack-2xs` entre las dos, la distancia de la ayuda del campo (14b), donde el tablero pone 2 px.
  - **Catálogo:** `racha.riesgo.ajuste` y `racha.riesgo.ajuste.ayuda` (D-SWITCHNAME).
  - **Historias:** apagado, encendido, con el foco, inactivo, inactivo y encendido, y sobre las tres superficies.

  **`OnboardingOptions`, con la skill** (`01e9428`):
  - **Dónde:** `shared/ui/molecules/onboarding-options/`, porque es el grupo de radio con sus tarjetas y lleva el teclado de todas.
  - **De dónde salen sus valores:** G2 § 0.2 y § 4 (PR-17), las clases `.opt` y `.rdot` y las pantallas 17a y 17b. La tarjeta, de `onboarding-option.min-height` (96 px) como mínimo, `surface.raised`, con el borde `onboarding-option.border-width` (1,5) `border.strong`, el radio `onboarding-option.radius` y el relleno de `.opt`, 16 px, que es `space.stack-lg`. Elegida, el borde `onboarding-option.border-width-selected` (2,5) `brand.primary-border`, el relleno de `space.stack-lg` menos lo que gana el borde, como el 15 de `.opt.on`, y el punto `radio.dot-size` en `brand.primary-text`. El radio, de `radio.size` con el anillo `radio.border-width` (D-CONTROLSIZES y D-CONTROLSCALE), `brand.primary-border` en la elegida como `.rdot.on`. Entre el radio y el texto, `space.stack-md` (D-SPACING14); entre el título y la ayuda, `space.stack-2xs`, los 4 px del tablero. El título en `body` con `font-weight.semibold` y la ayuda en `body-sm` `text.secondary`. Entre las tarjetas, `space.stack-md`, los 12 px del tablero.
  - **Catálogo:** `onboarding.pregunta`, `onboarding.opcion` y `onboarding.opcion.ayuda`, con `gusto` y `diario`.
  - **Historias:** sin responder (17a), con «A diario» elegida (17b), con el foco, inactiva, inactiva con una elegida, y sobre las tres superficies. Cada historia lleva la pregunta como título, que da nombre al grupo.

  **Estilos calculados en Chromium:** `e2e/stories/computed-styles.spec.ts` comprueba en los cuatro temas los tamaños, los colores de cada estado, los bordes al pasar el puntero y al pulsar, el hundimiento, el inactivo y el anillo de foco de los tres, el movimiento del interruptor con y sin movimiento reducido, y, fuera del bucle de los temas, la pregunta respondida solo con el teclado. `openStory` acepta ya el movimiento reducido.

  **Medido en Chromium:** la caja de la casilla mide 24 × 24 y la fila, 44 de alto; el interruptor, 52 × 32 en un área de 44, con el círculo de 26 a 3 px y el visto de 16 a 8 px de la pista; la tarjeta mide 96 de alto, y la elegida, lo mismo que la otra, con el relleno de 15 y el título en el mismo sitio. Chromium dibuja el borde de 1,5 como 1 px y el de 2,5 como 2 px (D-BORDERS), así que el borde y el relleno suman 17 px en las dos tarjetas.

  **Lo que encontró la prueba de axe:** al pintar con `border.subtle` el texto de los tres componentes, fallan las 4 historias activas de cada uno en los cuatro temas, 16 de 24, y pasan las 2 inactivas. axe salta el contraste de un control con `aria-disabled` y del texto que lo nombra, porque WCAG exime a los inactivos. G2 no los exime (D-INACTIVE), así que ese texto lo comprueban `tools/check-contrast.mjs` y los estilos calculados. Lo dicen ADR-0009, las reglas de la web y la skill.

  **Rojo y verde:**
  - El texto del campo: fallan 3 de 22 (las dos protecciones y la lista de `CODES`); luego, 22 de 22.
  - Contraste: fallan 5 de 27 (`CHOICE_PAIRS` no existía y el total era 160 en lugar de 196); luego, 27 de 27.
  - `Checkbox`: con el componente vacío, fallan 12 de 12; luego, 12 de 12. El borde inactivo de 1,5: falla 1 de 12 en Testing Library y 4 de 4 en Chromium; luego, todas.
  - `Switch`: con el componente vacío, fallan 16 de 16; luego, 16 de 16, tras corregir una expectativa a cómo escribe jsdom `inset: 0` (`0px`).
  - `OnboardingOptions`: con el componente vacío, fallan 19 de 20. La que pasa dice que la opción no tiene aspecto de error, una ausencia: con una regla de `aria-invalid`, falla. Luego, 20 de 20, tras comparar el `calc()` del relleno sin los saltos de línea del formateador.
  - Chromium: estas pruebas fijan un comportamiento que ya existía o se escribieron justo después de su componente, así que se probaron rompiéndolo. Sin `maxLength` y con el borde de pulsar en el campo inactivo, fallan 6 de 6; sin `readOnly`, 4 de 4. Con una regla rota por prueba, fallan 16 de 16 en la casilla, 28 de 28 en el interruptor y 25 de 25 en la opción, también el teclado sin mover el foco. Los archivos se restauraron.

  **Comprobaciones observadas:**
  - `format:check`, `lint`, `lint:css`, `lint:control` (14 reglas), `typecheck` y `check:no-coverage-ignore` (106 archivos).
  - `pnpm test`, con 49 archivos y 762 pruebas. `pnpm check:contrast`: 196 de 196.
  - Con Docker Desktop en marcha, `pnpm test:coverage`, con 53 archivos y 782 pruebas: 99,77 % de sentencias, 97,05 % de ramas, 100 % de funciones y 100 % de líneas; los tres componentes y `TextField`, al 100 %.
  - `build:storybook`, con el aviso de tamaño de siempre, y `pnpm test:stories`, 288 de 288 en 1,0 min: 45 historias en 4 temas, la prueba de que hay historias y 107 de estilos calculados.
  - `pnpm test:e2e`, 18 de 18, y después `docker compose down`, sin borrar los volúmenes.

  **Elecciones dentro de las decisiones:**
  - **Botones con su rol, no campos nativos:** la casilla, el interruptor y cada opción son un `<button>` con el rol de `checkbox`, `switch` o `radio`, como el tablero los nombra con `role`. Reciben el foco y el área táctil sin los estilos del navegador, el inactivo sigue recibiendo el foco sin cambiar, y nada envía un formulario por accidente. La página guarda el estado y lo devuelve; `onChange` solo dice qué pide cada pulsación.
  - **La opción, con el teclado de un grupo de radio nativo:** el tabulador se para una vez, en la elegida o en la primera, y las flechas pasan a la siguiente o a la anterior, dando la vuelta, y la eligen. Pulsar la elegida no avisa otra vez, como un radio nativo. Inactiva, las flechas mueven el foco para que se lean todas, pero no eligen.
  - **El nombre de cada opción es su título y su ayuda la describe,** en lugar del nombre con todo su contenido que da el tablero, para que un lector diga primero la opción y después su ayuda.
  - **La opción elegida conserva su borde de la marca** al pasar el puntero y al pulsar, como el campo con error conserva el suyo. Las demás toman los bordes de control.
  - **El radio se centra en la primera línea del título,** en lugar del `margin-top: 2px` del tablero, que no es un token.
  - **El borde interior del interruptor es un borde dibujado por `::before`,** no la sombra interior del tablero. Así el círculo no se mueve con el ancho del borde, el inactivo puede ser discontinuo y Chromium lo dibuja como los demás bordes de control (D-BORDERS).
  - **El interruptor inactivo y encendido** conserva el círculo al final y el visto, en `text.secondary` sobre `surface.alt`, y su etiqueta pasa a `text.secondary`, como el texto de todo control inactivo.
  - **El anillo de foco del interruptor** rodea la pista, no el área táctil de 44, para que siga su forma.
  - **Ningún `onInactiveClick`:** G2 no muestra ningún error al pulsar una casilla, un interruptor o una opción inactivos, así que solo el botón lo tiene.

  **Preguntas para el PO:**
  - **El visto del interruptor con el texto grande:** la pista está en px y no crece (D-CONTROLSCALE), pero el visto mide `icon.size.xs`, en rem, y sí crece (D-CHECK), como en el tablero, que lo dibuja a `16px*var(--e)` en una pista fija. Con el texto al doble, el visto mediría 32 px en una pista de 32 y llegaría al círculo. ¿Se fija el visto del interruptor en px, o crece el interruptor con el texto? Mientras tanto, el token que decidió D-CHECK.

  **Pendiente:**
  - La revisión nativa no se ejecutó, porque el encargo del redactor la excluye.
  - El PR del tramo 8, cuando el #30 se fusione y su base pueda ser `develop`.

  **Tamaño:** unas 2.640 líneas escritas a mano en el código, sin contar la documentación: unas 1.530 de pruebas (de ellas, unas 650 en Chromium), unas 290 de historias, unas 700 de los tres componentes y sus estilos, y el resto de `TextField`, el contraste y el catálogo. Supera la guía de 400 porque son tres componentes con sus pruebas, sus historias y sus estilos calculados en cuatro temas, y tres avisos de la revisión del tramo 7; partirlo dejaría un componente sin su prueba en el navegador o un aviso sin su componente.

- 2026-11-18 · **T6, tramo 8: la respuesta del PO.** Responde la pregunta del visto del interruptor con D-SWITCHCHECK, la opción recomendada, en la tabla de decisiones. Ruta: delegada, con el mismo redactor, en las mismas ramas.

  **En el código:**
  - **El token** (`c97f798`): `switch.check-size`, 16 px, en `packages/tokens`, solo con su valor y su tipo. El bloque común pasa de 383 a 384 variables, y el README de los tokens lo cuenta.
  - **El visto del interruptor** (`ed57d58`): toma `switch.check-size` en lugar de `icon.size.xs`, para su tamaño y para su sitio en la pista, donde está el círculo apagado. En Chromium, con la letra de la raíz al doble (32 px), el visto sigue midiendo 16 px, a 8 px de cada borde de la pista, mientras el de la casilla crece a 32 px, porque fuera del interruptor sigue D-CHECK. La prueba duplica el tamaño de la letra de la raíz, porque Playwright no puede cambiar el tamaño del texto del navegador.
  - **La skill** (`new-component`, 1.3): el paso 6 ya no dice que todas las historias fallen al pintar con `border.subtle`. Fallan las activas; las inactivas pasan, porque axe salta el contraste de un control con `aria-disabled` y del texto que lo nombra, y su contraste lo comprueban `tools/check-contrast.mjs` y los estilos calculados en Chromium.
  - **ADR-0009:** D-SWITCHCHECK en la tabla de decisiones, el interruptor y los estilos calculados.

  **En la bóveda,** en `main`, sin tocar `.obsidian/`:
  - `4cda155`, G1 y sus tokens: `switch.check-size` en `tokens/component/product.json`, con su descripción, y la del interruptor. G1 § 5 y el README de los tokens lo cuentan: 497 tokens por tema, 379 variables comunes y 59 por tema.
  - `2a51d1e`, G2: la fila del interruptor de § 0.2 da al visto `switch.check-size`, y la fila de `switch.*` del anexo A, sus 16 px. La prueba del catálogo sigue con 0 fallos y su salida no cambia.

  **Rojo y verde:**
  - Tokens: fallan 2 de 22 (383 variables comunes en lugar de 384, y ningún `--cc-switch-check-size`); luego, 33 de 33 en el proyecto de los tokens.
  - El interruptor: falla 1 de 16 en Testing Library (`var(--cc-icon-size-xs)` en lugar de `var(--cc-switch-check-size)`); luego, 16 de 16.
  - Chromium: con el CSS anterior, la prueba del texto al doble falla, con un visto de 32 px; luego, 53 de 53 en las historias del interruptor y esa prueba.

  **Comprobaciones observadas:**
  - `tokens:build`, `lint`, `lint:css`, `typecheck` y `format:check`.
  - `pnpm test`, con 49 archivos y 762 pruebas. `pnpm check:contrast`: 196 de 196.
  - `build:storybook` y `pnpm test:stories`, 289 de 289 en 56 s.
  - `pnpm test:coverage` no se ejecutó: Docker Desktop estaba parado, y el encargo pide no arrancarlo. Desde la medida anterior (99,77 %, 97,05 %, 100 % y 100 %) solo cambian CSS, un JSON de tokens y pruebas, nada del código que mide.
  - En la bóveda, `node prueba_catalogo.mjs`: 0 fallos.

- 2026-11-18 · **T6, tramo 8: la revisión nativa, en tres partes.**
  - El tramo entero, unas 2.850 líneas, superó el contexto de la revisión (`lens_context_budget_exceeded`, sin autoridad creada). El PO eligió partirlo en tres tramos de commits, con su consentimiento en cada uno:

    | Parte | Commits | Qué | Revisión | Resultado |
    | --- | --- | --- | --- | --- |
    | 1 | `6fa297b` a `e5869d9` | Los avisos del tramo 7, los pares de contraste y `Checkbox` | `review-9cf24f6c72119928` | Aprobada sin correcciones |
    | 2 | `bbee4d9` | `Switch` | `review-ac594074a8897d8f` | Aprobada sin correcciones |
    | 3 | `01e9428` a `7a6d924` | `OnboardingOptions`, la casilla inactiva, D-SWITCHCHECK, la skill y la documentación | `review-b41f96094c177eb8` | Aprobada sin correcciones |

  - Todas con riesgo medio y la lente de fiabilidad. Sus avisos, ninguno bloqueante, pasan al tramo 9.
  - **Con Docker Desktop en marcha, sobre `7a6d924`:** `pnpm test:coverage`, 53 archivos y 782 pruebas, con 99,77 % de sentencias, 97,05 % de ramas, 100 % de funciones y 100 % de líneas; `pnpm test:e2e`, 18 de 18.

- 2026-11-18 · El PO responde diecisiete preguntas sobre los cuatro últimos componentes, de D-NAVKEYS a D-OVERLAYWIDTH, en la tabla de decisiones. T6 pasa a tener cinco tramos: el 9, con esas decisiones, sus tokens y su texto de G1, G2 y el catálogo, la etiqueta de alérgeno, la barra de pestañas y los avisos de la revisión del tramo 8; y el 10, con la hoja, el diálogo y el aviso breve.

- 2026-11-18 · **T6, tramo 9, con un redactor delegado.** Ruta: delegada, porque toca más de 2 archivos no triviales en dos repositorios: la bóveda (G1, sus tokens, G2, su catálogo y la prueba del catálogo) y el código (tokens, contraste, dos componentes nuevos con sus pruebas e historias, tres del tramo 8, las e2e de las historias, ADR-0009, las reglas y la skill). El PR #31 del tramo 8 sigue abierto, así que la rama `feat/m1-tags-tabs` sale de la del tramo 8 en `2fd738b`.

  **De la revisión del tramo 8:**
  - **El estado, de una sola forma** (`a4468f3`): `Checkbox` y `Switch` reciben `checked` solo con `onChange`, como `TextField`. Los tipos rechazan la mezcla, y unas props sin tipos lanzan `CHECKBOX_CHECKED_WITHOUT_ON_CHANGE` o `SWITCH_CHECKED_WITHOUT_ON_CHANGE`. Una pulsación sin ninguno de los dos no cambia nada y no falla: la prueba lo lee en la ventana, donde React deja los errores de un manejador de eventos (`apps/web/test/shared/ui/errors-while.ts`). Las historias guardan el estado como una página, con sus props propias.
  - **La pregunta que no se puede contestar** (`a4468f3`): `OnboardingOptions` lanza `ONBOARDING_OPTIONS_EMPTY` sin opciones y `ONBOARDING_OPTION_UNNAMED` cuando el catálogo deja vacío el título de una opción, como `onboarding.opcion` con un valor que su `select` no conoce. La protección elegida: formatear antes cada título y fallar si queda vacío, en lugar de pintar un radio sin nombre. La ayuda vacía no se protege: solo dejaría una descripción vacía. Con una sola opción, el grupo tiene un alto del tabulador, y una pulsación o una flecha la eligen una vez.
  - **Los estilos calculados** (`e48f7fe`): fuera los tamaños del interruptor escritos a mano (`[52, 32, 44, 26, 3]`) y `'0.2s'`, que ya se comparan con sus tokens. `openStory` ya no comprueba `data-motion` en todas las pruebas: lo comprueba la del movimiento del interruptor, con movimiento completo y reducido.
  - **El anexo B de G2** gana los 9 pares de `CHOICE_PAIRS` (`c927035`, en la bóveda).

  **Tokens** (`254aaa4`): `color.overlay.border` en los cuatro temas (alias de `color.surface.raised` en los dos claros, `ref.color.neutral.48` y `.62` en los oscuros), `overlay.border-width` (1,5 px), `overlay.max-width` (30 rem), `sheet.handle-width` y `sheet.handle-height` (40 × 5 px) y `border-width.hairline` (1 px), solo con su valor y su tipo. El bloque común pasa de 384 a 389 variables, cada tema de 59 a 60 y los tokens `color` de 398 a 402. El README de los tokens lo cuenta.

  **Contraste** (`c14e028`): `OVERLAY_PAIRS`, 2 pares de forma, el borde de la hoja y del diálogo frente al velo `scrim.modal` compuesto sobre `surface.default` y frente a la hoja. La herramienta compone ahora un color translúcido sobre uno opaco, en sRGB y redondeado, como G1 mide el velo de la foto (`#140F0CB8` sobre `#FFFFFF` da `#555250`), y un par puede limitarse a unos temas. Estos dos solo se miden en los temas oscuros, porque en los claros el borde es `surface.raised` y no se ve: 3,65 y 3,02 en oscuro y 6,52 y 5,84 en oscuro a 7:1, los mínimos que dio el PO. En los claros, lo que separa la hoja del velo es su propia superficie: 5,51:1 en claro y 7,75:1 en claro a 7:1, medido a mano y no añadido. `pnpm check:contrast`: 200 de 200.

  **`AllergenTag`, con la skill `new-component`** (`c297cb8`):
  - **Dónde:** `shared/ui/atoms/allergen-tag/`, porque es un elemento con un `Icon` y una banda decorativa, con sus pruebas en `apps/web/test/shared/ui/atoms/allergen-tag/`.
  - **De dónde salen sus valores:** G1 § 3.4, G2 § 0.2 y § 10 y las clases `.alg` y `.band` del tablero. `allergen.*` con el borde `border-width.control`, `radius.badge`, `allergen-tag.min-height` y el texto en `typography.label`; `space.stack-sm` de hueco y `space.stack-md` al final (D-SMALLMEASURES); los 6 px del tablero encima y debajo del texto, `space.stack-xs`; el icono propio `alergeno`, o `calor-1` a `calor-3`, al tamaño de su texto (D-ICONSIZE), donde el tablero dibuja 16. La banda, de `allergen-tag.pattern-width` con un filete de `border-width.hairline` al final, y los patrones `.b-alg` y `.b-sp1` a `.b-sp3` del tablero en `allergen.border`.
  - **Catálogo:** `alergenos.contiene`, `alergenos.ninguno`, `picante.nivel` y los 14 `alergeno.*`.
  - **Historias:** «Contiene» con uno, con varios y con los 14; «Sin alérgenos»; los tres niveles de picante; y sobre las tres superficies.

  **`TabBar`, con la skill** (`e287860`):
  - **Dónde:** `shared/ui/molecules/tab-bar/`, porque une cuatro enlaces, cada uno con un `Icon` y su texto.
  - **De dónde salen sus valores:** el tablero de G2 (`.tabbar` y `.tab` en 18a, 19a, 20a, 20b, 21a, 21c y 24a), G1 § 4 (`tab`) y § 5 (`tabbar.*`). La barra en `surface.raised` con el filete de `border-width.hairline` en `border.subtle`; arriba, los 6 px del tablero, `space.stack-xs`, y a los lados sus 4, `space.stack-2xs`; debajo, `space.stack-xs` más la zona segura (D-SAFEAREA). La pestaña de `size.touch.detail`, el icono a `icon.size.md` y la etiqueta en `tabbar.label`, a `space.stack-2xs` (D-SMALLMEASURES). La abierta, en `brand.primary-text`, con `font-weight.extrabold` y la barra indicadora `tabbar.indicator-*` con `radius.chip`, en lo alto de la barra (D-TABSTATE). Los iconos `compass`, `search`, `book` y `user` de Lucide entran en `LUCIDE_ICONS`.
  - **Catálogo:** `nav.principal`, `nav.explorar`, `nav.buscar`, `nav.recetario` y `nav.perfil` (D-NAVKEYS).
  - **Historias:** cada pestaña abierta, con el foco y en el modo compacto.
  - **El modo compacto** (D-TABCOMPACT): la app todavía no tiene la marca. Los estilos ocultan las etiquetas bajo `data-text-scale="compact"` en la raíz, la marca que G2 § 12 da al guion previo a pintar, y la historia «Compact» la pone en su `beforeEach` y la quita después. El guion que la pone llega con ACC-1 (T7): `apps/web/public/theme.js` queda fuera de este encargo.

  **En la bóveda,** en `main`, sin tocar `.obsidian/`:
  - `8db7f1d`, G1 y sus tokens: `color.overlay.border` en § 3.1, con su contraste, el picante en § 3.4, el filete en § 5 y los tokens nuevos, con su descripción. G1 § 5 y el README de los tokens cuentan 503 tokens por tema, 384 variables comunes y 60 por tema.
  - `c927035`, G2: en § 0.2, el aviso breve (D-TOASTTIME, D-TOASTPLACE, D-OVERLAYWIDTH y D-OVERLAYMOTION), la hoja y el diálogo (D-OVERLAYBORDER, D-SMALLMEASURES, D-SAFEAREA, D-OVERLAYWIDTH, D-OVERLAYCLOSE, D-SHEETSWIPE, D-SHEETTALL y D-OVERLAYMOTION) y tres filas nuevas: los botones de icono de la cabecera (D-HEADERICON), la barra de pestañas y la etiqueta de alérgeno y de picante; en § 10, los nombres de los alérgenos, pendientes de Legal, y su punto abierto; en el anexo A, los tokens nuevos; en el anexo B, los 9 pares del tramo 8 y los 2 del borde. Como en D-STATUS, el texto dice qué valores del tablero sustituye, y el tablero no se redibuja.
  - `33f84ef`, el catálogo de G2: las 5 claves `nav.*` y las 14 `alergeno.*`, con la fuente en cada `uso` (Reg. (UE) 1169/2011, anexo II, comprobado en EUR-Lex el 18/11/2026) y la revisión pendiente de Legal. La copia que lee su prueba sigue idéntica, y la prueba comprueba los nombres del tablero, las 14 claves en el orden del anexo, su fuente y las listas unidas con `Intl.ListFormat`.

  **Rojo y verde:**
  - Avisos del tramo 8: fallan 7 de 62 (`CODES`, y dos pruebas de cada componente); luego, 62 de 62. Las pruebas del grupo de una opción y del clic sin `onChange` fijan un comportamiento que ya existía, así que se probaron rompiéndolo: con tres reglas rotas en `OnboardingOptions` (el alto del tabulador, la vuelta de las flechas y elegir otra vez la elegida) fallan 7, también las 3 de una opción; con un manejador que lanza sin `onChange`, la primera versión de la prueba del clic pasaba, porque React no lanza el error a quien hace clic, y por eso la prueba lee la ventana: ahora fallan 2 de 2. Los archivos se restauraron.
  - Tokens: fallan 4 de 35 (384 variables comunes en lugar de 389, 59 por tema en lugar de 60, ningún token nuevo y 398 colores en lugar de 402); luego, 35 de 35.
  - Contraste: fallan 14 de 34 (`OVERLAY_PAIRS`, `over` y `colorOf` no existían, y seis pruebas ya leían el color con `colorOf`); luego, 34 de 34, tras dar a una prueba nueva su propio control negativo.
  - `AllergenTag`: con el componente vacío, fallan 15 de 15 y la lista de `CODES`; luego, 18 de 18, tras corregir una ayuda de la prueba, que buscaba un `HTMLElement` donde hay un `SVGElement`.
  - `TabBar`: con el componente vacío, fallan 14 de 14 y la lista de `CODES`; luego, 17 de 17.
  - axe: con el texto en `border.subtle`, fallan las 8 historias de la etiqueta en los cuatro temas, 32 de 32, y 20 de las 24 de la barra: la compacta pasa, porque no tiene texto a la vista.
  - Chromium: las pruebas se escribieron justo después de su componente, así que se probaron rompiéndolo. En la etiqueta, con el hueco en `space.stack-xs` falla la de sus medidas en los cuatro temas, y con el filete en `text.primary` o el patrón del nivel 2 igual al del 1, la de la banda. El filete en `border.strong` no se nota, porque es el mismo color que `allergen.border` en los cuatro temas, ni en `border-width.control`, que Chromium dibuja a 1 px (D-BORDERS). En la barra, con cinco reglas rotas (el relleno de abajo, el peso de la abierta, el color al pulsar sin hundirse, la separación del anillo y `display: none` en el modo compacto), fallan 17 de 17. Los archivos se restauraron.
  - Bóveda: con la copia anterior del catálogo, la prueba da 28 fallos; luego, 0.

  **Comprobaciones observadas:**
  - `format:check`, `lint`, `lint:css`, `lint:control` (14 reglas), `typecheck` y `check:no-coverage-ignore` (113 archivos).
  - `pnpm test`, con 51 archivos y 811 pruebas. `pnpm check:contrast`: 200 de 200. `pnpm tokens:build`.
  - Con Docker Desktop en marcha, `pnpm test:coverage`, con 55 archivos y 831 pruebas: 99,79 % de sentencias, 97,31 % de ramas, 100 % de funciones y 100 % de líneas; `AllergenTag`, `TabBar`, `Checkbox`, `Switch` y `OnboardingOptions`, al 100 %.
  - `build:storybook`, con el aviso de tamaño de siempre, y `pnpm test:stories`, 370 de 370 en 2,2 min: 59 historias en 4 temas, la prueba de que hay historias y 133 de estilos calculados.
  - `pnpm test:e2e`, 18 de 18, y después `docker compose down`, sin borrar los volúmenes.
  - En la bóveda, `node prueba_catalogo.mjs`: 0 fallos.

  **Elecciones dentro de las decisiones:**
  - **Los alérgenos, en inglés en el código** (`gluten`, `crustaceans`, `eggs`… `molluscs`, los del anexo II en inglés), como manda el idioma del código, y con sus claves del catálogo en español (`alergeno.huevo`).
  - **«cacahuetes»,** la forma del anexo II (punto 5), para «cacahuete(s)». «huevo» queda en singular, como la lista del PO y el tablero, aunque el anexo dice «Huevos».
  - **La lista, como conjunción** de `Intl.ListFormat` («gluten, huevo y leche»; «gluten y soja»), el tipo que ya usa el catálogo de G2 en `nutricion.excluye`. Ningún tipo de `Intl.ListFormat` da las listas solo con comas del tablero («gluten, soja»).
  - **El patrón de la banda, en el módulo de CSS:** el dibujo del tablero, copiado como degradados en `allergen.border`, en lugar de cuatro archivos SVG. Sus medidas son las del dibujo, como las coordenadas de un icono.
  - **Valores del tablero que son tokens,** como pide la skill: los 6 px encima y debajo del texto de la etiqueta (`space.stack-xs`), y los 6 de arriba y los 4 de los lados de la barra de pestañas (`space.stack-xs` y `space.stack-2xs`). La barra indicadora queda en lo alto de la barra, a `-space.stack-xs` de la pestaña, como `top:-6px` en el tablero.
  - **`color.overlay.border` en claro, como referencia a `color.surface.raised`,** que se compila como `var(--cc-color-surface-raised)`, para que siga a la hoja si esta cambia. `overlay.border-width` va con su valor, 1,5 px, como lo da la decisión, y no como referencia a `border-width.control`.
  - **Los tokens de las hojas y del asa, en `product.json`,** junto a `toast`; el filete, en `global.json`, junto a los otros anchos de borde.
  - **La casilla y el interruptor inactivos** también fallan con `checked` sin `onChange`, como el campo inactivo, que no se exime.
  - **La barra de pestañas:** las pestañas se llaman `explore`, `search`, `recipes` y `profile` en el código; la página le da `current` y `hrefs`, porque la web aún no tiene rutas; los enlaces van en una lista (`<ul>`) dentro del `<nav>`; el estado se dibuja desde `aria-current`, así que el aspecto no puede separarse de lo que se anuncia.
  - **Ningún par nuevo para la etiqueta ni para la barra:** sus colores ya los mide G1 (anexo A: `allergen.fg` sobre `allergen.bg`, y `brand.primary-text` y `text.secondary` sobre `surface.raised`), y axe mide su texto en las historias.

  **Preguntas para el PO:**
  - **El aviso breve en Android:** G2 sigue diciendo que en Android respeta «Tiempo para actuar» (`getRecommendedTimeoutMillis`), que puede alargarlo, y D-TOASTTIME dice 6 s exactos. ¿Los 6 s exactos valen también en Android? La pausa con el foco desaparece, porque el aviso ya no tiene nada que reciba el foco. **Resuelta:** 6 s exactos en todas las plataformas (D-TOASTANDROID, 19/11/2026).
  - **El gesto rápido de la hoja** (D-SHEETSWIPE) no tiene velocidad. El tramo 10 la necesita: ¿qué velocidad hacia abajo cierra la hoja, y es un token? **Resuelta:** `motion.velocity.dismiss`, 0,5 px/ms (D-SWIPEVELOCITY, 19/11/2026).
  - **Valores del tramo 10 que G1, G2 y estas decisiones no dan:** el relleno del aviso breve (12 y 14 en el tablero), su tipografía (G2 dice «`body-sm` 600», que no es un rol de G1; el tablero dibuja 14/20 a 600, y `label` es 14/18 a 600), su icono (18 en G2, cuando un icono junto a un texto mide `1em` por D-ICONSIZE), el relleno de la hoja (8 arriba y 16 a los lados en el tablero), el hueco entre las partes de la hoja y del diálogo (12), el margen del asa (4 debajo) y el margen del diálogo a los lados (16). **Resuelta:** con tokens que ya existen (D-OVERLAYMEASURES, 19/11/2026).
  - **¿Lleva el aviso breve `color.overlay.border`?** D-OVERLAYBORDER no dice a qué superposiciones se aplica. Se mide en la hoja y en el diálogo, frente al velo y frente a la hoja; el aviso no tiene velo detrás. **Resuelta:** no lleva borde (D-TOASTBORDER, 19/11/2026).
  - **Las listas del tablero:** «Contiene: gluten, soja» frente a «Contiene: gluten y soja» de `Intl.ListFormat`. **Resuelta:** el PO confirma la conjunción (18/11/2026), y el tablero no se redibuja.

  **Pendiente:**
  - La revisión nativa no se ejecutó, porque el encargo del redactor la excluye.
  - El PR del tramo 9, cuando el #31 se fusione y su base pueda ser `develop`.
  - El guion previo a pintar que pone `data-text-scale="compact"` (ACC-1, T7).
  - La revisión de Legal de los 14 nombres de `alergeno.*`.

  **Tamaño:** unas 1.970 líneas escritas a mano en el código, sin contar la documentación: unas 750 de pruebas de Testing Library, del contraste y de los tokens, unas 290 en Chromium, unas 190 de historias, unas 550 de los componentes y sus estilos, y el resto de tokens, contraste y catálogo. En la bóveda, unas 220, sin la salida de su prueba ni la copia del catálogo. Supera la guía de 400 porque son diecisiete decisiones en dos repositorios, dos componentes con sus pruebas, sus historias y sus estilos calculados en cuatro temas, y cinco avisos de la revisión del tramo 8; partirlo dejaría un componente sin su prueba en el navegador o un token sin su par de contraste.

- 2026-11-19 · **T6, tramo 9: la respuesta del PO y la revisión nativa, en dos partes.**
  - **La respuesta del PO** a la quinta pregunta del redactor: la lista de alérgenos se une como conjunción («gluten, huevo y leche»), frente a las comas del tablero, que no se redibuja. Anotada en D-ALLERGENKEYS, en ADR-0009 y en G2 (`b402cc6` y `c66f8e3`). Las otras cuatro preguntas son del tramo 10.
  - **La revisión,** partida antes de empezar a petición del PO, porque el tramo (unas 2.150 líneas) se acercaba al límite que superó el tramo 8:

    | Parte | Commits | Qué | Revisión | Resultado |
    | --- | --- | --- | --- | --- |
    | 1 | `a4468f3` a `c297cb8` | Los avisos del tramo 8, los tokens, el contraste de los bordes de la hoja y `AllergenTag` | `review-994b2ae48be3a202` | Aprobada sin correcciones |
    | 2 | `e287860` a `b402cc6` | `TabBar` y la documentación | `review-8578dd4d5f5b6de8` | Aprobada sin correcciones |

  - Las dos con riesgo medio y la lente de fiabilidad. Sus avisos, ninguno bloqueante, pasan al tramo 10.

- 2026-11-19 · **El PO fusiona el #31 (`6226fcc`) y el #32 (`4ad8f48`)** y publica la bóveda hasta `6f2449b`.

- 2026-11-19 · **T6, tramo 10, con un redactor delegado.** Ruta: delegada, porque toca más de 2 archivos no triviales en dos repositorios: la bóveda (G1, sus tokens, G2 y su catálogo) y el código (un token, tres componentes nuevos con sus pruebas e historias, `Button`, `TabBar`, la prueba de contraste, las e2e de las historias, ADR-0009, las reglas y la skill). La rama `feat/m1-overlays` sale de la del tramo 9 en `119e033`.

  **Las cuatro respuestas del PO del 19/11/2026** (`9e2c48b`), en la tabla de decisiones y en ADR-0009, y las cuatro preguntas del tramo 9, marcadas como resueltas:
  - **D-TOASTANDROID:** 6 s exactos en todas las plataformas.
  - **D-SWIPEVELOCITY:** el token `motion.velocity.dismiss`, 0,5 px/ms, en `packages/tokens` con su prueba, solo con su valor y su tipo (`number`, como `icon.stroke-width`). El bloque común pasa de 389 a 390 variables, y el README de los tokens lo cuenta.
  - **D-OVERLAYMEASURES** y **D-TOASTBORDER**, sin tokens nuevos.

  **En la bóveda,** en `main`, sin tocar `.obsidian/`, ya publicados:
  - `1462af6`, G1 y sus tokens: `motion.velocity.dismiss` en § 6 y en `tokens/motion.json`, con su descripción; G1 y el README de los tokens cuentan 504 tokens por tema, 385 variables comunes y 60 por tema. La fila y la descripción de `motion.duration.toast-min` dicen ya lo que deciden D-TOASTTIME y D-TOASTANDROID: 6 s exactos, con la pausa del puntero y sin la del foco.
  - `6f2449b`, G2 y su catálogo: en § 0.2, las medidas del aviso, la hoja y el diálogo, el aviso sin borde, la velocidad del gesto y la línea de Android corregida; en el anexo A, el token nuevo; dos filas del registro de cambios que se apoyaban en la línea de Android, anotadas; el `uso` de `moderacion.bloquear.hecho` dice «6 s exactos» en lugar de «como mínimo», en el catálogo y en la copia que lee su prueba, que sigue idéntica.

  **De la revisión del tramo 9** (`571dd80`):
  - `TabBar` lanza `TAB_BAR_HREF_MISSING`, un código nuevo de `CODES`, sin destinos, sin el de una pestaña o con uno vacío, en lugar de fallar con un objeto ausente o de dibujar un enlace que no lleva a ninguna parte.
  - `AllergenTag` gana pruebas de las tres defensas sin cubrir: `allergens` ausente, un alérgeno que no es texto y un nivel de picante que no es número. Las dos últimas usan valores que se leen como una clave conocida, `['gluten']` y `'1'`, para que solo las rechace la defensa del tipo.

  **El diálogo, con la skill `new-component`** (`40a1b28`):
  - **Dónde:** `shared/ui/molecules/dialog/`, con sus pruebas en `apps/web/test/shared/ui/molecules/dialog/`.
  - **Qué es:** un `<dialog>` nativo abierto con `showModal()`, con el rol `alertdialog`, como los diálogos de G2 (14c, 15d y 16f), nombrado por su título y descrito por su cuerpo. El navegador lo pone por encima de la página, deja inerte lo de detrás y dibuja el velo como `::backdrop`.
  - **De dónde salen sus valores:** G2 § 0.2 y § 0.5, la clase `.dialog` del tablero, 14c y 16f. `surface.raised` con el borde de las superposiciones, `radius.card`, relleno `space.stack-lg` y `space.stack-md` entre sus partes (D-SMALLMEASURES y D-OVERLAYMEASURES), `space.gutter` a los lados y como mucho `overlay.max-width`, centrado (D-OVERLAYWIDTH). El título, en el rol `h2` de G1. Las dos opciones, del mismo ancho y a `space.stack-sm`: primero la que no cambia nada, el botón neutro de 52, y después la confirmación, seria o principal. En el modo compacto ocupa el alto disponible, a `space.stack-md` de arriba y de abajo.
  - **Foco:** en la opción que no cambia nada o, si el diálogo se desplaza (en el modo compacto o porque su contenido no cabe), en el título, con `tabIndex={-1}` y el anillo de G1; al cerrar, vuelve a lo que lo abrió. Lo hace un gancho compartido con la hoja, `shared/ui/modal/use-modal.ts`, y para ello `Button` entrega su elemento a una `ref`.
  - **Cerrar** (D-OVERLAYCLOSE): Escape hace lo que la opción que no cambia nada y la página lo cierra; el velo no lo cierra.
  - **Catálogo:** `moderacion.bloquear`, `moderacion.bloquear.dialogo.titulo`, `.puntos` y `.nota`, `chef.plan.titulo`, `.consumo`, `.tandas` y `.generar`.
  - **Historias:** 14c (serio), 16f (principal) y el modo compacto.

  **La hoja, con la skill** (`63997ef` y `21a9e41`):
  - **Dónde:** `shared/ui/molecules/sheet/`.
  - **Qué es:** un `<dialog>` modal nombrado por su título, con el asa, la cabecera con el título y «Cerrar», su contenido y sus botones. El `<dialog>` solo contiene su panel, así que un toque que empieza y acaba en el propio `<dialog>` es un toque en el velo.
  - **De dónde salen sus valores:** G2 § 0.2, 14b y las clases `.sheetp` y `.handle` del tablero. El borde de las superposiciones, `radius.card` arriba, relleno `space.stack-sm` arriba y `space.gutter` a los lados (D-OVERLAYMEASURES), `space.stack-lg` más la zona segura abajo (D-SAFEAREA), `space.stack-md` entre sus partes, el asa de `sheet.handle-*` con `radius.chip` y `space.stack-2xs` debajo, «Cerrar» de 44 × 44 con `x` de Lucide a `icon.size.md` (D-HEADERICON), los botones a `space.stack-sm` y como mucho `overlay.max-width`, centrada. Llega como mucho a `space.stack-md` de arriba y su contenido se desplaza (D-SHEETTALL).
  - **Cerrar** (D-OVERLAYCLOSE): «Cerrar», Escape, el velo y el arrastre piden a la página que la cierre.
  - **Arrastre** (D-SHEETSWIPE y D-SWIPEVELOCITY): solo empieza en el asa o en la cabecera, nunca en «Cerrar», y la hoja sigue al puntero, nunca por encima de donde descansa. Al soltarla, se cierra si bajó más de un tercio de su alto o si su último movimiento iba hacia abajo a `motion.velocity.dismiss` o más; si no, vuelve en `motion.duration.fast`. La velocidad la lee de su token `shared/ui/tokens/read-token.ts`, que lanza `TOKEN_UNREADABLE`, un código nuevo, si la página no lo tiene.
  - **Foco:** en «Cerrar», la opción que no cambia nada, o en el título si se desplaza (D-SHEETTALL), con el mismo gancho que el diálogo.
  - **Catálogo:** `comun.cerrar`, `moderacion.reportar`, `moderacion.reporte.intro`, `.declaracion` y `.enviar`.
  - **Historias:** 14b, con la introducción, el campo de detalles, la declaración y «Enviar reporte», y el modo compacto.

  **El aviso breve, con la skill** (`7e84a34`):
  - **Dónde:** `shared/ui/molecules/toast/`.
  - **Qué es:** una región viva cortés (`role="status"`) que está en la página antes de cualquier aviso (G2 § 0.5); cada aviso, con un `id` nuevo, sustituye al que se ve en la misma región.
  - **De dónde salen sus valores:** G2 § 0.2, 14d y la clase `.toast` del tablero. Los colores y el radio de `toast.*`, sin borde (D-TOASTBORDER), relleno `space.stack-md`, `body-sm` con `font-weight.semibold`, el visto `check` del tablero a `1em` y `space.stack-sm` entre los dos (D-OVERLAYMEASURES y D-SMALLMEASURES), y como mucho `overlay.max-width`, centrado.
  - **Tiempo** (D-TOASTTIME y D-TOASTANDROID): exactamente `motion.duration.toast-min`, leído de su token; con el puntero encima se detiene, y al salir vuelve a empezar desde 6 s. Sin botón de cerrar y sin nada que reciba el foco. Volver a dibujar el mismo aviso no cambia nada.
  - **Sitio** (D-TOASTPLACE): lo pone la página; las historias lo ponen a `space.stack-lg` por encima de la zona segura y de la barra de pestañas.
  - **Catálogo:** `moderacion.bloquear.hecho`, `moderacion.desbloquear.hecho` y `moderacion.desbloquear`.
  - **Historias:** sobre la zona segura y sobre la barra de pestañas, con dos botones que muestran un aviso nuevo.

  **Movimiento** (D-OVERLAYMOTION): con `@starting-style` y transiciones discretas de `display` y `overlay`, el navegador dibuja la entrada y la salida sin código. El diálogo y el aviso se funden y suben `motion.distance.screen-enter`, en `base` al entrar y `fast` al salir; la hoja sube en `slow` y baja en `base`. Con movimiento reducido, los tokens dan un fundido de 150 ms o nada, y la hoja no se desliza: se queda donde está y se funde al salir. Las historias terminan el movimiento de entrada (`document.getAnimations()`), para que axe lea los colores finales y no un fotograma del fundido; abrirlas otra vez con su botón muestra el movimiento.

  **Contraste** (`7e84a34`): `TOAST_PAIRS`, 1 par de forma más, el relleno del aviso frente a `surface.alt`, la única superficie en la que el anexo A de G1 no lo mide en tres de los cuatro temas. Ya los miden: frente al lienzo, `PAIRS`; frente a la tarjeta, el anexo A, como `text.primary`; el asa, `border.strong` sobre la hoja, el anillo del radio de `CHOICE_PAIRS`; el borde de la hoja y del diálogo, `OVERLAY_PAIRS`; el icono de «Cerrar», `text.primary` sobre la hoja, el anexo A. `pnpm check:contrast`: 204 de 204.

  **jsdom 31** no tiene `showModal()` ni `close()`: `apps/web/test/setup.ts` añade dos sustitutos que solo ponen o quitan `open` y lanzan `close`. `rulesOf` lee también `@starting-style`. Lo que hace un `<dialog>` modal además (la capa superior, la página inerte, Escape y el foco que vuelve) se prueba en Chromium.

  **La skill y las reglas:** `new-component` (1.5) gana en sus fuentes el diálogo, la hoja y el aviso como modelos, el `<dialog>` nativo, el lector de tokens para un valor que manda en el guion, y que las historias de una superposición terminen su movimiento de entrada antes de axe. `.claude/rules/web.md` dice cómo se usan los tres, que la barra de pestañas falla sin destinos y el par nuevo de contraste.

  **Estilos calculados en Chromium:** `e2e/stories/computed-styles.spec.ts` comprueba en los cuatro temas las medidas, los colores, el borde, el velo, el anillo de foco y el sitio de los tres, y fuera del bucle de los temas:
  - el diálogo: el foco dentro mientras está abierto, la página de detrás inerte, Escape, que el velo no lo cierra, el foco en el título cuando no cabe y en el modo compacto, su alto en ese modo y el movimiento, también reducido;
  - la hoja: el foco, Escape, el velo, un arrastre lento de más de un tercio, un gesto rápido de exactamente 0,5 px/ms y otro un poco más lento, un arrastre corto y lento que vuelve en `fast`, que arrastrar su contenido no la mueve, el modo compacto con el texto al 200 % y el movimiento, también reducido. Los gestos rápidos llevan sus tiempos escritos en los eventos, así que su velocidad no depende de lo rápida que vaya la prueba;
  - el aviso: que se va a los 6 s y no antes, la pausa con el puntero, un aviso nuevo en la misma región, que no recibe el foco y el movimiento, también reducido, con el reloj de Playwright.

  **Rojo y verde:**
  - Tokens: fallan 2 de 36 (389 variables comunes en lugar de 390 y ningún `--cc-motion-velocity-dismiss`); luego, 36 de 36.
  - `TabBar`: fallan 4 de 20 (los tres casos y la lista de `CODES`); luego, 20 de 20. Las pruebas de `AllergenTag` fijan un comportamiento que ya existía: al quitar cada defensa, falla su prueba y ninguna otra (1 de 18 cada vez).
  - `rulesOf` con `@starting-style`: sin leerlo, falla 1 de 3; luego, 3 de 3.
  - El diálogo: con el componente vacío, fallan 15 de 16 (la que pasa dice que cerrado no está en la página), la `ref` de `Button` y la lista de `CODES`; luego, 58 de 58 en esos archivos.
  - La hoja: con el componente vacío, fallan 30 de 31 y la lista de `CODES`, y 11 de 11 en el lector de tokens; luego, todas. La prueba de una pausa antes de soltar falla con la primera fórmula de la velocidad, que solo miraba los dos últimos movimientos. Para cubrir la última rama, la prueba de un `pointercancel` sin arrastre falla al quitar su defensa (1 de 33).
  - El aviso: con el componente vacío, fallan 13 de 13; el contraste, 2 de 36 (`TOAST_PAIRS` no existía y el total era 200 en lugar de 204); luego, 13 de 13 y 36 de 36.
  - axe: con el texto del diálogo y de la hoja en `border.subtle`, fallan sus 12 y 8 historias en los cuatro temas. En el aviso, `border.subtle` sigue pasando en claro y oscuro, porque su relleno es el contrario; con `text.secondary`, fallan sus 8 historias en los cuatro temas.
  - Chromium: las pruebas se escribieron justo después de cada componente, así que se probaron rompiéndolo. En el diálogo, con seis reglas rotas y `show()` en lugar de `showModal()`, fallan 25 de 27; en la hoja, con catorce, 24 de 26; en el aviso, con nueve, 18 de 22. Las que pasan miran lo que esas reglas no tocan. Los archivos se restauraron.

  **Comprobaciones observadas** (sobre `21a9e41` y el commit de la documentación):
  - `format:check`, `lint`, `lint:css`, `lint:control` (14 reglas), `typecheck`, `check:no-coverage-ignore` (127 archivos) y `tokens:build`.
  - `pnpm test`, con 55 archivos y 894 pruebas. `pnpm check:contrast`: 204 de 204.
  - `build:storybook`, con el aviso de tamaño de siempre, y `pnpm test:stories`, 445 de 445 en 2,0 min: 66 historias en 4 temas, la prueba de que hay historias y 180 de estilos calculados.
  - `pnpm test:coverage` y `pnpm test:e2e` no se ejecutaron: Docker Desktop estaba parado, y el encargo pide no arrancarlo. Con la configuración de la web, sin Docker, el código de `apps/web/src` mide 99,75 % de sentencias, 98,24 % de ramas, 100 % de funciones y 100 % de líneas, y los tres componentes, `use-modal.ts`, `read-token.ts`, `Button`, `TabBar` y `AllergenTag`, el 100 %.
  - En la bóveda, `node prueba_catalogo.mjs`: 0 fallos.

  **Elecciones dentro de las decisiones:**
  - **`<dialog>` nativo, sin trampa de foco propia:** el navegador deja inerte la página de detrás, así que el tabulador recorre el diálogo, sale al navegador desde el final y vuelve al principio, sin llegar nunca a la página. Es el comportamiento del navegador y deja salir con Escape (EN 301 549).
  - **La página decide si está abierto:** `open` viene de la página; Escape, el velo, «Cerrar» y el arrastre solo se lo piden, y Escape no cierra por su cuenta.
  - **El foco va al título también cuando el contenido no cabe,** además de en el modo compacto, como dice G2 § 0.5 («o contenido más alto que el diálogo»).
  - **El diálogo y la hoja llegan como mucho a `space.stack-md` del borde en todos los modos,** no solo con `e` ≥ 1,5, para que su contenido siempre se pueda alcanzar; en el modo compacto, el diálogo además ocupa todo el alto, como el tablero.
  - **El diálogo siempre es `alertdialog`,** como 14c, 15d y 16f, y su opción que no cambia nada siempre es el botón neutro, como 14c y 16f. La confirmación es seria o principal (`confirmVariant`).
  - **Valores del tablero que son tokens,** como pide la skill: el hueco de 8 entre el título y «Cerrar» (`space.stack-sm`); el botón de cerrar redondo, con `radius.chip`, y en `text.primary`, como `.ib`.
  - **La velocidad del gesto** es la del último movimiento, medida hasta que se suelta: un dedo que se para antes de soltar no tiene velocidad, sin otro valor que G1 no da. El desplazamiento del arrastre lo pone el guion como `--sheet-drag`, que es la posición del puntero y no un valor de G1.
  - **El aviso** recibe `{ id, textId, values }`: un `id` nuevo es un aviso nuevo, también con el mismo texto. El visto `check` es el que dibuja el tablero de 14d.
  - **Un lector de tokens para el guion,** `read-token.ts`, para los dos valores de G1 que mandan sobre lo que hace un componente y no solo sobre cómo se ve: los 6 s del aviso y la velocidad de la hoja.
  - **La línea de G1 de `motion.duration.toast-min`** decía «tiempo mínimo» y «se pausa con foco o puntero»; se corrige con D-TOASTTIME y D-TOASTANDROID, igual que el `uso` del catálogo.

  **Preguntas para el PO:**
  - **El foco inicial de 14b:** G2 dice que, al abrir la hoja de reporte, el foco entra en el título. El encargo pide la regla del diálogo, así que la hoja lo pone en «Cerrar» salvo que se desplace. ¿Se corrige 14b, o la hoja enfoca siempre el título? **Resuelta:** siempre el título (D-SHEETFOCUS, 19/11/2026).
  - **La nota del tablero de 14d** dice «dura 6 s como mínimo». G2 y el catálogo ya dicen «6 s exactos», pero `G2_Tablero.html` está fuera del encargo. ¿Se corrige? **Resuelta:** sí, en el generador y en el tablero (19/11/2026).
  - **Los botones apilados de 15d:** G2 dibuja ahí dos botones apilados del mismo ancho. El diálogo los pone uno al lado del otro, como 14c y 16f. ¿Se apilan en 15d, o en el modo compacto? **Resuelta:** en los dos (D-DIALOGSTACK, 19/11/2026).
  - **«Cancelar» en la hoja de 14b:** el tablero lo dibuja como un botón de texto (`.btn-t`), que `Button` no tiene. La historia solo lleva «Enviar reporte», porque «Cerrar» ya es la opción que no cambia nada. ¿La hoja lleva también «Cancelar», y con qué botón? **Resuelta:** sí, el secundario neutro, como dice G2 § 14 (19/11/2026).
  - **El botón de cerrar al pasar el puntero y al pulsar:** D-HEADERICON no lo dice, así que no cambia. ¿Se hunde 1 px al pulsarlo, como el neutro? **Resuelta:** sí, y sin color al pasar el puntero (D-HEADERICONSTATE, 19/11/2026).

  **Pendiente:**
  - La revisión nativa no se ejecutó, porque el encargo del redactor la excluye.
  - `pnpm test:coverage` y `pnpm test:e2e`, con Docker Desktop en marcha.
  - El guion previo a pintar que pone `data-text-scale="compact"` (ACC-1, T7).

  **Tamaño:** unas 3.700 líneas escritas a mano en el código, sin contar la documentación: unas 1.360 de pruebas de Testing Library, de los tokens y del contraste, unas 950 en Chromium, unas 430 de historias, unas 920 de código y estilos (los tres componentes, el gancho, el lector de tokens, `Button`, `TabBar`, `CODES`, el token y la prueba de contraste), y el resto, del catálogo y de las decisiones. En la bóveda, unas 30, sin la salida de su prueba ni la copia del catálogo. Supera la guía de 400 porque son tres componentes con sus pruebas, sus historias y sus estilos calculados en cuatro temas, más el token y dos avisos de la revisión del tramo 9; cada componente va en sus propios commits para partir la revisión por tramos de commits.

- 2026-11-19 · **T6, tramo 10: las respuestas del PO a sus cinco preguntas,** con el mismo redactor, en las mismas ramas y con commits nuevos encima, sin reescribir los anteriores, para que la revisión pueda partirse por tramos de commits. Ruta: delegada.

  **Las decisiones** (`a50141b`), en la tabla de decisiones y en ADR-0009: D-SHEETFOCUS, D-DIALOGSTACK y D-HEADERICONSTATE. Las otras dos respuestas no necesitan decisión: «Cancelar» en 14b es el secundario neutro, como dice G2 § 14 (línea 188) y la regla de los botones de las superficies serias, y el botón de texto del tablero es una discrepancia; y la nota de 14d del tablero se corrige.

  **En el código:**
  - **La hoja abre con el foco en su título** (`07543e2`, D-SHEETFOCUS), con `tabIndex={-1}` y el anillo de G1, con cualquier tamaño de texto, como 14b; el primer tabulador llega a «Cerrar», y al cerrar el foco vuelve a lo que la abrió. «Primero la opción que no cambia nada, y el título si se desplaza» es solo del diálogo, así que esa regla pasa del gancho compartido a `Dialog`: `useModal` recibe ahora el foco de cada modal como una función.
  - **Las opciones del diálogo se apilan** (`0dd20c3`, D-DIALOGSTACK) a todo el ancho y del mismo ancho con la opción nueva `stacked`, como 15d, y siempre en el modo compacto, en el orden y con el hueco del `.stack` de 15d en el tablero: arriba la opción que no cambia nada, a `space.stack-sm`. La historia nueva «Stacked» es 15d, «¿Cancelar Premium?» con App Store y las muestras del tablero, con sus siete claves de G2 (`pago.cancelar.entrada`, `.titulo`, `.puntos`, `.sin_usar`, `.libros` y `.mantener`, y `pago.cancelar`). No se construye el icono que el tablero dibuja detrás de «Cancelar en App Store», que ninguna decisión nombra.
  - **«Cerrar» se hunde al pulsarlo** (`597e3c2`, D-HEADERICONSTATE), como el botón neutro, sin color propio al pasar el puntero ni al pulsar.
  - **«Cancelar» en la historia de 14b** (`f291e6c`): el secundario neutro, debajo de «Enviar reporte», en el orden del tablero. `actions` sigue siendo un hueco de la página.

  **En la bóveda,** en `main`, encima de `6f2449b`, sin tocar `.obsidian/`:
  - `e1dbc9b`, G2: en § 0.2, la fila «Hoja y diálogo» dice que la regla del foco inicial es del diálogo y que la hoja abre siempre en su título; D-SHEETTALL ya no dice que la hoja siga al diálogo en el foco; los botones del diálogo, uno al lado del otro o apilados; y, junto a D-HEADERICON, los estados de los botones de icono de la cabecera. § 0.5 aclara el foco de la hoja.
  - `9f02582`, la nota de 14d del tablero: «dura 6 s exactos en todas las plataformas: con el puntero encima se detiene…», en el generador (`G2/herramientas/sheets1.mjs`) y en `G2_Tablero.html`, cuyo diff solo cambia esa nota. **Lo que encontró la regeneración:** `node build.mjs` da la misma nota, byte a byte, pero también reescribe la ruta del generador en el comentario de la cabecera y las variables de los temas, que siguen a los tokens de G1 ganados desde que se generó el tablero (`control.border-*`, `overlay.border` y la sombra en hexadecimal). Por eso el tablero se corrigió solo en esa nota, y esa diferencia queda anotada. `Revisiones_G2/E09_Accesibilidad_i18n.md` no se toca.

  **Rojo y verde:**
  - El foco de la hoja: en jsdom falla 1 de 33 (el foco en «Cerrar» con el texto normal); en Chromium, 5 de 18 (el anillo del título en los cuatro temas y el foco al abrirla con su botón). Luego, 264 de 264 en `shared/ui` y 53 de 53 pruebas del diálogo y de la hoja en Chromium.
  - Las opciones apiladas: en jsdom fallan 2 de 18 (ni clase `stacked` ni regla); en Chromium, las dos pruebas nuevas (sin historia, y las opciones del modo compacto una al lado de la otra a 320 px). Luego, 18 de 18 y 33 de 33 en Chromium, con axe de la historia nueva en los cuatro temas. Chromium comprueba, a 320 px y con el texto al 200 %, que las opciones del modo compacto se apilan a todo el ancho, que «Cancelar» y «Bloquear» caben en una línea y que nada se sale de la página.
  - «Cerrar» al pulsarlo: en jsdom falla 1 de 34 (ninguna regla `:active`); en Chromium, la prueba nueva en los cuatro temas. Luego, 34 de 34 y 30 de 30.
  - «Cancelar» en 14b: en Chromium fallan la prueba de las medidas de la hoja en los cuatro temas y la prueba nueva de «Cancelar»; luego, 33 de 33.
  - Bóveda: la prueba del catálogo sigue con 0 fallos.

  **Comprobaciones observadas** (sobre `f291e6c`, con la documentación de este progreso aún sin commit):
  - `format:check`, `lint`, `lint:css`, `lint:control` (14 reglas), `typecheck`, `check:no-coverage-ignore` (127 archivos) y `tokens:build`.
  - `pnpm test`, con 55 archivos y 898 pruebas. `pnpm check:contrast`: 204 de 204.
  - Con Docker Desktop en marcha, `pnpm test:coverage`, con 59 archivos y 918 pruebas: 99,84 % de sentencias, 97,67 % de ramas, 100 % de funciones y 100 % de líneas; los tres componentes, `use-modal.ts`, `read-token.ts`, `Button`, `TabBar` y `AllergenTag`, al 100 %.
  - `build:storybook`, con el aviso de tamaño de siempre, y `pnpm test:stories`, 456 de 456 en 1,9 min: 67 historias en 4 temas, la prueba de que hay historias y 187 de estilos calculados.
  - `pnpm test:e2e`, 18 de 18, y después `docker compose down`, sin borrar los volúmenes.
  - En la bóveda, `node prueba_catalogo.mjs`: 0 fallos.

  **Pendiente:**
  - La revisión nativa no se ejecutó, porque el encargo del redactor la excluye.
  - El guion previo a pintar que pone `data-text-scale="compact"` (ACC-1, T7).
  - Regenerar el tablero de G2 entero con los tokens actuales, si el PO lo quiere: hoy cambiaría la cabecera y las variables de los temas, no solo la nota.

  **Tamaño:** unas 376 líneas escritas a mano en el código, sin contar la documentación (las 10 de las decisiones y este progreso): 109 del foco de la hoja, 184 de las opciones apiladas, 49 de «Cerrar» y 34 de «Cancelar»; de ellas, unas 150 en Chromium y unas 70 de historias. En la bóveda, 10.

- 2026-11-22 · **T6, tramo 10: la revisión nativa, parte 1, sin cerrar.** Ruta: directa, por el padre, porque la corrección es una prueba y un comentario ya entendidos.
  - **Partición:** cuatro partes seguidas. La que proponía el redactor no lo era, porque `7e84a34`, el aviso breve, va entre `63997ef` y `21a9e41`.

    | Parte | Commits | Qué |
    | --- | --- | --- |
    | 1 | `9e2c48b` a `40a1b28` | El token, las respuestas, los avisos del tramo 9 y el diálogo |
    | 2 | `63997ef` | La hoja |
    | 3 | `7e84a34` a `c986a8b` | El aviso breve, la prueba de más de la hoja y la documentación |
    | 4 | `a50141b` a la punta | Las respuestas del PO al tramo y la corrección de la parte 1 |

  - **Parte 1** (`review-899cd137a098a8e6`, riesgo medio, lente de fiabilidad, con el consentimiento del PO): un hallazgo crítico, `R3-dialog-serious-button-height`, según el cual el botón serio del diálogo, sin `size="detail"`, quedaría más bajo que el otro. **Es falso:**
    - `Button` no admite tamaño en la variante seria (`size?: never`);
    - `button.serious-height` es `size.touch.detail`, 52 px, el mismo valor que `button.height-detail`;
    - la fila estira las dos opciones a la misma altura.
  - **La corrección obligatoria** (`ed8dc64`, sobre `40a1b28`): la prueba de Chromium de las medidas del diálogo mide también la segunda opción, y un comentario en `dialog.tsx` dice por qué el botón serio no lleva tamaño. Las comprobaciones nuevas pasan con el código anterior; con la altura del botón serio y el estiramiento rotos a propósito, la segunda opción mide 38 px y la prueba falla. En verde, 27 de 27 pruebas del diálogo en Chromium.
  - **Sin veredicto:** el validador dirigido no pudo cerrar la corrección. En dos rondas de dos intentos quiso abrir `button.tsx`, que no está entre los archivos de la corrección, y respondió sin el JSON que la revisión admite. **El PO decide seguir sin cerrarla** (22/11/2026): la parte 1 queda sin aprobación nativa, con esta verificación, y su linaje queda abierto sin afectar a las demás partes.
  - **En la rama:** la corrección entra en la punta como `171daa6`, con `cherry-pick`, en lugar de rebasar la rama sobre `ed8dc64`, para no reescribir los nueve commits siguientes ni dejar hashes viejos en este documento. Sobre `171daa6`, pasan `format:check`, `lint` y `typecheck`; `pnpm test` da 898 de 898, y el diálogo en Chromium, 33 de 33.

- 2026-11-22 · **T6, tramo 10: las partes 2 a 4 de la revisión nativa,** cada una con el consentimiento del PO, con riesgo medio y la lente de fiabilidad:

  | Parte | Commits               | Revisión                  | Resultado                 |
  | ----- | --------------------- | ------------------------- | ------------------------- |
  | 2     | `63997ef`             | `review-b3cd4f94065d21c2` | Aprobada sin correcciones |
  | 3     | `7e84a34` a `c986a8b` | `review-521efe304e811aa2` | Aprobada sin correcciones |
  | 4     | `a50141b` a `0f1d26e` | `review-c12ca0386c0d9e6e` | Aprobada sin correcciones |

  Las tres quedan reconocidas y su autoridad, consumida. El límite revisado del tramo es `0f1d26e`.

- 2026-11-23 · **El PO fusiona el #33 (`9bc1b4c`), que cierra T6,** con la bóveda publicada hasta `9f02582`.

- 2026-11-23 · **T7.1, con un redactor delegado: las decisiones D-ACC y el borrador de G2.** Ruta: delegada, porque toca más de 2 archivos no triviales en dos repositorios: la bóveda (G1, sus tokens, G2, su catálogo y su prueba, y la historia de ACC-1) y el código (ADR-0010 y este documento). Sin código de la app: el PO aprueba antes los textos (D-ACCSHEET).

  **Las seis decisiones del PO del 23/11/2026,** en la tabla de decisiones, en lugar de la fila abierta de D-ACC: D-ACCTHEME, D-ACCSYSTEM, D-ACCSIZE, D-ACCSHEET, D-ACCENTRY y el guardado, que este documento llama D-ACCSTORAGE. El alcance (ACC-1 gana el tema) y el criterio de aceptación de ACC-1 las recogen.

  **En la bóveda,** en `main`, sin tocar `.obsidian/` y sin publicar:
  - `4ae41aa`, G1 y sus tokens. § 1 y § 3.1: ACC-1 elige también el tema, y sus elecciones explícitas mandan sobre el sistema. § 3.2 y § 6 dejan la lectura «o». § 4 da los pasos de tamaño. § 3.1 explica por qué la interfaz dice «Más contraste». El README de los tokens escribe el contrato de los atributos con sus valores resueltos (`normal`/`more`, `full`/`reduce` y `compact`), que antes solo estaban en `public/theme.js`.
  - `88d042f`, la historia de ACC-1: una nota fechada debajo, sin reescribirla.
  - `cc7dd41`, G2 y su catálogo. La lámina nueva es **§ 14, «ACC-1 · Ajustes de accesibilidad»**, el siguiente número libre. Las láminas de § 1 a § 11 llevan su número PR del dictamen, y de PR-25 a PR-36 ya son otras condiciones, así que esta lleva el de la historia. Sus pantallas son a1-a4, reservadas como las s1-s4 de § 12, porque el tablero no la dibuja. Tiene 14 claves `accesibilidad.*`, en el catálogo y en la copia que lee su prueba, que siguen idénticos. § 0.2, § 13 y el anexo C apuntan a ella, con G2-N17 (Legal) y G2-N18 (PO).
  - `3d96357`, la prueba del catálogo: el formateador mínimo entiende `{x, number, percent}`, y la prueba comprueba las claves nuevas.

  **En el código:** [ADR-0010](../../docs/adr/0010-preferencias-de-accesibilidad-en-el-dispositivo.md) (`82c3f12`), en estado _propuesta_. Es un ADR propio y no un añadido a ADR-0009, porque decide dónde se guarda un dato de la persona, con su base legal, qué manda entre la elección y el sistema, y cómo se pinta la web antes de React. ADR-0009 trata de Storybook, los iconos y los componentes.

  **Rojo y verde** (bóveda): sin las claves, la prueba del catálogo da 22 fallos; sin el estilo `percent`, 1 (los pasos salen «1 · 1,25 · …»); con los dos, 0 fallos.

  **Comprobado en Chromium 159** (con Playwright, fuera de las pruebas): en un grupo de radios nativo, las flechas dan la vuelta al llegar al final y lanzan un `change` en cada paso. Por eso una flecha mantenida cambia el tema varias veces por segundo (G2-N18).

  **Elecciones dentro de las decisiones:**
  - **«Más contraste», nunca «Alto contraste»:** G1 llama «Alto contraste» a su tema claro con 7:1, la historia, al nivel de 4,5:1, y Windows, a sus colores forzados. «Más contraste» no choca con ninguno y es lo que dicen `prefers-contrast: more` y «Aumentar contraste» de iOS. G1 conserva el nombre de su columna, con una nota.
  - **El orden de los grupos** es el del encargo: tamaño, contraste, movimiento y tema. La historia nombra antes el contraste, pero es una lista de requisitos, no una pantalla.
  - **El título de la hoja y el nombre del botón** dicen lo mismo, «Accesibilidad», con dos claves, porque el botón pasará a Perfil › Ajustes. La prueba comprueba que coinciden.
  - **Una sola nota** bajo el título: se aplica al momento, se guarda solo en este dispositivo y qué es «Sistema». Hay ayuda en el tamaño (qué es 100 %), el contraste y el movimiento, y no en el tema, que no la necesita.
  - **«Tema»** como leyenda del claro y el oscuro; «Aspecto», el de Apple, era la otra.
  - **Los pasos** salen de `{escala, number, percent}`, con `escala` de 1 a 2, como la `e` de G1; `Intl` pone el espacio de no separación antes de «%».
  - **Se guarda la elección, no el valor resuelto,** para que «Sistema» siga al sistema (ADR-0010).
  - **T7 en tres pasos:** T7.2 (el guardado y el guion, sin textos) y T7.3 (la hoja y el botón) son dos unidades de trabajo distintas, y juntas pasarían con mucho de las 400 líneas.

  **Elecciones técnicas abiertas para T7.2 y T7.3** (no son preguntas del PO; también en ADR-0010):
  - **El guardado:** su clave, su formato y cómo se versiona; qué se hace con un valor desconocido; y qué pasa si el navegador no deja guardar o lanza al leer. Lo mínimo es que el camino del sistema siga funcionando.
  - **El umbral de 1,5 en `public/theme.js`,** un guion clásico: hoy solo sale a TypeScript y se filtra del CSS, y el guion no puede escribir un valor de G1 a mano. Una vía es inyectarlo al compilar desde `packages/tokens`, como `%SURFACE_LIGHT%` en `index.html`, que también trae los colores de `theme-color`.
  - **Cómo comparten la resolución** el guion clásico y la hoja de React, sin dos copias.
  - **El valor de `data-text-scale` fuera del modo compacto:** ausente, o uno propio, como `normal` y `full`.
  - **El tamaño propio del navegador:** si la web limita `e` cuando el navegador ya pasa de 16 px. La recomendación es no limitarlo: solo los pasos de ACC-1 se quedan en 200 %.
  - **Qué espera la e2e del zoom,** que tiene que decir si es ACC-1 al 200 % o el zoom del navegador, y a qué ancho, porque la parte `vw` del `clamp()` no se duplica. Calculado con los `clamp()` de `packages/tokens`: con ACC-1 al 200 %, los cinco roles fluidos duplican su tamaño exactamente a 320 y a 390 px, porque se quedan en su mínimo con `e` = 1 y con `e` = 2; a 768 px crecen de 1,57 a 1,72 veces, y a 1280 px, de 1,43 a 1,74. El zoom del navegador al 200 % en una ventana de 1280 px (640 px CSS) también da de 1,43 a 1,74. La recomendación es ACC-1 al 200 % a 320 y a 390 px, esperando el doble exacto.

  **Preguntas para el PO:**
  - Aprobar los textos de G2 § 14, las 14 claves `accesibilidad.*`.
  - G2-N18: ¿el tema y el contraste se aplican como mucho una vez cada 800 ms (`motion.limit.luminance-interval-min`), el primero al momento y el último al acabar el intervalo? D-ACCSHEET dice «al momento», pero una flecha mantenida cambiaría la luminancia de toda la pantalla varias veces por segundo (WCAG 2.3.1).

  **Comprobaciones observadas:**
  - En el código, `pnpm format:check`.
  - En la bóveda, `node prueba_catalogo.mjs`: 0 fallos, y `catalogo_G2.json` e `icu_g2.json`, idénticos byte a byte (`cmp`).

  **Pendiente:**
  - La fila de ADR-0010 en el índice de `docs/adr/README.md`, que queda fuera de los archivos de este paso.
  - La confirmación de Legal (G2-N17).
  - Dibujar la lámina en el tablero de G2, cuando su generador vuelva a reproducir el publicado.
  - La revisión nativa no se ejecutó, porque el encargo del redactor la excluye.

  **Tamaño:** unas 170 líneas escritas a mano en el código: 83 de ADR-0010 y unas 90 de este documento. En la bóveda, unas 225, sin la copia del catálogo ni la salida de su prueba: 118 de G2, 58 del catálogo, 26 de la prueba, 13 del README de los tokens, 9 de G1 y 2 de la historia.

- 2026-11-23 · **El PO responde las dos preguntas de T7.1** y `gentle-ai review assess` da pasivo el tramo `9bc1b4c..8bbebbd`, así que no necesita revisión:
  - **Aprueba los 14 textos de G2 § 14 tal como están.** G2 § 14 y su registro de cambios lo dicen (`5b46276` en la bóveda).
  - **G2-N18 toma la opción recomendada:** D-ACCFLASH, en la tabla de decisiones, en ADR-0010 y en G2 § 14, que cierra G2-N18. Lo construye la hoja, en T7.3.
  - **ADR-0010 pasa a _aceptada_,** porque el PO tomó todas las decisiones de D-ACC, y gana su fila en el índice de `docs/adr/README.md`. La nota legal sigue pendiente de Legal (G2-N17).
  - **Lo que queda desfasado fuera de este paso:** el `uso` de las 14 claves en el catálogo de G2 y en su copia (`G2/icu/catalogo_G2.json` y `G2/herramientas/icu_g2.json`), y la versión de su `$meta`, todavía dicen «Borrador pendiente de la aprobación del PO». Esos dos archivos no están entre los que puede tocar T7.2.

- 2026-11-23 · **T7.2, con el mismo redactor delegado: el guardado y el guion previo a pintar.** Ruta: delegada, porque toca más de 2 archivos no triviales: el guion, sus tipos, `index.html`, `vite.config.ts`, sus pruebas, las e2e, ADR-0010, las reglas y, en la bóveda, el README de los tokens y G2. Las elecciones técnicas son las del encargo, y están en ADR-0010 («Cómo se construye»).

  **El guion** (`39d2b6d`), `public/theme.js`, sigue siendo un archivo clásico que el navegador ejecuta tal cual:
  - **Guarda** en `localStorage`, en `cocotta.acc1`, `{"v":1,"theme":…,"contrast":…,"motion":…,"textScale":…}`: solo las elecciones, nunca lo resuelto. Un campo que falta o no vale se lee como su valor por defecto, y una versión desconocida, como todos. Si el almacenamiento no está o lanza, todo es «Sistema», sin error; si no deja guardar, la elección se aplica igual a esa página.
  - **Resuelve** antes del primer pintado `data-theme`, `data-contrast` (`normal` o `more`) y `data-motion` (`full` o `reduce`), como dice el README de los tokens de G1. Una elección explícita manda sobre el sistema, y lo que está en «Sistema» sigue a sus cambios con la página abierta.
  - **El tamaño** va en porcentaje en `<html>`, así que multiplica el tamaño propio del navegador, sin tope, y a 1 no escribe nada. `data-text-scale="compact"` aparece cuando la letra raíz calculada ÷ 16 llega a `cook.compact-from-scale`; fuera del modo compacto, no está.
  - **`theme-color`:** las dos etiquetas conservan su `media`, para una página sin guion, y el guion da a las dos la superficie del tema que se ve, elegido o del sistema.
  - **Una sola implementación:** el guion ofrece `read()` y `save()` en `window.cocottaAccessibility`, con sus tipos en `src/shared/preferences/accessibility-preferences.d.ts`, para la hoja de T7.3. Se eligió así, y no un módulo de `src` compilado dentro del guion, para no añadir un paso de compilación ni una dependencia: el mismo archivo corre en desarrollo, en la compilación, en las pruebas y en el _service worker_. Lo que cuesta, que es JavaScript fuera de la cobertura de v8, lo compensan sus pruebas en jsdom y en Chromium.
  - **El umbral:** `vite.config.ts` lee `cook.compact-from-scale` de la fuente de los tokens en `packages/tokens`, porque ese paquete todavía no emite su salida de TypeScript, y `index.html` se lo da al guion en `data-compact-from-scale`, junto a las dos superficies, como `%SURFACE_LIGHT%`. La compilación de la web lleva `data-compact-from-scale="1.5"`, `#FBF6EF` y `#1C1613`, y `theme.js` en el precache.

  **Las e2e** (`1f6bf05`), en `e2e/tests/accessibility-preferences.spec.ts`:
  - la página compilada lleva el umbral del token;
  - los cuatro temas, por la elección guardada contra un sistema que pide lo contrario, y por el sistema con todo en «Sistema», con `theme-color`;
  - cuatro lienzos distintos con el mismo sistema;
  - una elección guardada que no cambia con el sistema, y la vuelta a «Sistema» con `save()`;
  - los cinco tamaños, con el modo compacto;
  - un almacenamiento que lanza;
  - y, como pide T0-34 del backlog, que cada atributo se pone una sola vez, desde nada, antes del primer pintado: un observador que empieza antes que cualquier guion de la página registra los cambios, y la medida de pintado del navegador dice cuándo pintó.

  `service-worker.spec.ts` comprueba además que `/theme.js` está en el precache, y la prueba de las cabeceras, que va con `no-cache`.

  **Rojo y verde:**
  - El guion: con una copia de la prueba que no se para cuando falta la API, fallan 34 de 42; pasan los 8 que ya se cumplían, como los temas del sistema o el tamaño a 1. Después, 42 de 42.
  - Las e2e, contra la imagen de la web construida antes del cambio: fallan 16 de 18. Pasan el tamaño a 1 y el almacenamiento que lanza, que ya se cumplían. La de los cuatro lienzos pasaba al principio sin probar nada, porque cada sistema contrario ya daba otro tema; ahora usa el mismo sistema en los cuatro, y falla con 1 lienzo en lugar de 4. Con la imagen nueva, 36 de 36.

  **Comprobaciones observadas** (sobre `1f6bf05`, con la documentación de este progreso aún sin commit):
  - `format:check`, `lint`, `lint:css`, `lint:control` (14 reglas), `typecheck`, `check:no-coverage-ignore` (128 archivos) y `tokens:build`.
  - `pnpm test`, con 55 archivos y 937 pruebas. `pnpm check:contrast`: 204 de 204.
  - `pnpm test:coverage`, con Docker en marcha: 59 archivos y 957 pruebas; 99,84 % de sentencias, 97,67 % de ramas, 100 % de funciones y 100 % de líneas.
  - `build:storybook`, con el aviso de tamaño de siempre, y `pnpm test:stories`, 456 de 456.
  - `pnpm test:e2e`, 36 de 36, y después `docker compose down`, sin borrar los volúmenes.
  - `VITE_API_BASE_URL=http://127.0.0.1:3000 pnpm build:web`, con el umbral y las superficies en el `<script>` de `dist/index.html`.

  **En la bóveda** (`ae304ab`): el README de los tokens y G2 § 14 dicen que `data-text-scale` no está fuera del modo compacto y cómo guarda y aplica la web las elecciones, y § 14 cierra sus puntos técnicos abiertos.

  **Pendiente:**
  - La revisión nativa no se ejecutó, porque el encargo del redactor la excluye.
  - El `uso` de las 14 claves del catálogo de G2 sigue diciendo «Borrador» (entrada anterior).
  - D-ACCFLASH, con la hoja, en T7.3.

  **Tamaño:** unas 915 líneas escritas a mano en el código, sin la documentación: 698 de pruebas (427 del guion en jsdom, 262 de las e2e y 9 del _service worker_ y de las cabeceras) y 216 del guion, sus tipos, `index.html` y `vite.config.ts`. En la documentación, unas 30 de ADR-0010 y las reglas, más este progreso; en la bóveda, unas 35. Supera la guía de 400 por las pruebas, que cubren cada elección, cada fallo del almacenamiento y los cuatro temas en Chromium.

- 2026-11-23 · **Revisión nativa de T7.2:** riesgo medio, con la lente de fiabilidad (`review-a712fe4055aa96ed`), aprobada sin correcciones y reconocida, con su autoridad consumida. Cubre desde `8bbebbd` hasta `670e99a`, que pasa a ser la frontera revisada.

- 2026-11-23 · **El catálogo de G2 dice ya que los textos de ACC-1 están aprobados** (`0ffffce` en la bóveda). El `uso` de las 14 claves `accesibilidad.*` y la versión de su `$meta` decían «Borrador pendiente de la aprobación del PO»; ahora dicen que el PO los aprobó el 23/11/2026, en el catálogo y en la copia que lee su prueba, que siguen idénticos. La prueba comprueba que las 14 están aprobadas y ninguna es un borrador: con la copia anterior, 14 fallos; ahora, 0.

- 2026-11-23 · **T7.3, con el mismo redactor delegado: la hoja de ajustes, su botón y la e2e del zoom.** Ruta: delegada, porque toca más de 2 archivos no triviales: dos componentes nuevos de `shared/ui` con la skill, la hoja, una funcionalidad nueva, `app.tsx`, sus pruebas, las e2e, ADR-0009, ADR-0010, las reglas, la skill y, en la bóveda, G2 y su catálogo. Los commits van por piezas, para que la revisión pueda partirse por tramos.

  **`RadioGroup`, con la skill `new-component`** (`1947aad`):
  - **Dónde:** `shared/ui/molecules/radio-group/`, con sus pruebas en `apps/web/test/shared/ui/molecules/radio-group/`. Es una molécula de `shared/ui` y no algo de la funcionalidad, porque la usarán también los motivos de 14b.
  - **Qué es:** un `fieldset` nombrado por su `legend` y descrito por su ayuda, con radios nativos, como pide G2 § 14 (D-ACCSHEET). El navegador da el alto único del tabulador, las flechas que mueven y eligen, dando la vuelta, y Espacio. Es la excepción a la regla de la casilla y la opción de onboarding, que son botones con un rol.
  - **De dónde salen sus valores:** G2 § 14 y 14b, las clases `.flabel`, `.radio` y `.rdot` del tablero, y G1: la leyenda en `label`; la ayuda en `caption` y `text.secondary`, a `space.stack-2xs`; las opciones a `space.stack-xs`; filas de `size.touch.min`; `radio.size`, `radio.border-width` y `radio.dot-size`; `border.strong`, `brand.primary-border` y `brand.primary-text`; `control.border-hover` y `-pressed`; `button.pressed-offset`, y el anillo de foco de G1 alrededor de la fila. Ningún par de contraste nuevo: los del radio sobre `surface.raised` ya están en `CHOICE_PAIRS`.
  - **Catálogo:** las 14 claves `accesibilidad.*` de G2 entran en `es-ES.json`, byte a byte.
  - **Códigos:** `RADIO_GROUP_EMPTY` y `RADIO_GROUP_OPTION_UNNAMED`.
  - **Historias:** `Default`, `Chosen`, `WithoutHelp`, `Percentages` y `Focused`, sobre `surface.raised`.

  **`IconButton`, con la skill** (`710870d`): el botón de icono de la cabecera de G2 § 0.2, que la hoja dibujaba como su clase `.close`. El botón «Accesibilidad» es el mismo botón, así que sale a un átomo de `shared/ui/atoms/icon-button/`, un solo elemento con un `Icon`, como dice la skill. Mide 44 × 44 como mínimo, es redondo, va en `text.primary` con el icono a `icon.size.md` y lleva el anillo de foco. Como el neutro, no cambia de color al pasar el puntero ni al pulsarlo, y al pulsarlo se hunde 1 px (D-HEADERICON y D-HEADERICONSTATE). Da su elemento a una `ref`. La hoja lo usa para «Cerrar» y solo conserva el anillo de foco de su título. Historias: `OnThePage`, `OnASheet`, `Accessibility` y `Focused`.

  **La hoja de ajustes y D-ACCFLASH** (`bb6b9e8`), en `features/accessibility-settings/`:
  - **`AccessibilitySettingsView`:** la `Sheet` titulada `accesibilidad.titulo`, con la nota bajo el título y los cuatro grupos en el orden de G2 § 14, tamaño, contraste, movimiento y tema, sin «Guardar». `Sheet` gana `descriptionId`, la nota en `body-sm` y `text.secondary` que la describe (`aria-describedby`). Historias `Default` y `Chosen`, para axe en los cuatro temas.
  - **`createChoiceApplier`:** el tema y el contraste se aplican como mucho una vez por intervalo, el primer cambio al momento y el último elegido al acabar, que abre otro intervalo. Comparten un solo intervalo, porque los dos cambian la luminancia. El tamaño y el movimiento se aplican al momento, con el tema y el contraste ya aplicados.

  **El botón «Accesibilidad»** (`be40deb`): `AccessibilitySettingsContainer` pone el `IconButton` con el icono `accessibility` de Lucide, que entra en `LUCIDE_ICONS`, en la cabecera de la página, a la derecha del título, a `space.stack-sm` (D-ACCENTRY). Abre la hoja; lee las elecciones de `window.cocottaAccessibility` y guarda cada cambio con `save()`, así que la regla sigue siendo solo la de `public/theme.js`. El intervalo de D-ACCFLASH sale de `motion.limit.luminance-interval-min` con `durationToken`. Tras un tamaño nuevo, la opción con el foco se lleva a la vista, sin anuncio propio, como dice G2 § 14. Al cerrar, el botón recupera el foco también si el navegador no se lo dio al pulsarlo, como Safari. Sin la API del guion lanza `ACCESSIBILITY_PREFERENCES_MISSING`.

  **Un error que encontraron las e2e** (`ddbdb7f`): la compilación minifica el CSS y escribe `800ms` como `.8s`, que `durationToken` no aceptaba. La hoja habría lanzado `TOKEN_UNREADABLE` al primer cambio de tema en la página compilada; el aviso breve se libraba porque `6000ms` queda como `6s`. jsdom nunca ve el CSS minificado. Ahora acepta `.8s` y `.26s`, y sigue rechazando `.s` y `8.s`.

  **La e2e del zoom** (`af074c3`, `e2e/tests/fluid-type.spec.ts`): con el tamaño de ACC-1 al 200 %, puesto como lo pone la hoja, los cinco roles fluidos miden exactamente el doble que al 100 % a 320 y a 390 px. No a 768 ni a 1280 px: ahí manda el término central del `clamp()`, y su parte en `vw` no crece con el texto. La misma prueba a esos anchos falla, como debe.

  **Rojo y verde:**
  - En jsdom, con el módulo vacío: `RadioGroup` falla 14 de 14; `IconButton`, 6 de 6; el aplicador, 10 de 10; la vista, 6 de 7; el contenedor, 8 de 9; la hoja, 2 (descripción) y 2 (el cierre con `IconButton`); `durationToken`, 2 (`.8s` y `.26s`); `App`, 1. Las que pasaban ya se cumplían, como una hoja cerrada que no está en la página.
  - En Chromium, rompiendo reglas a propósito: cinco del grupo de radios hacen fallar 36 de sus 37 comprobaciones; cuatro de `IconButton`, 16 de 16; la nota en `border.subtle`, las 8 historias de la hoja en axe. Los archivos se restauraron.
  - Las e2e, contra la imagen construida con T7.2: fallan 7 de 7 de la hoja. Las 2 del zoom pasan, porque prueban el guion de T7.2 y los tokens.

  **Comprobaciones observadas** (sobre `af074c3`, con la documentación de este progreso aún sin commit):
  - `format:check`, `lint`, `lint:css`, `lint:control` (14 reglas), `typecheck`, `check:no-coverage-ignore` (140 archivos) y `tokens:build`.
  - `pnpm test`, con 60 archivos y 991 pruebas. `pnpm check:contrast`: 204 de 204.
  - `pnpm test:coverage`, con Docker en marcha: 64 archivos y 1011 pruebas; 99,85 % de sentencias, 97,85 % de ramas, 100 % de funciones y 100 % de líneas. Los archivos nuevos, al 100 %.
  - `build:storybook`, con el aviso de tamaño de siempre, y `pnpm test:stories`, 533 de 533.
  - `pnpm test:e2e`, 45 de 45, y después `docker compose down`, sin borrar los volúmenes.
  - `VITE_API_BASE_URL=http://127.0.0.1:3000 pnpm build:web`: `data-compact-from-scale="1.5"` y las superficies en el `<script>`, y `--cc-motion-limit-luminance-interval-min:.8s` en el CSS.
  - En la bóveda, `node prueba_catalogo.mjs`: 0 fallos, con el catálogo y su copia idénticos.

  **Documentación:** ADR-0009 gana `IconButton`, `RadioGroup` y el icono `accessibility`; ADR-0010, cómo se construyen la hoja y D-ACCFLASH; las reglas de la web, el grupo de radios, los botones de icono y la hoja; la skill (1.6), los dos modelos nuevos en sus fuentes; y G2, lo que fija la construcción (`04fb867`).

  **Pendiente:**
  - La revisión nativa no se ejecutó, porque el encargo del redactor la excluye.
  - La confirmación de Legal (G2-N17).

  **Tamaño:** unas 2.320 líneas escritas a mano en el código, sin la documentación: unas 1.430 de pruebas (unas 880 en jsdom, 220 de estilos en Chromium y 255 de e2e), unas 200 de historias y unas 690 de componentes, estilos, la funcionalidad, `app.tsx` y el catálogo. Por piezas: 739 del grupo de radios, 343 de `IconButton`, 600 de la hoja y D-ACCFLASH, 12 del arreglo de las duraciones, 569 del botón y sus e2e, y 62 de la e2e del zoom. En la documentación, unas 25 de los ADR, las reglas y la skill, más este progreso; en la bóveda, unas 60. Supera la guía de 400 porque son dos componentes nuevos con sus pruebas en jsdom y en Chromium, y una funcionalidad con sus e2e; cada pieza va en sus propios commits para partir la revisión.

- 2026-11-23 · **T7.3: la revisión nativa, en tres partes,** cada una con el consentimiento del PO, con riesgo medio y la lente de fiabilidad:

  | Parte | Commits               | Revisión                  | Resultado                 |
  | ----- | --------------------- | ------------------------- | ------------------------- |
  | 1     | `7663b58` y `1947aad` | `review-109f2902e3b7fdf2` | Aprobada sin correcciones |
  | 2     | `710870d` y `bb6b9e8` | `review-68fd0ed35d91509f` | Aprobada sin correcciones |
  | 3     | `ddbdb7f` a `8ae83b5` | `review-33a9d364fecf3517` | Aprobada sin correcciones |

  Las tres quedan reconocidas y su autoridad, consumida. El límite revisado de T7 es `8ae83b5`.

- 2026-11-24 · **El PO fusiona el #37, el #36 y el #35 (`2a9c4c1`), que cierra T7,** y publica la bóveda. Antes, el 23/11/2026, el #34 de Dependabot (`01e4452`) se fusionó con `Quality gates` en rojo en su rama (ejecución 45120285895, paso `Lint`), y `develop` quedó en rojo hasta el #37:
  - **El lint:** typescript-eslint 8.73.0 añade `no-unsafe-class-instance-assignment` a `strictTypeChecked`, y `pnpm lint` daba 5 errores en la API, en cada objeto de opciones que recibe NestJS. El #37 apaga la regla solo en `apps/api`, con un comentario que dice cuándo volver a encenderla (`db99a62`).
  - **Snyk:** la ejecución programada del 23/11/2026 falló por dos avisos críticos de `@fastify/middie` 9.3.6, que fija `@nestjs/platform-fastify`. El #37 fuerza la 9.3.8 con un _override_ (`f88ce5e`).
  - **Dos avisos moderados** de `glob` y `minimatch` en las dependencias de producción de la API: el #36 fuerza `glob` 14.0.3 bajo `node-pg-migrate` (`cb4112f`). Desde entonces, `pnpm audit --prod` no encuentra ninguno.
  - GitHub Free no impone los trabajos obligatorios en un repositorio privado, así que «no fusionar con la CI en rojo» sigue siendo una regla escrita (aviso «Del PO» de M0).

- 2026-11-24 · **T8.1 hecha: las medidas.** Ruta: delegada, con T8.2 a T8.4. Todo se midió en el equipo del PO o se leyó de GitHub, sin commits, sin push y sin cambiar permisos.

  **La CI,** leída con `gh api` (`actions/runs` y sus `jobs`), sobre las 55 ejecuciones de CI del 14 al 24/11/2026. Cada trabajo cuenta de su inicio a su fin, solo los que terminaron bien y sin contar dos veces un trabajo que GitHub repite en un reintento:

  | Trabajo | Estimado (ADR-0005) | M0, mediana | M1, mediana | M1, de menos a más |
  | --- | --- | --- | --- | --- |
  | `Quality gates`, en cada push | 6-10 min | 2 min 19 s | 3 min 1 s (31 ejecuciones) | 2 min 2 s a 4 min 6 s |
  | `End-to-end`, en los PR | 6-12 min más | 3 min 1 s | 6 min 16 s (18); 11 min 23 s en las 5 últimas | 2 min 49 s a 12 min 47 s |
  | `Dependency vulnerabilities`, en los PR | Dentro de la fila anterior | 24 s | 25 s (17) | 20 s a 1 min 9 s |
  - **`End-to-end` crece con las historias:** de 2 min 49 s en el tramo 2 (14/11) a 12 min 47 s en el #35 (23/11), que pasa del máximo estimado. En la última ejecución del #35 (45464081406), de 11 min 57 s, `pnpm test:stories` tarda 8 min 17 s, y `pnpm test:e2e`, 2 min 28 s.
  - **`Quality gates`,** en la última de `develop` (45466440211): 3 min 47 s, de ellos 1 min 42 s de pruebas con la cobertura y 28 s de lint.
  - **Sin despliegue que medir:** `main` sigue en `v0.1.0`.
  - **Los fallos de M1:** 6 ejecuciones en rojo, 3 por el lint de typescript-eslint 8.73.0 y 3 por Snyk, todas corregidas por el #36 y el #37. Ninguna por una prueba inestable.

  **Los hooks,** sin crear commits ni push: cada orden del hook por separado, en Git Bash, con `date +%s.%N` antes y después y con `node_modules/.bin` en el `PATH`, como lo pone Husky. Lo que no se mide es el arranque de Git y de Husky, que M0 sí midió con la traza de Git.
  - **pre-commit:** `gitleaks git --log-opts=<c>^..<c>` y `lint-staged --diff=<c>^...<c>`, que comprueban los archivos de un commit de M1 ya hecho en lugar de los preparados. _gitleaks_ tarda 0,7 s. Con solo documentación (`8bbebbd`), 2,8 s en total; con código, de 2 a 11 archivos (`ddbdb7f`, `1947aad`, `710870d`, `bb6b9e8` y `be40deb`), de 8,2 a 12,1 s. La primera ejecución, con ESLint en frío, tardó 18 s.
  - **commit-msg:** `commitlint --edit` sobre un archivo con un mensaje: 1,1 s, y 3,5 s la primera vez.
  - **pre-push:** `pnpm typecheck`, 16,4 s; `pnpm test:domain`, 4,8 s; y las pruebas afectadas por los 32 archivos de código de T7.3, con `vitest related --run`, que las elige por el grafo de importaciones, como `--changed`: 24 archivos y 340 pruebas en 13,6 s. Si el tramo cambia `package.json`, como el de T7 con el #34, el #36 y el #37 (`vitest run --changed 9bc1b4c`), se ejecutan todas: 60 archivos y 991 pruebas en 30,5 s.

  | Hook | Estimado (ADR-0005) | M0 | M1 |
  | --- | --- | --- | --- |
  | pre-commit | 5-15 s | 5,7-5,9 s en un commit típico | 2,8 s con documentación; 8,2-12,1 s con código; 18 s en frío |
  | commit-msg | Menos de 1 s | 1,0 s | 1,1 s; 3,5 s en frío |
  | pre-push | 30-90 s | 11,9 s; 13,7 s si cambia `package.json` | unos 35 s en un tramo como T7.3; unos 52 s si cambia `package.json` |

  El pre-commit sigue por debajo de 15 s salvo en frío, así que las reglas de ESLint con tipos se quedan en él (ADR-0005).

  **Minutos de Actions:** 271 facturables en las 55 ejecuciones de CI, en 10,8 días, redondeando cada trabajo al minuto. Son unos 750 al mes a este ritmo, frente a 2.000 gratuitos. Las 3 actualizaciones de Dependabot suman 36 más; con ellas, unos 850. La API de facturación de GitHub (`users/…/settings/billing/usage` y `…/billing/actions`) responde 404 y pide el permiso `user`, que `gh` no tiene (`gist`, `read:org`, `repo` y `workflow`); no se pidió.

  **La compilación de la web** (`VITE_API_BASE_URL=http://127.0.0.1:3000 pnpm build:web`, sin DSN, en 16 s):

  | Compilación de la web | Al empezar M1 | Tras T3 | Al cerrar M1 |
  | --- | --- | --- | --- |
  | JavaScript | 341,94 kB, 104,62 kB con gzip | Igual | 368,32 kB, 113,85 kB con gzip |
  | CSS | 29,18 kB, 4,88 kB con gzip | 30,29 kB, 5,11 kB con gzip | 38,24 kB, 6,56 kB con gzip |
  | Precache | 12 entradas, 502,20 KiB | 12 entradas, 503,28 KiB | 12 entradas, 541,10 KiB |
  | Fuentes servidas | 141,16 kB | 256,68 kB | 256,68 kB |

  El JavaScript crece 26,38 kB (9,23 kB con gzip) en todo M1, con lo que usa la página (`app.tsx`): `Status` e `Icon` en el estado de la API, y la hoja de ajustes, con `Sheet`, `RadioGroup` e `IconButton`. Los demás componentes de `shared/ui` solo están en Storybook.

  **Pruebas e historias:**
  - `pnpm test`: 60 archivos y 991 pruebas, en 21 s. `pnpm check:contrast`: 204 de 204 pares.
  - `pnpm test:coverage`, con Docker Desktop 29.8.0 ya en marcha (`docker info`): 64 archivos y 1011 pruebas. 99,85 % de sentencias (711 de 712), 97,85 % de ramas (456 de 466), 100 % de funciones (218) y 100 % de líneas (647).
  - `pnpm test:stories`: 533 de 533 en 2,3 min. Son 313 de axe, 78 historias en los cuatro temas y la prueba de que hay historias, y 220 de estilos calculados.
  - `pnpm test:e2e`: 45 de 45, frente a 18 al cerrar M0. Después, `docker compose down`, sin borrar los volúmenes.

  **Lighthouse:** M1 todavía no tiene medida. Solo corre en la CI, contra Pages, después de desplegar desde `main` (ADR-0007), y `main` sigue en `v0.1.0`. ADR-0007 no da una forma local: descarta medir contra Compose, porque nginx sirve el JavaScript sin comprimir y mediría otra cosa. Las cifras de M1 llegan con el despliegue de `v0.2.0` (T8.5), y entonces se ve si el rendimiento sigue por encima del umbral de 90, que tenía 6 puntos de margen (aviso de la revisión del tramo 13 de M0).

  **Sin rojo posible:** son medidas. Lo comprobado es la salida de cada orden.

- 2026-11-24 · **T8.2 hecha: los criterios de aceptación,** uno a uno. Cumplen cinco de siete. Sentry cumple en el código y no todavía en la demo, y la demo espera a la versión.

  | Criterio | Estado | Prueba |
  | --- | --- | --- |
  | **Temas** | Cumplido | Los cuatro temas en `packages/tokens`; Figtree y Fraunces con `latin` y `latin-ext` (T3); Lucide y los 19 iconos propios de G1 en `Icon` (T4). axe pasa en los cuatro, con `color-contrast-enhanced` activada en los dos a 7:1 y la comprobación de que se ejecutó: en la página (`e2e/tests/accessibility.spec.ts`, líneas 63 y 73; `pnpm test:e2e`, 45 de 45) y en cada historia (`e2e/stories/accessibility.spec.ts`, líneas 72 y 80; 313 de axe en `pnpm test:stories`) |
  | **Componentes** | Cumplido | 15 en Storybook, en el margen de 12-15, contados en `storybook-static/index.json`: 6 átomos (`AllergenTag`, `Button`, `Checkbox`, `Icon`, `IconButton` y `Link`) y 9 moléculas (`Dialog`, `OnboardingOptions`, `RadioGroup`, `Sheet`, `Status`, `Switch`, `TabBar`, `TextField` y `Toast`), con 75 historias. Además, las 2 de la hoja de ajustes y la del control de contraste. Cada componente toma sus textos por id del catálogo (`es-ES.json`, 90 claves, todas de G2 salvo las 4 provisionales de M0), tiene su prueba de Testing Library en `apps/web/test/shared/ui/<nivel>/<nombre>/` y pasa axe en los cuatro temas en cada historia. `pnpm test:coverage`: 100 % de líneas |
  | **La skill** | Cumplido | `.claude/skills/new-component/SKILL.md`, versión 1.6, escrita a partir de `Icon`, `Button` y `Status` (T5) y usada en los 12 componentes siguientes, de `Link` (T5) a `RadioGroup` e `IconButton` (T7.3) |
  | **Puertas** | Cumplido | En el pre-commit, _lint-staged_ pasa Stylelint a cada `*.css` y ESLint, con `formatjs/no-literal-string-in-jsx` (`eslint.config.mjs`, línea 211), a cada archivo de código (`package.json`). En la CI, `Quality gates` tiene los pasos `Lint`, `Styles only take G1 tokens` y `Lint negative control`, y el contraste de los pares de G2 va en `tools/test/check-contrast.test.mjs`, dentro de `pnpm test:coverage`: 204 de 204. Bloquean de verdad: el lint de typescript-eslint 8.73.0 dejó `develop` en rojo hasta el #37 |
  | **ACC-1** | Cumplido | `public/theme.js` guarda las elecciones en `localStorage` y las aplica antes del primer pintado (T7.2). `e2e/tests/accessibility-preferences.spec.ts` llega a los cuatro temas por la elección guardada contra un sistema que pide lo contrario, vuelve a «Sistema» y comprueba que cada atributo se pone una sola vez antes de pintar; `e2e/tests/accessibility-settings.spec.ts` prueba la hoja (T7.3). 45 de 45 en `pnpm test:e2e` |
  | **Sentry** | En el código, sí; en la demo, todavía no | `scrubEvent`, en `apps/api/src/shared/observability/` y en `apps/web/src/shared/observability/`, envía el tipo y la pila, y en `value` solo el código de un `CodedError` capturado. Sus pruebas (`apps/*/test/shared/observability/scrub-event.test.ts`) pasan en `pnpm test:coverage`. Pero la demo sigue en `v0.1.0`, con el código de M0, que envía el texto, y con Sentry activo: `SENTRY_API_DSN` y `SENTRY_WEB_DSN` existen desde el 13/11/2026, antes de los dos despliegues (`gh api …/actions/variables`, solo los nombres y las fechas). Se cumple en la demo al desplegar `v0.2.0` |
  | **La demo** | No cumplido | Espera a T8.5. Además, la demo muestra la página con los cuatro temas, ACC-1 y el estado de la API, pero no Storybook, que la CI compila y no publica: los 15 componentes solo se ven con `pnpm storybook`. Con D-DEMO (24/11/2026) eso basta, y el criterio se cumple al desplegar `v0.2.0` |

  **Sin rojo posible:** es una comprobación. Cada fila cita la orden o el archivo que se leyó.

- 2026-11-24 · **T8.3 hecha: los avisos abiertos.** La sección «Avisos abiertos al cerrar M1», abajo, junta los avisos y pendientes de T1 a T8 que siguen abiertos y los que M0 dejó para M1 sin que M1 los cerrara, sin repetir y por destino. Son 40 líneas: 7 en M2, 1 en M3, 24 más adelante, 2 de Legal y 6 del PO.
  - **Comprobado antes de listar cada uno,** en el código, en la bóveda o en GitHub, el 24/11/2026.
  - **De los 32 avisos que M0 dejó para M1** (el primero y las 31 líneas del grupo «M1»), M1 cerró 12 y siguen abiertos 20, uno de ellos en parte (las pruebas de G1).
  - **Tres, corregidos al comprobarlos:** las claves provisionales de M0 son 4, no 7; los DSN de Sentry sí están dados de alta, desde el 13/11/2026; y los dos avisos moderados que corrigió el #36 siguen en 5 caminos de dependencias de desarrollo.
  - **Uno, quitado:** el decorador de temas de `.storybook/preview.tsx` sin pruebas (revisión del tramo 4, parte 2). Desde el tramo 7, los estilos calculados eligen el tema con la variable global de ese decorador y comparan cada color con su token en ese tema, y `e2e/stories/computed-styles.spec.ts` (línea 29) comprueba `data-theme`, así que un decorador roto los hace fallar.
  - **Nuevos, de T8.1 y T8.3:** el tiempo de `End-to-end`, ACC-1 en otra pestaña, el check de la aplicación de Snyk y la fila de contraste del README de los tokens.
  - **Sin rojo posible:** es documentación. Comprobado con `prettier --check`.

- 2026-11-24 · **T8.4, salvo un archivo: la nota del hito y los índices.** En la bóveda, en `main`, sin tocar `.obsidian/` y sin publicar:
  - `7174db1`: la nota del hito, `07-Desarrollo/M1/M1_Marca_Accesibilidad.md`, con la estructura de la de M0: el alcance, los criterios con su estado, las decisiones del PO por grupos, los riesgos, lo que necesita M1 del PO, la defensa de T1 a T8, los incidentes y el cierre, con los 15 PR fusionados, los ADR, los tiempos, la compilación, las pruebas, Lighthouse y el enlace a los avisos abiertos. Y el índice de Desarrollo: M1 se está cerrando, a falta de `v0.2.0`, con su nota en la tabla y su documento de tareas en «Registros de trabajo».
  - `6f69f56`: `00-Inicio.md`, que seguía en el 4/11/2026 con M0 en curso. Ahora dice dónde está el TFM, nombra los ADR de M0 y de M1, dice que los ADR se escriben en el repositorio de código, y da ADR-0011 y TFM-17 como los siguientes, como el registro. Y `08-Pendientes.md`: P-42 y P-43 para Legal, P-44 para el check de Snyk, los DSN de Sentry en P-38 y el recuento, 38 abiertos, contado con un script.
  - **El índice de ADR del repositorio** (`docs/adr/README.md`) ya tiene de ADR-0001 a ADR-0010, con el estado de cada archivo: no cambia.
  - **Falta:** el índice de ADR de la bóveda, `02-Decisiones/ADR/README.md`, no tiene ADR-0008, ADR-0009 ni ADR-0010, y ese archivo quedaba fuera del encargo. Por eso T8.4 sigue sin marcar.
  - **Comprobado:** cada enlace interno de las cuatro notas apunta a una nota que existe (44 destinos distintos, con un script); cada PR de la tabla de la nota existe en `gh pr list`; y en la bóveda solo quedan modificados `.obsidian/appearance.json` y `.obsidian/graph.json`, que no son de esta tarea.
  - **Sin rojo posible:** es documentación.

- 2026-11-24 · **El PO responde las tres preguntas del cierre,** y T8.4 se completa. Ruta: delegada, con el mismo redactor, en la misma rama y con commits nuevos encima. El PO autoriza además ADR-0005 y el índice de ADR de la bóveda, que quedaban fuera del encargo.
  - **D-ADRACCEPT:** ADR-0008 y ADR-0009 pasan a _aceptada_, con fecha 2026-11-24, en cada ADR y en `docs/adr/README.md`. En la bóveda, el índice de ADR gana las filas de ADR-0008, ADR-0009 y ADR-0010 (_aceptada_, 2026-11-23), con su formato. Con eso, T8.4 queda hecha.
  - **D-DEMO:** el criterio «La demo» dice ahora que la web desplegada muestra los temas y ACC-1, y que los componentes se enseñan con Storybook en local. Sigue sin cumplirse hasta que T8.5 despliegue `v0.2.0`. Publicar Storybook pasa a ser un aviso abierto, más adelante y del PO.
  - **D-SNYKAPP:** el check de la aplicación de Snyk se queda como está, fallando por la cuota sin bloquear. ADR-0005 dice, junto a los tiempos medidos, que las dependencias de producción las cubre el trabajo de Snyk de la CI, y P-44 sigue abierto con la decisión.
  - **ADR-0005,** en «Tiempos medidos», gana los tiempos de M1 de T8.1: los trabajos de la CI, los hooks y los minutos de Actions, y que `End-to-end` pasó una vez de su máximo estimado por `pnpm test:stories`.
  - **La lista de avisos abiertos** pierde dos líneas, la de los tiempos de M1 en ADR-0005 y la de ADR-0008 y ADR-0009, y cambian las de Storybook y Snyk. Quedan 38: 6 en M2, 1 en M3, 24 más adelante, 2 de Legal y 5 del PO.
  - **En la bóveda** (`85ec953`), la nota del hito y P-44 recogen las tres respuestas, y el índice de ADR dice además que ADR-0006 se enmendó el 2026-11-14.
  - **Sin rojo posible:** es documentación. Comprobado con `pnpm format:check` y leyendo cada archivo cambiado.

- 2026-11-24 · **T8.5 hecha: la versión `v0.2.0`.** Ruta: la del PO, que autorizó hacerla como en M0. Claude la llevó a cabo.
  - **El PR de la versión:** el #39, de `develop` a `main`. _gitleaks_ pasó por sus 148 commits sin hallazgos. Pasaron `Quality gates`, `End-to-end` y `Dependency vulnerabilities`; el check de la aplicación de Snyk falló por su cuota, sin bloquear (D-SNYKAPP). Fusionado con commit de fusión como `4f7e200`.
  - **El despliegue** (ejecución 45496544555): en verde sus seis trabajos, `Quality gates`, `Dependency vulnerabilities`, `End-to-end`, `Deploy settings`, `Deploy the API` y `Deploy the web`, con las comprobaciones de cabeceras y Lighthouse.
  - **Lighthouse** en `https://cocotta.pages.dev/`, con tres pasadas y la mediana de cada categoría (ADR-0007). Las cifras salen del artefacto `lighthouse-report`, que se descargó con la autorización del PO:

    | Categoría        | Pasadas        | Mediana de `v0.2.0` | Mediana de M0 | Umbral |
    | ---------------- | -------------- | ------------------- | ------------- | ------ |
    | Rendimiento      | 76, 97 y 90    | 90                  | 96            | 90     |
    | Accesibilidad    | 100, 100 y 100 | 100                 | 100           | 100    |
    | Buenas prácticas | 100, 100 y 100 | 100                 | 100           | 95     |
    | SEO              | 82, 82 y 82    | 82                  | 82            | 80     |

    Pasan las cuatro, pero el rendimiento queda en el umbral, sin margen: la pasada de 76 tuvo 1.010 ms de bloqueo (TBT), frente a 80 y 40 ms en las otras dos. Va como aviso en «M2».

  - **El tag:** _gitleaks_ pasó por todo el historial, 224 commits, sin hallazgos. El tag anotado `v0.2.0` («v0.2.0: M1, brand and accessibility») se creó sobre `4f7e200` y se subió.
  - **Sentry:** el despliegue lleva `scrubEvent` en la API y en la web, así que los errores ya no envían su texto. Claude no puede entrar en Sentry: queda que el PO confirme en el primer evento posterior al 24/11/2026 que no trae el texto (P-38).
  - **Los criterios «Sentry» y «La demo»** se cumplen con este despliegue. La web publicada muestra los cuatro temas y ACC-1, y los componentes se enseñan con Storybook en local (D-DEMO).

## Avisos abiertos al cerrar M1

Los avisos que no bloquean y los pendientes anotados de T1 a T8 que siguen abiertos, y los que M0 dejó para M1 sin que M1 los cerrara, sin repetir y agrupados por destino. Cada línea dice qué es, dónde está y qué lo anotó. El 24/11/2026 se comprobó en el código, en la bóveda o en GitHub que siguen abiertos.

- **Ya resueltos, y no se listan:** los avisos de revisión que pasaron de un tramo al siguiente y se cerraron allí; lo pendiente que cerró un paso posterior, como el `uso` «Borrador» de las claves de ACC-1 (`0ffffce`), la fila de ADR-0010 (T7.2), el guion que pone `data-text-scale` (T7.2), la e2e del zoom (T7.3) o «Solo el subconjunto `latin`» de ADR-0002; y las preguntas que respondió el PO, en la tabla de decisiones. De M0, 12 de los 32 que dejó para M1: el texto de los errores en Sentry, la promesa de `startSentry`, las pruebas de `vite.config.ts` y de `main.tsx`, el motivo de excluir `main.tsx`, la causa en `api-status` (T1); la preferencia de ACC-1 frente al sistema (T7.2); el icono propio de cada estado y axe por componente, ahora en cada historia (T4); `latin-ext`, los avisos de Style Dictionary, la prueba de los tokens comunes y los tamaños fluidos (T3).
- **Corregidos al comprobarlos:** las claves provisionales de M0 son 4, no 7 («Del PO»); y los DSN de Sentry, que M0 daba por no confirmados, existen como variables de GitHub desde el 13/11/2026, antes de los dos despliegues (P-38).
- **Fuera de la lista:** los avisos de M0 con destino M2, M3, más adelante o el PO siguen en su lista de `odd/tasks/m0-base.md`, sin cambios salvo esos dos; y la versión `v0.2.0`, que está en «Siguiente paso».

### M2

- **ACC-1 en otra pestaña:** una elección hecha en una pestaña solo llega a las demás al recargar, porque `public/theme.js` solo escucha los cambios del sistema (`matchMedia`, línea 140), no el evento `storage`. Va con la sincronización de ACC-1 con la cuenta (T1-18), que también trae elecciones de fuera (`apps/web/public/theme.js`; T8.3).
- **El margen de Lighthouse en rendimiento:** la mediana del despliegue de `v0.2.0` es 90, justo el umbral de ADR-0007, frente a 96 en M0. Las tres pasadas dieron 76, 97 y 90. La de 76 tuvo 1.010 ms de bloqueo (TBT), frente a 80 y 40 ms en las otras, así que apunta más al ejecutor que a la web, pero el siguiente despliegue puede fallar por azar. El JS pasó de 342 a 368 kB en M1. Se mira con datos antes de subir más JS: si es el ejecutor, más pasadas; si es la web, dividir el JS (`tools/lighthouse/lighthouserc.json`; T8.5).
- **El tiempo de `End-to-end`:** 11 min 23 s de mediana en las 5 últimas ejecuciones y 12 min 47 s como máximo, frente a los 6-12 min de ADR-0005. `pnpm test:stories` es 8 min 17 s de los 11 min 57 s de la última del #35. Se vigila con los componentes de M2; si sigue creciendo, el PO decide si las historias van en un trabajo propio de la CI (`.github/workflows/ci.yml`; T8.1).
- **API y datos, de M0,** sin cambios en M1, para cuando la API use la base de datos:
  - Cada tabla nueva entra en el tipo `Database`, hoy vacío (`apps/api/src/shared/database/database.ts`; T4 de M0).
  - El módulo que abra el pool tiene que llamar a `destroy()` al apagarse (`apps/api/src/shared/database/`; tramo 11 de M0).
  - Nada detecta que alguien quite `enableShutdownHooks()` (`apps/api/src/main.ts`; revisión del tramo 11 de M0).
  - El segundo secreto, con la conexión agrupada de Neon, y su permiso para `cocotta-runtime` (`docs/despliegue.md`; ADR-0007).

### M3

- **La línea de alérgenos de la tarjeta de receta** espera a la tarjeta; solo existe la etiqueta suelta (D-CARDALLERGEN).

### Más adelante

- **Pruebas de G1 que miden lo que aún no existe** (ADR-0008, línea 34, y `packages/tokens/README.md`; T3): T-1 a T-6 y la tabla de verdad de T-8, con la tarjeta sin foto (M4); el intervalo de luminancia de la mascota (M5); la prueba de que ninguna transición desplaza con «reducir movimiento», que hoy solo cubren los estilos calculados del interruptor, el diálogo, la hoja y el aviso breve; y los pares de `G1_contraste.txt` y de E3.
- **Lo que espera a su pantalla:**
  - el enlace dentro de una frase (`.lnk`), cuando G2 tenga un mensaje con un enlace dentro (T5);
  - el campo de varias líneas de 14b, de 72 px (D-FIELDHEIGHT);
  - el icono que el tablero dibuja detrás de «Cancelar en App Store» en 15d, que ninguna decisión nombra y la historia `Stacked` del diálogo no lleva. 15d es de H4, con MON-5 (G2, tabla de las pantallas 15; tramo 10).
- **Dependencias:**
  - Los dos _overrides_ de `pnpm-workspace.yaml`: `@fastify/middie` 9.3.8, hasta que `@nestjs/platform-fastify` fije esa versión o una posterior, y `node-pg-migrate>glob` 14.0.3, hasta que `node-pg-migrate` pida `glob` 14.0.2 o posterior. Se miran en cada subida de Dependabot (#37 y #36). El de `glob` se quitó el 30/12/2026, porque `node-pg-migrate` 9.0.1 ya pide `glob` ~14.0.0.
  - `@typescript-eslint/no-unsafe-class-instance-assignment`, apagada para `apps/api`, hasta que NestJS declare sus opciones como una interfaz (`eslint.config.mjs`, líneas 105-116; #37).
  - Los dos avisos moderados que corrigió el #36, GHSA-3g3m-2fjr-6pw4 (`glob`) y GHSA-g3hv-75wg-m249 (`minimatch`), siguen en 5 caminos de desarrollo: Testcontainers (`archiver`), el plugin de documentación de Storybook, Style Dictionary y `workbox-build`. `pnpm audit --prod` no encuentra ninguno, y el #36 los dejó fuera a propósito.
- **Herramientas y pruebas, de las revisiones de M1:**
  - La regla «un átomo no llama al cliente» reconoce cualquier propiedad llamada `GET`, `POST`, etc., y puede dar falsos positivos (`eslint.config.mjs`, línea 252; revisión del tramo 2).
  - Ninguna prueba fija que `vite build` funcione con el cargador nativo de configuración (`apps/web/vite.config.ts`; revisión del tramo 2).
  - `esbuild: false` en `allowBuilds` solo lo respalda un comentario (`pnpm-workspace.yaml`, línea 23; revisión del tramo 4, parte 2).
  - La prueba de axe por historia usa una clase interna de Storybook, `sb-show-errordisplay`, y corre sin reintentos (`e2e/stories/accessibility.spec.ts`, línea 65, y `e2e/playwright.stories.config.ts`; revisión del tramo 4, parte 4).
  - `vite.config.ts` resuelve las licencias al cargar la configuración, con `require.resolve` (líneas 18-21; revisión del tramo 4, parte 3).
  - Dos pruebas sugeridas: el tipo `SelfNamed` de `CODES` y el camino correcto de `blockFormat`, llamado directamente (revisión del tramo 4, parte 1).
  - La fila de contraste de `packages/tokens/README.md` (línea 81) no cuenta el par del aviso breve, `TOAST_PAIRS`, del tramo 10 (T8.3).
- **De M0, sin cambios en M1** (detalle en «Avisos abiertos al cerrar M0», en `m0-base.md`):
  - La lista de lo permitido, la lectura de la configuración y el Sentry falso, repetidos en la API y en la web. Solo `coded-error.ts` tiene una prueba que compara las dos copias (`shared/observability/` de las dos apps).
  - El contenedor de `api-status` no vuelve a «cargando» si cambian sus props, algo que hoy no ocurre.
  - SEO 82 en Lighthouse: falta `meta description`, y `/robots.txt` responde con `index.html` (`apps/web/index.html` y `apps/web/public/`).
  - La pantalla «Licencias» (P-13, antes de H1).
  - El peso del JavaScript, ahora 368,32 kB: mirar `zod/mini` y precompilar los mensajes (`apps/web`).
  - Los textos de la interfaz, escritos en las e2e en lugar de leídos del catálogo, ahora también en `accessibility-settings.spec.ts`; y el tiempo límite de 120 s de `docker compose`, sin su motivo (`e2e/support/environment.ts`, línea 17).
  - La prueba de órdenes aleatorias del hook de Claude Code, fuera de la batería, y el hook sin ver en una sesión real (`.claude/hooks/`).
  - Vigilar el fallo aislado de `pnpm test:domain`, la prueba de la web que espera 50 ms reales y los 15 s que tiene axe: ninguno falló en las 55 ejecuciones de M1.
  - Ninguna prueba compara la política de caché de `_headers` con la de `nginx.conf` (`apps/web/public/_headers` y `docker/web/nginx.conf`).
  - Los cuatro de la revisión del tramo 13 (`tools/check-deployment.mjs`): la redirección antigua sin probar, el volumen de peticiones sin límite, los 55 s de un error de cabeceras que no es pasajero, y el margen de 6 puntos del rendimiento en Lighthouse, que se mira en el despliegue de `v0.2.0`.

### Legal

- **Los 14 nombres de `alergeno.*`,** las formas del Reg. (UE) 1169/2011, anexo II, en minúscula, pendientes de revisión (G2 § 10, el catálogo de G2 y `es-ES.json`; D-ALLERGENKEYS). En la bóveda, P-42.
- **G2-N17:** que guardar las elecciones de ACC-1 en el dispositivo no necesita consentimiento (ADR-0010, punto 6; G2 § 14 y anexo C; D-ACCSTORAGE). Con `v0.2.0`, la demo pública empezará a guardarlas. En la bóveda, P-43.

### Del PO

- **El check de la aplicación de Snyk** (`security/snyk (sergio-monzon)`) falla desde el #32 (19/11/2026), en todos los PR hasta el #37, con «You have used your limit of private tests», el límite del plan gratuito, mientras el trabajo `Dependency vulnerabilities` de la CI pasa. En el #31 pasaba. Saldrá también en el PR de la versión (`gh pr checks`; T8.3). El PO decide dejarlo así, sin bloquear, porque las dependencias de producción las cubre el trabajo de la CI (D-SNYKAPP, 24/11/2026). En la bóveda, P-44, abierto.
- **La revisión nativa del tramo 10, parte 1** (`review-899cd137a098a8e6`), sigue abierta por decisión del PO (22/11/2026), tras un hallazgo crítico falso. Su corrección (`171daa6`) se comprobó fuera de la revisión.
- **Las 4 claves provisionales de M0:** `app.name` y las tres de `api.estado.*` no están en el catálogo de G2, que tiene 285 mensajes. Las de los prefijos, también provisionales en M0, pasaron a G2 con D-PREFIX (`apps/web/src/shared/i18n/es-ES.json`).
- **El tablero de G2** (`G2_Tablero.html`): su generador ya no lo reproduce, porque al regenerarlo cambian la cabecera y las variables de los temas. Por eso no dibuja G2 § 14 (a1-a4 reservados) y conserva la clase `.btn-d`, ya sin uso, y el icono de enviar de 15e en `text.disabled`. Regenerarlo lo decide el PO, con Diseño (G2 § 14; tramos 7 y 10 y T7.1).
- **Publicar Storybook, más adelante:** hoy la CI lo compila para axe y no lo publica, así que los 15 componentes solo se ven en local, con `pnpm storybook`. Para M1 basta (D-DEMO, 24/11/2026); publicarlo lo decide el PO más adelante.

## Siguiente paso

**M1 está cerrado** con la versión `v0.2.0` (24/11/2026). Queda:

1. El PR de `docs/m1-release` contra `develop`, que anota la versión.
2. Que el PO confirme en Sentry que los errores posteriores al despliegue no traen su texto (P-38).
3. M2, que empieza por los avisos de su grupo en «Avisos abiertos al cerrar M1».

Los commits necesitan _gitleaks_ en el PATH: hay que anteponer su carpeta al PATH del shell que hace el commit.
