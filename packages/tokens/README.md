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

La compilación da los mismos números que G1 anota en su compilación de referencia: 367 variables comunes, 57 por tema y 44 comunes que apuntan a una variable del tema. Una prueba los comprueba.

## Qué conjuntos entran

Los archivos de `tokens/` son copias de G1, versión del 20/10/2026. Solo conservan lo que la compilación lee: `$value`, `$type` y `$extensions.cocotta.platforms`. Las notas de cada token (`$description` y el resto de `$extensions`) se quedan en la guía, que es privada. Los valores no cambian. Para actualizarlos, se vuelve a copiar con el mismo criterio.

| Conjunto de G1 | Entra | Motivo |
| --- | --- | --- |
| `primitives/*`, `semantic/*`, `typography.json`, `motion.json`, `motion-reduce.json` y `component/*` | Sí | Es la lista que G1 pide compilar. Los primitivos se leen para resolver referencias, pero no se emiten |
| `marketing/marketing.json` | No | G1 lo prohíbe: no es interfaz, y lo leen las plantillas de marketing |
| `brand.json` | No | Son metadatos y rutas de activos. Nada lo referencia, y G1 lo deja fuera del CSS. El nombre llega por la clave `app.name` del catálogo |
| `semantic/reserve/*` | No | Es el color de reserva, pendiente de firma. Solo se aplicaría con una marca de compilación que todavía no hace falta |

`component/og-image.json` entra aunque hoy no lo use nadie: está en la lista de G1, y ADR-0002 hace en CSS la tarjeta tipográfica de las recetas sin foto.

## Límites

- `$extensions.cocotta.web.fontSizeFluid` y `fontVariationSettings` no salen como variables, como pide G1. La web escribe aparte los ejes de la serif. Los tamaños fluidos se deciden en M1.
- De las pruebas que G1 pide para la CI, aquí están la paridad de temas y las referencias CSS. El contraste de los pares de G2 está en `tools/check-contrast.mjs`, que lee estos tokens (ADR-0008). Capas, formato, PR-27, pie de foto y movimiento quedan para T3 de M1 (ADR-0005).
