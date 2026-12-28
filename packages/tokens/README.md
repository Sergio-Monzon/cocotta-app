# Tokens de diseño

Los tokens de G1, la guía de marca, compilados con Style Dictionary a variables CSS con el prefijo `--cc-`.

```sh
pnpm tokens:build   # Escribe dist/tokens.css y dist/surface-colors.json
pnpm test:tokens    # Compila en memoria y comprueba el resultado
```

`dist/` no se sube: la compilación es determinista y la fuente son los JSON de `tokens/`. El motivo está en [ADR-0005](../../docs/adr/0005-puertas-de-calidad.md).

## Qué sale

| Selector | Qué lleva |
| --- | --- |
| `:root` | Lo común a todos los temas: espacio, radios, tipografía, movimiento y componentes |
| `:root, [data-theme="light"]` | Tema claro |
| `[data-theme="dark"]` | Tema oscuro |
| `[data-contrast="more"]:not([data-theme="dark"])` | Claro a 7:1 |
| `[data-theme="dark"][data-contrast="more"]` | Oscuro a 7:1 |
| `[data-motion="reduce"]` | «Reducir movimiento» |

`surface-colors.json` lleva el color de superficie claro y oscuro para lo que no puede leer una variable CSS: el manifiesto de la PWA y `<meta name="theme-color">`.

La compilación da los números que G1 anota en su compilación de referencia: 60 variables por tema, y 44 comunes que apuntan a una variable del tema. Las comunes son 391: las 386 de G1 más los 5 tamaños fluidos, que G1 deja en `$extensions`. Las de G1 que entran el 18/11/2026 son de las decisiones del PO de ese día: `switch.check-size`, el visto del interruptor, de 16 px (D-SWITCHCHECK); `overlay.border-width` (1,5 px) y `overlay.max-width` (30 rem), de las hojas, los diálogos y los avisos breves; `sheet.handle-width` y `sheet.handle-height` (40 × 5 px), el asa de la hoja; y `border-width.hairline` (1 px). La última es del 19/11/2026: `motion.velocity.dismiss`, 0,5 px/ms (500 px/s), la velocidad del gesto rápido hacia abajo que cierra la hoja (D-SWIPEVELOCITY). Es un número sin unidad, como el trazo de los iconos, y «reducir movimiento» no lo cambia. En M2, el 3/12/2026, entra `form.max-width` (30 rem), el ancho máximo de los formularios de página de G2 § 15 (D-FORMLAYOUT y G2-T14): mide lo mismo que `overlay.max-width`, pero es otro token, para que cada uno pueda cambiar sin el otro. La variable por tema que se suma es `color.overlay.border`, el borde de las hojas y los diálogos: en los dos temas claros apunta a `color.surface.raised`, así que no se ve, y en los oscuros es un primitivo neutro (D-OVERLAYBORDER). Una prueba los comprueba.

## Tamaños fluidos

G1 da a cinco roles un tamaño fluido para la web, un `clamp()` en `$extensions.cocotta.web.fontSizeFluid`. La compilación lo emite tal cual, junto al tamaño fijo:

| Rol | `--cc-typography-<rol>-font-size` (fijo) | `--cc-typography-<rol>-font-size-fluid` |
| --- | --- | --- |
| `display` | `3rem` | `clamp(2.125rem, 1.5rem + 2.5vw, 3rem)` |
| `h1` | `2.25rem` | `clamp(1.75rem, 1.4rem + 1.4vw, 2.25rem)` |
| `cook-step` | `2rem` | `clamp(2rem, 1.25rem + 2.5vw, 3rem)` |
| `cook-quantity` | `2.75rem` | `clamp(2.75rem, 2rem + 2.5vw, 3.75rem)` |
| `cook-timer` | `4.5rem` | `clamp(4.5rem, 3rem + 5vw, 7rem)` |

- **En la web, estos cinco roles usan el fluido.** El fijo es el `$value` de G1, el de la app nativa, y se mantiene para no cambiar el valor de ningún token.
- **Un preprocesador de Style Dictionary** convierte cada extensión en un token propio, `typography.<rol>-font-size-fluid`, de tipo `string` para que ninguna transformación lo toque, como `photo.aspect`.
- **Los límites del `clamp()` van en `rem`,** así que siguen a la letra raíz, donde ACC-1 aplica su escala (G1 § 4). Ninguno baja de 13 px (PR-27).

## Avisos de Style Dictionary

Todos los avisos de Style Dictionary detienen la compilación (`log.warnings: 'error'`). Sin detalles, porque compila en silencio: con `log.verbosity: 'verbose'`, el error nombra cada token.

- **Un único aviso no aplica, y no se emite:** «filtered out token references». Style Dictionary busca las referencias de cada bloque solo en ese bloque, y un token común apunta a propósito al bloque del tema con `var()` (G1). El formato `cocotta/css/block` busca las referencias en los dos bloques de la pasada. Una referencia a un token que no sale en el CSS, como uno solo de TypeScript, sigue deteniendo la compilación. Si Style Dictionary no le pasa los tokens sin filtrar (`unfilteredTokens`), el formato detiene la compilación en lugar de buscar solo en su bloque.
- **Una referencia que no se resuelve o que forma un ciclo** también detiene la compilación. Las pruebas lo comprueban con sus propios tokens.
- **Si los bloques comunes de los cuatro temas no son idénticos,** la compilación se detiene: un token común ha congelado el valor de un tema. Una prueba lo provoca con un token común que mezcla un primitivo y un color del tema.

## Qué conjuntos entran

