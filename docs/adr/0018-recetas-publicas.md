# ADR-0018 · Lo público: quién lo lee, cómo se publica una receta y qué queda al borrar la cuenta

**Estado:** aceptada el 2026-12-23, con las fotos de las recetas públicas de una cuenta borrada · **Fecha:** 2026-12-23 · **Decide:** Product Owner · **Registro:** M4 (T1), con las decisiones del PO del 23/12/2026 D-PUBLICREAD, D-READMEPUBLISH, D-ALLERGENCHECK, D-INGALLERGENS, D-KEEPPHOTOS, D-AVATAR y D-HOMEBLOCKS, y las elecciones técnicas de Claude que siguen · **Completa:** [ADR-0011](0011-identidad-y-sesiones.md), [ADR-0015](0015-recetas-ingredientes-y-alergenos.md), [ADR-0016](0016-fotos-de-las-recetas.md) y [ADR-0017](0017-limites-de-peticiones-y-cuotas.md)

## Contexto

- Hasta M3 todas las recetas son privadas: cada consulta filtra por la cuenta de la sesión, y nadie sin sesión lee nada.
- M4 abre las recetas publicadas. **Las lee cualquiera, también sin sesión** (D-PUBLICREAD: «Las recetas públicas las ve cualquiera»).
- La contraseña de la cuenta del README es pública, y esa cuenta también publica (D-READMEPUBLISH: «Todo, incluso publicar. Este entorno se usará como preproducción»). No hay moderación.
- El error más grave posible es que una receta privada, o un dato de una cuenta, salga por una ruta abierta.

## Decisión

### 1. Lo público va por su propio camino

- **Rutas aparte, bajo `/public`,** todas con `@Public()` y su motivo en la matriz de autorización. Las de `/recipes` no cambian: siguen pidiendo sesión y siguen siendo solo de su autor.
- **Leen de una vista de la base de datos,** `public_recipes`. Una **vista** es una consulta guardada con nombre, que se usa como una tabla. Esta solo contiene recetas publicadas y solo las columnas que se pueden enseñar: ni la cuenta, ni las fechas internas. Una consulta nueva no puede olvidarse del filtro, porque lo privado no está ahí. Otra igual, `public_recipe_ingredients`, tiene sus ingredientes con lo que la lista dice hoy de cada uno.
- **La receta y sus ingredientes se leen en una sola consulta.** Con dos, una que se volviera privada en medio llegaría sin ingredientes, y por tanto sin alérgenos.
- **La respuesta lleva el alias,** o `null` si la cuenta se borró. Nunca el identificador de la cuenta, el correo ni la zona horaria.

| Ruta | Qué hace | Estados propios |
| --- | --- | --- |
| `GET /public/recipes` | Las publicadas, las más recientes primero, de 20 en 20. Con `maxMinutes`, las que están listas en ese tiempo, para «Recetas rápidas»; con `alias`, las de una persona, para su perfil; y con `after`, la página siguiente | 200, 400 |
| `GET /public/recipes/{id}` | Una publicada | 200, 404 |
| `GET /public/profiles/{alias}` | El alias, su imagen y cuántas recetas ha publicado | 200, 404 |

- **404, el mismo siempre:** para una receta privada, una que no existe y un identificador mal escrito. En el perfil, para un alias que no existe, uno retirado, el de una cuenta borrada y el de quien no ha publicado nada (COM-1). Desde ADR-0019, una colección pública con alguna receta pública también cuenta. Así nadie averigua qué hay detrás. Su código es `PROFILE_NOT_FOUND`.
- **Cada tarjeta dice todos los alérgenos declarados, por su nombre, y «Puede haber más» si Cocotta no conoce algún ingrediente** (D-CARDALLERGENS, PO, 24/12/2026). Va una receta por fila, con la foto pequeña, para que quepan los catorce. Cuántos ingredientes no conoce lo dice la receta. Una lista recortada, como «gluten, huevo y 3 más», queda descartada: quien busca «leche» no la ve y sigue adelante. Si no hay ninguno declarado y se conocen todos, no dice nada: lo dice la receta, con «No quiere decir que no lleve ninguno.» (PO, 24/12/2026).
- **Las páginas avanzan con un cursor:** la petición dice cuál fue la última receta vista, y no «dame la página 3». Si alguien publica mientras otra persona baja por la lista, ninguna receta se repite ni se salta. El cursor lleva el instante y el identificador de esa receta, así que sigue valiendo aunque su autor la retire.
- **Buscar y filtrar** tiene su propia ruta (§ 8).

