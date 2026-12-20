# ADR-0016 · Las fotos: se vuelven a codificar, se guardan en un almacén S3 y se ven con un enlace que caduca

**Estado:** propuesta · **Fecha:** 2026-12-18 · **Decide:** Product Owner · **Registro:** M3 (T1 y T6), con las decisiones del PO del 18/12/2026 D-PHOTOS y D-READMEOPEN, y las elecciones técnicas de Claude que siguen · **Completa:** [ADR-0001](0001-backend-propio-nestjs-postgresql.md), [ADR-0007](0007-despliegue.md), [ADR-0014](0014-politica-de-seguridad-de-contenido.md) y [ADR-0015](0015-recetas-ingredientes-y-alergenos.md)

## Contexto

- Una foto de móvil lleva datos ocultos, los **metadatos**: cuándo se hizo, con qué aparato y, a menudo, las coordenadas de la casa.
- La receta es privada, así que su foto también.
- **R2** es el almacén de archivos de Cloudflare, para la demo. En local y en la CI lo sustituye Silo (ADR-0004). Los dos hablan **S3**, el lenguaje común de estos almacenes.

## Decisión

### 1. El recorrido

1. La web envía la imagen a `PUT /recipes/{id}/photo`, tal cual, como cuerpo de la petición. `DELETE` la quita.
2. La API comprueba la sesión y que la receta es suya, **antes** de abrir la imagen.
3. `sharp` la abre, la gira según su orientación y hace dos copias en WebP: de 1.600 px y de 480 px como mucho, sin ampliar las pequeñas. Ninguna lleva metadatos.
4. Se guardan las dos con un nombre al azar, que no dice nada de la receta ni de la cuenta. **La original no se guarda nunca.**
5. La receta responde con dos enlaces firmados que duran 1 hora (D-PHOTOS).

### 2. Lo que se rechaza

| Caso | Respuesta |
| --- | --- |
| No es JPEG, PNG ni WebP, también un HEIC | 415 `PHOTO_FORMAT_UNSUPPORTED` |
| Pesa más de 10 MB | 413 `PHOTO_TOO_LARGE` |
| Dice ser una imagen y no se puede abrir, o tiene más de 50 megapíxeles | 422 `PHOTO_UNREADABLE` |
| Ya hay dos fotos en proceso en esa instancia | 503 `PHOTO_BUSY` |

- **El formato se mira en el contenido,** no en lo que dice la petición ni en el nombre del archivo.
- **Dos a la vez como mucho,** porque abrir una foto grande ocupa mucha memoria, y la instancia tiene poca.

### 3. Que ninguna foto quede olvidada

Borrar en la base de datos y en el almacén no puede ser una sola operación: son dos sistemas. Si uno falla, una foto podría quedar guardada después de borrar la cuenta.

- **Una tabla de pendientes,** `discarded_photos`. Al cambiar o borrar una foto, una receta o una cuenta, el nombre del archivo entra en ella **en la misma transacción**.
- **Después de confirmar,** la API borra el archivo y lo quita de la tabla. Si falla, se queda apuntado, y se reintenta la próxima vez que alguien guarde o borre una foto, y al arrancar.
- **Así se resuelve el aviso de M2:** nada se borra del almacén antes de que Identity Platform confirme, y una vuelta atrás no pierde ninguna foto.
- **Al subir una nueva,** se apunta como pendiente antes de guardarla y se borra la nota al enlazarla con la receta. Si la API se cae en medio, el archivo también se limpia.

### 4. Las piezas

| Pieza | Elección | Por qué |
| --- | --- | --- |
| Tratar la imagen | `sharp` 0.35.6, detrás del puerto `ImageProcessor` | La que nombra ADR-0001. Quita los metadatos por defecto. Licencia Apache-2.0; su motor, `libvips`, es LGPL-3.0 y se usa como biblioteca aparte, sin modificar |
| Hablar con el almacén | `aws4fetch` 1.0.20, detrás del puerto `ObjectStorage` | Firma peticiones S3 con `fetch`, sin dependencias, y Cloudflare la usa en sus ejemplos de R2. Licencia MIT. No cambia desde 2024, pero son pocas líneas y la firma de S3 tampoco cambia |
| Recibir el archivo | El propio Fastify, con el cuerpo de la petición | No hace falta `@fastify/multipart`: solo viaja un archivo |

- **La configuración** son cinco variables: la dirección del almacén, el cubo, la región, la clave y el secreto. El secreto sigue la regla de `DATABASE_URL`: nunca sale en un error.
- **La CSP** admite en `img-src` la dirección del almacén, y nada más (ADR-0014). También `blob:`, para enseñar la foto elegida antes de subirla.
- **El cubo de R2** se crea con jurisdicción de la UE, que no se puede cambiar después. Su clave solo puede leer y escribir en ese cubo. Lo crea el PO (T9).

## Alternativas descartadas

| Alternativa | Por qué no |
| --- | --- |
| Que la web suba la foto directamente al almacén, con un enlace firmado | La original llegaría con la ubicación, y habría que limpiarla después |
| Servir las fotos a través de la API | Cada foto gastaría tiempo de Cloud Run, y una etiqueta de imagen no puede enviar la sesión |
| Un cubo público con nombres difíciles de adivinar | El enlace valdría para siempre |
| Guardar la original para el futuro | Conservaría la ubicación de una casa |
| El SDK de AWS | Trece dependencias y una versión nueva casi a diario, para cuatro operaciones |
| Borrar del almacén dentro de la transacción | Es lo que hacía el puerto de M2: si después falla algo, la foto ya no está |

## Consecuencias

- **Quien copie un enlace** puede ver esa foto durante una hora, sin ver la receta.
- **La cuenta del README también sube fotos** (D-READMEOPEN). Su contraseña es pública, así que el PO borra a mano lo que no deba estar, hasta M6.
- **Un HEIC de iPhone no entra.** Falta probar con uno real si el navegador lo convierte antes.
- **Una foto borrada puede tardar en desaparecer del almacén** si este falla justo entonces. Deja de verse desde el primer momento, porque nadie recibe ya su enlace.
