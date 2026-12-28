# M3 · Recetas

**Objetivo:** que una persona con cuenta pueda crear, ver, editar y borrar sus recetas privadas en la demo, con foto, ingredientes, alérgenos y dificultad. **Rama:** una por tramo, desde `develop`. Tramo 1: PR #83 (`6e14841`), con las decisiones, Silo y el dominio. **Entrega:** `ask-on-risk`, con un PR por tramo contra `develop` y la versión `v0.4.0` al cerrar. **Pruebas:** primero en rojo. `pnpm test`, `pnpm test:integration`, `pnpm test:web`, `pnpm test:stories` y `pnpm test:e2e`.

## Specs

Salen del Plan del TFM de la bóveda (§ 2, § 3 y la fila M3, 4-5,5 semanas) y de sus historias. **Lo marcado como «pendiente» lo decide el PO antes de construirlo.**

- **S1 · Alcance** (D-M3SCOPE). «El servidor y las cuatro pantallas»: «Mis recetas», la ficha, el formulario para crear y editar, y la confirmación para borrar. Fuera, en M4: publicar, el perfil público, explorar, buscar recetas, las colecciones, la tarjeta sin foto y la barra de pestañas.
- **S2 · Láminas antes que código.** G2 no tiene ninguna de las cuatro pantallas. Se redactan en G2, y el PO aprueba las pantallas y los textos antes de construirlas, como en M2.
- **S3 · La receta es privada** (UXP-1). Solo la ve quien la escribió, tampoco con la dirección directa. Sin título o sin ingredientes no se guarda, y se dice qué falta. Campos: título, ingredientes, pasos, tiempo, raciones, foto opcional con su texto alternativo y alérgenos, opcionales mientras es privada. Límites (D-RECIPELIMITS):

  | Campo | ¿Obligatorio? | Límite |
  | --- | --- | --- |
  | Título | Sí | de 3 a 80 caracteres |
  | Ingredientes | Sí, al menos uno | hasta 50 |
  | Nombre de un ingrediente no vinculado | Sí, en esa línea | hasta 80 caracteres |
  | Nota de un ingrediente | No | hasta 100 caracteres |
  | Pasos | No, mientras sea privada | hasta 40, de 1.000 caracteres cada uno |
  | Raciones | No | de 1 a 50 |
  | Tiempo activo | No | hasta 24 horas |
  | Tiempo total | No, y nunca menor que el activo | hasta 7 días |
  | Dificultad | No, mientras sea privada | Fácil, Media o Difícil |
  | Alérgenos | No, mientras sea privada | los 14 |
  | Texto alternativo de la foto | No; vacío, «Foto de la receta: [título]» | hasta 200 caracteres |

  No hay un estado «borrador»: la receta se guarda a medias. La ficha y la lista dicen que faltan los pasos. Un formulario sin guardar se recupera en el mismo aparato, con la opción de seguir o descartarlo (D-FORMRECOVERY). La copia es de esa cuenta, y se borra al guardar, al descartar y al cerrar sesión. La foto no se recupera. Para seguir en otro aparato, la receta a medias se guarda en el servidor con «Guardar». **Un borrador automático en el servidor se valora al final del desarrollo** (D-SERVERDRAFT), junto a D-EMAILPAGE y D-EMAILENUM.

- **S4 · Los ingredientes** (TEC-1, TEC-2 y HAB-4, reducidos). «Una lista curada de 150-300 ingredientes comunes», en una migración, con sus alérgenos asignados a mano y marcados como «declarados, no verificados». Se busca con `pg_trgm` y `unaccent`. Lo que no está queda como texto libre, «no vinculado», con icono y texto, y no impide guardar. La lista es propia: la redacta Claude y el PO revisa los alérgenos (D-INGLIST, `docs/ingredientes.md`). «Manteca» ofrece la de cerdo y la mantequilla, sin elegir. Cuando la apruebe, la migración pasa a ser la fuente. **«Contiene» declara el alérgeno (D-ALLERGENLOCK); «Según la marca» solo muestra un aviso para mirar la etiqueta,** como «puede llevar leche o soja», y nunca añade nada a lo declarado (D-INGLABEL). Cada línea se escribe por partes: cantidad, unidad, ingrediente y nota (D-INGLINE). Solo el ingrediente es obligatorio. Las unidades son g, kg, ml, l, cucharada, cucharadita, taza, unidad, diente, pizca y «al gusto»; lo que no encaje va en la nota.
- **S5 · Los alérgenos** (LEG-3 y ACC-3). **Los de un ingrediente de la lista se declaran solos y no se pueden quitar** (D-ALLERGENLOCK): si sobran, se cambia el ingrediente, por ejemplo a harina de maíz. Quien escribe añade los demás, y esos sí los quita. Al quitar un ingrediente se van los suyos, salvo los que traiga otro o los que añadió la persona. La regla vive en el dominio y la aplica la API, no solo la web; un texto libre que coincide con un nombre o un sinónimo de la lista se vincula, así que escribir «harina de trigo» a mano no la esquiva. El dominio distingue «declarado» de «no declarado»: nunca un valor que signifique «no tiene». «Sin alérgenos declarados por quien publicó la receta» nunca aparece junto a «Contiene». Pruebas de propiedades con fast-check y Stryker manual al cerrar (TFM-12).
- **S6 · La dificultad** (D-DIFFICULTYAUTHOR). La elige quien escribe la receta: Fácil, Media o Difícil, cada una con una frase que la explica, para que signifique algo parecido en todas. Es opcional mientras la receta es privada, y nada sale elegido. Al publicar, en M4, es obligatoria, como los pasos y la declaración de alérgenos. No hay cálculo ni técnicas.
- **S7 · Las fotos.** La API las vuelve a codificar con `sharp` y quita los metadatos. Se guardan detrás del puerto `ObjectStorage`: R2 en la nube, con jurisdicción de la UE desde el primer cubo, y un almacén S3 en local. Se sirven con URL firmadas, lo que exige enmendar la CSP (ADR-0014). Una foto por receta, en JPEG, PNG o WebP y de hasta 10 MB; se guardan dos copias en WebP, de 1.600 px para la ficha y de 480 px para la lista, y la original no se guarda; la URL firmada dura 1 hora (D-PHOTOS). Una prueba sube una foto con coordenadas y comprueba que desaparecen. Un HEIC se rechaza con un texto claro; falta probar con un iPhone real si el navegador lo convierte antes. El almacén local y de la CI es Silo, el fork de MinIO con su nombre nuevo (P-40, ADR-0004).
- **S8 · Borrar la cuenta.** También borra sus recetas privadas y sus fotos. `AccountPhotos` se llama hoy dentro de la transacción, antes de Identity Platform: si este falla después, los archivos no vuelven. M3 decide qué va antes y qué después de confirmar.
- **S9 · Seguridad.** Cada endpoint entra en la matriz de autorización y tiene su prueba con otra cuenta, con la skill `new-endpoint`. `security-review` en el PR de las fotos y al cerrar M3.
- **S10 · Legal.** P-42, los nombres de los 14 alérgenos, está marcado «antes de M3» y sigue abierto. Mientras tanto se usan los del catálogo, y nadie real entra en la demo.

- **S11 · El tiempo y la foto, más simples** (D-SIMPLEFORM, después de `v0.4.0`). El tiempo se pregunta en horas y minutos: «¿En cuánto tiempo está lista? (opcional)» siempre a la vista, y «¿Cuánto tiempo pasas cocinando? (opcional)» tras el botón «Añadir cuánto pasas cocinando». La descripción de la foto, tras «Describir la foto», con la ayuda «Descríbela para quien no puede verla.». Una receta guardada se abre y se guarda sin perder ni redondear nada. La ficha dice «cocinando» en lugar de «activo», y una sola línea si los dos tiempos son iguales. La API y la base de datos no cambian.

## Tasks

Provisionales hasta cerrar las decisiones. Cada una pasa a su ruta, su estado y su commit al empezar.

