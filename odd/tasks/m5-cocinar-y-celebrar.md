# M5 · Cocinar y celebrar

**Objetivo:** que una persona pueda seguir una receta paso a paso con sus temporizadores, marcarla como cocinada y verlo celebrado por la cocotte. **Rama:** una por tramo, desde `develop`. **Entrega:** `ask-on-risk`, con un PR por tramo contra `develop` y la versión `v0.6.0` al cerrar. **Pruebas:** primero en rojo, con los mismos comandos que M4.

## Specs

Provisionales. Salen del Plan del TFM de la bóveda (§ 2 y la fila M5, 3,5-4,5 semanas), de las historias ACC-4, COM-2, COM-3 y BRD-1, y de G2 § 0.3, § 4, § 6, § 7, § 9 y § 12. **Lo marcado como «pendiente» lo decide el PO antes de construirlo.**

- **S1 · Alcance** (Plan § 2). «"Cocinar ahora" paso a paso, con varios temporizadores (G2-N12), aviso visual y sonoro, _wake lock_ y el modo compacto al 200 %», marcar y quitar la marca, el contador, las insignias por nivel y la cocotte en web. Fuera: la voz (ACC-5), los comentarios (COM-4), la racha (GRW-1) y la mascota en móvil. Si aprieta el plazo, se quitan en este orden: las insignias con su aviso de nivel, el saludo y el movimiento de las demás poses (L13). «"Cocinar ahora" y la cocotte no se tocan».
- **S2 · Láminas antes que código.** G2 dibuja la aplicación completa, con racha, comentarios y voz, que el TFM no tiene. El final de «Cocinar ahora», las dos celebraciones, el contador, las insignias y el saludo siguen el boceto `M5_celebracion.html` de la bóveda, con sus textos (L13). Los códigos u1 a u19, f1 a f16 y x1 a x9 de este documento son sus pantallas.
- **S3 · «Cocinar ahora»** (ACC-4). Un paso por pantalla. Al cambiar de paso, el lector de pantalla dice su número y su contenido. La pantalla no se apaga mientras está abierto. Hereda los ajustes de accesibilidad y, desde el 150 % de texto, usa el modo compacto (G2 § 12).
- **S4 · Los temporizadores** (PO-22.1). Uno por paso y varios a la vez. Avanzar no para ninguno. Los de otros pasos se apilan en el pie, dos como mucho, y la lista enseña los demás. Suena uno cada vez, hasta «Parar aviso», y se puede alargar antes y después de que termine. Sus minutos **se leen del texto del paso y se enseñan a quien escribe** (L4 y [ADR-0020](../../docs/adr/0020-temporizadores.md)): la receta no guarda ningún dato nuevo. El temporizador sale preparado y nunca arranca solo.
- **S5 · El límite de la web.** Un navegador no puede asegurar que suene un temporizador con la pantalla bloqueada o en otra aplicación. La hora de fin se guarda, así que al volver el tiempo es correcto y se avisa de lo que terminó. La interfaz no promete más que eso.
- **S6 · Marcar como cocinada** (COM-3, PO-22.1). Hace falta sesión. Una marca por receta y día, con el día de la zona horaria de la cuenta, y 15 al día como máximo. La API decide, y rechaza lo demás.
- **S7 · Quitar la marca** (PO-23.A). Sin plazo mientras sea el mismo día, y 30 minutos más tras la medianoche. La marca se retira y no se borra: sigue contando para el tope de 15, y para nada más.
- **S8 · La celebración** (L13; retira PO-8, PO-18 y la parte de celebración de PO-23.B). **Decide el sitio:** marcar al terminar «Cocinar ahora» enseña siempre la completa, y marcar en la ficha, siempre la breve. No depende de si es la primera vez, de la semana ni de «Cocino a diario». La API solo dice el nivel que se alcanza.
  - **Al terminar:** «Terminar» lleva a un cierre con la cocotte tranquila, «Has terminado», «Marcar como cocinada» y «Volver a la receta». Al marcar, la cocotte celebra en el mismo sitio, con «Deshacer» y un único botón, «Volver a la receta». Si la receta ya está marcada hoy, no se celebra: «Esta receta ya se ha marcado hoy como cocinada.».
  - **En la ficha:** «Marcar como cocinada» va tras el último paso, como botón secundario, y la breve sale en su sitio, que ya está reservado. Al volver ese día: «Marcada hoy como cocinada» y «Quitar la marca de hoy».
  - **El foco:** en el titular de la completa y del cierre, y en el mensaje entero de la breve. «Deshacer» y «Volver a la receta» no responden durante los primeros 500 ms, para que un doble toque no deshaga la marca.
