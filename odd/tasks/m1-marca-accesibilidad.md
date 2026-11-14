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
- **ACC-1:** contraste, tamaño del texto y movimiento, guardados en el dispositivo. Mandan sobre la preferencia del sistema y se aplican antes de pintar.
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

- [ ] T1 — Errores sin datos personales en Sentry: la API y la web dejan de enviar el texto de las excepciones (`value`), con la forma que decida el PO y una enmienda a ADR-0006. También los avisos de M0 sobre la web y Sentry: la promesa rechazada de `startSentry`, las pruebas de `readSentryConfig` en `vite.config.ts` y del cableado de `main.tsx`, y `api-status`, que se traga la causa. Ruta: delegada. Necesita D-SENTRY.
- [ ] T2 — Puertas de la web:
  - Stylelint en el pre-commit y la CI;
  - la regla de textos de formatjs;
  - la regla «un átomo no pide datos»;
  - la prueba de contraste de G2 portada desde la bóveda a la CI;
  - axe en los cuatro temas, con AAA a 7:1;
  - el ADR de las bibliotecas nuevas.

  Ruta: delegada.

- [ ] T3 — Tokens completos: los tamaños fluidos, los avisos de Style Dictionary activados, las pruebas de G1 que faltan (alias T-1 a T-8, capas, referencias, formato y movimiento) y `latin-ext`. Ruta: delegada.
- [ ] T4 — Storybook y `shared/ui`: Storybook con los cuatro temas, la política de cobertura de los componentes, Lucide y los iconos propios, y los tres primeros componentes. Ruta: delegada. Necesita D-COMP.
- [ ] T5 — La skill `new-component`, a partir de esos tres componentes. Ruta: delegada.
- [ ] T6 — El resto de componentes de G2, con la skill y en dos tramos. Ruta: delegada.
- [ ] T7 — ACC-1 en el dispositivo:
  - las preferencias guardadas;
  - el guion previo a pintar;
  - la hoja de ajustes con sus textos;
  - las e2e, que alcanzan los temas también por la preferencia.

  Ruta: delegada. Necesita D-ACC.

- [ ] T8 — Cierre: medidas, avisos abiertos, nota del hito en la bóveda y la versión `v0.2.0`. Ruta: inline.

## Decisiones del PO

| ID | Qué | Cuándo | Bloquea |
| --- | --- | --- | --- |
| D-SENTRY | **Resuelta (14/11/2026):** el texto de los errores no sale nunca. Se envían el tipo y la pila, y los errores de nuestro código llevan además un código fijo sin datos, como `RECIPE_NOT_FOUND`. Se descartan «solo el tipo» y «texto filtrado», porque un filtro nunca es completo frente a un dato de salud en texto libre | — | — |
| D-COMP | Qué 12-15 componentes, porque ninguna nota de la bóveda los nombra. Propuesta: botón, campo, casilla, interruptor, enlace, estado, hoja o diálogo, aviso, icono, etiqueta de alérgeno, botón serio y barra de pestañas | Antes de T4 | T4 y T6 |
| D-ACC | Qué incluye ACC-1. ¿También claro y oscuro (E5) o solo contraste, tamaño y movimiento (la historia)? ¿Contraste en dos niveles o solo normal y 7:1, como los tokens? ¿Qué pasos de tamaño? | Antes de T7 | T7 |
| D-ICON | Los iconos propios de G1, que TFM-15 deja en el repositorio privado, frente a la publicación del repositorio (P-41) | Antes de T4 | Los iconos propios |

Decisiones por defecto, que el PO puede cambiar:

- **Cobertura de los componentes:** las pruebas con Testing Library cuentan para la cobertura. Las historias de Storybook sirven para documentar y para axe, pero no cuentan.
- **El catálogo de G2:** se importa por componente, a la vez que cada uno, no entero.
- **Las 7 claves provisionales de M0:** siguen hasta que el catálogo de G2 las sustituya.

## Criterios de aceptación

- **Temas:** la web usa los cuatro temas, la tipografía y los iconos de G1. axe pasa en los cuatro temas, con la regla AAA en los dos a 7:1.
- **Componentes:** 12-15 componentes de G2 están en Storybook. Cada uno tiene sus textos del catálogo, su prueba y axe en los cuatro temas.
- **La skill:** `new-component` existe y se usó al menos en un componente.
- **Puertas:** Stylelint y la regla de textos bloquean en el pre-commit y en la CI, y la CI comprueba el contraste de los pares de G2.
- **ACC-1:** se guarda en el dispositivo, manda sobre el sistema y se aplica sin parpadeo al cargar.
- **Sentry:** no recibe el texto de ningún error.
- **La demo:** muestra todo lo anterior, en la versión `v0.2.0`.

## Comprobaciones

- **Por tarea:** lint, tipos y pruebas de lo tocado, con el resultado observado.
- **Política de pruebas:** primero en rojo cuando haya un ejecutor y un resultado esperado claro. La configuración sin comportamiento se comprueba ejecutándola, y se explica la excepción.
- **Revisión nativa:** `gentle-ai review assess` tras cada commit de unidad de trabajo, con el nivel y el resultado anotados en el progreso.

## Entrega

- **Previsión:** unas 4.000-6.000 líneas escritas a mano, sin lockfile ni código generado, casi la mitad de ellas pruebas e historias. Supera con creces las 400 por PR.
- **Estrategia:** `ask-on-risk`, con tramos independientes contra `develop`, como en M0. El PR de la versión va de `develop` a `main`, con el tag `v0.2.0`.
- **Tramos:** se anotan aquí según se cierren, con los commits de cada PR.
  - Tramo 1, rama `feat/m1-error-reporting` (T1).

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

## Siguiente paso

T1 en la rama `feat/m1-error-reporting`, con un redactor delegado. Los commits necesitan _gitleaks_ en el PATH: hay que anteponer su carpeta al PATH del shell que hace el commit.