### 2. Publicar

- **La receta gana una sola columna, `published_at`:** vacía si es privada, y con el instante en que se publicó si es pública. Con dos columnas, visibilidad y fecha, podrían contradecirse.
- **`PUT /recipes/{id}/publication`** publica, y **`DELETE`** la vuelve privada. Los dos valen aunque ya estuviera así.
- **Para publicar hacen falta** el título, un ingrediente, los pasos, la dificultad y la casilla «He revisado los ingredientes y los alérgenos» (D-ALLERGENCHECK). Lo comprueba el dominio, y la web usa la misma regla.
- **La casilla viaja como `allergensReviewed: true`.** Sin ella, 409 `ALLERGENS_NOT_REVIEWED`. No se guarda como un dato de la receta, porque nadie debe leerla como «alérgenos confirmados».
- **Una receta ya pública no puede quedar a medias:** si al guardarla faltan los pasos o la dificultad, 409 `RECIPE_NOT_PUBLISHABLE`. Se puede volver privada y seguir.
- **Si cambian los ingredientes o los alérgenos añadidos,** guardar una receta pública vuelve a pedir la casilla. La API compara lo guardado con lo que llega, así que la web no puede saltárselo. Ni las cantidades ni el orden cuentan; la nota de un ingrediente sí, porque puede nombrar otro, como «con nueces» (elección de Claude, del lado seguro).
- **Los ingredientes desconocidos no impiden publicar.** La receta lleva su aviso, y el filtro de alérgenos no la enseña (ADR-0015).
- **Con alguno desconocido, la pantalla de publicar deja indicar sus alérgenos,** uno a uno, igual que el formulario (§ 3). Lo indicado viaja en la misma petición y se guarda en la misma transacción que la publicación: nunca se publica sin ello. Si cambia un alérgeno, la casilla se vuelve a pedir.
- **La petición lleva los ingredientes que la persona tenía delante,** con su nombre, su nota y los alérgenos añadidos que ya tenían. Si otra pestaña guardó otros entretanto, 409 `RECIPE_CHANGED`: nadie ha revisado esos. La fila se bloquea antes de comparar, así que dos peticiones a la vez no se lo saltan.
- **La receta dice a su autor si es pública,** con `published`. La fecha no sale de la API hasta que una pantalla la necesite.
- **En la web se publica en dos pantallas** (D-PUBLISHFLOW): el formulario, que acaba en «Revisar y publicar» o «Guardar como privada», y «Revisar la receta», con los ingredientes, los alérgenos y la casilla. Llegar a la revisión no guarda nada, y volver al formulario no pierde nada, tampoco la foto elegida. Una receta pública solo pasa por la revisión si cambiaron sus ingredientes.
- **Una receta nueva se publica en dos peticiones:** primero se guarda como privada, con su foto, y después se publica. Si la segunda falla, la receta queda guardada como privada, la web lo dice, y volver a intentarlo no crea otra.

### 3. Los alérgenos de un ingrediente desconocido

Cambia lo que decía ADR-0015, que los guardaba para toda la receta (D-INGALLERGENS, decisión del PO del 23/12/2026: «Por cada ingrediente no registrado en cocotta debes de poder indicar los alérgenos»).