- **S9 · Contador e insignias** (COM-2 y COM-3). «{n} personas la han cocinado» cuenta personas distintas, sin su autor, y sale solo en la ficha: con 0 no sale nada, y en la propia dice «Otras {n} personas la han cocinado». Las insignias dicen el total y los tres niveles, sin fechas ni lo que falta, y solo las ve su dueño. Las aportaciones son las recetas cocinadas, cada una una vez, y las propias que son públicas ahora (L8). Niveles con 5, 25 y 100. La marca de una cuenta nueva suma en el momento: la espera de 48 horas de COM-3 **se quita ahora y se vuelve a poner al final del todo** (L6, T12).
- **S10 · La cocotte** (BRD-1). Las poses y el movimiento de la prueba de concepto, sin JavaScript de animación. Es decorativa, se mueve una vez (900 ms la completa y 600 ms la breve), termina siempre en su pose fija y, con «reducir movimiento», solo se ve la pose. Con el texto al 200 % no sale. No sale en un paso con un alérgeno, ni donde falte sitio, ni en las pantallas serias. Trae también el saludo 17c, que M2 dejó para aquí.
- **S11 · Seguridad y datos.** Las marcas de una persona son suyas: nadie ve qué ha cocinado otra. Una receta privada solo la marca su dueño. Cada endpoint va en la matriz, con su prueba con otra cuenta. Al borrar una cuenta se borran sus marcas, y el contador de cada receta conserva el número sin nadie detrás. Una receta borrada o privada deja de sumar en el nivel de su autor, la privada hasta que se publica otra vez, y quien la cocinó conserva lo suyo (L8 y [ADR-0021](../../docs/adr/0021-marcas-de-cocinada.md)). Lleva `judgment-day`, una ronda, en la regla de las marcas.
- **S12 · Legal.** P-42 y P-45 a P-50 siguen abiertos, y nadie real entra en la demo.

## Tasks

El orden de los PR que faltan está en la tabla del final de esta sección, y lo aprobó el PO (L13).

- [x] T1 — Las decisiones del PO y los ADR: los temporizadores (L4, ADR-0020) y las marcas (L8, ADR-0021), aceptados los dos (S4, S6 a S9 y S11; L9 y L10). Ruta: directa.
- [x] T2 — Los bocetos y los textos de la celebración y de lo que la rodea, con diseño, accesibilidad y la aprobación del PO (S2, S8 a S10; L13). Ruta: directa.
- [x] T3 — El dominio de las marcas: el día, el tope, la celebración y los niveles (S6 a S9). Ruta: directa. Riesgo alto: es la regla que lleva `judgment-day`. Commit `feat(domain)` de las marcas, en `feat/m5-marks-rules` (L7).
- [x] T4 — Marcar y quitar en la API, con su migración (S6 a S9 y S11). Ruta: directa. Riesgo alto: datos guardados, permisos y dos peticiones a la vez. Commits `feat(api)` de las marcas, en `feat/m5-marks-tables`, `feat/m5-marks-decide`, `feat/m5-marks-add` y `feat/m5-marks-withdraw` (L8 y L10).
- [x] T5 — El dominio de los temporizadores: leer el tiempo del paso y llevar la cuenta de cada uno (S4 y S5). Ruta: directa. Commits: `feat(domain)` del lector, en dos partes, y de la cuenta, en `feat/m5-timers-reader`, `feat/m5-timers-reader-ranges` y `feat/m5-timers-count` (L5). Los fallos con recetas reales, en `fix(domain)`, `feat/m5-timers-people-texts` (L11).
- [ ] T6 — Los tiempos en el formulario y en la ficha, y «Cocinar ahora» en la web (S3 a S5). Ruta: directa.
- [x] T13 — Quitar de la API la regla de la completa y la breve (S8, L13): el dominio, el contrato, el OpenAPI, el cliente, ADR-0021 y las reglas. El nivel se queda. Ruta: directa. Commit `refactor(api)`, en `feat/m5-drop-celebration` (L18).
- [x] T7 — La cocotte: las poses, el movimiento y sus pruebas (S10). Ruta: directa. Commits `feat(web)` de la cocotte, en `feat/m5-cocotte`, `feat/m5-cocotte-celebrates` y `feat/m5-cocotte-moves` (L17).
- [x] T8 — Marcar, celebrar y quitar la marca en la web (S6 a S8). Ruta: directa. Commits `feat(web)` de las marcas, en los PR 6, 7 y 8 de L13 (L19 a L21).
- [ ] T9 — El contador y las insignias, en la API y en la web (S9). Ruta: directa.
- [x] T14 — Limpiar las marcas de la cuenta de demostración, que es compartida (L8 y L13). Ruta: directa. Commit `feat(api)`, en `feat/m5-demo-marks` (L22).
- [ ] T10 — El saludo 17c (S10). Ruta: directa.
- [ ] T11 — El cierre: `judgment-day` de las marcas, medidas y la versión `v0.6.0`. Ruta: directa.
- [ ] T12 — **Volver a poner la espera de 48 horas** en el contador público (S9), al final del todo y antes de abrir Cocotta al público. La marca se guarda igual desde el primer momento, y solo tarda en contar. Pendiente también en la bóveda (P-53). Ruta: directa.

