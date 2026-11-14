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

La compilación da los números que G1 anota en su compilación de referencia: 57 variables por tema, y 44 comunes que apuntan a una variable del tema. Las comunes son 372: las 367 de G1 más los 5 tamaños fluidos, que G1 deja en `$extensions`. Una prueba los comprueba.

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

- **Un único aviso no aplica, y no se emite:** «filtered out token references». Style Dictionary busca las referencias de cada bloque solo en ese bloque, y un token común apunta a propósito al bloque del tema con `var()` (G1). El formato `cocotta/css/block` busca las referencias en los dos bloques de la pasada. Una referencia a un token que no sale en el CSS, como uno solo de TypeScript, sigue deteniendo la compilación.
- **Una referencia que no se resuelve o que forma un ciclo** también detiene la compilación. Las pruebas lo comprueban con sus propios tokens.
- **Si los bloques comunes de los cuatro temas no son idénticos,** la compilación se detiene: un token común ha congelado el valor de un tema. Una prueba lo provoca con un token común que mezcla un primitivo y un color del tema.

## Qué conjuntos entran

Los archivos de `tokens/` son copias de G1, versión del 20/10/2026. Solo conservan lo que la compilación lee: `$value`, `$type`, `$extensions.cocotta.platforms` y `$extensions.cocotta.web.fontSizeFluid`. Las notas de cada token (`$description` y el resto de `$extensions`) se quedan en la guía, que es privada. Los valores no cambian. Para actualizarlos, se vuelve a copiar con el mismo criterio.

| Conjunto de G1 | Entra | Motivo |
| --- | --- | --- |
| `primitives/*`, `semantic/*`, `typography.json`, `motion.json`, `motion-reduce.json` y `component/*` | Sí | Es la lista que G1 pide compilar. Los primitivos se leen para resolver referencias, pero no se emiten |
| `marketing/marketing.json` | No | G1 lo prohíbe: no es interfaz, y lo leen las plantillas de marketing |
| `brand.json` | No | Son metadatos y rutas de activos. Nada lo referencia, y G1 lo deja fuera del CSS. El nombre llega por la clave `app.name` del catálogo |
| `semantic/reserve/*` | No | Es el color de reserva, pendiente de firma. Solo se aplicaría con una marca de compilación que todavía no hace falta |

`component/og-image.json` entra aunque hoy no lo use nadie: está en la lista de G1, y ADR-0002 hace en CSS la tarjeta tipográfica de las recetas sin foto.

## Límites

- `fontVariationSettings` no sale como variable, como pide G1. La web escribe aparte los ejes de la serif.
- De las pruebas que G1 pide para la CI, aquí están la paridad de temas y las referencias CSS. El contraste de los pares de G2 está en `tools/check-contrast.mjs`, que lee estos tokens (ADR-0008). Capas, formato, PR-27, pie de foto y movimiento quedan para T3 de M1 (ADR-0005).