- [x] T1 — Decisiones del PO y ADR de las recetas, los ingredientes y las fotos (S1-S8). Ruta: directa. Decisiones tomadas el 18/12/2026; ADR-0015, aceptado ese día. El de las fotos es ADR-0016, con T6.
- [x] T2 — Láminas y textos de las cuatro pantallas en G2, con la aprobación del PO (S2). Hecha el 18/12/2026: § 16 de G2, con sus 126 textos aprobados (bóveda, `b6c2803` y `26c50e0`, sin publicar). Ruta: directa.
- [x] T3 — El dominio: receta, ingrediente y alérgenos (S3-S5). Hecha el 18/12/2026: `f1e65dc`, en `feat/m3-recipe-domain`. Ruta: directa.
- [x] T4 — La lista curada, su migración y su búsqueda (S4). La prueba «loads the curated list, and no demo data» nombra su tabla como excepción. La preparó el equipo de D-INGTEAM, con 905 ingredientes en lugar de 150-300, y la aprobó el PO el 20/12/2026. Commits `103e865`, `8eb598a`, `0a55643` y `47fe2ab`.
- [x] T5 — Las tablas y los endpoints de las recetas (S3, S5, S6 y S9). Hecha el 18/12/2026, en `feat/m3-recipes`. Ruta: directa.
- [x] T6 — Las fotos en la API: almacén, `sharp`, URL firmadas y limpieza (S7 y S9). **SEG** Hecha el 19/12/2026, en `feat/m3-photos`. La CSP de la web va con sus pantallas (T8). Ruta: directa.
- [x] T7 — Borrar la cuenta con recetas y fotos (S8). **SEG** Hecha el 19/12/2026, en `feat/m3-photos`. Ruta: directa.
- [x] T8 — La web: componentes nuevos y las cuatro pantallas, con axe en los cuatro temas (S1-S7). Ruta: directa, en `feat/m3-web`.
  - [x] T8.1 — «Mis recetas», la ficha y borrar (rc1, rc2, rc4, rc5 y rc6), y las fotos en la CSP.
  - [x] T8.2 — El formulario y la hoja de ingredientes (rc7 a rc11), sin la foto.
  - [x] T8.3 — La foto en el formulario y recuperar lo no guardado (rc3 y rc7, D-FORMRECOVERY).
- [x] T9 — R2 y el despliegue, con el PO (S7). Ruta: directa.
  - [x] T9.1 — La CI, sus comprobaciones y la guía: parte 3 de `docs/despliegue.md`.
  - [x] T9.2 — El PO crea el cubo y su clave (M3-1 a M3-4), **antes** de fusionar `develop` en `main`: la API no arranca sin ellos. Hecho el 22/12/2026.