| PR  | Qué trae                                                                           | Tarea |
| --- | ---------------------------------------------------------------------------------- | ----- |
| 1   | La ficha: «Guardar» tras los alérgenos (f1)                                        | T6    |
| 2   | «Cocinar ahora»: los pasos y el cierre, sin marcar                                 | T6    |
| 3   | La pantalla encendida, la copia de los pasos y la letra grande                     | T6    |
| 4   | La cocotte                                                                         | T7    |
| 5   | Quitar de la API la regla de la completa y la breve                                | T13   |
| 6   | Marcar en la ficha, con la breve, el estado del día y el texto de borrar la cuenta | T8    |
| 7   | Quitar la marca, y los errores                                                     | T8    |
| 8   | Marcar al terminar, con la completa                                                | T8    |
| 9   | Limpiar las marcas de la cuenta de demostración                                    | T14   |
| 10  | Un temporizador. Después, una versión intermedia para probar en un móvil           | T6    |
| 11  | Varios temporizadores y su franja                                                  | T6    |
| 12  | «Otro tiempo», volver tarde y «Salir»                                              | T6    |
| 13  | Los tiempos en el formulario y en la ficha                                         | T6    |
| 14  | El contador, con su API                                                            | T9    |
| 15  | El saludo                                                                          | T10   |
| 16  | Las insignias y el aviso de nivel (u4 y f4), con su API                            | T9    |
| 17  | El cierre, `judgment-day` y `v0.6.0`                                               | T11   |

## Log

- **L1** · 2026-12-28 · **Petición del PO:** «Sí, sube la bóveda y empieza con M5».
- **L2** · 2026-12-28 · **Lo que falta entre lo dibujado y lo construido,** al leer G2, las historias y el código:
  - **Los minutos de un temporizador no existen.** G2 dibuja «Horno · paso 6» con su aviso («saca la tarta del horno»), y `recipes.steps` es una lista de textos. El formulario tampoco los pide.
  - **La racha y los comentarios quedan fuera del TFM,** pero están en casi todos los textos de la celebración, y «Comentar la receta» es su botón principal.
  - **La voz queda fuera,** y ocupa una fila en cada paso de las láminas.
  - **La espera de 48 horas** del contador frena granjas de cuentas. En la demo se entra con invitación, y quien la pruebe no vería subir el número.
- **L3** · 2026-12-28 · **Un estudio aparte para los minutos de los temporizadores** (S4), a petición del PO: «me gustaría que desplegaras 5 agentes de diseño y 3 de accesibilidad con distintos puntos de vista que evalúen qué opción sería la más viable y cómo montarla también, en cuanto a cómo puede afectar mínimamente al usuario, pero maximizar el resultado a la persona a la que va a hacer la receta». Compara leerlos del texto del paso y pedirlos en el formulario. «Son recetas de prueba que luego se pueden eliminar y […] lo que importa son las nuevas recetas». Va en otra conversación, y su resultado llega aquí solo cuando el PO lo apruebe allí. Hasta entonces, T5 y T6 esperan.
- **L4** · 2026-12-29 · **Los minutos se leen del texto y se enseñan a quien escribe.** El PO lo aprobó en la conversación del estudio: «Se acepta la C con las 2 sugerencias» (quitar la franja «ya ha sonado» de los otros pasos y poner el nombre de la olla también con letra grande) y, ya sin hueco reservado bajo cada paso, «Lo apruebo». He leído las dos frases en esa conversación.
  - **Notas de los ocho agentes:** leerlo sin enseñarlo 7,8; pedirlo en el formulario 4,4; leerlo y enseñarlo **8,9**. La línea que sale al leer el tiempo, 8,8, frente a 7,4 del hueco fijo. Las dos, por unanimidad.
  - **Descartado:** leerlo sin enseñarlo, porque quien escribe no ve un error de lectura; pedirlo, porque es escribir el tiempo dos veces y puede contradecir el texto. Con ello se pierde el aviso propio («saca la tarta del horno»): al terminar se muestra la frase del paso.
  - **El lector del estudio** acertó 35 de 42 tiempos en pasos que no conocía, y ninguna cifra fue inventada. Los pasos los escribió Claude, no personas.
  - **Sin ver uno a uno por el PO:** «y 1 más», los nombres accesibles, los anuncios y la alerta al terminar. Se le enseñan con T6.
  - **Antes de publicar:** un Android y un iPhone reales, con corrector, dictado y letra al 200 %; NVDA, VoiceOver y TalkBack; y recetas escritas por personas. Si se pierden toques al salir la línea, se vuelve al hueco fijo.
  - **Sin decidir:** un «Deshacer» al quitar un paso, porque la papelera lo borra sin preguntar.
  - **Bocetos:** `M5_temporizadores` (la opción C y los casos comunes) y `M5_temporizadores_hueco` (la G), en la bóveda.
