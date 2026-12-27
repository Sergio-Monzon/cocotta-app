# ADR-0017 · Los límites de peticiones y las cuotas diarias: en la API, en memoria y en la base de datos

**Estado:** aceptada el 2026-12-22, con la hora exacta y las 100 fotos · **Fecha:** 2026-12-21 · **Decide:** Product Owner · **Registro:** M3 (cierre), con la decisión del PO del 21/12/2026 D-RATELIMIT; las cifras y la forma de contarlas son elecciones técnicas de Claude · **Completa:** [ADR-0007](0007-despliegue.md), [ADR-0015](0015-recetas-ingredientes-y-alergenos.md) y [ADR-0016](0016-fotos-de-las-recetas.md)

## Contexto

- La demo corre en planes gratuitos. **Neon** tiene 1 GB y deja de aceptar escrituras cuando se llena, sin cobrar. **R2** no tiene tope de gasto: los avisos de M3-1 solo avisan.
- La cuenta del README es pública, y el PO rechazó un tope de recetas por cuenta (D-NORECIPECAP).
- La revisión de seguridad del cierre midió lo que cuesta un abuso: un guion con esa cuenta puede crear recetas o subir fotos sin parar, y cualquiera, sin cuenta, puede enviar miles de peticiones.
- El PO aprobó dos medidas (D-RATELIMIT): «Si, la medida 1 y 2. Ten en cuenta que tambien tengo dado de alta el dominio de cocotta. Aunque aun no se use».

## Decisión

### 1. Peticiones por minuto

| Quién | Cuántas | Dónde se cuenta |
| --- | --- | --- |
| Cada cuenta | 300 por minuto | En el _guard_, después de comprobar la sesión (`SessionGuard`) |
| Cada dirección IP | 600 por minuto | En un gancho `onRequest` de Fastify, antes que nada (`limitEachAddress`, en `create-app.ts`) |

- Se cuenta con un **cubo de fichas** (`RequestLimiter`, `shared/http/request-limiter.ts`): se llena al ritmo del límite, así que una ráfaga corta pasa y un ritmo sostenido no. Una petición rechazada no gasta ficha.
- Pasado el límite, la API responde **429 `REQUESTS_TOO_FAST`** con la cabecera `Retry-After: 60`. La respuesta lleva CORS, para que la web pueda leerla.
- `/health` no se limita nunca: Google lo pregunta para saber si la API está viva.
- **Por qué esas cifras:** una persona que escribe ingredientes hace una búsqueda por pausa, y abrir una receta pide solo su ficha: las fotos llegan de R2. Nadie llega a 5 peticiones por segundo durante un minuto. La dirección tiene el doble porque varias personas pueden compartirla, como en una casa o en un móvil detrás de la misma IP de la operadora.

### 2. Recetas y fotos en 24 horas

| Qué | Cuántas por cuenta | Cómo se cuenta | Respuesta |
| --- | --- | --- | --- |
| Recetas nuevas | 50 | Las que la cuenta tiene y creó en las últimas 24 horas (`created_at`) | 429 `RECIPES_DAILY_FULL` |
| Fotos guardadas | 100 | Una fila por foto en la tabla `photo_uploads` | 429 `PHOTOS_DAILY_FULL` |

- **Por qué 100 fotos:** dan para una foto en cada una de las 50 recetas del día y un cambio de cada una (el PO, el 22/12/2026: «Sí, súbela a 100 y usa la hora exacta»). Lo que guarda R2 no crece con las fotos sino con las recetas, porque cada receta tiene una sola y la que se sustituye se borra (ADR-0016). Este tope frena el trabajo de cambiarla sin fin. La foto propia de una persona cuenta en las mismas 100 (T8 de M4).
- **La ventana se desliza:** cada receta o foto deja de contar 24 horas después de crearse. La respuesta lleva en `Retry-After` los segundos que faltan para el siguiente hueco, cuando la más antigua de las que cuentan cumple su día. Los cuenta el reloj de la base de datos, el mismo que escribió el instante.
- **Borrar una receta devuelve su sitio,** y quitar una foto no. Lo que llena Neon es lo que se queda, así que una receta borrada ya no cuenta. Cada foto, en cambio, ya costó su trabajo y sus escrituras en R2.
- La foto se comprueba **antes de leerla**, y se cuenta en cuanto se ha podido abrir, antes de guardar nada: si anotarla falla, no se ha guardado nada. Una que se abrió y luego no se pudo guardar también cuenta, porque el trabajo ya se hizo; una que no se puede abrir, no.
- `photo_uploads` guarda la cuenta y el instante, nada más. Al anotar una foto se borran las filas de esa cuenta con más de un día, y la cuenta se lleva las suyas al borrarse (`ON DELETE CASCADE`).

