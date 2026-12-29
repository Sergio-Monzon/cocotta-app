# M5 · Cocinar y celebrar

**Objetivo:** que una persona pueda seguir una receta paso a paso con sus temporizadores, marcarla como cocinada y verlo celebrado por la cocotte. **Rama:** una por tramo, desde `develop`. **Entrega:** `ask-on-risk`, con un PR por tramo contra `develop` y la versión `v0.6.0` al cerrar. **Pruebas:** primero en rojo, con los mismos comandos que M4.

## Specs

Provisionales. Salen del Plan del TFM de la bóveda (§ 2 y la fila M5, 3,5-4,5 semanas), de las historias ACC-4, COM-2, COM-3 y BRD-1, y de G2 § 0.3, § 4, § 6, § 7, § 9 y § 12. **Lo marcado como «pendiente» lo decide el PO antes de construirlo.**

- **S1 · Alcance** (Plan § 2). «"Cocinar ahora" paso a paso, con varios temporizadores (G2-N12), aviso visual y sonoro, _wake lock_ y el modo compacto al 200 %», marcar y quitar la marca, el contador, las insignias por nivel y la cocotte en web. Fuera: la voz (ACC-5), los comentarios (COM-4), la racha (GRW-1) y la mascota en móvil. Si aprieta el plazo, se quitan las insignias. «"Cocinar ahora" y la cocotte no se tocan».
- **S2 · Láminas antes que código.** G2 dibuja la aplicación completa, con racha, comentarios y voz, que el TFM no tiene. Hay que volver a dibujar el final de «Cocinar ahora» y las dos celebraciones sin ellos, con sus textos. **Pendiente.**
- **S3 · «Cocinar ahora»** (ACC-4). Un paso por pantalla. Al cambiar de paso, el lector de pantalla dice su número y su contenido. La pantalla no se apaga mientras está abierto. Hereda los ajustes de accesibilidad y, desde el 150 % de texto, usa el modo compacto (G2 § 12).
- **S4 · Los temporizadores** (PO-22.1). Uno por paso y varios a la vez. Avanzar no para ninguno. Los de otros pasos se apilan en el pie, dos como mucho, y la lista enseña los demás. Suena uno cada vez, hasta «Parar aviso», y se puede alargar antes y después de que termine. Sus minutos **se leen del texto del paso y se enseñan a quien escribe** (L4 y [ADR-0020](../../docs/adr/0020-temporizadores.md)): la receta no guarda ningún dato nuevo. El temporizador sale preparado y nunca arranca solo.
- **S5 · El límite de la web.** Un navegador no puede asegurar que suene un temporizador con la pantalla bloqueada o en otra aplicación. La hora de fin se guarda, así que al volver el tiempo es correcto y se avisa de lo que terminó. La interfaz no promete más que eso.
- **S6 · Marcar como cocinada** (COM-3, PO-22.1). Hace falta sesión. Una marca por receta y día, con el día de la zona horaria de la cuenta, y 15 al día como máximo. La API decide, y rechaza lo demás.
- **S7 · Quitar la marca** (PO-23.A). Sin plazo mientras sea el mismo día, y 30 minutos más tras la medianoche. La marca se retira y no se borra: sigue contando para el tope de 15, y para nada más.
- **S8 · La celebración** (PO-8, PO-18 y PO-23.B). La API responde si es completa o breve, en este orden: volver a marcar ese día una receta cuya marca se quitó, breve; alcanzar un nivel, completa; «Cocino a diario», completa solo en la primera marca de la semana; y los demás, completa en la primera de la semana y en cada receta nueva. La semana va de lunes a domingo.
- **S9 · Contador e insignias** (COM-2 y COM-3). «{n} personas la han cocinado» cuenta personas distintas, sin su autor. Las aportaciones son las recetas cocinadas, cada una una vez, y las propias que son públicas ahora (L8). Niveles con 5, 25 y 100. La marca de una cuenta nueva suma en el momento: la espera de 48 horas de COM-3 **se quita ahora y se vuelve a poner al final del todo** (L6, T12).
- **S10 · La cocotte** (BRD-1). Las poses y el movimiento de la prueba de concepto, sin JavaScript de animación. Es decorativa, termina siempre en su pose fija y, con «reducir movimiento», solo se ve la pose. No sale en un paso con un alérgeno, ni donde falte sitio, ni en las pantallas serias. Trae también el saludo 17c, que M2 dejó para aquí.
- **S11 · Seguridad y datos.** Las marcas de una persona son suyas: nadie ve qué ha cocinado otra. Una receta privada solo la marca su dueño. Cada endpoint va en la matriz, con su prueba con otra cuenta. Al borrar una cuenta se borran sus marcas, y el contador de cada receta conserva el número sin nadie detrás. Una receta borrada o privada deja de sumar en el nivel de su autor, la privada hasta que se publica otra vez, y quien la cocinó conserva lo suyo (L8 y [ADR-0021](../../docs/adr/0021-marcas-de-cocinada.md)). Lleva `judgment-day`, una ronda, en la regla de las marcas.
- **S12 · Legal.** P-42 y P-45 a P-50 siguen abiertos, y nadie real entra en la demo.