- **L5** · 2026-12-29 · **El dominio de los temporizadores (T5).** Pruebas primero en rojo: 79 de 119 del lector y todas las de la cuenta. Al terminar, 683 del dominio en verde, con cobertura del 100 %.
  - **El lector** (`step-times.ts`) va palabra a palabra y da cada tiempo con su sitio, para la negrita de la ficha. Con los 154 pasos del estudio encuentra 147 tiempos, pierde 7 y da 5 que no tocaban; el del estudio, 146, 8 y 10. **No es una prueba a ciegas:** conocía esos pasos al escribirlo.
  - **Se deja de leer a propósito** «otros 5», sin unidad: «añade otros 2» pueden ser huevos.
  - **Al escribir letra a letra,** en 7 de los 154 pasos sale un tiempo y luego se va, casi siempre por «menos» o «antes de empezar», que llegan después.
  - **La cuenta** (`timer.ts`) guarda la hora de fin. Un temporizador que ya suena no se puede pausar, solo parar, y al alargarlo cuenta desde ese momento.
- **L6** · 2026-12-29 · **Sin la espera de 48 horas, por ahora.** El PO: «Sí, quitamos la espera de 48 horas» y «Pero anota que la hemos quitado para que al final del todo la volvamos a poner». Frena granjas de cuentas, y en la demo se entra con invitación. Quien la pruebe con una cuenta recién creada vería que el número no sube. Volver a ponerla es T12.
- **L7** · 2026-12-29 · **El dominio de las marcas (T3),** en `packages/domain/src/marks/`. Pruebas primero en rojo; al terminar, 720 del dominio en verde y cobertura del 100 %. Rompí siete reglas a propósito (el tope, el orden, los niveles, los 30 minutos…), y cada una la detecta al menos una prueba.
  - **No se guarda qué celebración salió.** La primera marca de la semana siempre se celebra como tal, así que basta con saber si hubo alguna desde el lunes, también quitada.
  - **El orden de los rechazos:** primero «ya está marcada» y después el tope del día.
  - **«Solo tras haber abierto la receta»** (COM-3) no se comprueba en la API: el botón está en la ficha, y saberlo obligaría a guardar qué recetas mira cada persona.
- **L8** · 2026-12-29 · **Marcar y quitar en la API (T4),** con las dos reglas que faltaban en S11. El PO preguntó «Da igual que una persona borre su cuenta, esa receta se ha realizado. ¿Debe de eliminarse también la marca o se puede anonimizar?» y «si la elimina, no debería de contar para él. Pero si la hace privada, ¿debería de mantenerse a su nivel o debería de afectarle negativamente?», y con mis dos respuestas: «Sí, apruebo las dos reglas».
  - **Lo que cambia respecto a mi primera propuesta:** el contador ya no baja cuando alguien borra su cuenta. Lo pensó el PO, y es mejor.
  - **Tres rutas** en `/recipes/{id}/marks`, y dos tablas: `recipe_marks` y `recipe_former_cooks`, el número de quienes se fueron. Las elecciones técnicas están en [ADR-0021](../../docs/adr/0021-marcas-de-cocinada.md).
  - **Pruebas primero en rojo;** las de integración, sobre un Postgres real, con otra cuenta, dos marcas a la vez, 18 a la vez y dos personas que se borran a la vez. Rompí diez reglas a propósito, y nueve las detecta alguna prueba. La décima, el orden fijo al bloquear las recetas, no se puede provocar con pocas filas; sin el bloqueo entero, sí falla.
  - **La revisión nativa,** que aceptó el PO («Revisar este cambio»), la aprobó sin nada que bloquee, con tres miradas: riesgo, fallos y fiabilidad. Dejó tres notas, corregidas: un día con un carácter nulo daba un 500, una descripción no decía lo que hace el `GET` y una prueba no comprobaba la primera de la semana. En T11, `judgment-day` no repite este código.
  - **Para T8:** faltan los textos de los tres errores nuevos, y el de borrar la cuenta tiene que decir que el contador conserva el número. La cuenta del README reparte sus 15 marcas del día entre quienes la prueben.