- **Cada ingrediente fuera de la lista lleva los suyos,** en su línea de `recipe_ingredients`. Así la receta dice de dónde sale cada uno, «Gluten: por preparado de la abuela», y al quitar el ingrediente se van con él.
- **Solo de un ingrediente, nunca de la receta:** ni el formulario ni la petición dejan añadir un alérgeno a la receta entera (decisión del PO del 23/12/2026).
- **La ficha los junta con los de la lista,** «Ingredientes con gluten: harina de trigo y preparado de la abuela». Decir junto a uno «según quien escribió la receta» parece señalar a una persona (el PO, el mismo día). De dónde salen lo dice una sola vez la nota de debajo, y la fila de ese ingrediente dice que no está en la lista de Cocotta.
- **El aviso no se va, y el filtro sigue sin enseñar la receta.** Indicar el gluten no dice nada de los otros trece.
- **Lo que lleva un ingrediente va en su nombre, y nada lee su nota** (D-INGNAME, decisión del PO del 27/12/2026). «Pan con nueces» es un ingrediente propio, que la lista no conoce, y no un «pan» con una nota: así, el filtro ya quita la receta y su autor puede indicar los alérgenos. La hoja lleva a hacerlo: «¿Lleva otro alimento? Cambia el ingrediente.», y «Cambiar» vuelve al buscador con el nombre escrito. **Riesgo aceptado:** si alguien escribe «con nueces» en la nota de «pan», el filtro no lo sabe. Accesibilidad proponía que esa nota también quitara la receta; se descarta, porque quitaría las que dicen «sin nueces» y el sitio de ese dato es el nombre.
- **El formulario no los pide de un ingrediente de la lista:** los suyos los pone Cocotta (D-ALLERGENLOCK). Si un ingrediente desconocido entra después en la lista, conserva los que indicó la persona junto a los de la lista, y ella puede corregirlos: ante la duda, no se quita ninguno. Una petición solo puede sumar alérgenos, nunca quitar los de la lista.
- **Los de las recetas de M3 pasan a sus ingredientes desconocidos,** a todos si hay varios (`giveToUnknown`, en el dominio). No se puede saber de cuál son, y que falte uno hace más daño que uno de más, que su autor puede quitar. Si ya no queda ningún ingrediente desconocido, dejan de contar: eran de uno que se quitó, y de los demás responde la lista. Si la lista aprende un ingrediente que sigue en la receta, `link_saved_recipes` se los deja en su línea al vincularlo, para que no se pierdan.
- **El reparto se hace al leer la receta, no en la migración,** que solo añade la columna. Durante unos segundos de cada despliegue, la API anterior trabaja con la tabla nueva ([ADR-0007](0007-despliegue.md#las-migraciones)), y enseñaría esas recetas sin los alérgenos que hubieran cambiado de sitio. Guardar la receta deja escrito el reparto.
- **Una web abierta de antes no puede abrir ni guardar una receta** hasta que se recarga: el contrato cambia los alérgenos de sitio. Si los admitiera en los dos, esa web borraría los de cada ingrediente sin decirlo. Lo escrito no se pierde (ADR-0015 § 5).

### 4. De pública a privada, y otra vez a pública

- **Se puede cambiar las veces que haga falta,** y solo lo hace su autor. Al publicarla de nuevo se comprueba todo otra vez, también la casilla, y la receta vuelve a salir como nueva en Explorar.
- **Al volverla privada, deja de verse en la siguiente petición.** La API responde lo público con `Cache-Control: no-store`, y nadie guarda una copia por el camino.
- **La foto puede verse hasta una hora más** por quien ya tenía su enlace (ADR-0016). El cubo sigue siendo privado, y nadie recibe un enlace nuevo.

### 5. Borrar la cuenta

- **Las recetas privadas se borran** con la cuenta y con sus fotos, como hasta ahora. También la foto propia del avatar.
- **Las públicas se quedan con su foto, a nombre de «Usuario eliminado»** (D-KEEPPHOTOS, decisión del PO del 23/12/2026: «Debe de mantener las imágenes»). Cambia D-DELETE, que las dejaba sin foto. No se rompen las colecciones de otras personas.
- **La pantalla de borrar la cuenta lo dice antes,** también que quien no quiera dejarlas debe volverlas privadas o borrarlas primero. Su texto cambia en la misma versión que permite publicar, nunca después.
- **El alias no se libera nunca** (ADR-0013). «Usuario eliminado» no lo enseña ni enlaza a nadie.
- **Lo hace la base de datos,** con un disparador y en la misma transacción. Separa la receta de la cuenta: `account_id` pasa a poder estar vacío, y una restricción solo lo admite en una receta pública. Bloquea antes todas las de la cuenta: la que se esté volviendo privada en ese momento también se borra. No queda ningún dato que lleve de vuelta a la persona, salvo lo que ella escribiera en el texto o se vea en la foto, que ya no lleva metadatos (ADR-0016).
- **Ya nadie puede cambiarla ni retirarla** desde la aplicación. Quien quiera que desaparezca debe volverla privada o borrarla antes.

### 6. Que no salga en Google

- **Indexar** es lo que hace un buscador como Google: recorre las páginas públicas y las guarda para enseñarlas en sus resultados.
- **La demo pide que no lo hagan** (D-NOINDEX), con la cabecera `X-Robots-Tag: noindex` en todas las páginas. Es una preproducción: quien tenga la dirección entra igual, y quien busque en Google no la encuentra. Se quita al salir a producción, junto con lo que Lighthouse deja de medir por ella ([ADR-0007](0007-despliegue.md#lighthouse)).
- **Sin `robots.txt` que cierre el paso:** un buscador que no puede entrar tampoco lee la cabecera, y puede enseñar la dirección igual. El que hay deja entrar a todos.

### 7. Las direcciones de la web

- **`/recipes/{id}` es la misma para todos:** su autor ve la suya, con «Editar», y los demás, la pública. Así se puede copiar de la barra y compartir.
- **`/@alias`** es el perfil público, y **`/`**, la portada, con las recetas y las colecciones de todos en dos pestañas (D-EXPLORETABS, que sustituye a los dos bloques de D-HOMEBLOCKS).
- **Al cambiar de alias, la dirección vieja deja de funcionar.** El alias anterior queda retirado para siempre (ADR-0013), y redirigir enlazaría a una persona con su nombre antiguo.
- **La dirección de un perfil lleva un alias,** así que hay que quitarla de lo que sale hacia Sentry antes de publicar esa pantalla (ADR-0006).

### 8. Buscar y filtrar

- **`POST /public/recipes/search`,** sin sesión: 200 con las recetas, la página siguiente y cuántas hay en total, o 400 si el cuerpo no cumple el contrato. Lleva el texto, el tiempo máximo, las dificultades y los alérgenos que se excluyen, y todo se cumple a la vez.
- **No cambia nada, y aun así es un `POST`.** En un `GET`, los filtros irían en la dirección, y Cloud Run apunta la dirección de cada petición junto a la IP. «Excluir gluten» puede decir algo de la salud de quien busca; en el cuerpo no queda apuntado. Tampoco debe ir en la dirección de la web.
- **Los alérgenos** siguen ADR-0015: se quita la receta que lleva alguno y la que tiene un ingrediente que la lista no conoce. La que solo podría llevarlo por la marca se queda. Un alérgeno mal escrito es un 400, y no se ignora: enseñaría recetas que la persona cree haber quitado.
- **El texto se busca por palabras,** en el título y en los ingredientes tal como los escribió su autor, y tienen que estar todas. Lo hace la **búsqueda de texto de Postgres:** guarda la raíz de cada palabra, así que «huevo» encuentra «huevos», y sin tildes. Los índices son dos, uno para los títulos y otro para los ingredientes.
  - **Con un diccionario propio, sin lista de palabras vacías.** El español de Postgres descarta «sin», y «sin azúcar» encontraría lo que lleva azúcar. Las que solo unen, como «de» o «con», las quita el dominio (`recipeSearchWords`).
  - **«Sin» va siempre con lo que quita.** «sin azúcar» se busca junto y en ese orden, en el título o en un mismo ingrediente. Por separado, encontraría una receta con azúcar y con harina «sin gluten».
  - **Cuentan las 10 primeras palabras,** sin las que solo unen, y la pantalla no lo dice: casi nadie llegará. Cada una es una búsqueda aparte. Medido el 24/12/2026 en local con 20.000 recetas y las palabras más repetidas de la lista: 27 ms con una, 113 con 8, 114 con 10, 115 con 12 y 265 con 16. Con 36, casi un segundo.
  - **El texto no filtra alérgenos, y la pantalla no lo avisa** (PO, 24/12/2026). El campo dice que busca por título o ingrediente, y la tarjeta de una receta con gluten lo dice.
  - **Que un alérgeno dependa de la marca se dice en la hoja de los filtros y en cada receta,** en la línea del ingrediente, y no sobre los resultados (PO, 24/12/2026).
  - **Límites conocidos:** no corrige errores al escribir, no busca trozos de palabra ni sinónimos, y algún plural cambia de raíz: «nuez» no encuentra «nueces».

### 9. La imagen de cada persona (T8)

Es la inicial del alias, uno de nuestros ocho dibujos o una foto propia (D-AVATAR).

- **La API dice cuál de las tres es,** con un nombre (`initial`, `drawing` o `photo`), y no con campos vacíos. La inicial no se guarda: la web la saca del alias. De un dibujo viaja su nombre, y el dibujo está en la web.
- **Se cambia en `/me`** ([ADR-0011](0011-identidad-y-sesiones.md)): `PATCH /me` para la inicial o un dibujo, y `PUT /me/photo` para una foto. Quitar la foto es elegir otra imagen.
- **Sale en la página de una receta pública y en el perfil,** siempre junto al alias. Las tarjetas de las listas no la llevan.
- **Solo se ve la de quien ha publicado algo.** La página pregunta a una vista nueva, `public_profiles`, con las personas que tienen una receta pública, o una colección pública con alguna. De las demás no sale ni el alias ni la imagen. Si alguien vuelve privado todo lo suyo, su imagen deja de salir en la siguiente petición.
- **Con la cuenta borrada no hay imagen:** la receta pública que queda dice «Usuario eliminado», y la foto se borra (§ 5).
- **Riesgo aceptado, el mismo que en las recetas:** cualquiera puede poner una foto con la cuenta del README, y no hay moderación.

## Alternativas descartadas

| Alternativa | Por qué no |
| --- | --- |
| Lo público solo con sesión | Lo recomendaba Claude, por no haber moderación. El PO prefiere que cualquiera pueda leerlo |
| Que la cuenta del README no publique | Lo recomendaba Claude, por lo mismo. El PO acepta el riesgo en una preproducción |
| Las mismas rutas `/recipes`, con sesión opcional | Cada consulta tendría dos reglas de acceso, y olvidar una enseñaría una receta privada |
| Filtrar lo público en cada consulta, sin vista | Depende de que nadie lo olvide nunca |
| Los filtros en la dirección, con `GET /public/recipes` | Los alérgenos que alguien excluye quedarían en los registros del servidor, junto a su IP |
| Buscar trozos de texto (`LIKE`) | «sal» encontraría «salmón» y «ensalada», y «huevos» no encontraría «huevo» |
| Seguir declarando los alérgenos para toda la receta | No dice qué ingrediente los lleva, y al quitarlo se quedan |
| La casilla de alérgenos solo con ingredientes desconocidos | No detecta una harina mal elegida, que es el caso peligroso |
| Copiar la receta al publicarla | Habría dos versiones, y corregir una dejaría la otra con el error |
| Firmar con su alias las recetas de una cuenta borrada, o dejar que cada persona lo elija al borrarla | El alias identifica a quien pidió que la borraran, y ya no podría quitarlo. Elegir pide un campo, una casilla y otra pantalla. El PO lo descartó el 23/12/2026 |
| Quitar la foto de las recetas públicas al borrar la cuenta | Era D-DELETE, y protege más a quien se va. El PO prefiere que la receta se quede entera |
| Borrar también las recetas públicas con la cuenta | D-DELETE ya lo decidió, y rompería las colecciones |

## Consecuencias

- **Riesgo aceptado:** cualquiera puede publicar con la cuenta del README un texto o una foto que verá todo internet. El PO lo retira a mano, entrando con esa cuenta, hasta la restauración nocturna de M6.
- **Sin sesión solo protege el límite por dirección,** el menos fiable de los dos (ADR-0017). Por eso cada página trae 20 recetas como mucho, y los filtros tienen un tamaño máximo.
- **Cada receta que enseña Explorar firma los enlaces de su foto.** Es un cálculo local, sin preguntar al almacén.
- **Una vista más que mantener:** una columna nueva de `recipes` no se ve en público hasta que alguien la añade a `public_recipes`. Es lo que se busca.
- **Una foto puede enseñar a una persona,** y tras borrar la cuenta ya nadie puede retirarla desde la aplicación. En la demo la retira el PO a mano; con usuarios reales lo tiene que revisar Legal (P-42).
- **Antes de abrir de verdad** harían falta moderación, denuncias y los textos legales, que siguen fuera del TFM (P-42 y P-45 a P-50).