## Tasks

El orden es provisional hasta que el PO responda.

- [x] T1 — Las decisiones del PO y los ADR: los temporizadores (L4, ADR-0020) y las marcas (L8, ADR-0021), aceptados los dos (S4, S6 a S9 y S11; L9 y L10). Ruta: directa.
- [ ] T2 — Los bocetos y los textos, con diseño, accesibilidad y la aprobación del PO (S2, S3 y S10). Ruta: directa.
- [x] T3 — El dominio de las marcas: el día, el tope, la celebración y los niveles (S6 a S9). Ruta: directa. Riesgo alto: es la regla que lleva `judgment-day`. Commit `feat(domain)` de las marcas, en `feat/m5-marks-rules` (L7).
- [x] T4 — Marcar y quitar en la API, con su migración (S6 a S9 y S11). Ruta: directa. Riesgo alto: datos guardados, permisos y dos peticiones a la vez. Commits `feat(api)` de las marcas, en `feat/m5-marks-tables`, `feat/m5-marks-decide`, `feat/m5-marks-add` y `feat/m5-marks-withdraw` (L8 y L10).
- [x] T5 — El dominio de los temporizadores: leer el tiempo del paso y llevar la cuenta de cada uno (S4 y S5). Ruta: directa. Commits: `feat(domain)` del lector, en dos partes, y de la cuenta, en `feat/m5-timers-reader`, `feat/m5-timers-reader-ranges` y `feat/m5-timers-count` (L5). Los fallos con recetas reales, en `fix(domain)`, `feat/m5-timers-people-texts` (L11).
- [ ] T6 — Los tiempos en el formulario y en la ficha, y «Cocinar ahora» en la web (S3 a S5). Ruta: directa.
- [ ] T7 — La cocotte: las poses, el movimiento y sus pruebas (S10). Ruta: directa.
- [ ] T8 — Marcar, celebrar y quitar la marca en la web (S6 a S8). Ruta: directa.
- [ ] T9 — El contador y las insignias, en la API y en la web (S9). Ruta: directa.
- [ ] T10 — El saludo 17c (S10). Ruta: directa.
- [ ] T11 — El cierre: `judgment-day` de las marcas, medidas y la versión `v0.6.0`. Ruta: directa.
- [ ] T12 — **Volver a poner la espera de 48 horas** en el contador público (S9), al final del todo y antes de abrir Cocotta al público. La marca se guarda igual desde el primer momento, y solo tarda en contar. Pendiente también en la bóveda (P-53). Ruta: directa.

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
  - **Abierto, del PO:** hoy el autor no puede quitar un temporizador mal leído sin cambiar la frase. Hay que decidirlo antes de T6.