- **L9** · 2026-12-29 · **ADR-0020 aceptado.** El PO: «El ADR20 lo veo bien y el 21 tengo la duda de si tienen en cuenta de que si se elimina la receta, las marcas de los que lo han hecho la receta antes se mantienen». Sí se mantienen (ADR-0021 § 4), con su prueba.
- **L10** · 2026-12-29 · **ADR-0021 aceptado, y los PR por tramos.** El PO: «Acepto el documento de las marcas. Ahora, me gustaría que los cambios realizados que has comentado antes suban los PRs, pero los PRs tienen que ir en secciones, tienen que ir escalonado, ya que los PRs deben de ser cortos y entendibles, en vez de subir todos los cambios en un único PR».
  - **Nueve PR encadenados contra `develop`,** cada uno con sus pruebas: el plan; leer un tiempo del paso; los rangos y lo que no es una espera; la cuenta de los temporizadores; las reglas de las marcas; sus tablas; decidir una marca; marcar; y consultar y quitar.
  - **Para cortarlos,** el lector de tiempos se repartió en dos archivos, y las pruebas de borrar la cuenta pasaron a un archivo propio. El código no cambió por dentro: el lector nuevo y el anterior dieron lo mismo con 60.000 textos al azar. La revisión nativa se hizo antes de repartir los commits, sobre ese mismo código de la API.
- **L11** · 2026-12-29 · **El lector de tiempos, con recetas reales.** El PO: «Sí, corrige esos cuatro casos en un PR corto. Pero antes de eso evalua otros casos. Adicionalmente me gustaría saber si el usuario al escribir si la aplicación le crea un temporizador, este puede rechazarlo? Por ejemplo si se encuentra un caso no controlado».
  - Hasta ahora solo se había probado con frases escritas por la IA. Se leyeron por internet, sin guardar nada en el repositorio, recetas de dos colecciones públicas de `somosnlp`. El detalle y la muestra están en ADR-0020.
  - **Corregido:** «pasados los 20 minutos», «un segundo plato», «cuando queden 2 minutos», «30 minutos antes de la preparación», «una hora antes de asar» y «deja reposar 5 minutos antes de servir». 18 pruebas nuevas, 13 de ellas en rojo antes del arreglo.
  - **Comprobado con otras 4.000 recetas que no se habían usado para el arreglo:** desaparecen 99 lecturas y aparecen 16. De las que desaparecen, 2 servían: «30 segundo», mal escrito, y «en remojo al menos media hora antes de la preparación». Las demás sobraban, y las 16 nuevas son correctas.
  - **Sin corregir, por ser raros:** las fichas de tiempos copiadas dentro de un paso («Tiempo de preparación: 5 min»).
  - **La pregunta del PO:** el autor no puede quitar un temporizador mal leído sin cambiar la frase. Se decide en L12.
