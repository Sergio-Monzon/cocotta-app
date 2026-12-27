# ADR-0015 · Recetas: la lista curada de ingredientes y los alérgenos que se declaran solos

**Estado:** aceptada el 2026-12-18; actualizada ese día con las tablas de la lista y su búsqueda (M3, T4) y con las recetas (M3, T5) · **Fecha:** 2026-12-18 · **Decide:** Product Owner · **Registro:** M3 (T1), con las decisiones del PO del 18/12/2026 D-M3SCOPE, D-INGLIST, D-INGLABEL, D-INGLINE, D-RECIPELIMITS, D-FORMRECOVERY, D-ALLERGENLOCK y D-DIFFICULTYAUTHOR, y las elecciones técnicas de Claude de la tabla de abajo · **Completa:** [ADR-0001](0001-backend-propio-nestjs-postgresql.md) y [ADR-0004](0004-capas-y-datos.md)

Las fotos tendrán su propio ADR, con la tarea T6.

## Contexto

- M3 construye la receta **privada**: crearla, verla, cambiarla y borrarla. Publicar, explorar y buscar recetas son de M4.
- Un error con un alérgeno puede hacer daño a una persona. Cocotta no tiene una nutricionista que valide su lista, así que nada se muestra como verificado.
- El plan calculaba la dificultad con una fórmula, y la lista solo sugería alérgenos. El PO cambió las dos cosas al ver el boceto de las pantallas.

Vocabulario:

- **Ingrediente vinculado:** el que Cocotta reconoce de su lista. Los demás son texto libre.
- **Clave de un ingrediente:** su nombre sin tildes, mayúsculas ni espacios de más. «Harina de Trigo» y «harina de trigo» tienen la misma.
- **Clave foránea:** la columna de una tabla que apunta a una fila de otra. Postgres impide borrar la fila apuntada.

## Decisión

### 1. La receta