- [x] T10 — El cierre. Ruta: directa.
  - [x] T10.1 — `security-review`, verificación y Stryker sobre alérgenos (L61), con sus arreglos (PR #95) y los límites (PR #98).
  - [x] T10.2 — Medidas, criterios, avisos abiertos y nota del hito (L68 a L70).
  - [x] T10.3 — Tras T9.2: el PR de `develop` a `main` (#100), Lighthouse y el tag `v0.4.0`, del PO (L71).
- [x] T11 — S11, el tiempo y la foto del formulario. Ruta: directa, en `feat/simpler-recipe-form`: `764789f` y `0c54e6f`, PR #101. Publicada con `v0.4.1`.

## Log

- **L1** · 2026-12-18 · Petición del PO: «Ya está mergeado, empezamos con M3».
- **L2** · 2026-12-18 · **Mapeo de solo lectura** (Sonnet) del plan, las historias, G2 y el código, con una comprobación del padre sobre G2. Hallazgos:
  - El plan dice que «casi no hace falta diseñar», pero G2 no tiene lámina de ninguna pantalla de recetas. Solo hay componentes, la etiqueta de alérgeno y `ingrediente.no_vinculado`.
  - No existe ninguna lista de ingredientes, ni configuración del almacén, ni recetas en el dominio o en los contratos.
  - El backlog pide quitar los metadatos de las fotos también en el navegador y comprobarlo con `exiftool` en cada compilación. El plan, más nuevo, solo lo pide en el servidor.
  - Dos textos distintos para «sin alérgenos declarados», en ACC-3 y en LEG-3. S5 toma el de ACC-3, que ya está en el catálogo de G2.
- **L3** · 2026-12-18 · **D-M3SCOPE,** decisión del PO entre «servidor y pantallas mínimas» y «solo el servidor»: «El servidor y las cuatro pantallas».
- **L4** · 2026-12-18 · **D-INGLIST,** decisión del PO entre una lista propia, una base pública como CIQUAL o esperar a una nutricionista: «Sí, redacta tú la lista propia de ingredientes».
- **L5** · 2026-12-18 · **La lista, en borrador** (`docs/ingredientes.md`): 287 ingredientes, 114 con algún alérgeno y 153 con alguna sugerencia. Los 14 alérgenos, leídos en el texto literal del anexo II en el BOE, con su modificación de 2024. Un guion comprobó que no hay nombres repetidos, tampoco entre sinónimos y sin contar tildes, ni alérgenos desconocidos. La columna «Según la marca» es una propuesta de Claude que no está en el plan. Falta la revisión del PO.
- **L6** · 2026-12-18 · **D-INGLABEL,** decisión del PO: «Sí, usa la columna como aviso de la etiqueta».
- **L7** · 2026-12-18 · **D-INGLINE,** decisión del PO frente a escribir la cantidad como texto libre: «Sí, por partes, con cantidad, unidad, ingrediente y nota». La lista de la compra, que es una ampliación del plan (TEC-4), necesita sumar cantidades.
- **L8** · 2026-12-18 · **D-DIFFICULTY,** decisión del PO: «Sí, con esos tres datos y sin utensilios». El límite que acepta: sin técnicas marcadas, una receta puede salir más fácil de lo que es. Ejemplos, para las pruebas del dominio: ensalada mixta (3 pasos, 15 min, ninguna técnica), Fácil con 0; bizcocho de yogur (7, 20 min, una), Fácil con 1; tortilla de patatas (6, 40 min, dos), Media con 3; croquetas de jamón (9, 75 min, tres), Difícil con 4.
- **L9** · 2026-12-18 · **D-RECIPELIMITS,** decisión del PO sobre la tabla de S3: «Sí, me sirven esos campos y límites». Al publicar, en M4, se exige también lo que falte, como los pasos y la declaración de alérgenos.
- **L10** · 2026-12-18 · **D-PHOTOS,** decisión del PO, tras explicarle el recorrido de la foto y el enlace que caduca: «Sí, 1 hora está bien, y el resto también». Comprobado ese día en la documentación:
  - `sharp` quita todos los metadatos por defecto, así que hay que girar la foto según su orientación antes de perderla (`autoOrient`); sus binarios no anuncian HEIC, que pide una `libvips` propia.
  - La jurisdicción de un cubo de R2 no se puede cambiar después de crearlo. Las URL firmadas duran de 1 segundo a 7 días y no funcionan con un dominio propio, así que la CSP tiene que admitir el de la API S3 de R2.
  - R2 da gratis 10 GB al mes, un millón de escrituras y diez de lecturas, sin cobrar la descarga. Su página no dice si pide una tarjeta.
- **L11** · 2026-12-18 · **D-FORMRECOVERY,** decisión del PO frente a solo avisar al salir: «Sí, recupera la receta sin guardar en ese aparato». Lo pide también UXP-1. Guardar texto en el dispositivo se suma a lo que Legal revisa en P-43 y P-48.
- **L12** · 2026-12-18 · **D-FORMRECOVERY, confirmada, y D-SERVERDRAFT.** El PO pidió comparar la copia en el dispositivo con un borrador en el servidor, y decidió: «Sí, mantén la copia en el dispositivo y que se pueda pasar la receta a medias al servidor. Deja para el final al igual que el correo el valorar si guardar copia en el servidor».
  - **A favor del servidor:** seguir en otro aparato, no perder nada con el móvil roto y poder conservar la foto.
  - **En contra:** deja de guardar sin conexión, pide admitir recetas sin título, limpiar borradores abandonados y resolver dos ediciones a la vez, y gasta más base de datos.
  - **Riesgo aceptado:** quien pierde el aparato, o los datos del navegador, sin haber guardado nunca, pierde lo escrito.
- **L13** · 2026-12-18 · **P-40, cerrada.** El PO, entre Silo, la imagen actual y otro programa: «Sí, cambia a Silo y descarga la imagen». Comprobado en un proyecto de Compose aparte: lee el volumen de la versión anterior, y una URL firmada responde 200 y, al caducar, 403.
- **L14** · 2026-12-18 · **El boceto de las pantallas,** rc1 a rc11, dibujado con los tokens de G1 para que el PO decida viéndolas. Pendiente de aprobar.
- **L15** · 2026-12-18 · **D-ALLERGENLOCK.** El boceto proponía los alérgenos sin marcar, y Claude propuso después marcarlos y dejar desmarcarlos. Decisión del PO: «Sí, que salgan ya marcados. El dejarlos descarcar es pelibroso, en caso de usar harinas sin gluten se debe indicar el tipo de harina como de maiz o de arroz». Sustituye en S4 y S5 a la sugerencia que se confirma.
  - **La lista gana 12 alternativas,** como la harina, el pan y la pasta sin gluten, la mayonesa vegana o la leche sin lactosa, que sigue llevando leche.
  - **Para Legal:** «Contiene» ya no sale solo de quien escribe, así que su nota pasa a ser «Según los ingredientes y lo que declara quien escribió la receta. Cocotta no lo ha verificado». TFM-5 y LEG-3 hablaban solo de lo que declara el autor.
- **L16** · 2026-12-18 · **D-DIFFICULTYAUTHOR, en lugar de D-DIFFICULTY.** El PO preguntó qué aportaba la dificultad y decidió: «Yo no creo que aporte y la dificultad puede indicarla quien realice la receta».
  - **Se aparta de TEC-6 y del plan,** que la calculaban en el dominio para que el filtro de M4 comparase igual todas las recetas. Se acepta que «Fácil» dependa un poco de cada persona, y la frase de cada nivel lo reduce.
  - **El tiempo activo se queda:** ya no calcula nada, pero separa lo que se cocina de lo que se espera.
- **L17** · 2026-12-18 · **Las once pantallas, aprobadas** (rc1 a rc11), con la dificultad opcional en privado y obligatoria al publicar. El PO: «Sí, déjala así y apruebo las once pantallas». El boceto queda en la bóveda, en `03-Marca/06_Guia_Marca_A/G2/bocetos/M3_recetas.html`.
- **L18** · 2026-12-18 · **G2 § 16, escrita,** con las once pantallas, su anatomía, su accesibilidad y 126 claves: 79 aprobadas con el boceto y 47 en borrador, las esperas, los errores y lo que oye un lector de pantalla. La prueba del catálogo da 0 fallos.
- **L19** · 2026-12-18 · **Los 47 textos en borrador, aprobados** por el PO: «Sí, apruebo los textos y el resto de los borradores».
- **L20** · 2026-12-18 · **T3 hecha, el dominio.** RED: tres archivos de prueba sin sus módulos. GREEN: 64 pruebas nuevas, 466 en total, con el 100 % de cobertura. `declareAllergens` se prueba con propiedades: nunca pierde un alérgeno de un ingrediente ni uno añadido, y nunca inventa ninguno. Una prueba encontró que un carácter de control dejaba un espacio de más en un paso. Revisión nativa: riesgo medio, `under_budget`. Risk: none.
- **L21** · 2026-12-18 · **ADR-0015, aceptado, y un solo PR para el tramo 1** (los documentos, Silo y el dominio), por los minutos de Actions: «Sí, acepto el ADR-0015, súbelo y abre el PR».
- **L22** · 2026-12-18 · El PO fusiona el PR #83: «Ya está mergeado, prepara las tablas y el buscador».
- **L23** · 2026-12-18 · **T4, las tablas y la búsqueda.** RED: los módulos no existían, y faltaba `REQUEST_QUERY_INVALID`. GREEN: 595 pruebas rápidas de la API, y 22 de integración de la lista, que busca en los 299 ingredientes de `docs/ingredientes.md` y encuentra cada uno por todos sus nombres. Mutaciones, cada una con la prueba que falla: el parecido en 0,5 («manteca» y «choriso»), `like` en lugar de `starts_with` («%» y «_»), la ruta pública (la matriz y la sesión) y sin el orden por sitio («trigo»). Esa última sobrevivió al principio, y una muestra de búsquedas enseñó que se prefería un sinónimo al nombre propio: los dos tienen ya su prueba. Risk: none.
- **L24** · 2026-12-18 · **Revisión nativa de `103e865`:** riesgo alto, por la matriz de autorización; consentida por el PO, con las miradas de riesgo y fiabilidad, y **aprobada** (`review-3ab48ad945507beb`, autoridad consumida).
  - **R3-001 (aviso), no se cumple:** decía que ninguna migración activa `pg_trgm`. La activa `1793832862292_enable-search-extensions.sql`, desde M0, y las pruebas de integración buscan con ella.
  - **R3-002 (sugerencia), corregida:** faltaba probar que un texto de 80 caracteres justos se acepta.
- **L25** · 2026-12-18 · El PO, mientras revisa la lista: «Sí, empieza con las recetas mientras reviso la lista».
- **L26** · 2026-12-18 · **T5, las recetas en la API.** Cinco rutas, dos tablas y `PUT` en CORS. RED: 17 pruebas en rojo y un archivo sin sus módulos. GREEN: las rápidas de la API y 22 de integración de las recetas, con otra cuenta y con cuatro versiones guardadas a la vez.
  - **Mutaciones, cada una con la prueba que falla:** leer o borrar sin mirar el dueño; escribir los ingredientes antes de bloquear la fila; guardar sin transacción; no vincular; y perder el orden de los ingredientes. Sustituir sin mirar el dueño sobrevive sola, porque la relectura no encuentra la receta y deshace todo: quitando las dos comprobaciones, la prueba falla.
  - Risk: item 2 (permisos: de quién es cada receta).
  - **Para el PO, antes de las fotos (T6):** la cuenta del README es pública, así que cualquiera puede escribir recetas en ella, y las ve quien entre después. Con fotos, el riesgo crece. Hay que decidir si esa cuenta puede crear recetas o subir fotos.
- **L27** · 2026-12-18 · **Revisión nativa de `0550a2a`:** riesgo alto, consentida por el PO, con las miradas de riesgo, resiliencia y fiabilidad, y **aprobada** (`review-23568a7f5d6eee66`, autoridad consumida). No encontró ninguna forma de llegar a una receta ajena.
  - **R3-001 (aviso), corregido:** ninguna prueba enviaba un `PUT` mal hecho por HTTP.
  - **R1-001 (aviso):** la cuenta del README, ya apuntada en L26, espera la decisión del PO.
  - **R4-001 (aviso), aceptado:** `GET /recipes` no tiene tope. Está en ADR-0015, y se vuelve a mirar en M6.
  - **R4-002 (aviso), aceptado:** guardar hace cinco consultas en una transacción. Son pocas filas, y la relectura da la receta tal como quedó.
  - **R3-002 (sugerencia), sin cambio:** una receta sin ingredientes no llega al adaptador, porque el dominio la rechaza antes.
- **L28** · 2026-12-18 · **D-READMEOPEN,** decisión del PO entre permitir recetas sin fotos, permitirlo todo o solo mirar: «Todo permitido, ya que la cuenta demo es para el tfm». La cuenta del README escribe recetas y sube fotos, como cualquier otra. **Riesgo aceptado:** quien entre puede dejar ahí un texto o una foto que verá quien entre después. Se borra a mano hasta la restauración nocturna de M6.
- **L29** · 2026-12-18 · **ADR-0016, aceptado,** con las descargas de `sharp` 0.35.6 y `aws4fetch` 1.0.20: «Sí, acepto el ADR-0016 y descarga los dos paquetes».
- **L30** · 2026-12-19 · **T6, las fotos en la API.** `PUT` y `DELETE /recipes/{id}/photo`, con Postgres, Silo y `sharp` de verdad en las pruebas de integración.
  - **Once mutaciones, todas detectadas:** conservar los metadatos, no girar la foto, no mirar el formato, quitar el límite de píxeles, no apuntarla antes de guardarla, no mirar primero el dueño, olvidarla antes de borrarla, leer el cuerpo antes del _guard_, el disparador sin `DELETE`, los enlaces sin redondear y no exigir la nota.
  - **Dos fallos que las pruebas no vieron y la API en su contenedor sí:** con 512 MB, dos PNG de 50 megapíxeles a la vez llegaban al límite, así que se abre una; y una foto rechazada a medias dejaba colgada la conexión. El segundo tiene ya su prueba, primero en rojo.
  - Risk: items 1 (un cambio que borra archivos), 2 (de quién es cada foto) y 5 (dependencias nuevas).
  - **Pendiente:** un HEIC de un iPhone real, `security-review` en el PR y T7, que limpia también al borrar la cuenta.
- **L31** · 2026-12-19 · **Las revisiones nativas de T6,** consentidas por el PO. El commit se partió en tres, porque entero no cabía.
  - **Las piezas, `df093a2`:** riesgo medio, aprobada (`review-0bb0a7cabda0d549`). Los avisos de la cola sin límite los resuelve el commit siguiente, con las ocho subidas. Se toma R4-003: el registro dice qué contestó el almacén. Sin cambio: un plazo para `sharp`, porque 50 megapíxeles tardan unos 600 ms.
  - **Las rutas, `9f14f95` y `fbd8b16`:** riesgo alto. **R4-1, marcado crítico, era cierto y menor de lo que decía:** al aceptar fotos, las demás rutas pasaban de 415 a 400 ante un archivo, sin colgarse. Corregido en `71d3c0e`, primero en rojo. El relevo, con los tres revisores otra vez, **aprobado** (`review-ea62371c33168e54`).
  - De sus avisos, se toman guardar y borrar las dos copias a la vez, que una foto atascada no frene a las demás, y la prueba de borrar la receta mientras llega su foto.
- **L32** · 2026-12-19 · **T7, borrar la cuenta con sus fotos.** RED: 10 pruebas. Los archivos se borran después de confirmar, todos, y con el almacén caído la cuenta se borra igual. Cierra el aviso de M2 sobre las fotos y la transacción del borrado. Risk: item 1 (borra archivos sin vuelta atrás).
- **L33** · 2026-12-19 · **`security-review` del servidor de M3,** con un revisor independiente (Opus) sobre `6e14841..2d303c5`. Ninguna forma de llegar a recetas o fotos ajenas, ni fuga de metadatos, ni inyección de SQL. Nueve hallazgos, comprobados uno a uno y corregidos, primero en rojo:
  - **F1, alta, cierto:** un PNG de 2 MB ocupaba 604 MB. Límite propio para las progresivas. **Al medir el arreglo apareció otro fallo que nadie había visto:** ocho fotos progresivas seguidas llegaban a 790 MB, porque la memoria no volvía al sistema. Ahora, 383 MB de pico.
  - **F2, media:** ocho subidas lentas bloqueaban a todos. Dos por cuenta y 2 minutos por petición.
  - **F3, media, cierto y ya publicado:** un texto lleno de marcas Unicode ocupaba la instancia minutos. Afecta a `POST /accounts`, que no pide sesión. Corregido en `fix/text-normalization`, que sale del último punto común de `main` y `develop` para poder llevarlo a los dos.
  - **F4 y F5, medias, de seguridad alimentaria:** una receta guardada antes de que su ingrediente entrara en la lista, o con un guion invisible en el nombre, no declaraba sus alérgenos. Corregido en `feat/m3-recipes`. Las letras de otro alfabeto se aceptan: solo ocurre a propósito.
  - **F6 a F9, bajas:** archivos de una cuenta borrada durante una subida, un 500 al cancelar una subida, redirecciones del almacén y nombres de archivo hacia Sentry. Risk: item 3 (claves y columnas nuevas, sin publicar), item 4 (subidas a la vez).
- **L34** · 2026-12-19 · El PO abrió el PR 84 contra `main` con el arreglo del alta (F3) y pidió seguir mientras tanto. Auto-fix lo bloqueó el control de permisos de la sesión.
- **L35** · 2026-12-19 · **T8.1, la lista, la ficha y borrar.** Componentes nuevos: `ButtonLink` y `RecipePhoto`; `AllergenTag` aprende «Sin alérgenos declarados» para lo que nadie ha publicado. Diferencias con el boceto, por las reglas de la web: «Borrar la receta» es un botón neutro y no un texto subrayado, porque actúa y no lleva a ningún sitio; la foto usa la proporción 3:2 de G1 en vez de los 210 px dibujados; y la nota de un ingrediente va en su propia línea, como en rc7, porque el catálogo no tiene un texto que la una con una coma.
- **L36** · 2026-12-19 · **Revisión nativa de T8.1,** consentida por el PO: aprobada (`review-31e9fadbb36f75af`), sin nada grave. Se toma un aviso: si el enlace de una foto caduca con la página abierta, `RecipePhoto` dice qué mostraba en vez de una imagen rota. Las rutas del formulario que faltaban llegan con T8.2, y la variable del despliegue, con T9.
- **L37** · 2026-12-19 · **T8.2, el formulario y la hoja de ingredientes.** Componentes nuevos: `TextArea`, `SelectField` y `Combobox`. Elecciones de Claude dentro de G2 § 16:
  - «Sin indicar» es una cuarta opción de la dificultad, que nunca sale elegida, para que se llegue a ella como a las demás.
  - «Usar «…» tal cual» solo sale cuando la lista ya contestó y no tiene ese nombre: nada ofrece quitar lo que contiene un ingrediente (D-ALLERGENLOCK).
  - El aviso de la etiqueta calla lo que la receta ya declara.
  - «10 080» lleva un espacio que no se parte, también en el catálogo de G2.
- **L38** · 2026-12-19 · **T8.3, la foto y lo que no se guardó.** Las reglas de la copia están en el ADR-0015 § 5. Un cambio sobre los textos aprobados: `receta.form.foto.quitar.a11y` no se usa. Un botón que se ve «Quitarla» y se llama «Quitar la foto» no responde a quien habla al dispositivo (WCAG 2.5.3); el grupo «Foto (opcional)» dice qué quita.
- **L39** · 2026-12-19 · **Un foco que se perdía al pulsar muy pronto,** como en un móvil lento. Lo delató una prueba que falló una vez en la batería completa; se reprodujo a propósito (`recipe-form-focus.test.tsx`) y se corrigió. El PO fusionó y desplegó el PR 84 (`14cbd93`); el tag `v0.3.1` es suyo.
- **L40** · 2026-12-19 · **T9.1, el despliegue con las fotos.** RED: 10 pruebas. La dirección europea de R2 sale de `CLOUDFLARE_ACCOUNT_ID`, así que el PO solo crea una variable y un secreto. La comprobación posterior al despliegue falla si el almacén no es el europeo o si la clave no viene de su secreto. Datos de R2 leídos el 19/12/2026 en la documentación de Cloudflare: la jurisdicción no se puede cambiar después, 10 GB gratis al mes y ningún tope de gasto. Risk: item 5 (despliegue).
- **L41** · 2026-12-19 · **D-ALLERGENDOUBT, los alérgenos que nadie puede confirmar.** El PO, al ver el formulario: «Lo ideal no es evitarlo? Cuando introduzca un ingrediente que no esta en la lista no es mejor indicar que hay ingredientes que no pueden ser validados y no se puede confirmar los alergenos?». Tenía razón, y destapó un fallo: la ficha decía «Contiene: leche» sin avisar de un ingrediente fuera de la lista. Entre quitar las casillas (A) y ofrecerlas solo con dudas (B): «Prefiero B».
  - La ficha avisa siempre de los ingredientes fuera de la lista y de los que dependen de la marca, también si la persona marcó algo: marcar suma información y no confirma nada.
  - Con todos los ingredientes en la lista y sin dudas, el formulario no ofrece casillas, salvo que la receta ya tenga alérgenos añadidos, que se tienen que poder quitar.
  - Para M4: el filtro «Excluir alérgenos» no enseña recetas con ingredientes sin confirmar.
  - **Textos aprobados por el PO** el 19/12/2026, con la ayuda de los alérgenos fijos redactada otra vez: «nombra harina de maiz y de arroz no se entiende bien cual es el mensaje». Salía igual en una receta sin harina. En G2 § 16 y en su catálogo.
  - **Construido** con `AllergenDoubts`, en el formulario y en la ficha. RED: 6 pruebas.
- **L42** · 2026-12-19 · **Revisión nativa de T8.3,** consentida por el PO. **Crítico y cierto** (`R4-unsaved-cross-account-overwrite`): en un aparato compartido, la copia de quien había perdido la sesión la pisaba la siguiente cuenta que escribiera. Corregido en `9f6f34f`: un sitio para cada cuenta, primero en rojo. El relevo `review-5541d593a1306be9` repite los tres revisores.
- **L43** · El relevo `review-5541d593a1306be9` de T8.3, **aprobado.** De sus avisos quedan para el commit de los alérgenos: el texto cuando falla quitar una foto, que habla de subirla; una prueba de «Seguir» sobre una receta ya guardada; y no cambiar el estado de una pantalla que ya se cerró.
- **L44** · El PO compara los avisos con la muestra de componentes de la bóveda y pregunta cuál es la forma adecuada, «sutil y limpia» o «clara y con un poco de mas ruido», y qué pasa con varios ingredientes a la vez. Con varios, lo construido saca un recuadro por cada uno. La lámina 23a de G2 marca la duda en la fila del ingrediente. **Pendiente de su decisión,** con un boceto de tres opciones; el commit de D-ALLERGENDOUBT espera.
- **L45** · Sobre los avisos, el PO: «Vamos con la 3», una línea junto a la etiqueta y el detalle en la fila de cada ingrediente. Pregunta por la puntuación de las dos líneas y pide comparar una etiqueta para todos los alérgenos con una por alérgeno, como en la muestra de octubre. Boceto con 4 y con 8, **pendiente de su decisión.**
- **L46** · **D-ALLERGENCHIPS.** El PO elige una etiqueta por alérgeno en la ficha, y la mejora: «Y si mantenemos la opción b permitiendo si hace click al alergeno muestre la lista de ingredientes de la receta con ese alergeno? y emplea el punto». Construido con `AllergenChips`: cada etiqueta es un botón, y el detalle sale debajo de todas, uno cada vez. La etiqueta única de G2 § 10 queda para las tarjetas pequeñas de M4. **Pendiente:** su aprobación de los textos nuevos y llevarlos a G2.
- **L47** · El PO, antes de aprobar los textos: «Manda la idea de usar los chips para mostrar los ingredientes que contienen ese alergeno al equipo de diseño y de accesibilidad. Para que puedan avaluar como abarcar su visualización ya sea con componentes existentes o con la creación de nuevos». Dos revisiones independientes y a la vez, Dirección Creativa con E5 y E09, con lo construido como un candidato más. El commit espera a su resultado.
- **L48** · **Resultado de las dos revisiones (Dirección Creativa con E5, y E09).** Las dos dan el mismo veredicto, el candidato vale con cambios acotados, sin componente aparte.
  - **Fallo que encontraron las dos, cada una por su cuenta:** el detalle callaba los ingredientes que pueden llevar el alérgeno según la marca, y su fila tampoco lo avisaba si otro ingrediente ya lo llevaba seguro. Con mantequilla y chocolate negro, quien cambia la mantequilla cree que ya no hay leche. Corregido en la ficha y en el formulario, con su prueba. La línea «Puede haber más» solo sale si puede haber un alérgeno que nadie declara, y su cifra es la de las filas marcadas.
  - **Aplicado de diseño:** panel con los colores de la etiqueta, borde `control.border-pressed` en la abierta, un solo hexágono junto a «Contiene», y anillo de foco sobre la etiqueta.
  - **Aplicado de E09:** «Contiene» es un encabezado, separación entre filas con el texto ×2, frase «Ingredientes con leche: …», y la región viva solo en el formulario.
  - **Discrepan en la posición:** E09 pide la respuesta junto a la etiqueta pulsada, y diseño, debajo de todas. Medido con 14 alérgenos a 320 × 568 y texto ×2: 0 px y a la vista frente a 756 px y fuera de la pantalla. Construida la de E09 y pendiente del PO, con los textos y el hexágono único.
  - **Sin comprobar:** un lector de pantalla real.
- **L49** · El PO, a la propuesta de L48: «Hay un problema y es que el continene se habia creado para los ingredientes que tienen ese alergenos, el que una marca pueda contener trazas depende de la marca y no debe penalizar la receta». **D-BRANDNOTE.**
  - Lo respaldan D-INGLABEL y la bóveda (`Encargo_Nutricionista_Cocotta.md`: «solo cuenta la presencia como ingrediente, y la app recuerda mirar la etiqueta»).
  - Lo que depende de la marca queda **solo** en la fila de su ingrediente, «Mira la etiqueta: puede llevar…», y entero, también si otro ingrediente ya lleva ese alérgeno. Así se atiende el riesgo que vieron las dos revisiones sin meterlo en «Contiene».
  - Sale del panel de cada etiqueta, de la línea «Puede haber más» y del motivo para ofrecer casillas en el formulario. Esos tres son solo para los ingredientes fuera de la lista.
  - Para M4, y corrige L41: el filtro «Excluir alérgenos» no esconde una receta por lo que dependa de la marca. Sí la esconde con un ingrediente fuera de la lista.
- **L50** · El PO, con la pantalla de L49: «Esa imagen generada facilitasela a accesibilidad y diseño. Para que lo valoren y aporten otras maneras de visualizar que no provoque que las chips bailen. Que valoren tambien si al poner el mensaje abajo puede llegar a cargar de información al usuario.» Segunda ronda con los mismos dos equipos. Condición nueva: ninguna etiqueta cambia de sitio, y la respuesta sigue a la vista en el caso extremo.
- **L51** · **Segunda ronda: las dos revisiones recomiendan lo mismo,** cada una por su lado. La respuesta va debajo de todas las etiquetas y se pega al borde inferior cuando no cabe. Descartan el globo, que esconde etiquetas, la hoja, que tapa la receta, y el hueco fijo, que ocupa sitio siempre.
  - **Construido:** ninguna etiqueta se mueve, y la página se desplaza lo justo si la pulsada fuera a quedar tapada. Para un lector de pantalla, la respuesta sigue justo tras su botón.
  - **Prueba nueva en Chromium** (`e2e/stories/allergen-chips.spec.ts`): 4 y 14 alérgenos en tres pantallas, hasta 320 × 568 con texto ×2. Falla si se quita el cambio. Falló una vez de las primeras por medir antes de que cargara la fuente, 1 px. Causa comprobada retrasando la fuente, y corregida.
  - **Carga de información:** cerrada, no. Abierta, se acepta porque la pide la persona. Se acorta el aviso: «Puede haber más alérgenos. 1 ingrediente no está en la lista de Cocotta.». El anterior decía «marcado abajo», y con una nota de etiqueta había dos filas marcadas.
  - **Para Legal, sin cambiar nada hoy:** acortar la nota a «Cocotta no ha verificado los alérgenos.» (diseño) o añadirle «mira las etiquetas» (E09).
  - **Pendiente:** aprobación del PO. **Sin comprobar:** lector de pantalla real, Safari y Firefox.
- **L52** · El PO: «si», a la forma de L51, el icono único y los seis textos. Llevados a G2 (§ 0.2, § 16 y catálogo), al ADR-0015 y a las reglas de la web.
- **L53** · **Revisión nativa `review-5c86467339cb4098`** (T9.1, la foto y los alérgenos, desde `9f6f34f`), consentida por el PO: **aprobada.** Tres avisos, ninguno bloquea.
  - La altura de la respuesta no se medía de nuevo al girar el móvil, y podía tapar la etiqueta con el foco. Corregido, en rojo y en verde en Chromium.
  - «Un alérgeno atribuido por error a quien escribió la receta»: no puede pasar. La API los calcula al leer, con los mismos ingredientes que envía.
  - El almacenamiento de fotos se comprueba después de mover el tráfico, como la base de datos. Se acepta: una clave mala solo rompe las fotos.
- **L54** · 2026-12-20 · **Los PR de M3, en cinco tramos contra `develop`,** para que cada uno se pueda leer. 1: servidor, ingredientes y recetas (PR #85, fusionado por el PO el 20/12/2026). 2: servidor, fotos (`feat/m3-photos`). 3: Mis recetas, ficha y borrar (`feat/m3-recipe-pages`, hasta `c055697`). 4: el formulario (`feat/m3-recipe-form`, hasta `8b453ab`). 5: foto, recuperación, alérgenos y despliegue (`feat/m3-web`). Antes del primero, en la punta de la cadena: 3.850 pruebas con un 99,35 % de sentencias y un 97,66 % de ramas, y 232 recorridos.
- **L55** · 2026-12-20 · **PR #86, de las fotos: la CI falló en «A failed migrate or seed keeps the API down».** La comprobación rompía cada paso con `node`, y la imagen de `photo-bucket` no lo tiene: 127 en vez de 1. La API no arrancó, así que la protección era buena. Corregido en `315989e` con `sh`, que tienen todas, y probado con los cuatro pasos en un proyecto de Compose aparte. No se vio antes porque ese paso solo corre en GitHub.
- **L56** · 2026-12-20 · **El repositorio es público (D-PUBLICREPO) y la CI tarda 9 minutos en vez de 27.** El PO pregunta por los tiempos, elige separar el catálogo en su trabajo y publicar sin esperar el informe de la marca, y delega los ajustes: «Te puedo delegar el cambio del proyecto a publico y crear reglas de protección». Fusionados los PR #86 (fotos) y #87 (CI y documentos). GitHub exige ya los cuatro trabajos para fusionar en `main` y `develop`. Está en el ADR-0005.
- **L57** · 2026-12-20 · **D-INGTEAM, la lista madura.** El PO: «quiero que crees un grupo de agentes que corran en opus 5.5 xhight para crear una lista de ingredientes. Entre ellos se encontrarán expertos en cocina en distintos tipos de cocina y nutricionistas. Evalua el alcance para formar el equipo y montar una lista de ingredientes madura donde refleje con seguridad los alergenos que contienen y los posibles segun las margas. Los ingredientes deben de ser de distintos tipos de cocina. Por ejemplo, española, italiana, japonesa, ...». Aprobado el alcance: 10 agentes y unos 750 ingredientes, en lugar de los 150-300 de S4.
  - **Fase 1:** siete expertos en cocina proponen nombres y de qué está hecho cada uno, sin opinar de alérgenos. **Fase 2:** dos nutricionistas asignan los 14 por separado. **Fase 3:** un árbitro de seguridad alimentaria resuelve las diferencias con fuentes oficiales. Ante la duda, «Según la marca», nunca callarlo.
  - Son agentes de IA: la lista sigue como «declarada, no verificada».
  - Fusionados los PR #88 y #89.
- **L58** · 2026-12-20 · **Fase 1 de la lista, hecha.** Siete expertos en cocina: 619 propuestas, 333 mejoras sobre los 299 actuales y 168 palabras con más de un significado. Unidas sin repetidos, 905 ingredientes y 3.399 nombres.
  - **Regla de la unión:** un nombre lleva a un solo ingrediente, y una palabra que significa dos cosas con alérgenos distintos no lleva a ninguno por sí sola («tocineta», «suero de leche», «cebolla frita»). Sin marcas comerciales.
  - **Fallos encontrados en la lista anterior:** «Nata vegetal» no avisaba de la leche, «pechuga de pavo» llevaba a la carne fresca, «tamari» salía como soja sin gluten, al pesto le faltaba el huevo del queso, y «cacahuate» no existía.
  - **Fase 2, en marcha:** dos nutricionistas por separado, sin ver los alérgenos que ya había. Trabajan en cuatro lotes, guardando cada uno.
- **L59** · 2026-12-20 · **La lista madura, hecha: 905 ingredientes y 3.376 nombres.** 358 con algún alérgeno siempre, 417 según la marca y 313 sin ninguno.
  - **Fase 2:** las dos nutricionistas coinciden en 1.348 de 1.476 asignaciones (91 %), y en ninguna fila una dice «siempre» y la otra «nada».
  - **Fase 3, el árbitro:** 128 diferencias resueltas, 54 cambios en lo que las dos acordaban y 39 cambios de nombres. Errores que compartían: faltaban los sulfitos de la tortilla de trigo, el huevo del queso de cabra o el pescado de la salsa de ostras, y sobraban el huevo y la leche de seis vinos.
  - **El buscador, con la lista real:** los 3.376 nombres encuentran su ingrediente el primero. RED: «chorizo» daba antes la salchicha china, por «chorizo chino». Corregido: el nombre propio va antes.
  - **Para el PO:** nueve preguntas del árbitro. Casi todas son frases generales para una página de alérgenos: solo los 14 de la ley, qué quiere decir «puede llevar gluten» en algo «sin gluten», el vino, y que vegano no es libre de alérgenos.
  - **Falta:** su visto bueno, la migración que la carga y la prueba de que la base de datos es igual al documento.
- **L60** · 2026-12-20 · El PO aprueba la lista: «si», con las cinco decisiones que más se notan (la avena y el pan sin gluten avisan, el vino no, el beicon avisa de apio y «Salchicha» de seis).
  - **La carga, `load-ingredients`.** RED: 23 pruebas con las tablas vacías. GREEN: 301 de integración. La base de datos es idéntica al documento, y deshacer la carga conserva las recetas guardadas, que se vuelven a enlazar al cargarla.
  - Los recorridos del navegador eligen ya «Harina de trigo» de la lista, y la ficha declara el gluten sola.
  - Los 3.376 nombres se buscaron una vez todos, y cada uno dio el suyo el primero. La prueba que queda busca uno por ingrediente: todos tardaban más de un minuto con la máquina cargada.
  - Risk: item 1 (datos que declaran alérgenos, en una migración), item 3 (el orden del buscador).
- **L61** · 2026-12-20 · **El cierre de M3: dos revisiones independientes, Stryker y los arreglos** (rama `fix/m3-close`).
  - **Verificación de S1 a S10** (Opus, sondas propias contra Compose): cumplen los alérgenos, la privacidad, las fotos y el borrado de cuenta. Siete fallos: F1, al editar y recargar se perdía lo escrito; F2, mover un nombre de la lista no corregía las recetas guardadas; F3, «1.500» se guardaba como 1,5; F4, la copia sobrevivía a su receta; F5, lo escrito mientras guardaba se perdía; F6, una receta duplicada si se pierde la respuesta; F7, un texto pegado se recorta sin aviso.
  - **`security-review` de cierre** (Opus): S1, 50 búsquedas a la vez dejaban la base de datos de la demo 9 s ocupada; S2, una pestaña dormida pasaba de una cuenta a otra con lo escrito por la primera; S3, sin tope de recetas, la cuenta pública del README puede llenar el gigabyte de Neon; S4, el identificador de la clave de R2, pegado por error en lugar del secreto, quedaría en un registro público.
  - **Corregidos, primero en rojo:** F1 a F5, S1 (la búsqueda va en memoria: menos de 2 ms y ninguna consulta), S2 y S4. **Abiertos:** F6, F7, y que el título de una receta queda en el historial del navegador.
  - **Stryker 10.2.0, a mano y fuera del repositorio** (TFM-12): 58 mutantes sobre `allergens.ts`, `ingredient-key.ts` y `normalize.ts`; las pruebas matan 56. Los dos que viven quitan un `+` de una expresión que ya reemplaza cada carácter por nada: son equivalentes.
  - **D-NORECIPECAP.** El PO: «No apruebo el limite de 500, apruebo los textos con este ultimo cambio y Cloudflare se deberá de configurar avisos de gastos. Ademas de valorar medidas de ataques mediante peticiones que llenen la base de datos y aumente los costes de mantenimiento». Sin tope de recetas; el botón dice «Descartar los cambios»; M3-1 pide dos avisos de gasto en Cloudflare, de 1 y 5 USD.
  - **Comprobaciones:** 3.891 pruebas con un 99,32 % de sentencias y un 97,62 % de ramas, 1.279 del catálogo y 232 recorridos, antes de quitar el tope; sin él, las rápidas y las de integración de recetas.
- **L62** · 2026-12-21 · **Revisión nativa de `fix/m3-close`,** pedida por el PO tras pulsar «Omitir» sin querer: **aprobada** (`review-8662458d96e93f84`). Se toma R4-001: la migración corrige una vez las líneas que un nombre ya movido dejara atrás (hoy no hay ninguna). Sin cambio: «2.500» como dos mil quinientos, porque es la norma en español y la frase del ingrediente lo enseña; la lista en memoria, porque solo una migración la cambia; y F6, que sigue abierto.
- **L63** · 2026-12-21 · **D-RATELIMIT, aprobado por el PO:** «Si, la medida 1 y 2. Ten en cuenta que tambien tengo dado de alta el dominio de cocotta. Aunque aun no se use». Un límite de peticiones por minuto, por cuenta y por IP, y una cuota de 50 recetas nuevas y 30 fotos por cuenta en 24 horas. El dominio no sirve todavía: la regla gratis de Cloudflare solo actúa si la API pasa por él.
- **L64** · 2026-12-21 · **D-RATELIMIT construido** (rama `feat/m3-request-limits`, sobre `fix/m3-close`), con [ADR-0017](../../docs/adr/0017-limites-de-peticiones-y-cuotas.md) en _propuesta_.
  - **Por minuto:** 300 peticiones por cuenta, en el _guard_, y 600 por dirección, en un gancho de Fastify antes de todo; 429 `REQUESTS_TOO_FAST` con `Retry-After: 60`. `/health` nunca se limita. Se cuenta en memoria, por instancia: con 3 instancias, el triple como mucho.
  - **En 24 horas:** 50 recetas nuevas (429 `RECIPES_DAILY_FULL`) y 30 fotos (429 `PHOTOS_DAILY_FULL`, tabla `photo_uploads`). Borrar una receta devuelve su sitio; quitar una foto, no.
  - **RED y GREEN:** el limitador (10), las cuotas en los casos de uso (3), por HTTP (2), al arrancar la API (1), el OpenAPI (1), en Postgres (3) y en la web (4). Quitar el gancho de la dirección hace fallar la prueba de arranque.
  - **Pendiente del PO:** los tres textos y el ADR.
  - Risk: item 1 (tabla nueva `photo_uploads`), item 3 (un 429 nuevo en todas las rutas del contrato), item 4 (las cuotas se leen sin bloqueo: dos guardados a la vez pueden pasar la última plaza).
- **L65** · 2026-12-22 · **Revisión nativa de `04e3f4b`,** consentida por el PO («granted»), con el riesgo subido a alto por el _guard_: **aprobada** tras una corrección (`review-b85435ca2abc3d62`). R4: la foto se anotaba en la cuota después de guardarla, y un fallo al anotarla respondía error con la foto ya puesta; ahora se anota al abrirla, antes de guardar nada (`94a490d`). Se toma también R3: la prueba de arranque espera al primer rechazo en vez de contar fijo. Sin cambio: las carreras de dos guardados a la vez y el triple por instancia, ya escritos en el ADR.
- **L66** · 2026-12-22 · **El PO, sobre los textos:** «Cuando dice unas horas no queda claro el tiempo de espera»; preguntó si la hora cuenta desde la primera o la última (desde la más antigua de las que cuentan); «Pones limite de 50 recetas, pero si se pone una foto por receta el limite de 30 fotos bloquea»; y decidió: «Sí, súbela a 100 y usa la hora exacta».
  - **Hecho:** 100 fotos al día. La API dice en `Retry-After` los segundos hasta el siguiente hueco, contados por la base de datos, y la expone en CORS. La web escribe la hora del dispositivo, hoy o mañana, redondeada al minuto siguiente, o «dentro de 24 horas como mucho» si no llega.
  - **RED y GREEN:** `secondsUntilFree` (3), `RetryLaterError` (2), la cuota de fotos con su espera, la de recetas por HTTP con `Retry-After`, CORS, y en la web `waitValues` (5) y los textos (4).
  - **Pendiente del PO:** los textos finales y el ADR.
  - Risk: item 3 (CORS expone una cabecera más; el puerto de las cuotas cambia de forma), item 4 (las cuotas siguen sin bloqueo).
- **L67** · 2026-12-22 · **El PO aprueba los textos y el ADR-0017:** «si, apruebo los textos y el ADR». El ADR pasa a _aceptada_ y los tres textos entran en la lámina G2.
- **L68** · 2026-12-22 · **Fusionados los PR #95 (los arreglos del cierre) y #98 (D-RATELIMIT)** en `develop` (`215cc87`), con la CI en verde. Fuera de los tramos, los PR de Dependabot #92 a #97. Dos fallaban y se arreglaron en su rama: #94, porque fast-check 5 no tiene exportación por defecto y `fc.assert` devuelve siempre una promesa, que ahora se espera en las 48 llamadas; y #93, porque Vitest 5.1.2 no sabe leer un `File` de jsdom 31.3, que se queda en 31.2.0.
- **L69** · 2026-12-22 · **Las medidas de M3,** comparadas con el cierre de M2:
  - **La CI,** con las 59 ejecuciones de `CI` del 18 al 22/12/2026, contando solo los trabajos que terminaron bien:

    | Trabajo | M2, mediana | M3, mediana | M3, extremos | M3, mediana de las 5 últimas |
    | --- | --- | --- | --- | --- |
    | `Quality gates` (31) | 7 min 32 s | 5 min 54 s | de 4 min 2 s a 10 min 41 s | 6 min 33 s |
    | `End-to-end` (20) | 21 min 14 s | 9 min 41 s | de 8 min 20 s a 26 min 35 s | 9 min 24 s |
    | `Component catalog` (15) | — | 8 min 15 s | de 7 min 4 s a 11 min 51 s | 7 min 42 s |
    | `Dependency vulnerabilities` (23) | 26 s | 22 s | de 15 s a 28 s | 23 s |

  - **`End-to-end` baja a menos de la mitad** porque el catálogo tiene su propio trabajo desde el PR #87 y corre a la vez.
  - **Las pruebas,** con `pnpm test:coverage` en el equipo del PO sobre `215cc87`: 203 archivos y 3.931 pruebas, con 99,33 % de sentencias, 97,59 % de ramas, 100 % de funciones y 99,9 % de líneas. M2 cerró con 167 y 3.374. En la CI del PR #98, 232 recorridos (210 en M2) y 1.279 pruebas del catálogo (1.071).
  - **La web compilada en local,** sin Sentry: el JavaScript de entrada, 447,49 kB, 136,21 kB con gzip (434,26 y 133,59 en M2, desplegada); CSS, 75,81 kB (54,67); precache, 63 entradas y 863,63 KiB. El total de JavaScript no se compara, porque el de M2 llevaba Sentry.
  - **El tamaño:** 253 archivos, con 25.935 líneas añadidas y 1.085 quitadas desde `v0.3.0`, contando pruebas, la lista de ingredientes y lo generado.
  - **Las horas del PO** (D-MEASURE), calculadas con su regla de 3 h al día salvo viernes y sábados: del 18 al 22/12/2026 son 5 días de calendario y 3 de trabajo, unas **9 h**, frente a 4-5,5 semanas previstas. El PO trabajó también el viernes 18 y el sábado 19, así que la cifra real es mayor y la confirma él.
  - **Sin medir:** Lighthouse, que espera al despliegue, y los hooks.
- **L70** · 2026-12-22 · **Los criterios, uno por uno.** Parten de la verificación independiente de L61, con la prueba de cada uno localizada de nuevo en `develop`:

  | Spec | Veredicto | La prueba |
  | --- | --- | --- |
  | S1 · Alcance | Cumplido | Las cuatro pantallas y su API; `e2e/tests/recipes.spec.ts` las recorre |
  | S2 · Láminas antes que código | Cumplido | § 16 de G2 y las once pantallas, aprobadas el 18/12/2026 (L17). Los textos posteriores, también aprobados |
  | S3 · Receta privada | Cumplido, con un aviso | «can neither read, change nor delete a recipe» (`recipes.test.ts`), «says nothing about the recipe of someone else» (e2e), los límites en `recipe.test.ts` y la copia de cada cuenta en `unsaved-recipes.test.tsx`. Aviso: F6 |
  | S4 · Ingredientes | Cumplido, con cambios aprobados | `ingredient-catalog.test.ts`: la base de datos es igual al documento y cada nombre encuentra el suyo. Son 905 en vez de 150-300 (D-INGTEAM), y la búsqueda va en memoria, con los resultados de `pg_trgm` (ADR-0015) |
  | S5 · Alérgenos | Cumplido | `allergens.test.ts`, con propiedades, y Stryker: 56 de 58 mutantes, y los otros dos, equivalentes. «changes the allergens of every recipe when the list is corrected» |
  | S6 · Dificultad | Cumplido | «has no difficulty chosen when the recipe has none» y «can leave out the difficulty that it had» |
  | S7 · Fotos | Cumplido en local y en la CI | `recipe-photos.test.ts`: sin metadatos, nunca la original, y ningún archivo olvidado. Falta verlo en R2 (T9.2) |
  | S8 · Borrar la cuenta | Cumplido | «deletes the row and then the user, and the files of the photos only after the commit» (`delete-my-account.test.ts`) y «deletes every file of an account, however many it had» |
  | S9 · Seguridad | Cumplido | La matriz y su prueba recorren todos los endpoints. `security-review` al cerrar: S1, S2 y S4 corregidos; S3, sin tope por decisión del PO y con cuotas (ADR-0017) |
  | S10 · Legal | Abierto, como estaba previsto | P-42 sigue sin respuesta, y no hay ninguna persona real invitada |
  | La demo `v0.4.0` | Pendiente | Espera a T9.2 |

- **L71** · 2026-12-22 · **La versión `v0.4.0`, y M3 cerrado.** El PO creó el cubo, la clave y los dos avisos de gasto (M3-1 a M3-4), y fusionó el PR #100 de `develop` a `main` (`eb15d63`). El tag anotado `v0.4.0`, del PO, está sobre ese commit.
  - **El despliegue** (ejecución 51175786216), en verde al primer intento: `End-to-end`, 9 min 58 s; `Component catalog`, 7 min 27 s; `Quality gates`, 5 min 11 s; la API, 2 min 16 s; y la web, 1 min 25 s. El identificador de la clave de R2 sale tapado en los registros públicos.
  - **M3-5, comprobado por el PO en la demo:** la foto se ve en la ficha, y al borrar la receta el cubo queda vacío. Con eso se cumplen S7 en R2 y el criterio de la demo, que L70 dejaba pendientes.
  - **La web desplegada,** con Sentry: el JavaScript de entrada, 450,16 kB, 138,35 kB con gzip (434,26 y 133,59 en M2), y el precache, 64 entradas y 957,05 KiB (54 y 876,52).
  - **Lighthouse** pasa sus cuatro umbrales. Sus puntuaciones no se han leído: están en el archivo `lighthouse-report` de la ejecución.
- **L72** · 2026-12-22 · **Dos mejoras que pide el PO tras usar la demo:** «he visto posibles mejoras. Los usuarios no creo que vayan a rellenar que se ve en la foto y si lo rellenan posiblemente pongan lo mismo que en el titulo. Ademas de que es complicado hacer que el tiempo en activo y total se rellene en minutos. Hay que ver maneras de simplificarlo para el usuario». Van aparte de `v0.4.0`, antes de M4. «Si hace falta consultalo con diseño y accesibilidad»: en consulta, con dos agentes por separado.
- **L73** · 2026-12-22 · **D-SIMPLEFORM, con diseño y accesibilidad.** Los dos, por separado, rechazan el borrador de Claude (opciones de un toque y una casilla) y coinciden en horas y minutos, con el tiempo cocinando tras un botón. El PO aprueba el boceto (bóveda, `bc44c99`): «Los bocetos los veo bien, los textos revisalos porque el de que se ve en la foto lo veo demasiado explicativo»; después, «Prefiero los textos de antes excepto. Solo quiero cambiar el de ayuda»; y elige entre seis: «Usa «Descríbela para quien no puede verla»».
  - **Tres fallos de `v0.4.0`,** que encontraron ellos y confirmaron las pruebas en rojo: la descripción de una foto se quedaba al cambiarla o quitarla; la vista previa no tenía nombre para un lector de pantalla; y al elegir la primera foto se perdía el foco.
  - **RED:** 32 pruebas y el componente sin escribir. **GREEN:** 2.015 de la web, 1.299 del catálogo y 232 recorridos, estos dos con Edge en local. Componente nuevo, `DurationField`, sin ningún valor nuevo: la pregunta usa `typography.body` con el peso de `quantity`.
  - **Visto en Edge** en los cuatro temas, a 320 px y con el texto al 200 %: nada se sale, y los campos y botones miden 44 px como mínimo.
  - **Al releer el cambio:** «Quitarla» borraba la descripción en el acto, y cancelar después la perdía. Ahora se va al guardar o al elegir otra foto.
  - **`code-review` antes del PR,** nivel medio: si la foto elegida tras «Quitarla» no se podía abrir, volvía la guardada y perdía su descripción. Corregido, primero en rojo. «Descartar los cambios» devuelve también la foto.
  - **Se acepta:** tras un intento fallido, el error entre los dos tiempos se recalcula con cada tecla, como en el resto del formulario, así que puede cambiar antes de terminar de escribir.
  - **Sin probar:** lectores de pantalla reales, control por voz y personas.
  - Risk: item 3 (el formato de las copias sin guardar del navegador; una prueba lee las de `v0.4.0`).
- **L74** · 2026-12-23 · **La versión `v0.4.1`,** con el formulario nuevo. El PO fusionó el PR #101 en `develop` y el #102 en `main` (`4704344`), y creó el tag anotado sobre ese commit.
  - **El despliegue** (ejecución 51197649248), en verde al primer intento: `Component catalog`, 12 min 36 s; `End-to-end`, 9 min 8 s; `Quality gates`, 4 min 35 s; la API, 2 min 10 s; y la web, 2 min 29 s.
  - **El PO lo prueba en la demo,** la primera persona en hacerlo: «Lo he probado y es mas natural».

## Avisos abiertos

Siguen además los de `odd/tasks/m2-cuentas.md`, salvo el de las fotos y la transacción del borrado, que S8 resuelve.

- **Una receta duplicada si se pierde la respuesta** (F6): si la API guarda una receta nueva y la respuesta no llega, volver a guardar crea otra.
- **Un texto pegado demasiado largo se recorta sin aviso** (F7).
- **El título de una receta queda en el historial del navegador,** como el de cualquier página.
- **Una foto HEIC de un iPhone real,** sin probar. La API rechaza ese formato con su mensaje.
- **La lista de ingredientes está declarada, no verificada:** la prepararon agentes de IA y la aprobó el PO. Ninguna persona experta en alergias la ha revisado.
- **Las frases generales sobre alérgenos** (L59): solo los 14 de la ley, «sin gluten», el vino y que vegano no es libre de alérgenos. Pendientes de decidir si llevan una página.
- **Un lector de pantalla real, Safari y Firefox,** sin comprobar en las etiquetas de alérgeno.
- **El límite por dirección** (ADR-0017): comprobar tras el despliegue que dos redes distintas no lo comparten.
- **La regla de Cloudflare contra el abuso,** cuando la API use el dominio de Cocotta.
- **jsdom, parado en 31.2.0:** quitar la excepción de `.github/dependabot.yml` cuando una versión estable de Vitest lea sus archivos.
- **El _override_ de `fastify`:** su comentario en `pnpm-workspace.yaml` pide quitarlo con `@nestjs/platform-fastify` 12.7.2 o posterior, y ya está instalada la 12.7.3.
- **La aplicación de Snyk** falla en los PR por el cupo de pruebas privadas, aunque el repositorio es público. No es obligatoria. El PO puede volver a importar el proyecto.
- **P-42:** los nombres de los 14 alérgenos, en Legal.
- **Al final del desarrollo:** D-EMAILPAGE, D-EMAILENUM y D-SERVERDRAFT.