### 3. Lo que ve la persona

- «vas muy rápido. Espera un minuto y vuelve a intentarlo.» al guardar o borrar una receta.
- «ya has creado 50 recetas en las últimas 24 horas. Podrás crear otra a partir de las 14:30.» al guardar una receta nueva, o «… mañana a partir de las 9:15.» si es al día siguiente.
- «ya has subido 100 fotos en las últimas 24 horas. Podrás subir otra a partir de las 14:30.» en el campo de la foto, con la receta ya guardada, y la misma forma para el día siguiente.
- La hora es la del reloj del dispositivo, redondeada al minuto siguiente para no anunciar un hueco antes de tiempo. Si la respuesta no trae `Retry-After`, el texto dice «dentro de 24 horas como mucho», que siempre es cierto.
- **La web puede leer `Retry-After`** porque la API la expone en CORS (`exposedHeaders`), y es la única cabecera expuesta: un número de segundos, que no dice nada de la persona ([ADR-0002](0002-frontend-react-vite-pwa.md)).
- **El error lleva la espera:** `RetryLaterError` (`shared/errors/retry-later-error.ts`) es un `CodedError` con sus segundos, y `AnswerErrorsFilter` los escribe en `Retry-After`. ESLint le exige el código de `CODES`, como a `CodedError`.

## Alternativas descartadas

- **Un tope de recetas por cuenta:** el PO lo rechazó (D-NORECIPECAP).
- **Contar las peticiones en la base de datos:** cada petición escribiría una fila, y el remedio gastaría lo que protege.
- **Un servicio compartido, como Redis:** otra pieza que desplegar y vigilar para la demo de un TFM.
- **La regla gratuita de Cloudflare:** solo actúa sobre lo que pasa por el dominio de Cocotta, y la API se sirve todavía desde la dirección de Cloud Run. Es el refuerzo natural cuando la API use el dominio, porque frena el abuso antes de que despierte una instancia.

## Consecuencias

- **El límite por minuto es de cada instancia.** Cloud Run levanta 3 como mucho (ADR-0007), así que el peor caso es el triple: 900 por cuenta y 1.800 por dirección. Sigue siendo un techo, que es lo que se busca.
- **La memoria tiene tope:** cada limitador recuerda 10.000 cuentas o direcciones, y olvida primero la más antigua. Quien llega con miles de direcciones nuevas solo olvida las viejas.
- **La dirección es lo menos fiable.** Se toma la última entrada de `X-Forwarded-For`, la que añade Google; lo que el cliente escribe antes no cuenta. La documentación de Cloud Run no fija ese formato, así que el límite por cuenta es el que de verdad protege. Tras el despliegue conviene comprobar que dos redes distintas no comparten límite.
- **Dos peticiones a la vez pueden pasar la última plaza del día.** La cuota se lee y luego se escribe sin bloqueo: con 49 recetas, dos guardados simultáneos dejan 51. Se acepta, porque el exceso está acotado y no abre nada. Entonces el siguiente hueco espera a que salgan las que sobran (`secondsUntilFree`).
- **El límite por cuenta llega después de comprobar la sesión,** así que una cuenta que se pasa sigue costando esa comprobación en cada intento. Lo acota el límite por dirección, que va antes que nada.
- El 429 está en el OpenAPI de cada ruta menos `/health`, con los códigos que responde cada una.
