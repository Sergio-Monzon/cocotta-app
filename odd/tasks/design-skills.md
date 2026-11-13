# Skills de diseño

**Objetivo:** usar en el proyecto las skills de diseño de Emil Kowalski, instaladas en el repositorio.

**Problema:** G1 y G2 fijan los valores de la marca, pero la IA no tiene un criterio operativo para decidir cuándo y cómo animar, ni para probar una interfaz con datos reales. Las skills de terceros lo aportan, pero pueden chocar con la guía de marca.

**Por qué:** decisión del PO del 6/11/2026. Cambia TFM-10, que descartaba las skills genéricas, y se registra como TFM-16. Taste queda fuera porque elige paletas y fuentes por su cuenta y competiría con G1 y G2.

## Alcance autorizado

- **Emil Kowalski:** las skills web de `emilkowalski/skills`, fijadas al commit `c8a7962`, sin modificar y con su licencia MIT, en `.claude/skills/`. Quedan fuera las de Swift, Expo y móvil nativo.
- **Regla de precedencia:** G1 y G2 mandan sobre cualquier skill de diseño.

Fuera de alcance: Taste.

## Restricciones

- Todo archivo de terceros se lee entero antes de subirlo.
- No se ejecutan binarios descargados.
- Sin atribución de IA en los commits. Conventional Commits.

## Tareas

- [x] S1 — Emil Kowalski: selección, lectura, instalación, licencia, regla de precedencia e ignorados de Prettier. Ruta: delegada.
- [x] S2 — Registro: TFM-16 en la bóveda y la sección de uso de IA del README. Ruta: inline.

## Entrega

- Rama `chore/design-skills` desde `develop`, y un PR contra `develop`.

## Progreso

- 2026-11-06 · Documento creado.
- 2026-11-06 · **S1 hecha** (ruta delegada). Entran 8 skills del commit `c8a7962`, copiadas sin cambios: `emil-design-eng`, `animate`, `animation-performance`, `animation-vocabulary`, `choreograph`, `find-animation-opportunities`, `review-animations` y `break-ui`. Además de las 3 que excluyó el PO, quedan fuera 6: `improve-animations`, `remove-animations` y `prototype` ordenan ejecutar comandos, y además la segunda borraría tokens de G1 y la tercera exige un selector sin tokens; `pick-ui-library` y `ask-sonner` eligen bibliotecas que el proyecto no ha decidido; y `apple-design` recomienda la fuente del sistema y superficies translúcidas, que decide G1. Los motivos están en `.claude/skills/THIRD-PARTY.md`. Se leyeron enteros los 22 archivos de las 14 candidatas, y el README y la licencia del origen. En las incluidas, ningún archivo intenta anular otras instrucciones ni ordena ejecutar nada. Aparte de su método, lo que piden a la IA es una respuesta fija al invocarlas sin pregunta, y tres enlaces a easing.dev y easings.co para buscar curvas, que la regla nueva deja sin efecto: un valor que falta se propone como token. Sin rojo posible: es documentación y configuración. Comprobado: los 13 archivos copiados, 12 de skills y la licencia, tienen el mismo identificador de Git que en el origen; los 8 `SKILL.md` tienen `name` y `description`, y ningún nombre choca con otra skill del proyecto ni del usuario; _gitleaks_ no encuentra nada; Prettier pasa en los archivos propios y se salta las carpetas copiadas, que sin `.prettierignore` fallarían; y pasan `pnpm format:check`, `pnpm lint`, `pnpm test` (234 de 234), `pnpm lint:control` y `pnpm typecheck`. Choques con G1 que resuelve la regla: tres curvas propias frente a `standard` y `breathe`; el límite de 300 ms frente a `slow` (320 ms), `welcome` y `celebrate`; duraciones como 125 o 400 ms, que no son ningún token; los bucles sin fin frente a `loop-max`; y el movimiento reducido «más suave, no cero» frente a `fast` y `slow` a 0 ms en `[data-motion="reduce"]`.
- 2026-11-06 · **S2 hecha:** TFM-16 en el registro de la bóveda, que deja TFM-10 sustituida en parte; el README nombra las skills en «Uso de IA». La línea de `web.md` que decía «se añade el token» pasa a «se propone el token al PO», como la sección nueva. **Para M1:** añadir a `.claude/rules/web.md` una pauta propia para criticar y auditar pantallas (heurísticas de Nielsen, teclado, texto al 200 % y desbordes), y decidir si `review-animations` cuenta como la revisión de un tramo o va aparte, porque la tabla «Qué revisión usar» de `CLAUDE.md` no la nombra.
- 2026-11-06 · **Revisión nativa:** riesgo medio, porque las reglas de la web también son instrucciones para la IA. Consentida por el PO, aprobada sin correcciones con la lente de fiabilidad (`review-91a00bb876716d10`, autoridad consumida). Cubre hasta `85e0b59`. Dos avisos que no bloquean. **M1:** nada automático comprueba que el código siga la regla de precedencia; Stylelint, que llega en M1, puede rechazar colores, duraciones y curvas escritos a mano. **T8:** la comprobación de que las skills copiadas siguen idénticas al origen es manual, y la CI puede repetirla.

## Siguiente paso

PR contra `develop`. Después, T8 de M0, la CI.