- **L12** · 2026-12-29 · **El autor no puede quitar un temporizador leído, y queda como mejora.** El PO dudaba: «Tengo dudas sobre si permitir quitar los temporizadores propuestos o mantenerlo como esta. Que hacen otras paginas parecidas?». Después: «Sí, déjalo como está y anota «Quitar» como mejora».
  - **Lo que hacen otras:** [Paprika](https://www.paprikaapp.com/help/v4/ios/viewingrecipes/), [AnyList](https://help.anylist.com/articles/recipe-cooking-view/) y [Crouton](https://apps.apple.com/app/crouton/id1461650987) leen el tiempo del texto, y su ayuda no dice que el autor pueda quitarlo. En las dos primeras lo cambia quien cocina, como aquí con «Otro tiempo». Que la ayuda no lo diga no prueba que no exista.
  - **Cuándo revisarlo:** al probar Cocotta con personas. Si alguien tiene que reescribir un paso por culpa del temporizador, se añade «Quitar» (P-54 de la bóveda).
  - **Las reglas propuestas, sin aprobar:** cada tiempo se quita por separado y se puede volver a poner; si cambia el tiempo escrito, se propone otra vez; y nunca se edita la duración. Las recetas que ya existan no cambian.
- **L13** · 2026-12-31 · **La celebración sin racha ni comentarios, y el orden de lo que queda (T2).** El PO pidió otro estudio aparte: «necesito que crees 5 de diseño y 3 de accesibilidad, pero antes de crear la sesión evalua si hace falta añadir algun otro agente para planificar el rumbo a tomar. La ultima palabra de esa sesión la tengo yo». Se añadieron un planificador y un técnico, que no puntúan. El PO lo aprobó en esa conversación, donde lo he leído: «Apruebo la propuesta».
  - **Decide el sitio** (S8). La regla anterior dependía de la semana, de si la receta era nueva y de «Cocino a diario», y nadie podría entender por qué una vez sale una cosa y otra vez otra. «Cocino a diario» se queda para la pantalla de inicio.
  - **Notas de los ocho agentes:** siete 9 y un 10, sin nada que bloquee. El PO rechazó la primera pantalla de repetir la receta el mismo día (u8): «No me gusta u8 me es una vista satirada y con mucho ruido»; la nueva tiene un 8,9 de media. Su frase la pidió el PO, y no se ha vuelto a puntuar.
  - **Lo que se pierde:** «Marcar» queda más abajo y puede usarse menos, y quien cocina leyendo la ficha no ve la completa.
  - **Lo que recibió el PO sin comentarlo pieza a pieza:** el contador, las insignias, el saludo, los errores, la letra grande, el tema oscuro y las reglas de foco.
  - **Por decidir, antes del PR 10:** qué pasa con un temporizador en marcha al pulsar «Volver a la receta». ADR-0020 los borra al salir, y lo que se decida vale también para «Salir».
  - **Por probar antes de cerrar M5:** el foco y el nivel en NVDA, VoiceOver y TalkBack, y «atrás» en u8 con la aplicación instalada en un iPhone. Nada se ha probado aún con personas ni en móviles reales.
  - **El PR 1** mueve «Guardar en una colección» tras los alérgenos, para que se lean antes de decidir nada. Dos pruebas, en rojo antes del cambio.
- **L14** · 2026-12-31 · **«Cocinar ahora»: los pasos y el cierre, sin marcar todavía (T6, PR 2 de L13).** El PR 1 es el [146](https://github.com/Sergio-Monzon/cocotta-app/pull/146).
  - **Qué hay:** el botón en la ficha, tras los alérgenos; un paso por pantalla; «Has terminado», con «Volver a la receta». Los temporizadores, la pantalla encendida, la cocotte y marcar llegan en otros PR.
  - **Va en tres PR** porque entero son unas 1.600 líneas, más del doble de lo previsto: las piezas compartidas (`feat/m5-cook-pieces`), los pasos (`feat/m5-cook-steps`) y el cierre (`feat/m5-cook-end`).
  - **Pruebas primero en rojo** (26 de 27; la que pasaba comprueba que sin pasos no hay botón). Las dos últimas, la barra única y la línea del pie, se escribieron a la vez que su código. De extremo a extremo pasan las 329, con axe en los cuatro temas.
  - **Diseño y accesibilidad** vieron las pantallas reales, sin nada que bloquee: entre 6 y 9. De ahí salen dos cambios: con más de 20 pasos el progreso es una sola barra, y una línea sobre los botones avisa de que el paso sigue por debajo.
  - **Sin cambiar:** los dos proponían «Volver a la receta» a 60 px en lugar de 52, y diseño, el título del cierre a la izquierda. El boceto que aprobó el PO los tiene como están.
  - **Aprobado por el PO** el 31/12/2026, con las pantallas a la vista: «Sí, apruebo las pantallas y los textos». Los dos textos que el boceto no traía son el que oye un lector de pantalla en cada paso («Paso 2 de 6. Bate el queso…») y el de la pestaña del navegador («Paso 2 de 6: Tarta de queso tostada»).
- **L15** · 2026-12-31 · **La pantalla encendida y la copia de los pasos (T6, PR 3 de L13).** El PO, mientras fusionaba los tres PR de L14 ([147](https://github.com/Sergio-Monzon/cocotta-app/pull/147), [148](https://github.com/Sergio-Monzon/cocotta-app/pull/148) y [149](https://github.com/Sergio-Monzon/cocotta-app/pull/149)): «Mientras yo mergeo los PRs continua».
  - **Va en tres PR,** como pidió el PO («los PRs deben ser legibles y si hace falta crear varios escalonados se deben de hacer»): la copia, la pantalla encendida y la letra grande con el móvil tumbado. Los dos primeros no cambian nada a la vista. El tercero sí, y pasa por diseño, accesibilidad y el PO.
  - **La pantalla** no se apaga desde el primer paso hasta salir, también en el cierre (S3). El navegador la suelta al cambiar de aplicación, y se vuelve a pedir al volver. Si el móvil no deja, por ejemplo con poca batería, se cocina igual y no se avisa: la interfaz no promete nada.
  - **La copia** se guarda al empezar y se borra al salir, al cerrar la sesión y al borrar la cuenta (ADR-0020 § 4). Dura lo que la pestaña. **Por revisar con los temporizadores (PR 10):** si su hora de fin necesita durar más que ella.
  - **Pruebas primero en rojo:** 8 de las 15 nuevas; las otras 7 comprueban lo que no debe cambiar. Con la máquina cargada salió un fallo real: un «Siguiente» muy rápido volvía al paso 1. Corregido.
  - **Sin probar:** un móvil real. En iPhone, la pantalla encendida con la aplicación instalada depende de la versión de iOS.
- **L16** · 2026-12-31 · **«Cocinar ahora» con el móvil tumbado (T6, PR 3 de L13).**
  - **El problema, medido:** con el móvil tumbado (844 × 390) y un paso largo o el texto al 200 %, «Siguiente» quedaba fuera de la pantalla.
  - **Primer intento, rechazado:** las dos columnas de G2 § 12 (lámina s1d). El PO, al verlas: «Veo raro como queda en el movil doblado. Crea una sesion y delegalo en los agentes de diseño y accesibilidad».
  - **El estudio:** cinco agentes de diseño y tres de accesibilidad puntuaron cinco opciones. Las dos columnas construidas, un 4,0; las tres franjas a todo el ancho, un 8,3. El PO rechazó el cierre a la izquierda («Me gustan las propuestas excepto la de terminar se de raro y mal todo a la izquierda»), que se rehízo centrado (8,4).
  - **Aprobado por el PO:** «Apruebo la propuesta». Contradice la lámina s1d y las dos columnas de G2 § 12, que hay que corregir en la guía de marca.
  - **Cuándo sale:** en ventanas más anchas que altas, de hasta 480 px de alto y desde 560 px de ancho. El vertical y el zoom del 400 %, donde nada queda fijo, no cambian.
  - **Va en tres PR:** los pasos, la barra que dice cuánto queda por leer y el cierre. Lo dibujado para el temporizador, la cocotte y «Marcar como cocinada» llegará con ellos.
  - **Pulido al construir, sin puntuar:** la flecha de «Atrás», cuando va sola, mide 24 px, y el fondo del pie se alarga 2 px para que no asome texto por debajo. El PO sabía lo de la flecha.
  - **Sin llegar a AAA:** el contraste de «Siguiente» (5,5:1; 1.4.6 pide 7:1, y los temas de más contraste sí llegan) y el interlineado del paso (1.4.8).
  - **Sin probar:** un móvil real y un lector de pantalla.
- **L17** · 2026-12-31 · **La cocotte (T7, PR 4 de L13).** Ruta: directa. Va en tres PR: la cocotte tranquila en el cierre, el dibujo de la que celebra y su movimiento.
  - **Dónde:** `shared/ui/atoms/cocotte/`. Es el dibujo de la marca, con sus colores propios en todos los temas; una prueba lo compara con la copia del archivo original.
  - **Tamaños aprobados:** 150 px en vertical (u2), 120 px con el móvil tumbado y 80 px si mide hasta 376 px de alto. No sale con la letra desde el 150 %, ni en ventanas muy bajas, donde quitaría sitio a los botones (S10).
  - **Accesibilidad:** es decorativa y los lectores de pantalla no la nombran.
  - **El movimiento:** solo CSS, una vez, en 900 ms la completa y 600 ms la breve, con los tokens de G1. Comparado en nueve momentos con la prueba de concepto aprobada, la mayor diferencia es de 0,1 px. Con «reducir movimiento» solo se ve la pose final. Las pantallas que celebran llegan con los PR 6 y 8 de L13.
- **L18** · 2027-01-01 · **La API ya no decide la celebración (T13, PR 5 de L13).** Ruta: directa. `POST /recipes/{id}/marks` responde el día y el nivel, y desaparecen la semana y «Cocino a diario» del dominio de las marcas.
  - **Riesgo:** ninguno de la lista. Es un contrato, pero la web aún no lo usa y no está en ninguna versión publicada. No hay migración.
  - **Lo que dejaba de probarse:** que una marca quitada no suma en el nivel se comprobaba de paso con la celebración. Ahora lo comprueba una prueba propia, en Postgres.
- **L19** · 2027-01-01 · **Marcar en la ficha (T8, PR 6 de L13).** Ruta: directa. Va en tres PR: marcar y ver el estado del día; los errores, la espera y volver otro día; y la celebración breve.
  - **Dónde:** `features/marks/`. El botón va tras el último paso, o tras los ingredientes si no hay pasos. Sin sesión lleva a iniciar sesión y vuelve. El sitio mide siempre lo mismo (8,5rem), menos con la letra desde el 150 %.
  - **Hasta saber si está marcada no sale nada,** para que el botón no cambie a la vista. Si no se puede saber, sale el botón y decide la API.
  - **Los errores de marcar van aquí y no en el PR 7:** sin ellos, el botón podría fallar sin decir nada. El 7 se queda con «Deshacer», «Quitar la marca de hoy» y sus errores.
  - **Borrar la cuenta** avisa de que también se borran las marcas.
- **L20** · 2027-01-01 · **Quitar la marca en la ficha (T8, PR 7 de L13).** Ruta: directa. Va en dos PR: «Deshacer», con la protección del doble toque, y «Quitar la marca de hoy».
  - **Se quita el día que respondió la API,** no el de hoy: cerca de medianoche pueden ser distintos.
  - **El doble toque** (`shared/ui/screen/use-press-guard.ts`) vale para todo botón que aparece tras una acción, también para «Marcar como cocinada» cuando vuelve: con dos toques en «Deshacer» se volvería a marcar. Servirá para el final de «Cocinar ahora».
  - **Si falla,** el aviso va debajo y el foco se queda donde estaba.
- **L21** · 2027-01-01 · **Marcar al terminar, con la celebración completa (T8, PR 8 de L13).** Ruta: directa. Va en siete PR: la parte compartida con la ficha, el cierre, el cierre con el móvil tumbado, la tarjeta compartida, la celebración, su foto y la ventana de error.
  - **La ficha y el cierre usan lo mismo** (`use-recipe-mark.ts`). Se pregunta si está marcada desde el primer paso, para que el cierre ya lo sepa al llegar.
  - **«Volver a la receta» baja junto a «Atrás»,** donde los pasos tienen «Terminar». Lo propuso el PO. Con dos toques en «Terminar» se saldría sin marcar, y por eso el segundo no cuenta (L20).
  - **Con el móvil tumbado o la letra al 200 %,** el PO pidió un estudio aparte, con cinco agentes de diseño y tres de accesibilidad. Rechazó dos veces los errores al 200 % y propuso uno flotante. Lo aprobó entero: «La apruebo».
  - **Lo que fija:** la cocotte, el título y los botones no se mueven cuando sale un aviso, que va debajo. Los límites de tamaño pasan de rem a píxeles, porque la letra del navegador los cambiaba.
  - **La ventana de error** sale con el móvil tumbado y la letra desde el 125 %. No lleva título, sus botones van en fila y no ocupa todo el alto: lo contrario que el diálogo de la aplicación. Hay que anotarlo en la guía de marca.
  - **Las pantallas de pie** las aprobó el PO el 01/01/2027, con la lámina a la vista.
  - **Sin decidir en el estudio:** qué pasa al girar el móvil con la ventana abierta. Se ha construido así: de pie, el error pasa a la página, y al tumbarlo vuelve la ventana.
  - **La foto de la celebración** tiene un enlace que caduca en una hora, y cocinar puede durar más. Si no carga, la receta se pide otra vez, una sola.
  - **Sin probar:** un móvil real y un lector de pantalla.
- **L22** · 2027-01-01 · **La cuenta de demostración se queda sin marcas al restaurarla (T14, PR 9 de L13).** Ruta: directa.
  - **Lo hace el script que ya restauraba esa cuenta** (`pnpm db:demo-accounts`), en la misma transacción que su fila. Compose lo ejecuta en cada arranque, y en la demo pública, el PO.
  - **Se borran de verdad,** también las quitadas: si solo se quitaran, seguirían gastando las 15 del día.
  - **Hasta que se ejecuta, las marcas siguen ahí.** La limpieza sola cada noche llega con la restauración nocturna de M6. Para la defensa conviene ejecutarlo justo antes, o usar otra cuenta.
  - **Riesgo:** ninguno de la lista. Borra datos, pero solo de una cuenta compartida que se restaura entera a propósito. La prueba, primero en rojo, comprueba en Postgres que las marcas de otra cuenta se quedan.
