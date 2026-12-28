# M5 · Cocinar y celebrar

**Objetivo:** que una persona pueda seguir una receta paso a paso con sus temporizadores, marcarla como cocinada y verlo celebrado por la cocotte. **Rama:** una por tramo, desde `develop`. **Entrega:** `ask-on-risk`, con un PR por tramo contra `develop` y la versión `v0.6.0` al cerrar. **Pruebas:** primero en rojo, con los mismos comandos que M4.

## Specs

Provisionales. Salen del Plan del TFM de la bóveda (§ 2 y la fila M5, 3,5-4,5 semanas), de las historias ACC-4, COM-2, COM-3 y BRD-1, y de G2 § 0.3, § 4, § 6, § 7, § 9 y § 12. **Lo marcado como «pendiente» lo decide el PO antes de construirlo.**

- **S1 · Alcance** (Plan § 2). «"Cocinar ahora" paso a paso, con varios temporizadores (G2-N12), aviso visual y sonoro, _wake lock_ y el modo compacto al 200 %», marcar y quitar la marca, el contador, las insignias por nivel y la cocotte en web. Fuera: la voz (ACC-5), los comentarios (COM-4), la racha (GRW-1) y la mascota en móvil. Si aprieta el plazo, se quitan las insignias. «"Cocinar ahora" y la cocotte no se tocan».
- **S2 · Láminas antes que código.** G2 dibuja la aplicación completa, con racha, comentarios y voz, que el TFM no tiene. Hay que volver a dibujar el final de «Cocinar ahora» y las dos celebraciones sin ellos, con sus textos. **Pendiente.**
- **S3 · «Cocinar ahora»** (ACC-4). Un paso por pantalla. Al cambiar de paso, el lector de pantalla dice su número y su contenido. La pantalla no se apaga mientras está abierto. Hereda los ajustes de accesibilidad y, desde el 150 % de texto, usa el modo compacto (G2 § 12).
- **S4 · Los temporizadores** (PO-22.1). Uno por paso y varios a la vez. Avanzar no para ninguno. Los de otros pasos se apilan en el pie, dos como mucho, y la lista enseña los demás. Suena uno cada vez, hasta «Parar aviso», y se puede alargar antes y después de que termine. **Pendiente: de dónde salen sus minutos.** La receta guarda los pasos como texto, sin ningún tiempo.
- **S5 · El límite de la web.** Un navegador no puede asegurar que suene un temporizador con la pantalla bloqueada o en otra aplicación. La hora de fin se guarda, así que al volver el tiempo es correcto y se avisa de lo que terminó. La interfaz no promete más que eso.
- **S6 · Marcar como cocinada** (COM-3, PO-22.1). Hace falta sesión. Una marca por receta y día, con el día de la zona horaria de la cuenta, y 15 al día como máximo. La API decide, y rechaza lo demás.
- **S7 · Quitar la marca** (PO-23.A). Sin plazo mientras sea el mismo día, y 30 minutos más tras la medianoche. La marca se retira y no se borra: sigue contando para el tope de 15, y para nada más.
- **S8 · La celebración** (PO-8, PO-18 y PO-23.B). La API responde si es completa o breve, en este orden: volver a marcar ese día una receta cuya marca se quitó, breve; alcanzar un nivel, completa; «Cocino a diario», completa solo en la primera marca de la semana; y los demás, completa en la primera de la semana y en cada receta nueva. La semana va de lunes a domingo.
- **S9 · Contador e insignias** (COM-2 y COM-3). «{n} personas la han cocinado» cuenta personas distintas, sin su autor. Las aportaciones son las recetas cocinadas por primera vez y las publicadas. Niveles con 5, 25 y 100. **Pendiente:** si se mantiene la espera de 48 horas de las cuentas nuevas.
- **S10 · La cocotte** (BRD-1). Las poses y el movimiento de la prueba de concepto, sin JavaScript de animación. Es decorativa, termina siempre en su pose fija y, con «reducir movimiento», solo se ve la pose. No sale en un paso con un alérgeno, ni donde falte sitio, ni en las pantallas serias. Trae también el saludo 17c, que M2 dejó para aquí.
- **S11 · Seguridad y datos.** Las marcas de una persona son suyas: nadie ve qué ha cocinado otra. Una receta privada solo la marca su dueño. Cada endpoint va en la matriz, con su prueba con otra cuenta. Falta decidir en el ADR qué pasa con las marcas al borrar la cuenta, al borrar la receta y al volverla privada. Lleva `judgment-day`, una ronda, en la regla de las marcas.
- **S12 · Legal.** P-42 y P-45 a P-50 siguen abiertos, y nadie real entra en la demo.

## Tasks

El orden es provisional hasta que el PO responda.

- [ ] T1 — Las decisiones del PO y los ADR: los temporizadores y las marcas (S4, S6 a S9 y S11). Ruta: directa.
- [ ] T2 — Los bocetos y los textos, con diseño, accesibilidad y la aprobación del PO (S2, S3 y S10). Ruta: directa.
- [ ] T3 — El dominio de las marcas: el día, el tope, la celebración y los niveles (S6 a S9). Ruta: directa. Riesgo alto: es la regla que lleva `judgment-day`.
- [ ] T4 — Marcar y quitar en la API, con su migración (S6 a S9 y S11). Ruta: directa. Riesgo alto: datos guardados, permisos y dos peticiones a la vez.
- [ ] T5 — El dominio de los temporizadores (S4 y S5). Ruta: directa.
- [ ] T6 — «Cocinar ahora» en la web (S3 a S5). Ruta: directa.
- [ ] T7 — La cocotte: las poses, el movimiento y sus pruebas (S10). Ruta: directa.
- [ ] T8 — Marcar, celebrar y quitar la marca en la web (S6 a S8). Ruta: directa.
- [ ] T9 — El contador y las insignias, en la API y en la web (S9). Ruta: directa.
- [ ] T10 — El saludo 17c (S10). Ruta: directa.
- [ ] T11 — El cierre: `judgment-day` de las marcas, medidas y la versión `v0.6.0`. Ruta: directa.

## Log

- **L1** · 2026-12-28 · **Petición del PO:** «Sí, sube la bóveda y empieza con M5».
- **L2** · 2026-12-28 · **Lo que falta entre lo dibujado y lo construido,** al leer G2, las historias y el código:
  - **Los minutos de un temporizador no existen.** G2 dibuja «Horno · paso 6» con su aviso («saca la tarta del horno»), y `recipes.steps` es una lista de textos. El formulario tampoco los pide.
  - **La racha y los comentarios quedan fuera del TFM,** pero están en casi todos los textos de la celebración, y «Comentar la receta» es su botón principal.
  - **La voz queda fuera,** y ocupa una fila en cada paso de las láminas.
  - **La espera de 48 horas** del contador frena granjas de cuentas. En la demo se entra con invitación, y quien la pruebe no vería subir el número.
- **L3** · 2026-12-28 · **Un estudio aparte para los minutos de los temporizadores** (S4), a petición del PO: «me gustaría que desplegaras 5 agentes de diseño y 3 de accesibilidad con distintos puntos de vista que evalúen qué opción sería la más viable y cómo montarla también, en cuanto a cómo puede afectar mínimamente al usuario, pero maximizar el resultado a la persona a la que va a hacer la receta». Compara leerlos del texto del paso y pedirlos en el formulario. «Son recetas de prueba que luego se pueden eliminar y […] lo que importa son las nuevas recetas». Va en otra conversación, y su resultado llega aquí solo cuando el PO lo apruebe allí. Hasta entonces, T5 y T6 esperan.
