# M4 · Comunidad

**Objetivo:** que una persona pueda publicar sus recetas con su alias y encontrar, filtrar y guardar las de otras. **Rama:** una por tramo, desde `develop`. **Entrega:** `ask-on-risk`, con un PR por tramo contra `develop` y la versión `v0.5.0` al cerrar. **Pruebas:** primero en rojo, con los mismos comandos que M3.

## Specs

Provisionales. Salen del Plan del TFM de la bóveda (§ 2 y la fila M4, 3,5-5 semanas) y de sus historias. **Lo marcado como «pendiente» lo decide el PO antes de construirlo.**

- **S1 · Alcance** (Plan § 2). «Publicar con alias, perfil público, explorar, búsqueda con filtros e índices, colecciones y la tarjeta sin foto». Sin publicación anónima, moderación, denuncias ni seguir a personas o colecciones. Si aprieta el plazo, se quitan primero las colecciones públicas y después la tarjeta sin foto.
- **S2 · Láminas antes que código.** G2 ya tiene publicar (22g), el mosaico (20a y 24a), el perfil público (21a), una colección ajena (21c), la ficha sin foto (21e), la tarjeta sin foto (R-6) y la barra de pestañas. Faltan buscar, los filtros, los estados vacíos, crear y gestionar colecciones y volver una receta a privada.
- **S3 · Publicar** (UXP-2). Exige los pasos, la dificultad y confirmar los alérgenos. Quién puede leer lo público: **pendiente**. Qué es confirmar: **pendiente**.
- **S4 · Explorar y buscar** (MKT-1 y MKT-2). Las más recientes primero, por páginas. Filtros de texto, tiempo, dificultad y «Excluir {alérgeno}», todos a la vez.
- **S5 · El filtro de alérgenos** (ADR-0015, ya decidido). No enseña recetas con ingredientes fuera de la lista. No esconde las que solo dependen de la marca. Dice «Excluir gluten», nunca «Sin gluten», y avisa de que Cocotta no lo verifica: no declarar no es ausencia. Lleva `judgment-day`, una ronda.
- **S6 · El perfil público** (COM-1). Las recetas publicadas de un alias. El avatar: **pendiente**.
- **S7 · Las colecciones** (UXP-4 y UXP-5). Privadas y públicas. Guardan la referencia, no una copia: borrar una no borra recetas, y una receta que vuelve a privada sale como no disponible.
- **S8 · Borrar la cuenta** (D-DELETE). Sus recetas públicas quedan como «Usuario eliminado», sin foto. Hoy la tabla las borra con la cuenta, así que hay que migrarla.
- **S9 · Seguridad.** Consultas propias para lo público, que nunca devuelvan una receta privada. Cada endpoint, en la matriz y con su prueba con otra cuenta. `security-review` en permisos y fotos, y al cerrar M4.
- **S10 · Legal.** P-42 y P-45 a P-50 siguen abiertos, y nadie real entra en la demo.

## Tasks

- [ ] T1 — Las decisiones del PO y el ADR de lo público (S3, S5, S6 y S8). Ruta: directa.
- [ ] T2 — Las láminas y los textos que faltan, con la aprobación del PO (S2). Ruta: directa.
- [ ] Las demás salen de T1 y T2.

## Log

- **L1** · 2026-12-23 · El PO, tras publicar y probar `v0.4.1`: «Lo he probado y es mas natural. Podemos continuar».
- **L2** · 2026-12-23 · **Mapeo de solo lectura** (Opus 5.6) del plan, las historias, G2, los ADR y el código, con una comprobación del padre sobre el alcance, el filtro, D-DELETE y D-READMEOPEN. Siete decisiones, por orden de bloqueo: quién lee lo público; qué puede publicar la cuenta del README; qué es confirmar los alérgenos; las láminas y el avatar; el texto alternativo al publicar; las colecciones públicas y la tarjeta sin foto, solo si aprieta el plazo; y la portada según el onboarding, que M2 dejó para M4 sin diseño.
