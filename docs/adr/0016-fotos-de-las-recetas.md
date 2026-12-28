# ADR-0016 · Las fotos: se vuelven a codificar, se guardan en un almacén S3 y se ven con un enlace que caduca

**Estado:** aceptada el 2026-12-18; actualizada el 2026-12-19 con lo comprobado al construirla (M3, T6) · **Fecha:** 2026-12-18 · **Decide:** Product Owner · **Registro:** M3 (T1 y T6), con las decisiones del PO del 18/12/2026 D-PHOTOS y D-READMEOPEN, y las elecciones técnicas de Claude que siguen · **Completa:** [ADR-0001](0001-backend-propio-nestjs-postgresql.md), [ADR-0007](0007-despliegue.md), [ADR-0014](0014-politica-de-seguridad-de-contenido.md) y [ADR-0015](0015-recetas-ingredientes-y-alergenos.md)

## Contexto

- Una foto de móvil lleva datos ocultos, los **metadatos**: cuándo se hizo, con qué aparato y, a menudo, las coordenadas de la casa.
- La receta es privada, así que su foto también.
- **R2** es el almacén de archivos de Cloudflare, para la demo. En local y en la CI lo sustituye Silo (ADR-0004). Los dos hablan **S3**, el lenguaje común de estos almacenes.

## Decisión

### 1. El recorrido

1. La web envía la imagen a `PUT /recipes/{id}/photo`, tal cual, como cuerpo de la petición. `DELETE` la quita.
2. La API comprueba la sesión y que la receta es suya, **antes de leer** la imagen. Fastify leería el cuerpo entero antes del _guard_, y cualquiera sin cuenta podría llenar la memoria; por eso la foto pasa sin leer (`photo-body.ts`).
3. `sharp` la abre, la gira según su orientación y hace dos copias en WebP: de 1.600 px y de 480 px como mucho, sin ampliar las pequeñas. Ninguna lleva metadatos.
4. Se guardan las dos con un nombre al azar, que no dice nada de la receta ni de la cuenta. **La original no se guarda nunca.**
5. La receta responde con dos enlaces firmados que duran 1 hora (D-PHOTOS).

### 2. Lo que se rechaza

| Caso | Respuesta |
| --- | --- |
| No es JPEG, PNG ni WebP, también un HEIC | 415 `PHOTO_FORMAT_UNSUPPORTED` |
| Pesa más de 10 MB | 413 `PHOTO_TOO_LARGE` |
| Dice ser una imagen y no se puede abrir, o tiene más de 50 megapíxeles, unos 33 si es progresiva | 422 `PHOTO_UNREADABLE` |
| Deja de llegar, o tarda más de 2 minutos | 408 `PHOTO_UPLOAD_INCOMPLETE`, o la conexión cerrada |
| La instancia ya está recibiendo ocho fotos, o dos de esa cuenta | 503 `PHOTO_BUSY` |
| El almacén no responde | 503 `PHOTO_STORAGE_UNAVAILABLE`, y la receta se queda con la foto que tenía |

- **Solo esa ruta y `PUT /me/photo` aceptan un archivo.** Fastify conoce los tipos de un cuerpo para todo el servidor, así que las demás lo rechazan con 415 `CONTENT_TYPE_UNSUPPORTED`.
- **El formato se mira en el contenido,** no en lo que dice la petición ni en el nombre del archivo.
- **Recibe ocho a la vez como mucho, y abre una.** Las demás esperan su turno. Medido el 19/12/2026 en la imagen de la API con 512 MB, los de la demo, y ocho subidas a la vez: con dos imágenes abiertas, los PNG de 50 megapíxeles llegaban al límite; con una, las ocho tardan unos 4 s.
- **Dos por cuenta, y 2 minutos para llegar.** La sesión del README es pública: sin esto, una sola cuenta enviando un byte cada tanto dejaría a todos sin subir fotos. Los 2 minutos son una foto de 10 MB con mala conexión, y valen para cualquier petición de la API.
- **Las imágenes progresivas o entrelazadas tienen su propio límite,** 100 MB ya abiertas, porque `libvips` las necesita enteras en memoria. Un PNG entrelazado de 2 MB ocupaba 604 MB y tumbaba la instancia. Las fotos normales de 50 megapíxeles se leen línea a línea y no pasan de unos 70.
- **La memoria vuelve al sistema entre foto y foto,** sin la caché de `sharp` y con `MALLOC_ARENA_MAX=1` en el `Dockerfile`. Sin las dos cosas, ocho fotos progresivas seguidas llegaban a 790 MB. Con ellas, el pico medido es de 383 de los 512 MB, con la peor foto que se admite y 24 subidas.
- **Lo que queda de una foto rechazada se descarta según llega.** Si no, la siguiente petición del navegador por la misma conexión se quedaba sin respuesta.

