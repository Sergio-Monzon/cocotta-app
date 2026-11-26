---
paths:
  - 'packages/domain/**'
---

# Reglas del dominio

`packages/domain` contiene las reglas de negocio: alias, dificultad, alérgenos, marcas y celebración, y temporizadores. Las capas están en `docs/adr/0004-capas-y-datos.md`.

## Pureza

- Sin dependencias de ejecución en `package.json`. No importa nada de fuera del paquete, tampoco `packages/contracts`.
- Sin tipos de DOM ni de Node.
- Prohibidos `Date.now()`, `new Date()` sin argumentos y `Math.random()`. El instante y la zona horaria entran como argumentos, y en la API salen del puerto `Clock`.
- `Intl` sí se puede usar, porque es parte de JavaScript, pero siempre con un `timeZone` explícito: sin él, lee la zona de la máquina. Los días locales salen de `localDateOf` y se suman con `addDays` (`src/time-zone/local-date.ts`), nunca con horas.

## Alérgenos

Un error aquí puede hacer daño a una persona.

- Distingue siempre «declarado» de «no declarado». No declarar no es ausencia.
- Nunca uses un `false` que se lea como «no tiene». Modela el estado de forma explícita:

```ts
type AllergenDeclaration =
  { status: 'declared'; allergens: readonly Allergen[] } | { status: 'not_declared' };
```

- El filtro «Excluir alérgenos» solo se basa en lo que declara cada autor. Cocotta no lo verifica, y la interfaz lo avisa junto a los resultados.
- Una receta sin declaración no se presenta como libre de alérgenos.
- Un alérgeno declarado por el autor nunca se quita.
- Propiedades que deben cumplirse siempre: quien declara el alérgeno excluido nunca aparece en los resultados; añadir un alérgeno nunca hace pasar el filtro.

## Pruebas

- Salen de la especificación y citan su regla en el nombre, por ejemplo `PO-22.1`. No repiten la implementación.
- Con fast-check donde hay reglas: alias, marcas y alérgenos.
- Prohibidos los comentarios que ignoren cobertura (`v8 ignore`, `c8 ignore`, `istanbul ignore`). Si una rama no se puede cubrir, se replantea el código.
- El 100 % se exige en una ejecución propia. Véase `docs/adr/0005-puertas-de-calidad.md`.

## Antipatrones vistos

Se añade un antipatrón cuando el mismo error aparece dos veces en código real.
