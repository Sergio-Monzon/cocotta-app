# ADR-0019 · Las colecciones: dónde está cada receta, y nunca una copia

**Estado:** aceptada el 2026-12-27 · **Fecha:** 2026-12-24 · **Decide:** Product Owner · **Registro:** M4 (T7), con el boceto `M4_colecciones` y sus textos, aprobados por el PO el 23/12/2026; lo que sigue son elecciones técnicas de Claude, que el PO aceptó · **Completa:** [ADR-0015](0015-recetas-ingredientes-y-alergenos.md), [ADR-0017](0017-limites-de-peticiones-y-cuotas.md) y [ADR-0018](0018-recetas-publicas.md)

## Contexto

- Una colección es una lista de recetas con nombre, como «Cenas rápidas» (UXP-4). Lleva recetas propias y públicas de otras personas, y es privada o pública.
- Una receta puede desaparecer de debajo: su autor la borra o la vuelve privada cuando quiere (ADR-0018 § 4).
- El error más grave posible es que una colección enseñe una receta que su autor hizo privada.

## Decisión

### 1. Se guarda el identificador de la receta

- **Dos tablas:** `collections`, con su dueño, y `collection_recipes`, con qué recetas tiene cada una. Los datos de la receta se leen en cada petición, así que un cambio de su autor se ve enseguida, también en los alérgenos.
- **Se enseña lo público y lo propio, nada más.** Lo decide una sola función, `visibleTo`, tanto al guardar una receta como al enseñarla.
- **Si la receta ya no se puede ver, queda su hueco:** la API da solo su identificador, sin decir si se borró o si es privada, y la web pone «Receta no disponible». Si su autor la publica otra vez, vuelve a verse.
- **`recipe_id` no es una clave foránea,** la regla de la base de datos que impide apuntar a algo que no existe. Con ella, borrar una receta borraría también su fila, y desaparecería de las colecciones de otras personas sin explicación.
- **El número de recetas cuenta también los huecos,** porque son lo que su dueño ve dentro.
- **Borrar una colección no borra ninguna receta.** Borrar la cuenta borra sus colecciones, también las públicas.

### 2. Las rutas de su dueño

Todas piden sesión con el correo verificado. Una colección de otra persona, también si es pública, responde lo mismo que una que no existe.

| Ruta | Qué hace | Estados propios |
| --- | --- | --- |
| `GET /collections` | Las de la cuenta, la última creada primero, con cuántas recetas tiene cada una | 200 |
| `POST /collections` | Crea una con su nombre, su descripción y quién la ve | 201, 400, 429 |
| `GET /collections/{id}` | Una, con sus recetas, la última guardada primero, de 20 en 20 | 200, 400, 404 |
| `PUT /collections/{id}` | Cambia el nombre, la descripción y quién la ve, todo a la vez, y la receta que la representa si llega `cover` (§ 4) | 200, 400, 404 |
| `GET /collections/{id}/covers` | Las recetas que la pueden representar, la de ahora primero, de 20 en 20 | 200, 400, 404 |
| `DELETE /collections/{id}` | La borra | 204, 404 |
| `GET /recipes/{id}/collections` | Las de la cuenta, y si cada una tiene esa receta | 200 |
| `PATCH /recipes/{id}/collections` | Mete la receta en unas, la saca de otras y puede crear una, todo a la vez o nada | 200, 400, 404, 429 |

- **Los códigos:** 400 `COLLECTION_INVALID`, 404 `COLLECTION_NOT_FOUND` y 429 `COLLECTIONS_DAILY_FULL`. Añadir una receta que no se puede ver es 404 `RECIPE_NOT_FOUND`, igual si es privada que si no existe.
- **El `PATCH` lleva solo lo que cambia,** y no la lista entera de casillas: así no deshace lo que otra pestaña guardó entretanto. Es una sola petición porque la hoja promete guardar las casillas y la colección nueva a la vez (c6b).
- **Sacar una receta funciona siempre,** también si ya no se puede ver. Si no, el hueco no se podría quitar.
- **El nombre tiene de 1 a 80 caracteres,** como el título de una receta, y la descripción, 300 como mucho. Lo comprueba el dominio (`parseCollection`), que usa también la web. Dos colecciones pueden llamarse igual.

### 3. El límite

- **50 colecciones nuevas en 24 horas por cuenta,** contadas como las recetas (ADR-0017 § 2): la cuenta del README es pública, y sin tope alguien podría llenar la base de datos. Borrar una devuelve su sitio. Lo aprobó el PO el 25/12/2026.
- **No hay tope de colecciones en total ni de recetas dentro,** como con las recetas (D-NORECIPECAP). Cada fila de `collection_recipes` ocupa muy poco.

### 4. Lo que ven los demás

- **Dos vistas,** como en ADR-0018 § 1: `public_collections`, solo con las públicas, y `public_collection_recipes`, solo con las recetas públicas de esas colecciones. De una receta privada no está ni el identificador.