Los archivos de `tokens/` son copias de G1, versión del 20/10/2026, con los dos colores de la sombra `elevation.card` en hexadecimal, como G1 desde el 14/11/2026, y con los tokens que G1 gana en M1: el trazo de los iconos y la separación del subrayado (15/11/2026), los de los controles de formulario (17/11/2026), como los tamaños del icono suelto y los bordes de un control al pasar el puntero y al pulsarlo, los de las hojas, los diálogos, los avisos breves y el filete (18/11/2026), y la velocidad que cierra la hoja (19/11/2026); y con el que gana en M2, el ancho de los formularios de página (3/12/2026). Solo conservan lo que la compilación lee: `$value`, `$type`, `$extensions.cocotta.platforms` y `$extensions.cocotta.web.fontSizeFluid`. Las notas de cada token (`$description` y el resto de `$extensions`) se quedan en la guía, que es privada. Los valores no cambian. Para actualizarlos, se vuelve a copiar con el mismo criterio.

| Conjunto de G1 | Entra | Motivo |
| --- | --- | --- |
| `primitives/*`, `semantic/*`, `typography.json`, `motion.json`, `motion-reduce.json` y `component/*` | Sí | Es la lista que G1 pide compilar. Los primitivos se leen para resolver referencias, pero no se emiten |
| `marketing/marketing.json` | No | G1 lo prohíbe: no es interfaz, y lo leen las plantillas de marketing |
| `brand.json` | No | Son metadatos y rutas de activos. Nada lo referencia, y G1 lo deja fuera del CSS. El nombre llega por la clave `app.name` del catálogo |
| `semantic/reserve/*` | No | Es el color de reserva, pendiente de firma. Solo se aplicaría con una marca de compilación que todavía no hace falta |

`component/og-image.json` entra aunque hoy no lo use nadie: está en la lista de G1. Tampoco se usan ya los tokens del título de `photo.placeholder`: las recetas sin foto llevan un plato vacío (D-NOPHOTO, ADR-0009).

## Límites

- `fontVariationSettings` no sale como variable, como pide G1. La web no los escribe: ya van dentro de su corte de la serif ([ADR-0002](../../docs/adr/0002-frontend-react-vite-pwa.md)).
- Las pruebas de G1 que necesitan componentes, la mascota o la app nativa todavía no existen. Están en la tabla siguiente.

## Pruebas de G1

G1 pide estas pruebas para la CI en la tabla «Pruebas en integración continua» de su README. Dice que validó los tokens con un script propio, pero ese script no está en la bóveda, así que las pruebas se escriben desde la tabla y citan su fila o su apartado de `G1_Fundamentos.md`. Todas van en `pnpm test`.

| Prueba de G1 | Dónde | Qué queda fuera |
| --- | --- | --- |
| Paridad de temas | `build-tokens.test.ts`: las mismas variables en los cuatro temas. `g1-rules.test.ts`: «reducir movimiento» solo trae claves de `motion.json`, con su tipo | — |
| Capas | `g1-rules.test.ts`: ningún `{ref.` en `component/*`, `typography.json`, `motion.json` ni `motion-reduce.json` | — |
| Referencias | `build-tokens.test.ts`: la compilación se detiene con una referencia que no se resuelve o con un ciclo | — |
| Referencias CSS | `build-tokens.test.ts`: ningún `var()` sin definir y ningún color del tema congelado en un token común | — |
| Formato | `g1-rules.test.ts`: todo token `color` es hexadecimal de 6 u 8 dígitos o una referencia, y también cada color dentro de una sombra o de otro valor compuesto (decisión del PO, 14/11/2026). Ningún archivo tiene `$description` en la raíz | — |
| PR-27 | `g1-rules.test.ts`: los 20 roles miden 13 px o más en la web, y los 5 tamaños fluidos también, con sus límites en `rem` | La parte móvil (`maxFontSizeMultiplier` y la fuente de cada rol): no hay app nativa y esos datos no se copian |
| Contraste | `tools/check-contrast.mjs`: los 22 pares de G2, los 6 de pasar el puntero y pulsar (D-HOVER y D-LINKSTATE), los 12 de los controles de formulario (D-SWITCHOFF, D-STATETOKENS, D-FIELDERROR y D-INACTIVE) y los 9 de la casilla, el interruptor y la opción de onboarding, en los cuatro temas, y los 2 del borde de las hojas y los diálogos (D-OVERLAYBORDER), solo en los dos temas oscuros, donde se ve: frente a `surface.raised` y frente al velo `scrim.modal` compuesto sobre `surface.default`, como el navegador lo pinta. `tools/test/check-contrast.test.mjs`: T-7, el pie sobre la tarjeta sin foto a 13:1 | Los pares de `G1_contraste.txt` y de `E3_Color/contraste.txt` |
| Marketing | `build-tokens.test.ts`: ninguna variable `--cc-marketing-` | El archivo no se copia, así que no hay referencias que comprobar |
| Pie de foto (T-1 a T-8) | `g1-rules.test.ts`: `photo.caption.max-lines`, 1 en los temas a 7:1 y 2 en los otros (la parte de T-8 que es un token). T-7, en el contraste | T-1 a T-6 y la tabla de verdad de T-8 miden la tarjeta dibujada: llegan con su componente |
| Movimiento | `g1-rules.test.ts`: el único bucle, dormitar, cabe en `motion.limit.loop-max`; con «reducir movimiento», ninguna distancia y ningún fundido de más de `reduce-crossfade` | El intervalo de luminancia, que comprueba el validador de la PoC de la mascota, y la prueba de integración de que ninguna transición dibujada desplaza |