### 3. Que ninguna foto quede olvidada

Borrar en la base de datos y en el almacén no puede ser una sola operación: son dos sistemas. Si uno falla, una foto podría quedar guardada después de borrar la cuenta.

- **Lo apunta la propia base de datos,** con un disparador (_trigger_), así que ninguna consulta se lo puede olvidar, tampoco la que borra una cuenta.
- **Una tabla de pendientes,** `discarded_photos`. Al cambiar o borrar una foto, una receta o una cuenta, el nombre del archivo entra en ella **en la misma transacción**.
- **Después de confirmar,** la API borra el archivo y lo quita de la tabla. Si falla, se queda apuntado, y se reintenta la próxima vez que alguien guarde o borre una foto o borre una receta. No al arrancar: despertaría la base de datos de Neon en cada arranque en frío. La limpieza nocturna de M6 cubrirá el resto.
- **Al borrar una cuenta,** se borran todas las fotos de sus recetas privadas antes de responder, y no solo diez, como en los demás cambios.
- **Si el almacén falla,** el registro dice qué contestó, sin el nombre del archivo ni la clave: una clave mal puesta y una caída se arreglan de forma distinta.
- **Así se resuelve el aviso de M2:** nada se borra del almacén antes de que Identity Platform confirme, y una vuelta atrás no pierde ninguna foto.
- **Al subir una nueva,** se apunta como pendiente para una hora después, antes de guardarla, y se borra la nota al enlazarla con la receta. Si la API se cae en medio, el archivo también se limpia.
- **Si la receta se borra mientras llega su foto,** sus archivos se borran en ese momento. Así tampoco quedan los de una cuenta que se borró a la vez.

### 4. Las piezas

| Pieza | Elección | Por qué |
| --- | --- | --- |
| Tratar la imagen | `sharp` 0.35.6, detrás del puerto `ImageProcessor` | La que nombra ADR-0001. Quita los metadatos por defecto. Licencia Apache-2.0; su motor, `libvips`, es LGPL-3.0 y se usa como biblioteca aparte, sin modificar |
| Hablar con el almacén | `aws4fetch` 1.0.20, detrás del puerto `ObjectStorage` | Firma peticiones S3 con `fetch`, sin dependencias, y Cloudflare la usa en sus ejemplos de R2. Licencia MIT. No cambia desde 2024, pero son pocas líneas y la firma de S3 tampoco cambia |
| Recibir el archivo | El propio Fastify, con el cuerpo de la petición | No hace falta `@fastify/multipart`: solo viaja un archivo |

- **La configuración** son seis variables `PHOTO_STORAGE_*`: la dirección del almacén (`ENDPOINT`), el cubo, la región, la clave, el secreto y, solo en Compose, la dirección con la que lo encuentra el navegador (`PUBLIC_ENDPOINT`). **La API no arranca sin ellas,** así que hay que crearlas antes del próximo despliegue (T9). En Cloud Run, las dos direcciones tienen que ser `https`. El secreto sigue la regla de `DATABASE_URL`: nunca sale en un error.
- **La CSP** admite en `img-src` la dirección del almacén, y nada más (ADR-0014, `VITE_PHOTO_STORAGE_URL`). El formulario usa `blob:`, para enseñar la foto elegida antes de subirla.
- **El cubo de R2** se crea con jurisdicción de la UE, que no se puede cambiar después. Su clave solo puede leer y escribir en ese cubo. Lo crea el PO (T9).
- **Una redirección del almacén se trata como un fallo:** podría llevar la foto a otro sitio. Y los avisos que salen hacia Sentry no llevan el nombre del archivo.
- **El enlace es el mismo durante un cuarto de hora,** para que el navegador guarde la foto y no la pida cada vez que se abre la lista. Por eso dura entre 45 minutos y 1 hora.

### 5. La foto de una persona (T8 de M4)

La foto propia de una persona (D-AVATAR, [ADR-0018](0018-recetas-publicas.md)) entra por `PUT /me/photo` y sigue el mismo camino, con la misma pieza, `ReceivePhoto`: los mismos rechazos, los mismos límites a la vez y al día, contados junto con los de las recetas, y los mismos enlaces que caducan. Cambian tres cosas:

- **Se guarda una sola copia,** la de 480 px. La imagen nunca se enseña más grande, y de una cara se guarda lo mínimo.
- **No se recorta al guardarla.** El círculo y el recorte por el centro los pone la web.
- **La nota de borrado sale de la cuenta.** La columna de `accounts` se llama `photo_key`, como la de `recipes`, para que sirva el mismo disparador. Cambiarla por otra foto, un dibujo o la inicial, y borrar la cuenta, apunta el archivo en la misma transacción.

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
