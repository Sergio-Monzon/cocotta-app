# ADR-0021 · Las marcas: qué se guarda de lo que cada persona cocina

**Estado:** aceptada el 2026-12-29; actualizada el 2027-01-01: la API ya no decide cómo se celebra (M5, T13), y la cuenta del README se queda sin marcas al restaurarla (M5, T14) · **Fecha:** 2026-12-29 · **Decide:** Product Owner · **Registro:** M5 (T3 y T4), con COM-2, COM-3, PO-8, PO-18, PO-22.1 y PO-23, y las dos reglas de § 4 que el PO aprobó el 29/12/2026; las elecciones técnicas de § 1 a § 3 son de Claude, y el PO las aceptó ese mismo día · **Completa:** [ADR-0011](0011-identidad-y-sesiones.md) y [ADR-0018](0018-recetas-publicas.md)

## Contexto

- «Marcar como cocinada» suma en el contador público de la receta y en el nivel de quien cocina (COM-2 y COM-3).
- Una marca dice qué cocinó una persona y qué día. Es un dato suyo, que nadie más debe ver.
- La receta puede cambiar por debajo: su autor la borra, la vuelve privada o borra su cuenta.

## Decisión

### 1. Una fila por marca

- **La tabla `recipe_marks`** guarda la cuenta, la receta, el día y cuándo se hizo. El día es el de la zona horaria que tenía la cuenta al marcar, y no cambia si la persona viaja.
- **Una marca quitada no se borra:** se apunta cuándo se quitó. Sigue contando para las 15 del día, y para nada más (PO-23).
- **La base de datos impide dos marcas vivas** de la misma receta y el mismo día, con un índice único que no mira las quitadas.
- **La API no dice cómo se celebra.** Lo decide el sitio donde se marca, y eso lo sabe la web: al terminar «Cocinar ahora», completa; en la ficha, breve. Lo aprobó el PO el 31/12/2026, y retira PO-8, PO-18 y esa parte de PO-23.

### 2. Las rutas

Las tres piden sesión con el correo verificado, y solo llegan a las marcas de esa cuenta. Entre los errores van los propios; los del _guard_ son los de siempre.

| Ruta | Qué hace | Estados propios |
| --- | --- | --- |
| `GET /recipes/{id}/marks` | El día de la marca de hoy, o `null` | 200 |
| `POST /recipes/{id}/marks` | Marca la receta hoy. Responde el día y el nivel que alcanza, si alcanza uno | 201, 404, 409, 429 |
| `DELETE /recipes/{id}/marks/{day}` | Quita la marca de ese día | 204, 409 |

- **El día lo pone el reloj de la API,** nunca la petición.
- **404 `RECIPE_NOT_FOUND`** al marcar una receta que no es pública ni propia, el mismo que si no existe. `GET` solo mira las marcas de la cuenta, así que tampoco lo dice: la marca sigue ahí, y se puede quitar, aunque su autor haya vuelto privada la receta.
- **409 `RECIPE_ALREADY_MARKED`** si ya tiene la marca de hoy, y **429 `MARKS_DAILY_FULL`** al pasar de 15. Este no lleva `Retry-After`: el plazo es la medianoche de la persona, y la web lo dice con palabras.
- **409 `MARK_DAY_OVER`** al quitarla más de 30 minutos después de esa medianoche.
- **Quitar una marca que no está responde 204,** porque el resultado es el que se pidió: tocar dos veces «Deshacer» no da error. Funciona también si la receta ya no se puede ver.

### 3. Dos peticiones a la vez

- **Cada cambio bloquea antes la fila de la cuenta** (`SELECT … FOR UPDATE`), así que las marcas de una persona van de una en una. Dos toques seguidos no crean dos marcas, 18 a la vez no pasan de 15, y solo una alcanza el nivel.

### 4. Cuando algo se borra

| Qué pasa | El contador de la receta | El nivel de quien la cocinó | El nivel de su autor |
| --- | --- | --- | --- |
| Quien la cocinó borra su cuenta | **Conserva el número,** sin nadie detrás | — | Igual |
| El autor la vuelve privada | No se ve, y sigue donde estaba si la publica otra vez | Igual | **Deja de sumar** hasta que la publica otra vez |
| El autor la borra | Desaparece con ella | Igual | Deja de sumar |
| El autor borra su cuenta | La receta pública se queda (ADR-0018 § 5), con su número | Igual | — |

- **El contador es lo que ha pasado con la receta,** así que no baja porque alguien se vaya: «Da igual que una persona borre su cuenta, esa receta se ha realizado» (PO).
- **Lo que queda es un número.** Al borrar la cuenta se borran todas sus marcas, y `recipe_former_cooks` suma una persona a cada receta que cocinó. No guarda quién, qué día ni cuántas veces.
- **El autor no cuenta en su propia receta,** tampoco al irse.
- **Lo hace la base de datos,** con un disparador en la misma transacción, como con las recetas privadas: ninguna consulta que borre una cuenta puede olvidarlo.
- **`recipe_marks` no tiene clave foránea a la receta,** la regla que impide apuntar a algo que no existe. Con ella, borrar una receta bajaría el nivel de quienes la cocinaron.
- **El número va en su propia tabla** y no en la receta, porque escribir en ella cambiaría la fecha de la receta de otra persona.

## Alternativas

| Alternativa | Por qué no |
| --- | --- |
| Borrar las marcas con la cuenta, y que el contador baje | Era la primera propuesta de Claude. El PO la cambió: la receta se cocinó igual |
| Dejar las filas sin cuenta | Conservaría cada día y cada receta de una persona. Juntos podrían decir quién era |
| Un número en la receta que sube y baja con cada marca | Dos sitios que pueden decir cosas distintas. Contar filas no se equivoca |
| Que la API elija la celebración según la semana, la receta y «Cocino a diario» | Era la regla anterior. Nadie entendería por qué unas veces sale una y otras veces otra |
| Que una receta privada siga sumando a su autor | El nivel premia compartir, y bastaría publicarla un segundo |

## Consecuencias

- **Quitar la marca y borrar la cuenta no son lo mismo:** lo primero baja el contador, y lo segundo no. El texto de borrar la cuenta tiene que decirlo. **Pendiente** del PO (T8).
- **La cuenta del README la usa cualquiera,** así que sus 15 marcas del día se reparten entre todos los que la prueben. El script que restaura esa cuenta borra todas sus marcas, también las quitadas ([ADR-0011](0011-identidad-y-sesiones.md#las-cuentas-de-demo-t9)): vuelve a tener las 15, las recetas que marcó salen sin marcar, y el contador de cada una baja. Aquí no se conserva el número, porque nadie ha cocinado nada. Las marcas de las demás cuentas no cambian.
- **La espera de 48 horas** de las cuentas nuevas (COM-3) no está. Se vuelve a poner al final, al contar y no al marcar (T12).
- **El contador todavía no se enseña:** llega con T9.
- **Legal (P-42):** lo que una persona cocina puede dar pistas de su dieta. Por eso no sale nunca con su nombre, y falta revisarlo antes de abrir Cocotta al público.
