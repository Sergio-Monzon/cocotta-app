---
paths:
  - 'apps/web/**'
---

# Reglas de la web

## Tokens

- Solo tokens de G1 (la guía de marca), compilados en `packages/tokens` como variables CSS.
- Ningún color escrito a mano. Si falta un valor, se añade el token, no el color.

## Textos

- Todo texto visible sale del catálogo ICU, con `react-intl`. Sin cadenas literales en JSX.
- Los mensajes se reutilizan por su clave, como `receta.marca.otro_dia`. No se redactan de nuevo en el componente.

## Nada solo con color

Elegido, activo, pulsado, no vinculado y nivel de insignia llevan también forma, marca o texto. Quitar el color no puede quitar la información.

## Cuatro temas

- Claro, oscuro y sus dos versiones a 7:1 de contraste. Todo componente se comprueba en los cuatro.
- La regla `color-contrast-enhanced` de axe está desactivada por defecto: hay que activarla en los dos temas a 7:1.

## Componentes y datos

- Por funcionalidad, con diseño atómico para la interfaz compartida y separación entre contenedor y presentación (ADR-0004).
- Un átomo nunca pide datos: los recibe por props. Los pide el contenedor de la funcionalidad.
- El cliente de la API se genera desde el OpenAPI. No se escribe a mano.

## Antipatrones vistos

Se añade un antipatrón cuando el mismo error aparece dos veces en código real.
