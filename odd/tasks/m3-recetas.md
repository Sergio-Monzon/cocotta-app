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

## Tasks

Provisionales hasta cerrar las decisiones. Cada una pasa a su ruta, su estado y su commit al empezar.

- [ ] T1 — Decisiones del PO y ADR de las recetas, los ingredientes y las fotos (S1-S8). Ruta: directa. Decisiones tomadas el 18/12/2026; ADR-0015, aceptado ese día. El de las fotos va con T6.
- [x] T2 — Láminas y textos de las cuatro pantallas en G2, con la aprobación del PO (S2). Hecha el 18/12/2026: § 16 de G2, con sus 126 textos aprobados (bóveda, `b6c2803` y `26c50e0`, sin publicar). Ruta: directa.
- [x] T3 — El dominio: receta, ingrediente y alérgenos (S3-S5). Hecha el 18/12/2026: `f1e65dc`, en `feat/m3-recipe-domain`. Ruta: directa.
- [ ] T4 — La lista curada, su migración y su búsqueda (S4). La prueba «loads no demo data» nombra su tabla como excepción. **Hecho:** las tablas y la búsqueda, en `feat/m3-ingredients`. **Falta** la migración que carga la lista, que espera la revisión del PO. Ruta: directa.
- [x] T5 — Las tablas y los endpoints de las recetas (S3, S5, S6 y S9). Hecha el 18/12/2026, en `feat/m3-recipes`. Ruta: directa.
- [x] T6 — Las fotos en la API: almacén, `sharp`, URL firmadas y limpieza (S7 y S9). **SEG** Hecha el 19/12/2026, en `feat/m3-photos`. La CSP de la web va con sus pantallas (T8). Ruta: directa.
- [x] T7 — Borrar la cuenta con recetas y fotos (S8). **SEG** Hecha el 19/12/2026, en `feat/m3-photos`. Ruta: directa.
- [x] T8 — La web: componentes nuevos y las cuatro pantallas, con axe en los cuatro temas (S1-S7). Ruta: directa, en `feat/m3-web`.
  - [x] T8.1 — «Mis recetas», la ficha y borrar (rc1, rc2, rc4, rc5 y rc6), y las fotos en la CSP.
  - [x] T8.2 — El formulario y la hoja de ingredientes (rc7 a rc11), sin la foto.
  - [x] T8.3 — La foto en el formulario y recuperar lo no guardado (rc3 y rc7, D-FORMRECOVERY).
- [ ] T9 — R2 y el despliegue, con el PO (S7). Ruta: directa.
  - [x] T9.1 — La CI, sus comprobaciones y la guía: parte 3 de `docs/despliegue.md`.
  - [ ] T9.2 — El PO crea el cubo y su clave (M3-1 a M3-4), **antes** de fusionar `develop` en `main`: la API no arranca sin ellos.
- [ ] T10 — El cierre: `security-review`, Stryker sobre alérgenos, medidas, criterios, nota del hito y `v0.4.0`.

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