- **Se guarda a medias:** solo exige un título y un ingrediente, y no hay un estado «borrador» (D-RECIPELIMITS). Al publicar se exigen también los pasos, la dificultad y revisar los alérgenos ([ADR-0018 § 2](0018-recetas-publicas.md#2-publicar)).
- **Los límites** están en `RECIPE_LIMITS` (`packages/domain/src/recipe/recipe.ts`), y `parseRecipe` da todos los fallos a la vez, cada uno con su sitio.
- **Cada ingrediente** lleva nombre, cantidad, unidad y nota, por separado (D-INGLINE). Así se podrán sumar en una lista de la compra.
- **La dificultad la elige la persona** (D-DIFFICULTYAUTHOR). «Fácil» puede no significar lo mismo para todas; una frase por nivel lo reduce.
- **La receta de otra persona no existe** para quien la pide: la API responde el mismo 404 que con una inventada.

### 2. Los alérgenos

- **Los de un ingrediente vinculado se declaran solos, y nadie los quita** (D-ALLERGENLOCK). Si sobran, es que el ingrediente es otro, como harina de maíz. La persona indica los de cada ingrediente que la lista no conoce ([ADR-0018 § 3](0018-recetas-publicas.md#3-los-alérgenos-de-un-ingrediente-desconocido), D-INGALLERGENS).
- **La regla está en el dominio** (`declareAllergens`), y la API la aplica. La web solo la enseña.
- **No declarar no es «no tiene»:** son dos estados con nombre propio, sin ningún `false` que se pueda leer mal.
- **«Según la marca» no declara nada** (D-INGLABEL) **ni penaliza la receta** (D-BRANDNOTE, decisión del PO del 19/12/2026): depende del producto que compra cada persona.
  - Sale solo en la fila de su ingrediente, «Mira la etiqueta: puede llevar leche o soja», y entero, también si otro ingrediente ya lleva ese alérgeno. Quien cambie la mantequilla tiene que saber que el chocolate puede llevar leche.
  - No entra en «Contiene», ni en el aviso de que puede haber más, ni ofrece casillas en el formulario.
  - En M4, el filtro «Excluir alérgenos» no esconderá una receta por ello.
- **La ficha enseña una etiqueta por alérgeno** (D-ALLERGENCHIPS, decisión del PO del 19/12/2026), y al pulsarla dice qué ingredientes lo llevan. Ninguna etiqueta se mueve al hacerlo, y la respuesta queda siempre a la vista. Lo evaluaron Diseño y Accesibilidad de la bóveda, en dos rondas. Las tarjetas de M4 seguirán con una sola, «Contiene: …».

### 3. La lista curada

- **Es propia,** de 905 ingredientes que se encuentran por 3.376 nombres, y la aprueba el PO ([`docs/ingredientes.md`](../ingredientes.md), D-INGLIST y D-INGTEAM). La preparó un equipo de diez agentes de IA, con dos asignaciones de alérgenos independientes y un árbitro. Sigue siendo «declarada, no verificada».
- **Un nombre lleva a un solo ingrediente,** y una palabra que significa dos cosas con alérgenos distintos no lleva sola a ninguno. El buscador enseña las opciones y elige la persona. Sale antes lo que se llama así que lo que también se llama así: «chorizo» da el chorizo antes que la salchicha china.
- **La API busca en memoria** (revisión de seguridad de M3, 20/12/2026). Lee la lista una vez, al primer uso, y cada búsqueda tarda menos de 2 ms sin tocar la base de datos. Antes calculaba el parecido con los 3.376 nombres en Postgres: 50 búsquedas a la vez dejaban esperando 9 segundos a todo lo demás, y la cuenta del README es pública.
  - **No se queda vieja:** solo una migración cambia la lista, y cada despliegue arranca la API después de migrar.
  - **El parecido es el de `pg_trgm`,** y una prueba compara los dos con errores al escribir.
- **Vive en la base de datos,** cargada por una migración. No es un dato de demo: sin ella, las recetas no declaran alérgenos.

- **Dos tablas:** `ingredients`, con su nombre y sus alérgenos, y `ingredient_names`, con cada nombre que lo encuentra. La clave del nombre es la clave primaria, así que un nombre solo puede significar un ingrediente.
- **La búsqueda es `GET /ingredients?q=…`,** con sesión y el correo verificado. No es pública porque solo la necesita quien escribe una receta. Da diez como mucho, en este orden:
  1. el que se llama justo así;
  2. los que empiezan por el texto;
  3. los que tienen una palabra que empieza por él;
  4. los que se le parecen, por si hay un error al escribir (`pg_trgm`, a partir de 0,3).
- **Si solo hay parecidos, da tres como mucho** (D-INGNAME, 27/12/2026). La opción de usar lo escrito va siempre detrás, y con siete parecidos no se veía. Con una errata, el ingrediente bueno sale el primero en los casos probados. No va delante, porque «harnia de trigo» perdería el gluten de la harina.
- **«Manteca» ofrece la de cerdo y la mantequilla,** que lleva leche y es lo que significa en Argentina. Es la razón de ese 0,3: con 0,5 se pierde, y una prueba lo comprueba.
- **No usa `unaccent`,** como decía el plan: la clave ya llega sin tildes desde el dominio, con la misma regla que vincula los ingredientes.
- **Corregir la lista corrige también las recetas guardadas.** Un disparador vuelve a enlazar sus líneas cuando un nombre entra en la lista o pasa a otro ingrediente. Si un nombre se quita, sus líneas conservan el ingrediente y sus alérgenos.
- **Una consulta que no cumple el contrato** responde 400 `REQUEST_QUERY_INVALID`, con `@ContractQuery`, igual que `@ContractBody` para el cuerpo.

### 4. Las elecciones técnicas

| Elección | Por qué |
| --- | --- |
| **La API vincula cada ingrediente al guardar,** por su clave. La web envía el nombre, nunca un identificador | Escribir «harina de trigo» a mano da lo mismo que elegirla, así que la regla de los alérgenos no se puede esquivar |
| **La clave no ve lo que una persona tampoco ve:** quita las tildes, los guiones invisibles que trae un texto copiado de una web y la puntuación de alrededor, y separa las ligaduras de un PDF | Dos nombres que se leen igual no pueden tener dos claves: «leche», con un guion invisible dentro, se quedaba sin declarar la leche |
| **La receta guarda también la clave de cada nombre,** y la base de datos vincula las recetas ya guardadas cuando un nombre entra en la lista, con un _trigger_ | Una receta escrita antes que su ingrediente declara sus alérgenos desde ese día, sin que nadie tenga que acordarse |
| **La receta guarda una clave foránea** al ingrediente y el nombre que eligió la persona | Se ve «huevos» si escribió «huevos». Y nadie puede borrar de la lista un ingrediente en uso |
| **Los alérgenos de los ingredientes no se copian en la receta:** se leen de la lista cada vez. Solo se guardan los que añadió la persona | Corregir un error de la lista corrige todas las recetas a la vez |
| **Los ingredientes de una receta van en su tabla,** y los pasos, en una columna con una lista de textos | M4 buscará por ingrediente, y nunca por un paso suelto |
| **Guardar sustituye la receta entera,** en una transacción | Una receta nunca queda mitad vieja y mitad nueva |

### 5. La API de las recetas

| Ruta | Qué hace | Estados propios |
| --- | --- | --- |
| `GET /recipes` | Las de la cuenta, la última guardada primero, de 20 en 20 (ADR-0019) | 200, 400 |
| `POST /recipes` | Crea una | 201, 400 |
| `GET /recipes/{id}` | La lee, con los alérgenos que da hoy la lista | 200, 404 |
| `PUT /recipes/{id}` | La sustituye entera | 200, 400, 404 |
| `DELETE /recipes/{id}` | La borra para siempre | 204, 404 |

- **Todas piden sesión y el correo verificado.** La cuenta sale de la sesión, nunca de la petición.
- **404 `RECIPE_NOT_FOUND`,** el mismo para una receta de otra persona, una que no existe y un identificador mal escrito. Así nadie averigua si existe una ajena.
- **400 `RECIPE_INVALID`,** un solo código para cualquier regla del dominio. La web comprueba antes las mismas reglas con el mismo código y pinta cada fallo en su campo, así que aquí no hace falta más.
- **La petición no puede decir qué alérgenos tiene un ingrediente** ni si está vinculado: un campo de más responde 400.
- **Guardar empieza por el `UPDATE`,** que bloquea la fila. Otra versión guardada a la vez espera, y nunca se mezclan los ingredientes de las dos.
- **`PUT` entra en CORS** (ADR-0002).
- **Sin tope de recetas por cuenta** (D-NORECIPECAP, decisión del PO del 20/12/2026). La revisión de seguridad de M3 propuso 500, porque la cuenta del README es pública y un guion podría llenar el gigabyte de Neon. El PO lo rechaza: el remedio va por límites de peticiones y avisos de gasto, no por un tope que también notaría una persona. La lista no tenía páginas: con 500 recetas tardaba unos 100 ms. Desde M4 va de 20 en 20, porque lo que pesaba era el largo de la página (ADR-0019).
- **Borrar la cuenta borra sus recetas privadas.** Las públicas se quedan, sin cuenta ([ADR-0018 § 5](0018-recetas-publicas.md#5-borrar-la-cuenta)).

### 6. Lo que no se guardó (D-FORMRECOVERY)

- **Cada cambio del formulario se copia en el navegador,** en `localStorage`, con la cuenta que lo escribió. «Mis recetas» ofrece seguir con la última, o descartarla (rc3).
- **Se borra** al guardar la receta, al descartarla, al cerrar sesión y al borrar la cuenta. **Si la sesión caduca, se conserva:** es lo que la persona vuelve a buscar.
- **Al editar una receta guardada, el formulario sigue solo con su copia** y lo dice, con un botón para volver a la guardada. Pasa al recargar la página o al volver tras caducar la sesión. Sin esto, la primera tecla pisaba la copia.
- **Al borrar la receta se va su copia.** Si se borró en otro aparato, lo escrito se ofrece como una receta nueva.
- **Lo que se escribe mientras guarda** se guarda a continuación.
- **Una versión nueva lee las copias de la anterior.** El formato es una lista: si una copia no encaja, se pierden todas las de la cuenta. Por eso un campo nuevo es opcional al leer, como los tiempos en horas y minutos, que hasta `v0.4.0` se guardaban en minutos (D-SIMPLEFORM).
- **«Cancelar» no la borra.** Salir sin querer no pierde nada, y «Descartarla» está a un paso.
- **Cada cuenta tiene la suya en el mismo navegador,** y ninguna ve ni pisa la de otra, como en una tablet compartida. Guarda diez como mucho, y nunca la foto.
- **La foto se envía después de la receta.** Si solo falla la foto, la receta ya está guardada, el formulario lo dice y volver a guardar cambia esa misma receta, sin crear otra.

## Alternativas descartadas

| Alternativa | Por qué no |
| --- | --- |
| Sugerir los alérgenos y que la persona los marque | Un olvido deja la receta sin aviso |
| Marcarlos y dejar que se desmarquen | El PO lo ve peligroso: quien no usa harina de trigo debe decir qué harina usa |
| Una base pública, como CIQUAL | Es de nutrición: habría que traducirla, recortarla y asignar los alérgenos a mano igual |
| Calcular la dificultad con pasos, tiempo y técnicas | Pide marcar técnicas, y el PO no ve que aporte |
| La cantidad como texto libre | No se podría sumar ni multiplicar |
| Copiar en la receta los alérgenos de sus ingredientes | Una corrección de la lista no llegaría a las recetas ya guardadas |

## Consecuencias

- **La lista es delicada:** una fila mal puesta afecta a todas las recetas que la usan. Por eso la revisa el PO, y un cambio en ella necesita su visto bueno.
- **Cambiar `ingredientKey` pide una migración** que vuelva a calcular las claves guardadas.
- **Letras de otro alfabeto que parecen latinas** dejan el ingrediente sin vincular. Solo ocurre a propósito, y la ficha lo enseña como texto libre.
- **Un ingrediente de texto libre no declara nada,** y la web lo avisa en el formulario y en la ficha: «Contiene: leche» solo, junto a un pan que nadie conoce, se leería como la lista entera (D-ALLERGENDOUBT, decisión del PO del 19/12/2026).
  - Desde M4, los alérgenos se indican en cada ingrediente fuera de la lista, y no para toda la receta (ADR-0018 § 3).
  - El aviso no se va aunque la persona marque algo: eso suma lo que ella sabe y no confirma nada.
  - En M4, el filtro «Excluir alérgenos» no enseñará recetas con ingredientes fuera de la lista.
- **Dos pestañas con la misma receta:** gana la última que guarda. Se acepta, porque solo la edita una persona.
- **Para Legal:** la ficha dice «Según los ingredientes y lo que declara quien escribió la receta. Cocotta no lo ha verificado», porque la declaración ya no sale solo de la persona.
- **La prueba «loads no demo data»** nombra las tablas de la lista como excepción (T4).