| Ruta | Qué hace | Estados propios |
| --- | --- | --- |
| `GET /public/collections` | Las de todos, con el alias de cada dueño, la última creada primero, de 20 en 20 | 200, 400 |
| `GET /public/collections/{id}` | Una pública, con el alias de su dueño y cuántas recetas públicas tiene | 200, 404 |
| `GET /public/recipes?collection={id}` | Sus recetas, con las tarjetas y las páginas de siempre | 200, 400 |
| `GET /public/profiles/{alias}/collections` | Las de un perfil que tienen alguna receta pública | 200 |

- **404 `COLLECTION_NOT_FOUND`, el mismo siempre:** privada, sin recetas públicas, borrada o que nunca existió. Pedir las recetas de una privada da una lista vacía, igual que las de una inexistente.
- **Las recetas que no se pueden ver no salen ni cuentan.** Los demás no saben que están ahí, ni cuántas son.
- **Una pública sin recetas públicas solo la ve su dueño,** tampoco con su enlace, y aparece en cuanto tiene una. Lo decidió el PO el 25/12/2026 (D-EXPLORETABS); antes el enlace funcionaba y decía que no había nada que mostrar. El coste: un enlace compartido deja de abrirse si se queda sin ellas.
- **La lista de todas es el segundo camino a una colección** (WCAG 2.4.5), con el mismo cursor que las recetas públicas.
- **En las listas, cada colección lleva una foto** (D-COLLECTIONPHOTO, PO, 26/12/2026): la de la primera receta guardada en ella, entre las públicas que tienen una. Así la imagen casi nunca cambia. Para ordenarlas, `public_collection_recipes` dice cuándo se guardó cada una, y ninguna respuesta lo lleva. El enlace es el de la copia pequeña y caduca, como el de cualquier foto (ADR-0016): si la receta deja de ser pública, su foto deja de salir en la siguiente petición. Sin ninguna foto, `photo` es `null` y la web pinta la pila de platos.
- **Su dueño puede elegir otra receta que la represente** (T7i, PO, 26/12/2026), entre las públicas con foto. `collections.cover_recipe_id` guarda cuál, y cuenta mientras sirve: si sale de la colección, se borra, se vuelve privada o pierde la foto, vuelve sola la primera guardada, sin ningún error.
  - **No es una clave foránea,** para que «Deshacer» o volver a publicarla devuelvan también la elección. Así guardar no comprueba nada: una receta que no sirve no se enseña nunca, y la respuesta no dice si existe.
  - **La vista pública solo dice si cada receta es la elegida** (`is_cover`), nunca el identificador guardado, porque la elegida puede ser privada.
  - **`cover` es opcional en el `PUT`:** sin él, la elección se queda como estaba. La web solo lo manda si la persona acaba de elegir, y no hay forma de volver a la automática. Lo aprobó el PO con el boceto.
- **Quien solo tiene colecciones también tiene perfil,** aunque no haya publicado ninguna receta, porque la página de su colección enlaza a él. Cambia lo que decía ADR-0018 § 1, que pedía una receta publicada.
- **Las recetas van por fecha de publicación,** como en todas las listas públicas, y no por cuándo se guardaron. Así sirve la misma consulta, con sus páginas.
- **`Cache-Control: no-store`,** así que una colección que se vuelve privada desaparece en la siguiente petición.
- **En el perfil, las recetas y las colecciones van en dos pestañas** (D-PROFILETABS), «Recetas» y «Colecciones», cada una con cuántas hay. El PO las aprobó el 25/12/2026, tras comparar tres ideas con diseño y accesibilidad. Se pierde que las colecciones se vean al llegar.
- **En la web, la colección y el perfil llegan enteros o no llegan.** El perfil pide a la vez sus datos y sus colecciones: si una petición falla, ofrece reintentar, y nada empuja las recetas hacia abajo cuando ya se están leyendo.

## Alternativas descartadas

| Alternativa | Por qué no |
| --- | --- |
| Guardar una copia de la receta | Seguiría enseñando lo que su autor corrigió, borró o hizo privado |
| Quitar de las colecciones la receta que se vuelve privada | Desaparecería sin explicación, y no volvería al publicarla otra vez |
| Una petición por cada casilla | Si la segunda falla, queda a medias lo que la persona creyó guardar de una vez |
| Mandar todas las casillas, y no solo las que cambian | Una pestaña vieja quitaría la receta de una colección que no conoce |

## Consecuencias

- **Un hueco puede quedarse para siempre** si su dueño no lo quita. No molesta a nadie más y ocupa muy poco.
- **`GET /collections/{id}` y `GET /recipes` van de 20 en 20,** con el mismo cursor que las listas públicas (ADR-0018 § 1), y la web pide más con «Ver más». Lo aprobó el PO el 25/12/2026: con todas de una vez, 100 recetas eran 25 pantallas de móvil. Cada página dice cuántas hay en total, y el cursor lleva la última receta vista: quitar una no hace saltarse otra.
- **No se puede buscar dentro de una colección.** Queda para después de M4, y el PO quiere valorar antes si es mejor buscar dentro de una o entre todas las propias. Con páginas, tendrá que buscar la API: la web solo tendría las que ya cargó.
- **Las colecciones de un perfil llegan todas de una vez.** La cuenta del README puede sumar 50 al día; si molestara, habría que partirlas en páginas.
- **Dos peticiones a la vez pueden pasar la última plaza del día,** como con las recetas (ADR-0017).
