---
paths:
  - 'packages/domain/**'
---

# Reglas del dominio

`packages/domain` contiene las reglas de negocio: alias, zona horaria, invitaciones, contraseña, recetas, alérgenos, marcas y celebración, y temporizadores. Las capas están en `docs/adr/0004-capas-y-datos.md`.

## Pureza

- Sin dependencias de ejecución en `package.json`. No importa nada de fuera del paquete, tampoco `packages/contracts`.
- Sin tipos de DOM ni de Node.
- Prohibidos `Date.now()`, `new Date()` sin argumentos y `Math.random()`. El instante y la zona horaria entran como argumentos, y en la API salen del puerto `Clock`.
- `Intl` sí se puede usar, porque es parte de JavaScript, pero siempre con un `timeZone` explícito: sin él, lee la zona de la máquina. Los días locales salen de `localDateOf` y se suman con `addDays` (`src/time-zone/local-date.ts`), nunca con horas.
- Sin _hash_ ni azar propios, porque no hay tipos de Node ni de DOM. El _hash_ de un código de invitación lo calcula la API con un puerto suyo, y los bytes aleatorios entran como argumento (`invitationCodeFromRandom`).
- **Un texto que viene de fuera se normaliza con `normalizeText`** (`src/text/normalize.ts`), nunca con `.normalize()`. Unicode ordena las marcas de cada letra y tarda el cuadrado de cuántas hay: una sola petición llena de marcas dejaría la instancia minutos sin contestar a nadie.

## Datos de Unicode

- `vendor/unicode-18.0.0/` se guarda byte a byte como se descargó: no se formatea ni se edita. Su `README.md` da el SHA-256 de cada archivo, y una prueba lo compara.
- `src/alias/confusables.generated.ts` no se edita a mano: lo escribe `pnpm --filter @cocotta/domain run confusables:generate`, y una prueba falla si no es exactamente su salida. Cambiar de versión de Unicode necesita el permiso del PO (ADR-0013 § 4).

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
- **Los de los ingredientes de la lista se declaran solos y nadie los quita** (D-ALLERGENLOCK, `declareAllergens`): si sobran, se cambia el ingrediente. Un nombre escrito a mano con la clave de uno de la lista (`ingredientKey`) es ese ingrediente, con los suyos.
- Propiedades que deben cumplirse siempre: quien declara el alérgeno excluido nunca aparece en los resultados; añadir un alérgeno nunca hace pasar el filtro.

## Recetas

- `parseRecipe` ordena los textos, comprueba los límites de D-RECIPELIMITS y da todos los fallos a la vez, cada uno con su sitio. Una receta privada se guarda a medias: solo pide el título y un ingrediente.
- La dificultad la elige la persona (D-DIFFICULTYAUTHOR). Nada la calcula.

## Temporizadores

- **El tiempo de un paso sale solo de `stepTimes`** (ADR-0020), también en la web: el formulario, la ficha y «Cocinar ahora» leen lo mismo. La receta no lo guarda.
- **Lo que no se entiende entero no da nada.** Un temporizador que falta se pone a mano; uno equivocado quema la comida. Una regla nueva del lector lleva también su caso contrario: «hora y media» y «1 hora y media taza».

## Marcas

- **Si se puede marcar, qué nivel se alcanza y si se puede quitar** lo deciden `decideMark` y `canWithdrawMark`. La web no lo calcula. Cómo se celebra no es una regla del dominio: lo decide la pantalla donde se marca (ADR-0021).
- **Una marca quitada no se borra:** solo cuenta para el tope de 15 al día.

## Pruebas

- Salen de la especificación y citan su regla en el nombre, por ejemplo `PO-22.1`. No repiten la implementación.
- Con fast-check donde hay reglas: alias, marcas y alérgenos.
- Prohibidos los comentarios que ignoren cobertura (`v8 ignore`, `c8 ignore`, `istanbul ignore`). Si una rama no se puede cubrir, se replantea el código.
- El 100 % se exige en una ejecución propia. Véase `docs/adr/0005-puertas-de-calidad.md`.

## Antipatrones vistos

Se añade un antipatrón cuando el mismo error aparece dos veces en código real.
