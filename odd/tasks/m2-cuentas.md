# M2 · Cuentas

**Objetivo:** que la demo tenga cuentas de verdad:

- iniciar sesión con correo y contraseña;
- darse de alta con una invitación;
- el alias con sus reglas;
- la zona horaria de la cuenta;
- el onboarding de una pregunta;
- borrar la cuenta;
- ACC-1 sincronizado con la cuenta;
- un _guard_ global que niega por defecto, con su matriz de autorización.

**Problema:** M1 dejó la marca y la accesibilidad, pero nadie puede entrar. La API no tiene _guard_, ni tablas, ni proveedor de identidad. Solo acepta `GET` y `HEAD`, y el servicio desplegado no tiene `DATABASE_URL`. G2 solo dibuja el onboarding de las pantallas de cuenta.

**Por qué:** es el tercer hito del Plan del TFM (`01-Producto/Plan_TFM.md` de la bóveda, fila M2, 2,5-3,5 semanas). El PO lo arranca el 25/11/2026, al cerrar M1 con `v0.2.0`. Después de M2 hay un punto de control: si el desvío pasa del 30 %, se recorta el alcance.

## Alcance autorizado

Plan del TFM, filas «Cuentas» (línea 69), «Autorización» (línea 107) y M2 (línea 187), con las decisiones del PO del 25/11/2026 (tabla «Decisiones»):

- **Identidad** (ADR-0003): Google Identity Platform detrás del puerto `IdentityProvider`. El alta va por el backend con el Admin SDK, el inicio de sesión va con el SDK web, y el backend verifica el token. En local y en la CI, el emulador de Firebase Auth.
- **Registro cerrado con invitación** (D-REGISTRO, D-INVITE): un código válido permite darse de alta con cualquier correo, e Identity Platform envía su propio correo de verificación. Las cuentas de demo y la del README las crea un script.
- **Lo mínimo de AUTH-2 y AUTH-3 para personas reales** (D-AUTHEXTRA): iniciar sesión, cerrar sesión en este dispositivo, restablecer la contraseña con el correo de Identity Platform y borrar la cuenta.
- **El alias** (D-ALIASUTS39, D-ALIASLEN, D-ALIASCHANGE, D-ALIASFREQ): se elige al darse de alta y se cambia en Ajustes una vez cada 30 días.
- **La zona horaria** (D-TZ): se detecta al darse de alta y se puede cambiar en Ajustes.
- **El onboarding** (D-ONBOARDING): 17a, 17b y s2 de G2 § 4.
- **Borrar la cuenta** (D-DELETE), con la regla de las recetas y las fotos, que se aplica cuando existan.
- **ACC-1 sincronizado con la cuenta** (D-ACCSYNC, T1-18) y el evento `storage` entre pestañas.
- **Rutas en la web** (D-ROUTER): una librería de rutas, con su ADR, sin barra de pestañas.
- **El _guard_ global:** niega por defecto, con `@Public()`, y una prueba recorre `openapi.json` y falla si un endpoint no está en la matriz. Cada endpoint tiene su prueba de integración, también con otra cuenta.
- **La skill `new-endpoint`,** después de 2 endpoints reales.
- **El despliegue con Identity Platform** (D-DEPLOY) y la versión `v0.3.0`.
- **Los avisos del grupo M2** de «Avisos abiertos al cerrar M1» (`odd/tasks/m1-marca-accesibilidad.md`), cada uno en su tarea.

**Fuera de alcance** (D-AUTHEXTRA):

- cambiar el correo;
- cerrar sesión en todos los dispositivos;
- las páginas de acceso (art. 15) y de exportación (art. 20). Esos derechos se atienden por correo, como dirá el aviso del art. 13.

**También fuera de alcance:**

- el saludo 17c, que espera a las poses de M5;
- la portada que cambia según la respuesta del onboarding, en M4;
- la barra de pestañas, en M3 o M4;
- la fecha de nacimiento y la regla de menores de 14 de AUTH-1, salvo que Legal las pida para el alta con invitación (ver «Restricciones»).

## Restricciones

- **Seguridad:**
  - **El emulador:** la API se niega a arrancar en producción si `FIREBASE_AUTH_EMULATOR_HOST` está definida, porque con ella el Admin SDK puede dejar de comprobar las firmas. El despliegue también lo comprueba.
  - **La contraseña:** el backend nunca la guarda ni la registra; solo la pasa en el alta (ADR-0003 y D-SIGNUPPASS). T5 demuestra que el adaptador no la devuelve, ni la lanza, ni la escribe, y T7, que no llega a los registros ni a Sentry por HTTP (ADR-0011).
  - **El _guard_:** solo acepta tokens cuya cuenta existe en nuestra base de datos.
  - **Revisiones:** `security-review` en los PR de inicio de sesión y de permisos, y al cerrar M2; `judgment-day` (una ronda) sobre el _guard_ (`CLAUDE.md`).
- **Legal:** con la invitación entran personas reales. Antes de invitar a la primera, Legal tiene que revisar:
  - el aviso del art. 13;
  - la regla de edad;
  - Google como encargado del tratamiento (art. 28);
  - la sesión guardada en el dispositivo, que el SDK pone en IndexedDB;
  - las claves de los alias retirados.

  Se anota en `08-Pendientes.md` de la bóveda. Hasta entonces solo se usan las cuentas de demo, con correos ficticios.

- **Textos:** solo del catálogo de G2. Las pantallas nuevas entran antes en G2, y el PO aprueba sus textos antes de construirlas, como en ACC-1.
- **Valores:** solo de G1, de G2 o de una decisión del PO. Ninguno inventado.
- **Cuentas y secretos:** los crea el PO. Claude nunca escribe credenciales.

## Tareas

Rutas según «Mandatory Delegation Triggers»: delegada con 2 o más archivos no triviales o con 4 o más archivos que leer. **SEG** marca las tareas sensibles para la seguridad. Cada tarea anota sus días de calendario (D-MEASURE).

- [x] T1 — Lo pendiente de M0 antes de los endpoints: el `afterEach` que cierra una app que no existe (`apps/api/test/health/health.http.test.ts`) y la guarda contra un `COMMIT` dentro de un _seed_. Además, una medida de partida de Lighthouse y de `End-to-end`. Ruta: delegada. Hecha el 25/11/2026; la línea de ADR-0004 que quedaba se corrigió el mismo día, con la autorización del PO (progreso de ese día).
- [x] T2 — Diseño y decisiones escritas. Solo documentación, en la bóveda y en `docs/adr/`. Ruta: delegada. Hecha el 25/11/2026, en borrador para el PO (progreso de ese día).
  - las láminas de G2 y sus textos, que aprueba el PO:
    - iniciar sesión;
    - darse de alta con invitación (código, correo, contraseña y alias);
    - verificar el correo;
    - restablecer la contraseña;
    - Perfil › Ajustes: el alias con su regla de 30 días, la zona horaria, la entrada de accesibilidad, cerrar sesión y borrar la cuenta;
    - borrar la cuenta en dos pasos;
    - la sesión caducada;
  - los ADR:
    - identidad y sesiones: el SDK web cargado solo cuando hace falta, el token en `Authorization`, la revocación, el emulador y el desvío de AUTH-2 (D-BRUTE);
    - la librería de rutas;
    - el alias con UTS #39 y su licencia;
    - la enmienda de ADR-0002 para CORS;
  - las notas para Legal.
- [x] T3 — La base de datos en la API. Ruta: delegada. Hecha el 25/11/2026 (progreso de ese día).
  - el módulo con el ciclo de vida del _pool_ y `destroy()`;
  - `DATABASE_URL` leída con una función pura y probada, también en Compose;
  - una prueba de que existe `enableShutdownHooks()`;
  - las migraciones de las cuentas (uid, alias, clave del alias única, zona horaria, respuesta del onboarding, preferencias de ACC-1, fecha del último cambio de alias), de las claves de los alias, activas y retiradas, en una sola tabla (ADR-0013), y de las invitaciones, con el contador de altas fallidas por un correo que ya tiene cuenta (D-CODEATTEMPTS, ADR-0011);
  - el tipo `Database`.
- [x] T4 — El dominio. Ruta: delegada. **SEG** Hecha el 26/11/2026, con las respuestas del PO del 26/11/2026 (progreso de ese día).
  - el alias: el esqueleto UTS #39, los reservados, el mínimo de 3 y los puntos;
  - la zona horaria IANA;
  - el código de invitación: un solo uso y caducidad;
  - la política de contraseña, de 15 caracteres como mínimo (D-PASSWORD15) y sin las palabras del contexto (D-PASSWORDWORDS);
  - con fast-check y al 100 %.
- [x] T5 — `IdentityProvider` y su adaptador de Firebase: verificar el token, crear, borrar, revocar y el correo de verificación. Incluye el emulador en Testcontainers y en Compose, y la negativa a arrancar con la variable del emulador en producción. Ruta: delegada, porque es sensible para la seguridad, escribe más de 2 archivos no triviales y lee más de 4. **SEG** Hecha el 29/11/2026 (progreso de ese día).
- [x] T6 — El _guard_ global. Ruta: delegada, porque es sensible para la seguridad, escribe más de 2 archivos no triviales y lee más de 4. **SEG** Hecha el 30/11/2026 (progreso de ese día), salvo la revisión nativa, que queda para el orquestador.
  - `@Public()`, también en `/health`;
  - la cuenta actual, que tiene que existir;
  - la puerta del correo sin verificar (D-PASSWORD);
  - la prueba de la matriz sobre `openapi.json`;
  - CORS, con la enmienda de ADR-0002;
  - `judgment-day`, hecho el 30/11/2026: una ronda, aprobada, con dos avisos que el PO pidió corregir y que corrige `387a121` (progreso de ese día).
- [x] T7 — Los primeros endpoints, en dos tramos, como los parte el orquestador el 1/12/2026. Ruta: delegada. **SEG** Hecha el 2/12/2026, con la revisión nativa del tramo 7 el mismo día (progreso de ese día).
  - [x] tramo 6: el alta con invitación, `POST /accounts`, con el contador de D-CODEATTEMPTS fuera de la transacción deshecha (ADR-0011), y la prueba de extremo a extremo de D-SIGNUPPASS: por HTTP, la contraseña no llega a los registros de la API ni al Sentry falso, tampoco cuando el alta falla. T5 ya lo prueba en el adaptador. Hecho el 1/12/2026 (progreso de ese día), salvo la revisión nativa, que queda para el orquestador;
  - [x] tramo 7, hecho el 2/12/2026 (progreso de ese día):
    - `GET /me`;
    - `PATCH /me`: la zona horaria y la respuesta del onboarding;
    - `PATCH /me/alias`: el cambio de alias con su regla de 30 días, en su propia ruta, con `@RequireFreshSession()` (D-FRESHSESSION);
    - el plazo de 10 s para verificar el token (D-VERIFYDEADLINE);
  - todos con contratos, OpenAPI, cliente y pruebas de integración con otra cuenta y de concurrencia.
- [x] T8 — La skill `new-endpoint`, a partir de T7. Ruta: delegada, porque lee más de 4 archivos. Hecha el 2/12/2026 (progreso de ese día), salvo la revisión nativa, que queda para el orquestador.
- [x] T9 — Las cuentas de partida. Ruta: delegada. **SEG** Hecha el 3/12/2026, con las respuestas del PO del 2/12/2026 y del 3/12/2026 (progreso de esos días).
  - el script de las cuentas de demo, con el Admin SDK y sus filas, en Europe/Madrid;
  - la cuenta del README, sin privilegios, que no se puede borrar y cuyo alias no cambia (D-READMEALIAS);
  - el script con el que el PO crea invitaciones;
  - la entrada de _gitleaks_ para la contraseña del README: no hace falta, porque _gitleaks_ no la marca (D-READMECREDS).
- [x] T10 — La sesión en la web. Ruta: delegada, porque escribe más de 2 archivos no triviales y lee más de 4. **SEG** En tres tramos, como lo parte el orquestador el 3/12/2026, con las respuestas del PO de ese día. Hecha el 6/12/2026, con la revisión nativa de T10.9 y `security-review` del tramo 12 el mismo día (progreso de ese día):
  - [x] tramo 10, las rutas y los formularios, sin sesión. Fusionado con el PR #54 el 3/12/2026:
    - [x] T10.1 — las rutas con wouter (D-ROUTER, ADR-0012, D-ROUTES): «Cocotta» como enlace a la portada (D-HEADERLINK), las páginas cargadas aparte, el foco y el desplazamiento al `h1`, los enlaces de `shared/ui` que navegan sin recargar la página y una dirección desconocida que lleva a la portada. Hecha el 3/12/2026 (progreso de ese día); las páginas cargadas aparte llegan con la primera de ellas, en T10.6;
    - [x] T10.2 — el token `form.max-width` de G1 (G2-T14, D-FORMLAYOUT) y la maqueta de las páginas de formulario, como la plantilla `FormPage` de `shared/ui/templates` (D-FORMPAGE). Hecha el 3/12/2026 (progreso de ese día), salvo `pnpm test:e2e`, pendiente porque Docker no arrancó;
    - [x] T10.3 — el campo de texto con su tipo, correo o contraseña, y su `autocomplete` (punto abierto de G2 § 15), y el botón para mostrar la contraseña (D-PASSWORDEYE), con su anatomía en G2 § 0.2, con `new-component`. Hecha el 3/12/2026 (progreso de ese día);
  - [x] tramo 11, la sesión, con `security-review`. Sus tareas, de T10.4 a T10.7, hechas el 4/12/2026. Fusionado con el PR #55 el 4/12/2026:
    - [x] T10.4 — el SDK de Firebase cargado solo cuando hace falta, desde un solo módulo, con su regla de ESLint, la configuración pública y el emulador en Compose (ADR-0011). Hecha el 3/12/2026 (progreso de ese día), salvo `pnpm test:e2e`, pendiente porque Docker no arranca, y con el aviso alto de `@grpc/grpc-js` por decidir antes del PR («Avisos abiertos»);
    - [x] T10.5 — el cliente con el token, la lectura de `code` del cuerpo `ApiError`, la señal de un 401 para c15 y el hueco de la cabecera de c16; además, cuenta las preguntas previas de CORS por pantalla, y T14 decide `Access-Control-Max-Age` con el tiempo de ida y vuelta real (ADR-0002). Hecha el 3/12/2026 (progreso de ese día), salvo `pnpm test:e2e`, pendiente porque Docker no arranca; las preguntas previas por pantalla las cuenta la e2e de T10.6, que tiene las pantallas con sesión;
    - [x] T10.6 — las pantallas de la sesión, en dos unidades, como las parte el orquestador el 3/12/2026, y una tercera con las correcciones de sus revisiones. Hecha el 4/12/2026, salvo `pnpm test:e2e`:
      - [x] T10.6a — c1, con c2 y c3, las rutas protegidas, la elección tras `GET /me`, el título de la pestaña (`app.titulo_pestana`) y las pantallas cargadas aparte, con la e2e de la cuenta del README, que cuenta además las preguntas previas de CORS. Hecha el 3/12/2026 (progreso de ese día), salvo `pnpm test:e2e`, escrita y pendiente porque Docker no arranca;
      - [x] T10.6b — c7, c15, cerrar sesión, también desde el Ajustes mínimo (D-SETTINGSMIN), y el enlace de icono «Perfil», con sus e2e. Hecha el 4/12/2026 (progreso de ese día), salvo `pnpm test:e2e`, escrita y pendiente porque Docker no arranca;
      - [x] T10.6c — las correcciones de las revisiones de T10.6a y T10.6b: la puerta del correo sin verificar en todas las rutas, también la portada (D-PASSWORD), los dos estados de c7 (D-C7TEXTS), una llamada cada vez en c7 con «Cerrar sesión» como última palabra, el reintento de cerrar sesión y los arreglos de las e2e. Hecha el 4/12/2026 (progreso de ese día), salvo `pnpm test:e2e`, escrita y pendiente porque Docker no arranca;
    - [x] T10.7 — la CSP y las cabeceras de seguridad, con su ADR (D-CSP, ADR-0014). Hecha el 4/12/2026 (progreso de ese día), salvo `pnpm test:e2e`, escrita y pendiente porque Docker no arranca;
  - [x] tramo 12, los enlaces del correo. Sus tareas, T10.8 y T10.9, hechas el 6/12/2026, con `pnpm test:e2e` en verde, y la revisión nativa de T10.9 y `security-review` el mismo día. Fusionado con el PR #56 (`edc58ad`) el 6/12/2026:
    - [x] T10.8 — c8 y c9 para restablecer la contraseña, con `@cocotta/domain` en la web. Hecha el 6/12/2026 (progreso de ese día), con su revisión nativa y `pnpm test:e2e` en verde el mismo día;
    - [x] T10.9 — c9 para verificar el correo, y su estado de error. Hecha el 6/12/2026 (progreso de ese día), con su revisión nativa el mismo día;
  - vigilar Lighthouse: el tamaño del _bundle_ de entrada en cada commit, porque Lighthouse solo se mide después de desplegar `main` (ADR-0007), que espera a T14.
- [x] T11 — El alta y el onboarding en la web: el formulario de la invitación con el alias y sus errores, la zona horaria detectada, y 17a, 17b y s2, que se vuelven a preguntar si quedan sin responder. Ruta: delegada. En un tramo, el 13, con una rama, `feat/m2-web-signup`, y un PR, como lo parte el orquestador el 6/12/2026, con las respuestas del PO de ese día:
  - [x] tramo 13, el alta y el onboarding:
    - [x] T11.1 — los tipos `code` y `alias` del campo de texto (`TextField`), con `new-component`: el alias en minúsculas con una prop nueva del campo (D-ALIASLOWER), `maxLength` 24, con el límite que dice su ayuda y sin contador, como G2 § 0.2 define los límites (D-FIELDLIMIT), sin corrector ni mayúsculas automáticas; y `maxLength` 4.096 en la contraseña nueva, sin texto (D-PASSWORDCAP). Ruta: delegada. Hecha el 6/12/2026 (progreso de ese día), con todas sus comprobaciones en verde;
    - [x] T11.2 — c4 en `/sign-up` (D-SIGNUPROUTE, ADR-0012): la pantalla, sus estados, las claves `alta.*`, `cuenta.campo.alias*`, `alias.error.*`, `onboarding.entradilla`, `comun.sin_conexion` y `comun.error_servidor` que falten en el catálogo de la web, tomadas de la bóveda; la nota de la zona horaria detectada (D-TZ); los dos huecos Legales solo reservados (D-LEGALSLOT); la excepción de la puerta que retiene la ruta mientras termina el alta, como c1. Ruta: delegada. Hecha el 6/12/2026 (progreso de ese día), con todas sus comprobaciones en verde;
    - [x] T11.3 — el envío de c4: la lectura de `code` de cada respuesta, los dos errores de `IDENTITY_EMAIL_EXISTS_INVITATION_SPENT`, `SIGNUP_BUSY` con su texto nuevo (D-SIGNUPBUSYTEXT), el inicio de sesión con lo escrito tras el 201 y el primer correo de verificación con `sendEmailVerification`; la e2e del alta. Ruta: delegada. Hecha el 7/12/2026 (progreso de ese día), con D-SIGNUPAFTER201 y todas sus comprobaciones en verde;
    - [x] T11.4 — 17a en `/onboarding` (D-ONBOARDINGROUTE): una sola pregunta, con 17b como su estado con una opción elegida y s2 como la misma pantalla a 320 pt y al 200 %; guarda con `PATCH /me`; se llega desde c7, desde «Continuar» de c9 y al iniciar sesión si `onboardingAnswer` es `null`; «Continuar» lleva a la portada hasta que M5 traiga 17c (D-ONBOARDINGNEXT); la e2e, también la de volver a preguntar. Ruta: delegada. Hecha el 7/12/2026 (progreso de ese día), con todas sus comprobaciones en verde.
- [x] T12 — Perfil › Ajustes y ACC-1 con la cuenta: el alias, la respuesta del onboarding con las opciones de 17a (D-ONBOARDINGAJUSTES), la zona horaria del dispositivo (D-TZPICK), la entrada de accesibilidad y cerrar sesión. La sincronización sigue D-ACCSYNC, más el evento `storage`. Pendiente de decidir: si Ajustes esconde «Cambiar el alias» en la cuenta del README, que hoy responde 403 `ACCOUNT_PROTECTED` (D-READMEALIAS, progreso del 3/12/2026). Ruta: delegada.
  - [x] tramo 14, Ajustes y ACC-1 con la cuenta (plan del 7/12/2026). Ruta de cada unidad: delegada, una detrás de otra, por el respaldo de contexto de la sesión; ninguna corre en paralelo, porque las de la web comparten `settings-view.tsx`, `app.tsx` y el catálogo:
    - [x] T12.1 — ACC-1 en la cuenta, en la API (D-ACCSYNCAPI): `GET /me` devuelve `accessibility` (tema, contraste, movimiento y tamaño del texto, o `null` mientras la cuenta no tenga), y `PATCH /me` lo acepta entero, en la columna `accounts.accessibility_preferences`, que ya existe. El contrato, los casos de uso, las pruebas en tres capas, el OpenAPI, el cliente y ADR-0011. Modelo: Opus;
    - [x] T12.2 — ACC-1 con la cuenta en la web (D-ACCSYNC, D-ACCSYNCFAIL): al iniciar sesión, la cuenta sin `accessibility` adopta lo del dispositivo y, si lo tiene, manda la cuenta; con sesión, cada cambio aplicado se envía con `PATCH /me`; si falla, el dispositivo lo marca como pendiente en `cocotta.acc1` y lo reenvía en silencio con el siguiente cambio, al volver la conexión o al abrir la web con sesión, antes de que mande la cuenta; y `theme.js` escucha el evento `storage` para aplicar en cada pestaña lo elegido en otra. ADR-0010. Modelo: Opus;
    - [x] T12.3 — c10 y c12, las secciones de Ajustes: lee `GET /me` y enseña, antes de «Cuenta», el alias con «Cambiar el alias» o `ajustes.alias.proximo`; la respuesta del onboarding con las opciones de 17a, que se guarda al elegirla (D-ONBOARDINGAJUSTES); la zona horaria, con «Usar la de este dispositivo» solo si la del dispositivo es otra y el cambio pendiente (D-TZPICK, `deviceZone()`); y «Accesibilidad», que abre la hoja de G2 § 14. Las claves `ajustes.*` y `accesibilidad.nota.cuenta` del catálogo, historias, axe y e2e. Modelo: Sonnet;
    - [x] T12.4 — c11, cambiar el alias, en `/settings/alias` (ADR-0012): el aviso, el campo, «Guardar el alias» y «Cancelar»; los errores `alias.error.*`, `ALIAS_UNAVAILABLE`, `ALIAS_CHANGE_TOO_SOON` y, en la cuenta del README, `alias.cambiar.protegido` (D-READMEALIASWEB); vuelve a c10 con «Hecho:». Las claves `alias.cambiar.*`, historias, axe y e2e. Modelo: Sonnet.
- [x] T13 — Borrar la cuenta. Ruta: delegada. **SEG**
  - `DELETE /me` en dos pasos, con un inicio de sesión reciente y el decorador de D-FRESHSESSION;
  - borra en Identity Platform y en la base de datos, y retira el alias;
  - la cuenta del README se niega, con 403 `ACCOUNT_PROTECTED`, el código de T9;
  - el puerto para borrar las fotos, que M3 conecta;
  - el diálogo en la web y la e2e.
  - [x] tramo 15, borrar la cuenta (plan del 8/12/2026). Ruta de cada unidad: delegada, una detrás de otra, por el respaldo de contexto de la sesión; las tres tocan la identidad, así que cada una lleva su verificación y su revisión:
    - [x] T13.1 — `DELETE /me` en la API (D-DELETE, D-DELETERECENT, D-DELETEAPI): un decorador nuevo para «sesión sin revocar y con un inicio de sesión de hace 5 minutos como mucho», con su nivel en la matriz y su código cuando el inicio no es reciente; el caso de uso, que niega la cuenta del README con 403 `ACCOUNT_PROTECTED` y, en una transacción, borra la fila y llama a `deleteUser` antes de confirmar (ADR-0011, «Borrar la cuenta»); el alias queda retirado (ADR-0013); el puerto para borrar las fotos, sin nada que borrar hasta M3. Pruebas en tres capas, el OpenAPI, el cliente y ADR-0011. Modelo: Opus;
    - [x] T13.2 — la web vuelve a pedir la contraseña y borra: `reauthenticateWithCredential` en la identidad y en la sesión, la llamada a `DELETE /me` con el token nuevo y sus errores, y la salida a c1 con «Info: hemos borrado tu cuenta.» (`cuenta.borrada`), con la sesión cerrada. Sin pantallas todavía. Modelo: Opus;
    - [x] T13.3 — c13 y c14, pantallas y no un diálogo (D-DELETESCREENS, G2 § 15), con sus rutas en ADR-0012: «Borrar la cuenta» como enlace al final de Ajustes; c13 con los efectos, el aviso, «Volver» y «Continuar»; c14 con la contraseña, «Cancelar» y «Borrar la cuenta», y sus errores (`cuenta.borrar.error.contrasena`, `cuenta.borrar.error.demo`). Las claves `cuenta.borrar.*` y `cuenta.borrada`, historias, axe y e2e. Modelo: Opus.
- [x] T14 — El despliegue con Identity Platform. Ruta: delegada, con el PO. **SEG**
  - la guía de lo que crea el PO;
  - la enmienda de ADR-0007;
  - las comprobaciones del despliegue: `/me` sin token responde 401, y la variable del emulador no está;
  - las cuentas de demo en la demo pública, que el PO crea con `pnpm db:demo-accounts` desde su máquina (progreso del 3/12/2026, «Para las tareas siguientes»).
  - [x] tramo 16, el despliegue (plan del 15/12/2026). Las propuestas de abajo son de Claude, y el PO las confirma al fusionar el PR. T14.1 y T14.2 van en paralelo, con archivos distintos, por el respaldo de contexto de la sesión:
    - **Propuestas:**
      - **Identity Platform, en el mismo proyecto de Google Cloud que la API.** `GCP_PROJECT_ID` sirve para las dos cosas, y los permisos quedan en un solo sitio.
      - **Un rol propio para `cocotta-runtime`,** `cocottaAuthUsers`, con tres permisos: `firebaseauth.users.create`, `.get` y `.delete`. Los roles predefinidos dejan además cambiar la configuración y leer los parámetros de los _hashes_ de las contraseñas.
      - **Un segundo secreto,** `cocotta-database-url-pooled`, con la conexión agrupada de Neon para el servicio. El job de las migraciones sigue con la directa.
      - **Una variable nueva en GitHub,** `FIREBASE_WEB_API_KEY`: la clave pública de la web, que no es un secreto.
      - **La configuración de Identity Platform, en un archivo del repositorio,** `tools/deploy/identity-platform.json`, que el PO aplica con un comando y vuelve a leer para comprobarla.
      - **Los correos, en español:** la web fija el idioma del SDK, porque hoy no fija ninguno.
      - **Sin `Access-Control-Max-Age`:** medido el 15/12/2026 contra la demo, la pregunta previa tarda unos 45 ms con la conexión abierta (seis medidas, de 42 a 167 ms), y el navegador ya la recuerda 5 s.
      - **Los usuarios y las filas sueltos, a mano,** con un procedimiento en la guía: en una demo con invitación son pocas cuentas, y un comando nuevo no compensa.
    - [x] T14.1 — la CI y sus comprobaciones: el servicio con `DATABASE_URL` del secreto agrupado y `FIREBASE_PROJECT_ID`; la web con su clave y su proyecto; `check-deploy-config` exige la clave; `check-deployment` comprueba que `/me` sin token responde 401, que el servicio no lleva la variable del emulador y sí sus dos ajustes, y que la web llega con las tres cabeceras de seguridad, una vez cada una, y con la CSP de su compilación sin el emulador. Además, el idioma de los correos. Modelo: Opus;
    - [x] T14.2 — la guía y los ADR: `docs/despliegue.md` con los pasos de M2 para una demo que ya existe, el archivo de la configuración, las cuentas de demo antes que las invitaciones, los usuarios y las filas sueltos y las comprobaciones a mano; las enmiendas de ADR-0007, ADR-0011 y ADR-0002. Modelo: Opus;
    - [x] T14.3 — el despliegue real, con el PO, el 16/12/2026: sigue la guía, fusiona el PR de `develop` a `main` y se recorren las comprobaciones a mano. El tag `v0.3.0` espera a T15. Lo que solo se podía comprobar ahí, con el resultado en el progreso de ese día:
      - `callbackUri` por REST, sin añadir Firebase al proyecto: **Google lo rechaza** (D-EMAILPAGE, progreso del 16/12/2026);
      - las plantillas y su idioma, con un correo de verdad;
      - la política de 15 caracteres, leída de vuelta, y un alta con ella;
      - crear y borrar cuentas con los tres permisos, y con el alta y el borrado del cliente desactivados;
      - `pnpm db:demo-accounts` desde la máquina del PO, suplantando a `cocotta-accounts`: Google avisa de que no acepta las credenciales normales de `gcloud`;
      - `roles/run.developer` con un secreto en el servicio, y no solo en el job.
- [x] T15 — El cierre, terminado el 18/12/2026 con la versión:
  - `security-review` de M2: hecho el 17/12/2026, sin hallazgos (progreso de ese día);
  - las medidas y los días con las horas del PO: hecho el 17/12/2026 (progreso de ese día);
  - los criterios de aceptación, uno por uno: hecho el 17/12/2026, y el de la versión, el 18/12/2026;
  - los avisos abiertos y la nota del hito: la nota, en la bóveda el 17/12/2026 (`9050330`, sin publicar), y su fecha de fin, el 18/12/2026;
  - la versión `v0.3.0`: el 18/12/2026, con el tag del PO (progreso de ese día).

  Ruta: delegada, con el PO.

## Decisiones

Del PO, el 25/11/2026, a partir del mapeo de M2. «Recomendada» dice si coincide con la opción recomendada.

| ID | Decisión | Recomendada |
| --- | --- | --- |
| D-REGISTRO | **Con invitación.** Entran personas reales, así que hacen falta la pantalla de alta, guardar los códigos, el aviso del art. 13, la regla de edad y la revisión de Legal. Siguen las cuentas de demo y la del README | No |
| D-AUTHEXTRA | **Lo mínimo para personas reales:** restablecer la contraseña con el correo de Identity Platform, sin Brevo; cerrar sesión en este dispositivo; y borrar la cuenta. El acceso y la portabilidad, por correo. Fuera, cambiar el correo, cerrar sesión en todos los dispositivos y las páginas de acceso y exportación | Sí |
| D-ALIASUTS39 | **El UTS #39 completo:** el cuadro de confusables de Unicode, incorporado al repositorio con un ADR y su licencia revisada | No |
| D-ALIASLEN | **Al menos 3 caracteres.** Un punto no puede ir al principio ni al final, ni dos seguidos: «marta...» no vale. Cada error dice su regla (T0-30). Cierra P-39 con D-ALIASUTS39 | Sí |
| D-ALIASCHANGE | **Se elige al darse de alta y se puede cambiar en Ajustes.** Cada alias anterior queda retirado para siempre | No |
| D-INVITE | **Código abierto y verificación:** cualquier correo con un código válido, e Identity Platform envía su correo de verificación | No |
| D-INVITECODE | **Un solo uso y 14 días:** cada código da de alta una sola cuenta y caduca a los 14 días. Los errores dicen si ya se usó o caducó, sin dar más datos. El PO crea los códigos con un script | Sí |
| D-PASSWORD | **Al menos 12 caracteres, sin reglas de composición** (NIST 800-63B). Sin verificar el correo, la cuenta solo ve la pantalla que pide revisarlo, con la opción de reenviarlo | Sí |
| D-TZ | **Se detecta con `Intl` al darse de alta y se cambia en Ajustes.** El cambio vale desde el día siguiente. Las cuentas de demo empiezan en Europe/Madrid | Sí |
| D-ONBOARDING | **17a, 17b y s2 en M2.** Se guarda la respuesta y se vuelve a preguntar en el siguiente inicio si quedó sin responder. 17c espera a M5, y la portada que cambia, a M4 | Sí |
| D-DELETE | **Las recetas públicas quedan como «Usuario eliminado».** Las fotos y lo demás se borran. Se confirma en dos pasos, con la contraseña otra vez. La API se niega a borrar la cuenta del README | Sí |
| D-ACCSYNC | **En el primer inicio, la cuenta adopta lo del dispositivo.** Después manda la cuenta al iniciar sesión, y cada cambio la actualiza: gana el último. El botón «Accesibilidad» sigue en la cabecera sin sesión, y con sesión también está en Perfil › Ajustes | Sí |
| D-ROUTER | **Rutas y cabecera, sin pestañas:** una librería de rutas, con su ADR. Perfil se abre desde la cabecera | Sí |
| D-DEPLOY | **Se despliega en M2,** con `v0.3.0`. El PO crea las cuentas y los secretos con una guía | Sí |
| D-ALIASFREQ | **Una vez cada 30 días.** Ajustes dice desde qué fecha se puede volver a cambiar, y lo comprueba el backend | Sí |
| D-BRUTE | **La limitación propia de Identity Platform,** escrita como desvío de AUTH-2 en el ADR de identidad, con lo que diga su documentación | Sí |
| D-MEASURE | **Días y horas:** Claude anota los días de calendario de cada tarea aquí, y el PO anota sus horas una vez por semana en la nota del hito de la bóveda | Sí |

Respuestas del PO del 25/11/2026 a las preguntas de T2. «Recomendada» dice si coincide con lo que proponían G2 § 15 o el ADR.

| ID | Decisión | Recomendada |
| --- | --- | --- |
| D-SIGNUPPASS | **La contraseña pasa por la API solo en el alta:** la recibe por HTTPS y se la pasa a Identity Platform, y nunca la guarda ni la registra. ADR-0011 exige una prueba, en T5 o T7, de que no llega a los registros ni a Sentry. Se reparte: el adaptador en T5 y el recorrido por HTTP en T7 (29/11/2026) | Sí |
| D-EMAILEXISTS | **Se acepta el desvío de AUTH-1** (G2-N21): el alta con un correo que ya tiene cuenta dice «no podemos crear una cuenta con este correo…» | Sí |
| D-CODEATTEMPTS | **Tres altas con un correo que ya tiene cuenta agotan el código.** El contador vive en la tabla de las invitaciones y se suma fuera de la transacción que se deshace (ADR-0011). El código agotado tiene su error, en borrador | Corrección del orquestador |
| D-TZPICK | **Ajustes solo ofrece «Usar la de este dispositivo»** (G2-N20). Un selector de todas las zonas queda para después, como aviso abierto | Sí |
| D-ONBOARDINGAJUSTES | **Ajustes enseña la respuesta del onboarding y la deja cambiar** con las opciones de 17a, como promete 17a, con `PATCH /me`. Sus textos nuevos, en borrador | Sin recomendación |
| D-ALIASFIRST | **Los 30 días del alias cuentan también desde el alta,** como dice ADR-0013 | Sí |
| D-FORMLAYOUT | **Los formularios de página** miden como mucho `form.max-width`, un token nuevo de 30 rem, como `overlay.max-width`, centrados con `space.gutter` a los lados, con `space.stack-lg` entre campos y `space.stack-xl` entre grupos. El token entra en G1 y en `packages/tokens` con T10 o T11, no antes | Sin recomendación |

Respuestas del PO del 26/11/2026 a las preguntas de T4. «Recomendada» dice si coincide con lo que proponía la pregunta.

| ID | Decisión | Recomendada |
| --- | --- | --- |
| D-PASSWORD15 | **Al menos 15 caracteres,** la buena práctica que recomienda NIST SP 800-63B-4 (§ 3.1.1.2) cuando la contraseña es el único factor, citada como referencia y no como requisito (D-PASSWORDWORDS). Corrige los 12 de D-PASSWORD; siguen el máximo de 4.096, sin reglas de composición y sin normalizar. También en la política de Identity Platform (T14). Los dos textos de G2 que dicen 12 pasan a 15 y vuelven a borrador | Sí |
| D-ALIASBRAND | **Ningún alias lleva la marca:** se rechaza todo alias cuya clave contenga la de «cocotta», lleve lo que lleve además («cocotta_oficial», «soporte_cocotta», «admin.cocotta», «c0cotta_x»), con el error `alias.error.reservado`. Los demás reservados siguen rechazándose solo con la clave entera | Sin recomendación |

Respuesta del PO del 26/11/2026 a la pregunta de la lista de contraseñas. «Recomendada» dice si coincide con lo que proponía el redactor.

| ID | Decisión | Recomendada |
| --- | --- | --- |
| D-PASSWORDWORDS | **Sin lista de contraseñas comunes, con las palabras del contexto:** la contraseña no puede contener «cocotta», el alias ni la parte del correo antes de la «@», con mayúsculas o sin ellas. NIST SP 800-63B-4 es una referencia de buena práctica, no un requisito: es una guía federal de Estados Unidos, y la norma que obliga, el art. 32 del RGPD, no fija ninguna regla concreta para las contraseñas. Sustituye a D-PASSWORDLIST, del 26/11/2026, que pedía la lista del NCSC filtrada a 15 caracteres y no llegó a aplicarse | No |

Respuesta del PO del 30/11/2026 al hallazgo de la revisión de T5. «Recomendada» dice si coincide con lo que proponía la pregunta.

| ID | Decisión | Recomendada |
| --- | --- | --- |
| D-IDENTITYSTARTUP | **La API comprueba Identity Platform al arrancar:** antes de escuchar, pide un usuario que no puede existir, repite solo los fallos de red (3 intentos, 32 s como máximo) y no arranca si no obtiene respuesta, así que un despliegue mal configurado no recibe tráfico. Cuesta una llamada en cada arranque en frío y, si Identity Platform no responde, no arrancan instancias nuevas. `/health` sigue sin depender de nada. La otra opción era dejar la comprobación para el despliegue (T14) | Sí |

Respuesta del PO del 30/11/2026 a la pregunta de T6 sobre el cuerpo de los errores. «Recomendada» dice si coincide con lo que proponía la pregunta.

| ID | Decisión | Recomendada |
| --- | --- | --- |
| D-ERRORBODY | **El cuerpo de los errores es `{ statusCode, code }`, sin texto,** con una lista cerrada de códigos: los de `API_ERROR_CODES`, en el contrato `ApiError`. La web elige su texto del catálogo por el código, y el código es el mismo que ven los registros y Sentry. Confirma la elección técnica de Claude en T6 (ADR-0011, «El cuerpo de los errores»), que T7 amplía con los códigos del alta | Sí |

Respuestas del PO del 1/12/2026 a los avisos de las revisiones del tramo 5 sobre `checkRevoked` y el plazo para verificar el token. Son para el tramo 7, que las construye. «Recomendada» dice si coincide con la opción recomendada.

| ID | Decisión | Recomendada |
| --- | --- | --- |
| D-FRESHSESSION | **Un decorador nuevo, como `@RequireFreshSession()`, hace que el _guard_ llame a `verifyIdToken` con `checkRevoked` en esa ruta.** El token nunca sale del _guard_, y la matriz de autorización lo recibe como un nivel de acceso más. El cambio de alias pasa a su propia ruta, `PATCH /me/alias`, para que los cambios de la zona horaria y del onboarding no paguen la llamada de más a Google. T13 reutiliza el decorador en `DELETE /me`. La línea de T7 en «Tareas» cambia con ella | Sí |
| D-VERIFYDEADLINE | **El adaptador corta la verificación del token a los 10 s** y responde 503 `IDENTITY_PROVIDER_UNAVAILABLE`, que llega a Sentry. Es el mismo plazo por intento que la comprobación al arrancar, y deja sitio a los unos 7 s de reintentos propios del SDK | Sí |
| D-SIGNUPORPHAN | **Borrarlo al fallar:** si `createUser` no responde (`IDENTITY_PROVIDER_UNAVAILABLE`), tras deshacer el alta la API borra el usuario que pudo crear por el `uid` que generó, que no puede ser de otra persona. Borrado, o si no existía, la respuesta sigue siendo 503; si el borrado también falla, 500 `SIGNUP_USER_ORPHANED`, que llega a Sentry con su código y nada más. Sin plazo propio para `createUser`, porque una petición abandonada podría crear el usuario después del borrado. Responde al aviso del tramo 6. **Ampliada el mismo día,** con las opciones recomendadas: **«Limpiarlo igual»,** el mismo trato para `auth/uid-already-exists` de `createUser` (`IDENTITY_UID_EXISTS`), que solo encuentra la repetición del SDK tras perder la primera respuesta; y **«Mantener el 500»,** con Identity Platform caído del todo, porque tampoco se puede borrar el usuario. Los demás fallos siguen igual | Sí |
| D-SIGNUPBUSY | **Como mucho 2 altas a la vez por instancia** («Limitar altas a la vez»). Una tercera responde enseguida 503 `SIGNUP_BUSY`, antes de abrir la transacción, así que siempre quedan 3 de las 5 conexiones del _pool_ para el resto de la API, vaya Identity Platform como vaya. No cambia el orden de ADR-0011. Responde al hallazgo crítico de la revisión del endpoint (R4-txn-holds-open-during-idp-call) | Sí |
| D-ORPHANVISIBLE | **Corregir el ADR** sobre lo que ve quien opera: Sentry avisa con al menos un evento `SIGNUP_USER_ORPHANED` por racha, porque su integración Dedupe descarta los repetidos; el registro de la API cuenta cada alta, y los huérfanos se encuentran comparando los usuarios de Identity Platform con la tabla de cuentas, un procedimiento de T14. Responde al hallazgo de la revisión del último tramo (R3-sentry-dedupe-orphan) | Sí |

Respuestas del PO del 2/12/2026 a las preguntas de T9 sobre las cuentas de partida, a partir del análisis del redactor antes de escribir código. «Recomendada» dice si coincide con la opción recomendada.

| ID | Decisión | Recomendada |
| --- | --- | --- |
| D-READMEALIAS | **Congelar solo el alias de la cuenta del README,** en T9. `PATCH /me/alias` responde 403 con un código nuevo, `ACCOUNT_PROTECTED`, que T13 reutiliza en `DELETE /me`. `PATCH /me` sigue permitido. `GET /me` no gana ningún campo: si la web esconde «Cambiar el alias» lo decide T12. El texto del error entra en G2 con la aprobación del PO. La otra opción era una cuenta normal, salvo el borrado, con la que cualquiera retiraría su alias para siempre | Sí |
| D-READMERESTORE | **Restaurarla a mano:** cada ejecución del script de las cuentas de demo restaura la del README. En Identity Platform, el correo, la contraseña, el correo verificado y la cuenta activada, y termina sus sesiones; en su fila, Europe/Madrid y sin respuesta del onboarding. ADR-0011 anota el riesgo como aceptado: cualquiera puede cambiar su contraseña o su correo con la clave pública de la web, e Identity Platform no lo deja impedir. La restauración automática sigue en M6 (ADR-0007) | Sí |
| D-DEMOACCOUNTS | **La del README y dos privadas del PO,** `pruebas_uno` y `pruebas_dos`, con correos ficticios de `example.com`, ya verificadas y en Europe/Madrid. Fuera del emulador, el script sortea su contraseña, conforme a D-PASSWORD15 y D-PASSWORDWORDS, y la enseña una sola vez, sin guardarla ni registrarla. En el emulador, las de usar y tirar de `seeds/demo`, que el script nunca usa fuera de él. Un usuario que ya existe no recibe una contraseña nueva en silencio, y una cuenta borrada se anota y se salta, porque su alias está retirado | Sí |
| D-READMECREDS | **Claude propone y el PO aprueba:** el correo `demo@example.com`, el alias `demo` y una contraseña de cuatro palabras con espacios, que el PO autoriza explícitamente a escribir en `seeds/demo` y en el README. Sin entrada de _gitleaks_, porque no la marca, con esa comprobación como prueba; si una versión futura la marca, la excepción va en `.gitleaksignore` (ADR-0005) | Sí |

Respuestas del PO del 3/12/2026 a las preguntas de T10, a partir del mapeo del orquestador. «Recomendada» dice si coincide con la opción recomendada.

| ID | Decisión | Recomendada |
| --- | --- | --- |
| D-ROUTES | **Las direcciones, en inglés:** `/sign-in` (c1), `/reset-password` (c8), `/verify-email` (c7) y `/auth/action` (c9), que iba a ser la dirección de las plantillas de correo de Identity Platform en T14 (D-EMAILPAGE lo impide por ahora). c15 tapa el contenido sin cambiar de dirección. Coinciden con el idioma del código, y la interfaz sigue en español. Se anotan en ADR-0012. Las de T11 y T12 se fijan en su tarea | No |
| D-HEADERLINK | **«Cocotta», en la cabecera, es un enlace a la portada,** con el mismo aspecto, y deja de ser un título. Cada pantalla tiene un solo `h1`, el suyo, y el de la portada es «Cocotta» (`app.name`), sin textos nuevos | Sí |
| D-WEBDEPS | **Las descargas de wouter 3.13.0 y firebase 13.4.0,** con versión exacta: wouter entra con las rutas, y firebase con el SDK de la sesión | Sí |
| D-SETTINGSMIN | **Un Ajustes mínimo en T10:** c10 en `/settings`, con su título «Ajustes», «Volver» y solo la sección «Cuenta», con «Cerrar sesión» y su ayuda. «Perfil», en la cabecera, pasa a ser un enlace de icono que la abre (punto abierto de G2 § 15), con `new-component`. T12 añade las otras cuatro secciones, y T13, «Borrar la cuenta». Sin textos nuevos. La otra opción era cerrar sesión solo desde c7 hasta T12 | Sí |
| D-T10TEXTS | **Cuatro textos nuevos, propuestos por el orquestador y aprobados tal cual** (bóveda, `4aa0cc9`): `app.titulo_pestana`, «{pantalla} · Cocotta», el título de la pestaña de cada pantalla, salvo la portada, que sigue con «Cocotta» (WCAG 2.4.2); y tres de c9: `verificar.enlace.titulo`, «Verificar el correo»; `cuenta.enlace.titulo`, «El enlace del correo», cuando el enlace ya no sirve; y `cuenta.enlace.comprobando`, «Info: comprobando el enlace…». La prueba del catálogo de la bóveda cuenta 104 claves de § 15, sin fallos | Sí |
| D-PASSWORDEYE | **Mostrar la contraseña con un botón dentro del campo,** con los iconos `eye` y `eye-off`, en lugar de la casilla de G2 § 15. Cierra ese punto abierto, y pide una anatomía nueva en G2 § 0.2 y una variante del campo de texto con `new-component` (T10.3). El orquestador propone que el botón conserve el nombre ya aprobado, «Mostrar la contraseña» (`cuenta.campo.contrasena.mostrar`), y diga su estado con `aria-pressed`, así que no hacen falta textos nuevos | No |
| D-FORMPAGE | **La maqueta de D-FORMLAYOUT es una plantilla,** `FormPage`, en `shared/ui/templates/form-page`: el nivel de plantilla del diseño atómico, con las mismas reglas que `new-component` (primero las pruebas, historias y axe en los cuatro temas, y solo tokens de G1). La usan c1, c7, c8, c9 y el Ajustes mínimo, y la skill gana una línea que admite plantillas. Las otras opciones eran unas clases CSS compartidas o que cada pantalla aplicara los tokens por su cuenta | Sí |
| D-FORMSPACING | **Las dos medidas de `FormPage` que G2 no daba,** tal como las tomó T10.2 del tablero: entre el título `h1` y la entradilla, `space.stack-md` (12), los 14 de 17a según D-SPACING14; y dentro de un grupo, los campos y los botones ocupan el ancho de la columna, y los enlaces conservan el suyo, al principio de la línea. Entran en G2 § 15, «Medidas de la página» (bóveda, `48a0262`) | Sí |
| D-EYEGROW | **El botón con el ojo mide 44 × 44 como mínimo y crece con su icono,** como los botones de icono de la cabecera, y el relleno del final del campo es el ancho del botón, 44 (`size.touch.min`) como mínimo, para que lo escrito nunca quede debajo, también con el texto al 200 % (ACC-1). Responde a la primera pregunta de T10.3: con el botón fijo en 44, el icono de 48 px sobresalía. Entra en G2 § 0.2, «Campo de texto» (bóveda, `4000e45`) | Sí |
| D-EYEHOVER | **Con el puntero sobre el botón con el ojo, el campo sigue en su estado al pasar el puntero:** el campo y su botón son un solo control, con el borde `control.border-hover`. Responde a la segunda pregunta de T10.3. Entra en G2 § 0.2, «Campo de texto» (bóveda, `4000e45`) | Sí |
| D-CSP | **La CSP de la web va en una etiqueta `<meta>` de `index.html`, generada al compilar** con los orígenes de esa compilación: `default-src 'self'`, sin scripts en línea, `connect-src` solo hacia la API, Identity Platform, Sentry si hay DSN y, en local, el emulador; `object-src`, `base-uri` y `frame-src` a `'none'`. Lo que una `<meta>` no puede hacer va en cabeceras fijas de `_headers` y de nginx: `frame-ancestors 'none'`, `X-Content-Type-Options: nosniff` y `Referrer-Policy`. Se aplica desde el primer día, una e2e falla si el navegador bloquea algo, y lleva su ADR (T10.7). No tiene `report-to`, así que una violación en producción no avisa. Las otras opciones eran toda la CSP en cabeceras generadas al compilar o empezar en modo «solo informar» | Sí |
| D-GRPCOVERRIDE | **Un _override_ acotado para el aviso alto de `@grpc/grpc-js`:** `@firebase/firestore>@grpc/grpc-js` pasa a la 1.14.7, que ya estaba en el _lockfile_, en `pnpm-workspace.yaml`, con su comentario y la condición para quitarlo. La web nunca importa Firestore. Las otras opciones eran depender de `@firebase/app` y `@firebase/auth`, que Firebase da por internos, o una excepción en Snyk y en `pnpm audit` | Sí |
| D-C7TEXTS | **Dos textos de c7 mientras trabaja, aprobados por el PO el 4/12/2026** (bóveda, `f89e1a5`): `verificar.comprobando`, «Info: comprobando tu correo…», mientras «Ya lo verifiqué» comprueba, y `verificar.enviando`, «Info: enviando el correo…», mientras «Reenviar el correo» envía, con los dos botones inactivos, como c1 con `sesion.iniciar.enviando`. Responde a la pregunta de T10.6b: G2 no tenía texto para c7 mientras comprueba. Entran en la web con T10.6c | Sí |
| D-DOMAINSIDEEFFECTS | **`"sideEffects": false` en `packages/domain/package.json`,** aprobado por el PO el 6/12/2026. La web importa `@cocotta/domain` por su única entrada, y el módulo del alias, que hace cálculos al cargarse, arrastraba al trozo de c8 el cuadro de confusables de Unicode, las claves reservadas y la clave del alias. Con la línea, la compilación solo deja `parseEmail` y `checkPassword`. Responde a la parada de T10.8. La otra opción eran entradas propias del paquete (`./password` y `./email`) | Sí |
| D-WSDRIVEROVERRIDE | **Un _override_ acotado para los avisos altos de `websocket-driver`:** `faye-websocket>websocket-driver` pasa a la 0.8.3, en `pnpm-workspace.yaml`, por GHSA-mxfr-rg9v-vp3c y GHSA-pgmr-8h6h-x8vv de la 0.8.2. Llega por `@firebase/database`, de `firebase` y de `firebase-admin`, y ninguna de las dos apps carga la base de datos de Firebase. La 0.8.3, publicada el 1/12/2026, solo limita lo que acumula en memoria y cómo cierra la conexión; sus dependencias son las mismas, y su paquete sale del commit de su etiqueta (`94be0a0`). Con ella, `pnpm audit --prod` ya no da avisos altos. Las otras opciones eran una excepción en Snyk y en `pnpm audit`, o esperar a que Firebase pida una versión corregida | Sí |

Respuestas del PO del 6/12/2026 a las preguntas de T11, antes de empezar el tramo 13, con la bóveda leída para este trabajo. «Recomendada» dice si coincide con la opción recomendada.

| ID | Decisión | Recomendada |
| --- | --- | --- |
| D-SIGNUPROUTE | **La dirección del alta es `/sign-up`**, la que ya enlaza c1. Se anota en ADR-0012 con T11.2 | Sí |
| D-ONBOARDINGROUTE | **El onboarding vive en `/onboarding`,** dentro de las rutas con sesión y correo verificado. En G2 § 4, 17b es el estado de 17a con una opción elegida y s2 es la misma pantalla a 320 pt y al 200 %: no son pasos. Saltar no guarda nada, la respuesta queda `null` y se vuelve a preguntar desde c7, desde «Continuar» de c9 y al iniciar sesión (D-ONBOARDING) | Sí |
| D-ONBOARDINGNEXT | **«Continuar» de `/onboarding`,** tras guardar la respuesta, lleva a la portada hasta que M5 traiga 17c | Sí |
| D-ALIASLOWER | **El alias pasa a minúsculas con una prop nueva del campo de texto,** que c11 reutiliza en T12. Responde al punto abierto de la nota de T11 sobre T0-30 | Sí |
| D-LEGALSLOT | **c4 solo reserva los dos huecos Legales de G2** (G2-N19): en M2 solo hay cuentas de demo con correos ficticios, y el texto real entra antes de invitar a personas reales | Sí |
| D-PASSWORDCAP | **La contraseña nueva se limita con `maxLength` 4.096, sin texto,** como el alias con 24 (D-FIELDLIMIT) | Sí |
| D-SIGNUPBUSYTEXT | **`SIGNUP_BUSY` tiene un texto nuevo,** la clave `alta.error.ocupado`, como error del formulario encima de «Crear la cuenta». **Aprobado por el PO el 6/12/2026,** el texto corto en lugar de la primera propuesta del orquestador: «Error: hay demasiadas altas a la vez. Vuelve a intentarlo en unos segundos.» Está en el catálogo de la bóveda desde el 7/12/2026 (`00705dd`), con el permiso del PO | Sí |

Respuestas del PO del 7/12/2026 a la pregunta de T11.3 sobre lo que hace c4 si algo falla después del 201, en sus palabras. «Recomendada» dice si coincide con la opción recomendada.

| ID | Decisión | Recomendada |
| --- | --- | --- |
| D-SIGNUPAFTER201 | **Tras el 201, c4 nunca vuelve a enviar el alta,** porque la cuenta existe y su código está gastado. **Si falla el inicio de sesión,** «Ir a c1 con el correo (Recomendado)»: c4 abre c1 con el correo escrito en el estado del historial (`typedEmailState`, como de c1 a c8), sin texto nuevo, y c1 lleva a c7. **Si falla el primer correo de verificación,** «Ir a c7 igualmente (Recomendado)»: c7 ofrece «Reenviar el correo». Está en ADR-0011 y ADR-0012 | Sí |
| D-SIGNUPLOSTRESPONSE | **Si se pierde la respuesta de un alta que sí se creó,** el siguiente envío de c4 inicia sesión con lo escrito cuando la API responde lo que solo explica ese éxito (`INVITATION_USED`, `ALIAS_UNAVAILABLE`, `IDENTITY_EMAIL_EXISTS` o `IDENTITY_EMAIL_EXISTS_INVITATION_SPENT`), sin repetir el alta y sin texto nuevo. Si puede, sigue como tras un 201; si no, queda el error del campo. «Arréglalo ahora así», el 7/12/2026, ante R4-SIGNUP-RETRY-AMBIGUOUS de la revisión nativa de T11.3. Está en ADR-0011 | Sí |

Respuesta del PO del 7/12/2026 a los hallazgos de la revisión del tramo 13 («Sí, me parece bien»). «Recomendada» dice si coincide con la opción recomendada.

| ID | Decisión | Recomendada |
| --- | --- | --- |
| D-TZFALLBACK | **c4 nunca falla por la zona del navegador.** Si el navegador no la sabe (`Etc/Unknown` o ninguna) o la regla del dominio no la acepta, c4 enseña y envía `Europe/Madrid`, la zona de las cuentas de demo, que la persona puede cambiar en Ajustes (T12, D-TZPICK). Si `Intl` no sabe nombrar una zona válida, el nombre es su identificador. Está en ADR-0011 | Sí |
| D-READMEALIASWEB | **Ajustes enseña «Cambiar el alias» también en la cuenta del README.** c11 se abre igual, y al guardar, el 403 `ACCOUNT_PROTECTED` de la API se enseña como «Error:» con `alias.cambiar.protegido`, ya aprobado el 3/12/2026. `GET /me` sigue sin ningún campo nuevo, como dice D-READMEALIAS. La otra opción, esconderlo, necesitaba un campo nuevo en `GET /me`. Del PO, el 7/12/2026 | Sí |
| D-ACCSYNCFAIL | **Si falla el envío de ACC-1 a la cuenta, se reintenta en silencio.** El dispositivo se queda con la elección y la marca como pendiente; la reenvía con el siguiente cambio, al volver la conexión o al abrir la web con sesión, antes de que mande la cuenta. Sin texto nuevo en G2. Las otras opciones eran avisar en la hoja con `comun.sin_conexion` o `comun.error_servidor`, sin reintentar, o ignorarlo; con las dos, la elección se perdía al iniciar sesión otra vez. Del PO, el 7/12/2026 | Sí |
| D-ACCSYNCAPI | **ACC-1 viaja dentro de `/me`.** `GET /me` gana `accessibility`, `null` mientras la cuenta no tenga, y `PATCH /me` lo acepta entero, como la zona y la respuesta del onboarding. Sin una ruta propia: no necesita `checkRevoked`, y así sale en la misma lectura que ya hace el inicio de sesión. Elección técnica de Claude, el 7/12/2026 | — |
| D-READMEACC | **La cuenta del README guarda ACC-1 como cualquier otra.** Quien prueba la demo con ella deja sus elecciones en la cuenta, y la siguiente visita las recibe al iniciar sesión, hasta la restauración, que las vuelve a `null` (D-READMERESTORE). Riesgo aceptado. La otra opción era que la API no guardara ACC-1 en la cuenta protegida y que `GET /me` lo devolviera siempre en `null`, como su alias, que no cambia. Del PO, el 8/12/2026, tras el `code-review` de T12.1 | No |
| D-DELETERECENT | **Borrar la cuenta exige un inicio de sesión de hace 5 minutos como mucho,** además de una sesión sin revocar: la propuesta de ADR-0011. c14 pide la contraseña justo antes de enviar, así que en el uso normal siempre se cumple, y solo frena un token viejo o robado. Las otras opciones eran 1 minuto, que con una red lenta podía negarse sin motivo, y 15, sin ventaja práctica. Del PO, el 8/12/2026 | Sí |
| D-DELETESCREENS | **c13 y c14 son pantallas, no un diálogo,** como dibuja G2 § 15: c14 lleva un campo, sus errores y el gestor de contraseñas. La línea de T13 decía «el diálogo en la web». Elección de Claude, el 8/12/2026, siguiendo G2, ya aprobado | — |
| D-DELETEAPI | **El inicio de sesión reciente va en un decorador nuevo,** junto a `checkRevoked`, con su nivel propio en la matriz, porque solo borrar la cuenta lo pide y `PATCH /me/alias` no. Un inicio que no es reciente responde 403 con un código propio, y no 401, para que la web no lo tome por una sesión caducada (c15). Elección técnica de Claude, el 8/12/2026 | — |
| D-EMAILPAGE | **M2 usa la página de Google para los enlaces de los correos,** el 16/12/2026. Google no deja cambiar su dirección (`EMAIL_TEMPLATE_UPDATE_NOT_ALLOWED`). La página está en inglés y con su aspecto, y ofrece volver a la web. **Al final del desarrollo se replantea** si seguir con ella o enviar los correos nosotros, con nuestro diseño y otro proveedor, lo que cambiaría D-INVITE. c9 queda construida y sin uso en la demo | Sí |
| D-EMAILENUM | **La cuenta del README sigue pública,** el 17/12/2026, aunque con su sesión se pueda saber si un correo tiene cuenta (`EMAIL_EXISTS` al vincularlo, prueba del PO del mismo día). Hoy solo hay cuentas de demo. **Se retoma al final del desarrollo,** junto a D-EMAILPAGE y la elección del proveedor. Si antes se invita a personas reales, se decide primero o se las invita sabiéndolo | Sí |

**Elecciones técnicas de Claude,** que el ADR de identidad (T2) deja escritas y que el PO acepta con ADR-0011 el 25/11/2026:

- el SDK `firebase/auth`, cargado solo cuando hace falta, como dice ADR-0003;
- el token en la cabecera `Authorization`, sin cookies, así que no hay CSRF;
- el _guard_ solo acepta tokens cuya cuenta existe aquí;
- la API se niega a arrancar en producción con la variable del emulador.

## Criterios de aceptación

- **Cuentas:** se inicia y se cierra sesión, y se restablece la contraseña. Una persona con un código válido se da de alta, verifica su correo y responde el onboarding. Sin verificar, solo ve la pantalla de verificar.
- **Alias:**
  - cumple D-ALIASUTS39 y D-ALIASLEN;
  - dos alias confundibles chocan;
  - un alias retirado nunca vuelve;
  - el cambio respeta los 30 días.
- **Zona horaria:** se guarda al darse de alta y se cambia en Ajustes.
- **Borrar la cuenta:** se borra en Identity Platform y en la base de datos, el alias queda retirado y la cuenta del README no se puede borrar.
- **Autorización:** todo endpoint no público pide sesión. La matriz cubre todos los endpoints, y cada uno tiene su prueba con otra cuenta.
- **ACC-1:** viaja con la cuenta según D-ACCSYNC, y las pestañas se actualizan solas.
- **Seguridad:** `security-review` y `judgment-day` sin hallazgos abiertos. La API no arranca en producción con la variable del emulador.
- **La demo `v0.3.0`:** la cuenta del README funciona en la demo pública.
- **Legal:** las notas de T2 están en `08-Pendientes.md`, y no se invita a nadie real antes de su respuesta.

## Comprobaciones

- **Por tarea:** lint, tipos y pruebas de lo tocado, con el resultado observado.
- **Política de pruebas:** primero en rojo cuando haya un ejecutor y un resultado esperado claro.
- **Revisión nativa:** `gentle-ai review assess` tras cada commit de unidad de trabajo, con el nivel y el resultado anotados en el progreso.

## Entrega

- **Previsión:** muy por encima de las 400 líneas. M1 cambió unas 19.300 frente a una previsión de 4.000-6.000, y M2 tiene más tareas.
- **Estrategia:** `ask-on-risk`, con tramos independientes contra `develop`, como en M0 y M1. El PR de la versión va de `develop` a `main`, con el tag `v0.3.0`.
- **Tramos:** se anotan aquí según se cierren, con los commits de cada PR.
  - Tramo 1, rama `feat/m2-foundations` (T1 y T2), desde `develop` en `1fdf5c4`: `4c3fbb0` y `a051a3b` (este documento), `b388ad2` (los ADR de M2), `96e3b52` y `c655bf4` (T1), `0c2d444` (la medida de partida), `69d75e6` (los ADR aceptados), `67f0375` (las respuestas del PO) y el commit que anota la revisión. En la bóveda, `db6e14a`, `570159e`, `91b9235`, `32f646d` y `dc23e30`, sin publicar.
  - Tramo 2, rama `feat/m2-database` (T3), desde `develop` en `0a11fc7`: `b6f4d57` (el _pool_), `9afc000` (las tablas) y el commit que anota T3. Fusionado en `develop` con el PR #42 (`c00ae5f`). Son 1.550 líneas, por encima de las 400 del presupuesto: casi la mitad son las pruebas de integración de las restricciones (progreso del 25/11/2026).
  - Tramo 3, rama `feat/m2-domain` (T4), desde `develop` en `c00ae5f`: `753f719` (los datos de Unicode, solos), `d4f068c` (el alias), `c62b16f` (la zona horaria y el cambio del alias), `fba2c9c` (la invitación y la contraseña), `f145a0a` (este documento); tras las respuestas del PO, `94f03b5` (los caracteres invisibles de las pruebas, como escapes), `fcf22f6` (D-PASSWORD15), `74ed1f9` (D-ALIASBRAND), `995132e` (el aviso de Unicode y la forma del código) y el commit que las anota (`f68556e`); tras D-PASSWORDWORDS, `a6d7e6f` (las palabras del contexto) y el commit que la anota. En la bóveda, `148298b`, `126516f` (los textos de 15 caracteres, aprobados) y `34dd1db` (el error de las palabras del contexto), sin publicar. Fusionado en `develop` con el PR #43 (`9e17c90`) el 29/11/2026. Hasta las respuestas del 26/11/2026, son 2.273 líneas escritas, sin contar los 9.901 de los archivos de Unicode ni las 96 del módulo generado: casi dos tercios son pruebas (progreso del 26/11/2026). D-PASSWORDWORDS añade 320 en `a6d7e6f` (progreso del 26/11/2026).
  - Tramo 4, rama `feat/m2-identity` (T5), desde `develop` en `9e17c90`: `f48c529` (la negativa a arrancar con el emulador), `29173a7` (el puerto, el adaptador y las pruebas con el emulador), `640efc1` (la comprobación al arrancar, la corrección de la revisión), `105adff` (anota T5) y el commit que anota la revisión (`f402376`), más `746576c` (el _override_ de `@fastify/middie` 9.3.10, que el PO autorizó por la alerta SNYK-JS-FASTIFYMIDDIE-23050805). Fusionado en `develop` con el PR #45 (`e79fe27`) el 30/11/2026. Son 1.640 líneas escritas sin contar las 387 del lockfile (291, 1.157 y 192), por encima de las 400 del presupuesto: más de dos tercios son pruebas (progreso del 29/11/2026 y del 30/11/2026).
  - Tramo 5, rama `feat/m2-guard` (T6), desde `develop` en `e79fe27`: `9fa42b1` (el _guard_, la cuenta actual, el cuerpo de los errores, la matriz y el OpenAPI), `2904a79` (CORS), `9f4f774` (el apagado: los avisos de T5 y la conexión abierta), `6e334c8` (la prueba del filtro con una respuesta empezada), `42f6f2f` (más tiempo para que arranque el emulador) y el commit que anota T6 (`e121a00`); tras `judgment-day`, `387a121` (las correcciones de JD-1 y JD-2, con ADR-0011) y el commit que las anota (`11bac64`); y el commit que anota las revisiones. Fusionado en `develop` con el PR #49 (`50dd4e1`) el 1/12/2026; la punta de `develop`, `f3f42e5`, lleva además los PR #46, #47 y #48 de Dependabot, el último el de la imagen de Docker de la API. Son 2.383 líneas escritas sin contar las 49 generadas del OpenAPI y del cliente (1.974, 119, 239, 47 y 4), por encima de las 400 del presupuesto: dos tercios del primer commit son pruebas, que la tarea pide en tres capas (unitarias, HTTP sin Docker y de integración), y el resto es el _guard_ con lo que necesita para no dejar nada abierto (progreso del 30/11/2026). `387a121` suma 504, de las que 439 son pruebas y su ayuda (progreso del 30/11/2026).
  - Tramo 6, rama `feat/m2-signup` (T7, el alta), desde `develop` en `f3f42e5`: `f6e8350` (el caso de uso, sus puertos y el contrato, con la dependencia del dominio), `7c509dc` (el endpoint, sus adaptadores, el OpenAPI y las pruebas de integración), `57d848f` (D-SIGNUPBUSY, la corrección de la revisión; 188 líneas), `ad869d3` (la corrección de su prueba; 5 líneas), `2686504` (anota el tramo), `45868fa` (D-SIGNUPORPHAN, con ADR-0011; 301 líneas, de las que 223 son pruebas y el _proxy_), `91eefa0` (lo anota), `4b47418e` (la ampliación de D-SIGNUPORPHAN al `uid` ya creado, con ADR-0011; 212 líneas, de las que 126 son pruebas), `df7ae4a` (la anota), `d08ed47` (D-ORPHANVISIBLE, la corrección de la revisión; 10 líneas) y el commit que anota las revisiones. Los cinco commits que seguían a `7c509dc` se reaplicaron sobre las dos primeras correcciones: `530e4b0`, `9e1f3e3`, `2060cc0`, `77f561f` y `2996955` son ahora `2686504`, `45868fa`, `91eefa0`, `4b47418e` y `df7ae4a`, y las entradas de «Progreso» del 1/12/2026 citan los primeros. El PR se abre el 2/12/2026. Hasta `530e4b0`, son 2.468 líneas escritas sin contar las 220 generadas del OpenAPI, del cliente y del lockfile (1.208 y 1.260), por encima de las 400 del presupuesto: casi siete de cada diez son pruebas, que la tarea pide en tres capas (unitarias, HTTP sin Docker y de integración, con la concurrencia y D-SIGNUPPASS), y el código es el alta entera, que no se puede partir sin dejar un endpoint a medias (progreso del 1/12/2026). Fusionado en `develop` con el PR #50 (`0b6e05e`) el 2/12/2026.
  - Tramo 7, rama `feat/m2-me` (T7, `/me`), desde `develop` en `0b6e05e`: `3649707` (D-VERIFYDEADLINE; 206 líneas), `b86f738` (D-FRESHSESSION; 335), `20e6066` (`GET /me` y `PATCH /me`; 1.467, sin las 413 generadas del OpenAPI y del cliente), `d6473dc` (`PATCH /me/alias`; 860, sin las 268 generadas), `7e0b01f` (dos pruebas de integración del adaptador; 33), `2a1663a` (anota el tramo) y `a399a47` (anota las revisiones). El PR se abre el 2/12/2026. Son 2.901 líneas escritas, por encima de las 400 del presupuesto: 1.874, casi dos tercios, son pruebas, que la tarea pide en tres capas (unitarias, HTTP sin Docker y de integración, con otra cuenta y con la concurrencia); el resto son tres endpoints que comparten su puerto y su vista, que no se pueden separar sin dejar uno a medias (progreso del 2/12/2026). Fusionado en `develop` con el PR #51 (`1f24612`) el 2/12/2026.
  - Tramo 8, rama `feat/m2-new-endpoint` (T8), desde `develop` en `1f24612`: `7a5a37e` (la skill, con los punteros de `CLAUDE.md` y de las reglas de la API; 184 líneas), `e40b6e3` (anota T8), `2f96fa8` (el 404 y el 409 de la tabla de estados, tras `code-review`) y el commit que anota las revisiones. El PR se abre el 2/12/2026. Solo documentación para la IA, sin código de la aplicación, por debajo de las 400 líneas del presupuesto. Fusionado en `develop` con el PR #52 (`426621a`) el 2/12/2026.
  - Tramo 9, rama `feat/m2-demo-accounts` (T9), desde `develop` en `426621a`: `3036d84` (el script de las invitaciones; 431 líneas), `730b9cc` (las cuentas de demo y la del README, con Compose y la e2e; 2.047), `315c878` (las respuestas del PO en este documento; 20), `c261629` (el alias congelado de la cuenta del README, D-READMEALIAS; 245, sin las 9 generadas del OpenAPI y del cliente), `bd8dabb` (los comandos de la raíz, las exclusiones de cobertura y el paso nuevo de `check:setup-failure`; 71), `5ff6f5f` (tres pruebas más; 34), `893627a` (anota T9) y `bc44794` (anota las revisiones). El PR se abre el 3/12/2026. Fusionado en `develop` con el PR #53 (`8925b2c`) el 3/12/2026. Son 2.844 líneas escritas sin contar las del commit que anota T9, por encima de las 400 del presupuesto: 1.621, más de la mitad, son pruebas, que la tarea pide unitarias, de integración y e2e; el resto son dos scripts con sus casos de uso, puertos y adaptadores, que no se pueden partir sin dejar uno a medias, y la regla de D-READMEALIAS (progreso del 3/12/2026).
  - Tramo 10, rama `feat/m2-web-routes` (T10.1 a T10.3), desde `develop` en `8925b2c`: `5a6abd7` (el plan de T10), `764cdcf` (las rutas con wouter, T10.1), `8a3cce0` (anota T10.1), `912b200` (las respuestas del PO), `77419fc` (la revisión de T10.1 y D-FORMPAGE), `d62b33f` (`form.max-width` y `FormPage`, T10.2), `ce472f8` (anota T10.2), `f805343` (ADR-0004 y la skill), `889c70b` (la revisión de T10.2), `005682b` (los tipos del campo de texto y el ojo, T10.3), `420b07e` (anota T10.3), `d3abc80` (D-FORMSPACING), `395c97a` (D-EYEGROW y D-EYEHOVER), `513df25` (los anota) y `f26f35a` (anota las revisiones de T10.3). El PR se abre el 3/12/2026. Fusionado en `develop` con el PR #54 (`71e27ff`) el 3/12/2026; en la CI pasaron `Quality gates`, `End-to-end` y `Dependency vulnerabilities`, y el aviso de Snyk solo dice que la cuenta llegó a su límite de pruebas privadas. En la bóveda, `4aa0cc9`, `b5acad5`, `1b18639`, `48a0262` y `4000e45`, sin publicar. Son unas 2.580 líneas, sin las 20 del _lockfile_, por encima de las 400 del presupuesto: cada unidad pasó por separado la revisión nativa, y más de la mitad de las líneas de código son pruebas e historias.
  - Tramo 11, rama `feat/m2-web-session` (T10.4 a T10.7), desde `develop` en `71e27ff`: 48 commits, con los de cada unidad y sus revisiones en las entradas de progreso del 3 y el 4/12/2026, desde `219610a` (empieza el tramo) hasta `2900b0f` (la revisión del arreglo de la carrera de «Perfil»). El PR se abre el 4/12/2026. La primera CI falló en `End-to-end` por la carrera de «Perfil», que corrigió `309ad59`. Fusionado en `develop` con el PR #55 (`ab0030f`) el 4/12/2026; en la CI pasaron `Quality gates`, `End-to-end` y `Dependency vulnerabilities`, y el aviso de Snyk solo dice que la cuenta llegó a su límite de pruebas privadas. En la bóveda, `f89e1a5`, sin publicar. Son unas 10.200 líneas, sin las 848 del _lockfile_, por encima de las 400 del presupuesto: cada unidad pasó por separado la revisión nativa, salvo T10.6c, y dos tercios son pruebas, e2e e historias.
  - Tramo 12, rama `feat/m2-web-email-links` (T10.8 y T10.9), desde `develop` en `ab0030f`: 24 commits, con los de cada unidad y sus revisiones en las entradas de progreso del 6/12/2026, desde `2fd24a4` (empieza el tramo) hasta `fa37806` (anota las revisiones del cierre). Fusionado en `develop` con el PR #56 (`edc58ad`) el 6/12/2026. Sin medir, porque no sale de Git: el día en que se abrió el PR, lo que dijo la CI y los commits de la bóveda. Son 5.429 líneas añadidas y 89 quitadas en 63 archivos, de las que 8 y 4 son del _lockfile_ (5.421 y 85 en los otros 62), por encima de las 400 del presupuesto.
  - Tramo 13, rama `feat/m2-web-signup` (T11), desde `develop` en `edc58ad`: 25 commits, con los de cada unidad y sus revisiones en las entradas de progreso del 6 y el 7/12/2026, desde `9cd5d97` (empieza el tramo) hasta `8efde52` (c7 y 17a en ADR-0011). Fusionado en `develop` con el PR #60 (`006b7c6`) el 7/12/2026.
  - Fuera de los tramos, el 7/12/2026: el PR #61 (`0de857d`) sube `storybook` y `@storybook/react-vite` juntos a la 11.0.2 y les da un grupo propio en Dependabot, en lugar de los PR #58 y #59, que fallaban cada uno por separado; el PR #62 (`02af146`) pasa al reloj de Playwright la e2e del freno del tema (progreso de ese día). Antes se fusionó el PR #57 de Dependabot, con las versiones menores y de parche (`2298466`).
  - Tramo 14, rama `feat/m2-web-settings` (T12), desde `develop` en `0de857d`: 14 commits, con los de cada unidad y sus revisiones en las entradas de progreso del 7 y el 8/12/2026, desde `6e454df` (empieza el tramo) hasta `a499efc` (las revisiones antes del PR). Fusionado en `develop` con el PR #65 (`30c73c1`) el 8/12/2026. Después entraron dos PR de Dependabot: #63 (`b63bc15`, la imagen de Node de la API) y #64 (`1e91793`, `actions/setup-node`).
  - Tramo 15, rama `feat/m2-delete-account` (T13), desde `develop` en `1e91793`: 14 commits, con los de cada unidad y sus revisiones en las entradas de progreso del 8 al 14/12/2026, desde `16e14a8` (empieza el tramo) hasta `2dc4cb1` (cierra T13), más `f216a8c`, que trae `develop` con el arreglo de `fastify`. Fusionado en `develop` con el PR #68 (`5bc9513`) el 15/12/2026.
  - Fuera de los tramos, el 14 y el 15/12/2026: el PR #69 (`d8fe614`) fuerza `fastify` 5.12.9 por tres avisos altos de Snyk, con la autorización del PO, y saca Storybook del grupo `minor-and-patch` de Dependabot, que lo había vuelto a partir (#66 y #67); los de Dependabot #70 (`90ed597`, la imagen de Node de la API), #71 (`b07f45b`, Storybook 11.0.5, ya con sus dos paquetes juntos) y #72 (`6361823`, 14 versiones menores y de parche, con `5eb8302`: el rango `latin-ext` de Fraunces 5.3.2 en `fonts.css`).
  - Tramo 16, rama `feat/m2-deployment` (T14.1 y T14.2), desde `develop` en `6361823`: 11 commits, desde `ef17586` (empieza el tramo) hasta `8cd8d88` (anota las revisiones). Fusionado en `develop` con el PR #73 (`00d9cd3`) el 16/12/2026.
  - Tramo 17, rama `feat/m2-email-return` (D-EMAILPAGE, de T14.3), desde `develop` en `00d9cd3`: `28ab180` (la vuelta desde la página de Google), `dfb6729` (la guía), `9633008` y `cf389d5` (este documento). Fusionado en `develop` con el PR #74 (`4baa050`) el 16/12/2026.
  - El despliegue de M2, de `develop` a `main`: PR #75 (`c62eb5c`), el 16/12/2026, sin tag.
  - Fuera de los tramos, el 17/12/2026: el PR #78 (`259fd6c`) fuerza `fastify` 5.12.10 por un aviso alto nuevo de Snyk; el #77 (`e87a2b8`) oculta el ojo que Microsoft Edge añade a las contraseñas, que el PO vio en la demo; y el #76 (`e4a3c71`) sube `cross-spawn` a la 7.1.2. Después, el #79 (`66a2cbd`) hace que cinco pruebas de la web esperen también al foco. Llegan a la demo con `v0.3.0`.

## Progreso

- 2026-11-25 · **Inicio de M2.** Un mapeo de solo lectura comparó el plan, el roadmap, las historias AUTH-1 a AUTH-3, COM-1, UXP-6 y T1-18, los ADR, G2, el código y los avisos de M0 y M1. El PO tomó 17 decisiones, una por una (tabla «Decisiones»). CodeGraph quedó inicializado en el repositorio (`.codegraph/`, ignorado por Git). Este documento se crea en la rama `feat/m2-foundations`, desde `develop` en `1fdf5c4`.
- 2026-11-25 · **T2 hecha: el diseño y las decisiones escritas, en borrador para el PO.** Ruta: delegada, con un único redactor para T2 y T1, porque toca dos repositorios y lee más de 4 archivos. Un día de calendario, el 25/11/2026 (D-MEASURE). Sin código de la aplicación.
  - **G2 § 15, «Cuentas»** (bóveda, `db6e14a`): las láminas c1 a c16, con su recorrido, su anatomía, la accesibilidad con la cuenta (D-ACCSYNC), sus textos, su accesibilidad y sus puntos abiertos. Solo usa componentes, tokens y reglas que ya existen, y nombra cada hueco: el campo de texto sin `type="email"` ni `type="password"` ni el propósito de WCAG 1.3.5 (T10 y T11), «Mostrar la contraseña» como casilla, «Perfil» como enlace, el ancho y la separación de los formularios, y elegir otra zona horaria. Los ID c1-c16 quedan reservados: el tablero no las dibuja. § 14 tacha la línea que quitaba el botón «Accesibilidad» de la cabecera, sustituida por D-ACCSYNC, y el anexo C abre G2-N19 (Legal), G2-N20 y G2-N21 (PO).
  - **El catálogo:** 95 claves nuevas en borrador, cada una con su `uso`, que cita su lámina y acaba en «Borrador pendiente de la aprobación del PO»; reutiliza `comun.*`, `nav.perfil`, `accesibilidad.abrir`, `estado.*`, `comentarios.eliminado` y `onboarding.*`. No entran en `es-ES.json`. Rojo y verde: al añadir las claves, la prueba del catálogo dio 1 fallo (el orden de las claves `accesibilidad.*`, que gana la nota con sesión); con la prueba ampliada, `node prueba_catalogo.mjs`: 0 fallos, y la copia `icu_g2.json` es idéntica byte a byte (`cmp`).
  - **Los ADR** (este commit): [ADR-0011](../../docs/adr/0011-identidad-y-sesiones.md) (identidad y sesiones), [ADR-0012](../../docs/adr/0012-rutas-de-la-web.md) (wouter 3.13.0), [ADR-0013](../../docs/adr/0013-alias-uts39.md) (el alias con UTS #39 18.0.0) y la enmienda de CORS de [ADR-0002](../../docs/adr/0002-frontend-react-vite-pwa.md), los cuatro propuestos, con su índice. Cada afirmación sobre un proveedor cita su documentación, leída el 25/11/2026, y lo que no se pudo comprobar va en «Sin comprobar». Lo más importante: la documentación de Identity Platform no dice qué cuenta su freno de intentos ni con qué umbral, y lo poco que dice habla del dispositivo, no de la cuenta (D-BRUTE).
  - **Las notas para Legal** (bóveda, `570159e`): del P-45 al P-50 en `08-Pendientes.md`, para antes de invitar a la primera persona real, con un borrador del aviso del art. 13. P-39 queda cerrado con D-ALIASUTS39 y D-ALIASLEN. El índice de ADR de la bóveda y las historias AUTH-1, AUTH-2, AUTH-3, COM-1 y UXP-6 ganan su nota fechada.
  - **Sin hacer, fuera de lo autorizado:** la nota de T1-18, que vive en `01-Producto/Backlog/Cocotta_Backlog_Ola_1.md`; el registro de decisiones de la bóveda, que su guía pide antes de cerrar un pendiente; y `00-Inicio.md`, que da ADR-0011 como el siguiente identificador.
  - **Preguntas para el PO,** al aprobar: el correo ya registrado en el alta, un desvío de AUTH-1 (G2-N21 y ADR-0011); elegir otra zona horaria (G2-N20); la respuesta del onboarding en Ajustes; si los 30 días del alias cuentan desde el alta (ADR-0013); el ancho y la separación de los formularios; y que la contraseña pase una vez por la API en el alta, que ADR-0011 lee como compatible con «el backend nunca las maneja».
  - **Comprobaciones:** `pnpm format:check` sobre los ADR, y la prueba del catálogo en la bóveda. La revisión nativa no se ejecutó en este tramo: queda para el orquestador.
- 2026-11-25 · **T1 hecha, salvo una línea de ADR-0004: los avisos de M0 y la medida de partida.** Ruta: delegada, con el mismo redactor que T2. Un día de calendario, el 25/11/2026 (D-MEASURE). Commits `96e3b52` y `c655bf4`, separados de los de T2.
  - **El `afterEach` de `health.http.test.ts`** (`96e3b52`). Rojo, con una mutación: una prueba que falla antes de `start()` hacía que el gancho añadiera `TypeError: Cannot read properties of undefined (reading 'close')` sobre el fallo de verdad, y la prueba siguiente habría cerrado otra vez la app de la anterior. Verde: la app se guarda antes de `init`, se cierra solo si existe y se olvida al cerrarla, como en las pruebas de CORS y sin DSN. Con la mutación, solo queda el error de la propia prueba; sin ella, 2 de 2.
  - **La guarda contra un `COMMIT` en una semilla** (`c655bf4`), en el ejecutor que encontró CodeGraph, `apps/api/src/shared/database/seed-runner.ts`. Rojo: con un archivo que hace `COMMIT` y otro que falla después (`test/integration/fixtures/seeds/commit-inside`), el ejecutor nombraba el segundo, y la tabla del primero se quedaba con su fila (`{ fixture_committed: 1 }`), justo lo que ADR-0004 dice que no puede pasar; y las 16 pruebas nuevas de `findTransactionControl` fallaban porque la función no existía. Verde: el ejecutor lee todos los archivos antes de conectar y rechaza la carpeta, nombrando el archivo, si una sentencia empieza por `BEGIN`, `START TRANSACTION`, `COMMIT`, `END`, `ROLLBACK`, `ABORT` o `PREPARE TRANSACTION`. No cuentan las palabras de los comentarios, también anidados, de los textos y los identificadores entre comillas ni de los cuerpos entre `$$`. 17 pruebas unitarias y 11 de integración del ejecutor en verde, y el README de `seeds/demo` lo dice.
  - **Pendiente:** ADR-0004, en «Migraciones y semillas», sigue con «Un `COMMIT` dentro de un archivo rompería esa garantía, y nada lo impide: es una regla de revisión», y su tabla «Qué impone cada regla» no tiene la fila. No estaba entre los archivos autorizados al redactor. Propuesta: «… rompería esa garantía. Desde M2 (T1), el ejecutor lo impide: rechaza la carpeta antes de conectar si una sentencia de un archivo abre o cierra una transacción», y la fila «Ningún archivo de semillas abre ni cierra la transacción | El ejecutor, con pruebas unitarias y de integración | M2 (T1)».
  - **La medida de partida,** con lo ya medido en M1 y sin desplegar de nuevo:

    | Medida | Partida de M2 | De dónde |
    | --- | --- | --- |
    | Lighthouse en `v0.2.0`, mediana de tres pasadas | Rendimiento 90 (76, 97 y 90), accesibilidad 100, buenas prácticas 100 y SEO 82, frente a los umbrales 90, 100, 95 y 80 | M1, T8.5 (ejecución 45496544555) |
    | `End-to-end` en los PR | 6 min 16 s de mediana en M1 (18 ejecuciones), 11 min 23 s en las 5 últimas, de 2 min 49 s a 12 min 47 s; `pnpm test:stories`, 8 min 17 s de los 11 min 57 s de la última del #35 | M1, T8.1 |
    | La compilación de la web, sin DSN | JavaScript de 368,32 kB, 113,85 kB con gzip; CSS de 38,24 kB, 6,56 kB con gzip; precache de 12 entradas y 541,10 KiB; fuentes servidas, 256,68 kB | M1, T8.1 |

    Lo que M2 añadirá, medido en T2 con bundlejs: el SDK de Identity Platform, 32,6 kB con gzip en un trozo aparte (ADR-0011), y wouter, 3,0 kB con gzip (ADR-0012).

  - **Comprobaciones,** al cerrar T1: `pnpm format:check`, `pnpm lint` y `pnpm typecheck` sin errores; `pnpm test`, 61 archivos y 1.008 pruebas en verde; `docker info` respondía (Docker 29.8.0), y `pnpm test:coverage`, 65 archivos y 1.029 pruebas en verde, con `seed-runner.ts` al 100 % de líneas y la rama que queda, la de `messageOf` con algo que no es un `Error`, ya estaba sin cubrir. La revisión nativa no se ejecutó: queda para el orquestador.
- 2026-11-25 · **Las respuestas del PO a T2 y sus aprobaciones,** el mismo día. Ruta: delegada, con el mismo redactor. Un día de calendario (D-MEASURE).
  - **Siete decisiones nuevas** (tabla «Decisiones»): D-SIGNUPPASS, D-EMAILEXISTS, D-CODEATTEMPTS, D-TZPICK, D-ONBOARDINGAJUSTES, D-ALIASFIRST y D-FORMLAYOUT. La restricción de las contraseñas pasa a «nunca la guarda ni la registra; solo la pasa en el alta».
  - **Los ADR, aceptados:** ADR-0011, ADR-0012, ADR-0013 y la enmienda de CORS de ADR-0002, con sus índices en el repositorio y en la bóveda. ADR-0011 gana el contador de D-CODEATTEMPTS en el orden del alta, la prueba de D-SIGNUPPASS y el desvío aceptado de D-EMAILEXISTS; ADR-0013, D-ALIASFIRST.
  - **ADR-0004** dice ya que el ejecutor de las semillas impide un `COMMIT`, con su fila en «Qué impone cada regla», así que T1 queda hecha.
  - **G2 § 15, aprobada** (bóveda, `91b9235`): las 95 claves, aprobadas tal como estaban. Tres nuevas, en borrador: `alta.codigo.error.agotado` (D-CODEATTEMPTS), y `ajustes.onboarding.ayuda` y `ajustes.onboarding.hecho` (D-ONBOARDINGAJUSTES), que reutilizan `onboarding.pregunta`, `onboarding.opcion` y `onboarding.opcion.ayuda`. c6 y c10 cambian, la anatomía gana las medidas de D-FORMLAYOUT, el anexo A gana `form.max-width` como G2-T14, pendiente de G1, y el anexo C cierra G2-N20 y G2-N21. `node prueba_catalogo.mjs`: 0 fallos, tras un rojo de 96 fallos al aprobar las claves antes de cambiar la prueba; la copia es idéntica byte a byte.
  - **En la bóveda** (`32f646d`): TFM-17 en el registro de decisiones, con las reglas del alias que cierran P-39, que lo cita; P-50 con el contador de los códigos; `00-Inicio.md` con TFM-18 y ADR-0014 como siguientes identificadores; la nota de T1-18 con D-ACCSYNC; y las de AUTH-1 y UXP-6 con D-EMAILEXISTS y D-ONBOARDINGAJUSTES.
  - **Comprobaciones:** `pnpm format:check`, la prueba del catálogo y la lectura de cada archivo cambiado. La revisión nativa no se ejecutó: queda para el orquestador.
- 2026-11-25 · **Los tres últimos textos y la revisión nativa del tramo 1.**
  - **Los tres textos en borrador,** aprobados por el PO el mismo día. Quedan aprobadas las 98 claves de G2 § 15. En la bóveda va `dc23e30`, con la prueba del catálogo en 0 fallos y la copia idéntica.
  - **La revisión nativa** de `4c3fbb0` a `67f0375` (`review-a2718914933401a5`): riesgo medio por el cambio en `seed-runner.ts`, 953 líneas, con el consentimiento del PO y la lente de fiabilidad. Aprobada sin correcciones y reconocida.
- 2026-11-25 · **T3 hecha: la base de datos en la API.** Ruta: delegada, con un redactor, porque lee más de 4 archivos y escribe más de 2 no triviales. Un día de calendario, el 25/11/2026 (D-MEASURE). Commits `b6f4d57` (el _pool_, `DATABASE_URL` y `createApp`; 449 líneas añadidas y 22 quitadas) y `9afc000` (las tablas y el tipo `Database`; 1.066 y 13), más el de este documento.
  - **El _pool_** (`b6f4d57`). `parseDatabaseUrl` (`shared/database/database-url.ts`) lee `DATABASE_URL` antes de crear la app, como `parsePort`, y falla con `DATABASE_URL_MISSING` o `DATABASE_URL_INVALID`, los dos primeros códigos de `CODES` de la API: un `CodedError` sin el valor y sin causa, porque el error de `new URL()` guarda la URL en su `input`. Rechaza también un espacio o un salto de línea alrededor, el error típico de copiar un secreto con `echo`. `DatabaseModule.forRoot` abre un solo _pool_ global y llama a `destroy()` en `onApplicationShutdown`, después de cerrar el servidor HTTP. `AppModule.forRoot` lo añade a las rutas, y `AppModule` solo sigue sirviendo para el OpenAPI y las pruebas HTTP, sin base de datos. `main.ts` solo lee el entorno y llama a `createApp` (`src/create-app.ts`), que monta CORS, los ganchos de apagado y el _pool_. Compose pasa `DATABASE_URL` al servicio `api`.
  - **Las tablas** (`9afc000`), en tres migraciones con su bajada:

    | Tabla | Columnas | Restricciones |
    | --- | --- | --- |
    | `alias_keys` | `key` (`text`, `COLLATE "C"`), clave primaria. Nada más | No vacía. Un _trigger_ rechaza borrar o cambiar una fila |
    | `accounts` | `id` (`text`); `alias`; `alias_key`; `alias_changed_at` (`timestamptz`); `time_zone`; `pending_time_zone` y `pending_time_zone_starts_on` (`date`); `onboarding_answer`; `accessibility_preferences` (`jsonb`); `deletion_protected` (`boolean`, `false`); `created_at` y `updated_at` | `id` de 1 a 128; la forma del alias (de 3 a 24 de los 39 caracteres, en NFC, sin punto en los extremos ni dos seguidos); `alias` y `alias_key` únicos; `alias_key` apunta a `alias_keys` sin cascada; zona no vacía; zona pendiente y su día, las dos o ninguna, y distinta de la actual; `gusto` o `diario`; ACC-1 con los cinco campos de v1 y sus valores. Un _trigger_ mueve `updated_at`, y otro rechaza borrar una cuenta protegida |
    | `invitations` | `code_hash` (`bytea`), clave primaria; `created_at`, `expires_at` y `used_at` (`timestamptz`); `taken_email_attempts` (`smallint`, 0) | 32 bytes de SHA-256; caduca después de crearse y como mucho 336 horas después; se usa entre su creación y su caducidad; de 0 a 3 intentos; con 3, nunca se usa |

  - **Las elecciones, con su motivo** (en los comentarios de cada migración):
    - **`alias_keys` sin `created_at`,** aunque el encargo lo nombraba: ADR-0013 § 6 dice «Nada más», y P-49 dice que la clave se queda «sin fecha». Con las fechas de cada cuenta, la de la clave diría de quién fue. Añadirla sería una migración pequeña, pero antes tendría que cambiar ADR-0013.
    - **`id` es `text`, no `uuid`:** el _guard_ busca el `uid` de cualquier token válido, también uno creado a mano en la consola, y esa búsqueda tiene que no encontrar nada, no fallar. El límite de 128 es el de `createUser`.
    - **`alias` también es único,** aunque la clave ya hace chocar dos alias iguales: con una versión nueva de Unicode, el mismo alias podría tener otra clave (ADR-0013, «Consecuencias»).
    - **`COLLATE "C"` en las claves:** se comparan byte a byte, y su índice no depende de las reglas del idioma del sistema, que una actualización puede cambiar.
    - **La zona pendiente con un `date`,** el primer día local, en la zona actual, en que manda la nueva: G2 la enseña como fecha (`ajustes.zona.pendiente`). Por eso un `date` llega ahora como texto `AAAA-MM-DD`: `pg` lo convertiría en la medianoche de la zona del servidor.
    - **ACC-1 en un solo `jsonb`,** con la forma v1 exacta, porque la web guarda las cuatro elecciones de una vez y gana la última (D-ACCSYNC). `null` hasta el primer inicio de sesión.
    - **`gusto` y `diario`,** los valores de `onboarding.opcion` del catálogo, sin traducirlos a otro nombre.
    - **Sin valor por defecto en `alias_changed_at` ni en los instantes de la invitación:** los escribe la API, o el script de T9, con el mismo reloj que comprueba los 30 días o los 14 días. Uno de la base de datos y otro de la API podrían no cuadrar por un instante.
    - **`code_hash` es la clave primaria:** es único, no cambia y nada apunta a la invitación. Un `bytea` de 32 bytes, para que un código en claro no quepa.
    - **Los 14 días como un máximo de 336 horas:** sumar días a un instante depende de la zona de la sesión con el cambio de hora; sumar horas, no. `expires_at` es el primer instante en que el código ya no vale.
    - **`taken_email_attempts`,** un nombre que dice qué cuenta, para que nadie lo sume con otro fallo (D-CODEATTEMPTS).
    - **Tres _triggers_** para lo que protege a una persona: ninguna clave de alias se borra ni cambia, la cuenta del README no se borra y `updated_at` se mueve solo. El código ya lo evita; el _trigger_ para un error del código o una consulta a mano. `TRUNCATE` no está bloqueado, para que una restauración de la demo siga siendo posible.
    - **Sin `packages/domain`:** la API no depende de ese paquete, y añadirlo era una dependencia nueva. Los tipos de ACC-1 y del onboarding viven en `shared/database/database.ts`.
  - **Rojo y verde.** Las pruebas unitarias nuevas fallaron primero porque los módulos no existían (3 archivos); después, 71 pruebas en 8 archivos. Con mutaciones: sin `enableShutdownHooks()`, la prueba de SIGTERM falla («expected [] to have a length of 1»); sin `destroy()`, fallan la del módulo, la de `createApp` y la de integración, que ve una conexión abierta. Las de integración de las tablas fallaron antes de las migraciones, 91 de 92 con «relation … does not exist»; la que pasaba es la comprobación de tipos, que impone `tsc` (quitar `id` de su lista da TS2349). Con las migraciones, 8 archivos y 115 pruebas en verde.
  - **En Compose,** con `pnpm test:e2e`: `migrate` aplica las tres migraciones; `docker compose stop api` tarda 865 ms y termina con 143, como los 0,8 s de M0 (ADR-0004); y la imagen, con un `DATABASE_URL` sin base de datos, termina con 1, escribe `DATABASE_URL_INVALID` y no la contraseña.
  - **Comprobaciones,** al cerrar T3: `pnpm format:check`, `pnpm lint` y `pnpm typecheck` sin errores; `pnpm test`, 64 archivos y 1.033 pruebas en verde; `docker info` respondía (Docker 29.8.0), y `pnpm test:coverage`, 72 archivos y 1.148 pruebas en verde, con 99,87 % de sentencias, 98,01 % de ramas, 100 % de funciones y 100 % de líneas; `pnpm check:no-coverage-ignore`, ninguno en 143 archivos; `pnpm openapi:check`, al día; `pnpm test:e2e`, 45 pruebas en verde, y después `docker compose down` sin `-v`. La revisión nativa no se ejecutó: queda para el orquestador.
  - **Avisos cerrados** del grupo M2 de «Avisos abiertos al cerrar M1» (`odd/tasks/m1-marca-accesibilidad.md`, «API y datos, de M0»), que no se editó porque no estaba entre los archivos autorizados:
    - **cada tabla nueva entra en el tipo `Database`:** lo comprueba `test/integration/database/schema.test.ts`;
    - **el módulo que abre el _pool_ llama a `destroy()` al apagarse:** `DatabaseModule`, con sus pruebas;
    - **nada detectaba que se quitara `enableShutdownHooks()`:** ahora falla la prueba de SIGTERM de `createApp`.

    Sigue abierto el cuarto, el segundo secreto con la conexión agrupada de Neon, que es de T14.

  - **Corregido en la regla de la API:** el comando para crear una migración necesita `-j sql`; sin él, `node-pg-migrate` crea un archivo de JavaScript (comprobado al crear estas tres).
- 2026-11-26 · **La revisión nativa del tramo 2,** de `b6f4d57` a `2abaa92` (`review-1f3a1a1fc759a08d`): riesgo medio por el cambio en `.claude/rules/api.md`, 1.591 líneas, con el consentimiento del PO y la lente de fiabilidad. Aprobada sin correcciones y reconocida. `pnpm test`, repetido por el orquestador: 1.033 de 1.033. `alias_keys` queda sin `created_at`, como dicen ADR-0013 y P-49: el encargo que lo pedía estaba mal.
- 2026-11-26 · **El PO da el permiso para T4:** descargar `confusables.txt` de Unicode 18.0.0 (`https://www.unicode.org/Public/18.0.0/security/confusables.txt`) y la licencia (`https://www.unicode.org/license.txt`), a `packages/domain/vendor/unicode-18.0.0/` (ADR-0013 § 4).
- 2026-11-26 · **T4 hecha: el dominio.** Ruta: delegada, con un redactor, porque lee más de 4 archivos y escribe más de 2 no triviales. Un día de calendario, el 26/11/2026 (D-MEASURE). Rama `feat/m2-domain`, desde `develop` en `c00ae5f`. Commits `753f719` (los datos de Unicode, solos; 30 líneas sin contarlos), `d4f068c` (el alias; 970 añadidas y 67 quitadas, 96 de ellas del módulo generado), `c62b16f` (la zona horaria y el cambio del alias; 707) y `fba2c9c` (la invitación y la contraseña; 594 y 1), más el de este documento.
  - **Los archivos de Unicode,** descargados sin tocar con el permiso del PO, en `packages/domain/vendor/unicode-18.0.0/`:

    | Archivo | Tamaño | SHA-256 |
    | --- | --- | --- |
    | `confusables.txt` | 763.128 bytes | `6ed3ee967c9dfdf6677d563c9985182fbc50a2efb7d6059cd57b2e2ce18f5b92` |
    | `LICENSE.txt` | 1.995 bytes | `e7a93b009565cfce55919a381437ac4db883e9da2126fa28b91d12732bc53d96` |

    `confusables.txt` dice «Version: 18.0.0» y «Date: 2026-08-06», y trae 6.712 entradas, todas de tipo `MA`, con finales LF y sin BOM. `LICENSE.txt` es la Unicode License v3. El SHA-256 del _blob_ confirmado es el mismo. Su `README.md` da el origen, el tamaño y el SHA-256; Prettier no los toca (`.prettierignore`) y un `.editorconfig` en `vendor/` impide que el editor les quite los espacios del final, que algunas líneas tienen.

  - **El alias** (`d4f068c`), como dice ADR-0013:
    - `parseAliasFormat` sigue con su nombre: NFC, los caracteres, de 3 a 24 y los puntos, en ese orden. `parseAlias` añade los reservados y devuelve la forma guardada y su clave. «No disponible» queda para T7, que pregunta a `alias_keys`. Cada violación tiene su error de G2 § 15: `invalid_characters` (`alias.error.caracteres`), `too_short` (`corto`), `too_long` (`largo`), `misplaced_dot` (`puntos`) y `reserved` (`reservado`).
    - **Cambios de comportamiento,** que ADR-0013 ya pedía: una «ñ» escrita como «n» y la tilde se acepta como «ñ»; el texto vacío es `too_short`, porque G2 no tiene un error de vacío, y desaparece la violación `empty`. NFC también convierte el signo de kelvin en «K», así que se guarda como «k»; ADR-0013 § 1 lo dice ahora.
    - **La clave:** el esqueleto de UTS #39 18.0.0 (NFD, quitar `Default_Ignorable_Code_Point` con la propiedad de JavaScript, los prototipos y NFD) y un confusable propio, «O» → «o». **De los caracteres permitidos, solo tres tienen entrada en la tabla:** «0» da «O», en mayúscula; «1» da «l»; y «m» da «rn». Los demás, también la tilde de la «ñ» y el acento de «anónimo», son su propio prototipo. Por eso «rnarta» choca con «marta», «1ola» con «lola» y, con el confusable propio, «c0cotta» con «cocotta»; «peña» y «pena», no. La tabla tampoco junta «vv» con «w», ni «cl» con «d», ni «i» con «l».
    - **El módulo generado** (`src/alias/confusables.generated.ts`) tiene los prototipos de 40 caracteres, con el aviso de Unicode arriba. Lo escribe `scripts/generate-confusables.mjs` (`pnpm --filter @cocotta/domain run confusables:generate`), que lee los caracteres y los reservados de `src/alias/alias-lists.ts`, el mismo archivo que el dominio, y se para ante cualquier línea de la tabla que no entienda. Un carácter sin prototipo en el dominio hace fallar la clave, en lugar de quedarse como el suyo.
    - **Las tres pruebas de ADR-0013 § 4,** comprobadas con una mutación cada una: un byte de la cabecera de `confusables.txt` cambiado hace fallar la del SHA-256; un comentario del módulo, la de la salida del script; y «m» con su propio prototipo, la de los prototipos fijados y siete más.
  - **La zona horaria y el cambio del alias** (`c62b16f`):
    - `parseTimeZone` usa `Intl`, que es parte de JavaScript y no lee nada de la máquina si recibe la zona. Rechaza los desplazamientos como «+01:00», que `Intl` acepta, y guarda el nombre que da `Intl`: «europe/madrid» se guarda como Europe/Madrid, y Node 24 guarda Asia/Kolkata como Asia/Calcutta.
    - `nextLocalDay` da el día en que empieza un cambio, el siguiente día local en la zona en vigor; `effectiveTimeZone`, la zona en vigor en un instante; y `scheduleTimeZoneChange`, lo que guarda la cuenta: asienta antes un cambio pendiente que ya empezó, cancela el pendiente si se pide la zona en vigor y nunca deja la pendiente igual a la actual, como pide la tabla.
    - `aliasChangeWindow` compara días locales: el primer día permitido es el del último cambio más 30, y el alta cuenta (D-ALIASFIRST). Probado con el cambio de hora de Madrid y con Santiago de Chile, donde el 6/9/2026 no tiene 00:00.
    - `localDateOf` y `addDays` (`src/time-zone/local-date.ts`) son los días locales que también usarán las marcas.
  - **La invitación y la contraseña** (`fba2c9c`):
    - **El código:** 24 símbolos de la base 32 de Crockford (sin «I», «L», «O» ni «U»), en seis grupos de cuatro. Son 120 bits: la tabla de T3 guarda un SHA-256 de 32 bytes sin sal, y NIST SP 800-63B solo admite guardar así un secreto de 112 bits o más; por debajo pide sal y un esquema de contraseñas. Quien escribe «O», «I» o «L» obtiene el dígito que parece, y solo cuentan letras y dígitos ASCII. `invitationCodeFromRandom` recibe los 24 bytes aleatorios del script de T9, sin sesgo, porque 256 es 8 × 32.
    - **El _hash_ no está en el dominio,** que no tiene tipos de Node: el puerto que lo calcula es de los casos de uso de la API (ADR-0004), en T7, sobre la forma canónica en UTF-8.
    - `checkInvitation` responde en el orden de ADR-0011: usada, agotada, caducada y no existe, con `expires_at` como primer instante en que ya no vale. `invitationExpiresAt` suma 336 horas, e `isInvitationSpent` dice si el contador llegó a 3 (D-CODEATTEMPTS).
    - `checkPassword`: de 12 a 4.096 puntos de código, como cuenta NIST, sin normalizar, porque Identity Platform guarda la contraseña tal como le llega y la web inicia sesión con lo que se escribe. Sin reglas de composición, y la respuesta es siempre uno de tres valores fijos, así que nunca lleva la contraseña.
  - **Rojo y verde.** Las pruebas del formato del alias dieron 18 fallos con el código anterior (el mínimo de 3, los puntos, NFC y la forma que pide la tabla); las de los demás módulos fallaron primero porque no existían. Con el código, 318 pruebas en 10 archivos, al 100 % de sentencias, ramas, funciones y líneas. Las propiedades de fast-check comparan la clave con las equivalencias de la tabla, rechazan cualquier variante de un reservado, comprueban que lo que se guarda cumple las restricciones de T3 y que un cambio de zona nunca mueve el día de hoy.
  - **Comprobaciones,** al cerrar T4: `pnpm format:check`, `pnpm lint` y `pnpm typecheck` sin errores; `pnpm test`, 73 archivos y 1.277 pruebas en verde; `pnpm test:domain`, 10 archivos y 318 pruebas, al 100 %; `pnpm check:no-coverage-ignore`, ninguno en 167 archivos; `pnpm lint:control`, 14 reglas. **`pnpm test:coverage` no se ejecutó:** Docker no estaba arrancado (`docker info` no encuentra el servicio), y el encargo pedía no arrancarlo. La revisión nativa no se ejecutó: queda para el orquestador.
  - **Para las tareas siguientes:**
    - **T7:** el puerto del _hash_ del código; la condición `created_at <= now` en el `UPDATE` que gasta el código, porque la restricción `invitations_used_in_time` fallaría si el reloj de la API va por detrás del del script; y `scheduleTimeZoneChange` para `PATCH /me`.
    - **T11:** la web puede usar `parseAliasFormat` sin el módulo de los confusables, y tiene que limitar la contraseña a 4.096 caracteres, porque `too_long` no tiene texto en G2.
    - **T12:** comparar la zona del dispositivo con la de la cuenta después de pasar las dos por `Intl` del navegador, porque cada motor nombra a su manera algunas zonas (Asia/Kolkata y Asia/Calcutta).
  - **Sin hacer, fuera de lo autorizado:** ADR-0013 § 5 pide el aviso de Unicode también «en las licencias de terceros del repositorio», que hoy es el apartado «Licencia» del `README.md` de la raíz; ADR-0011 podría anotar la forma del código.
  - **Preguntas para el PO:**
    - **La contraseña:** NIST SP 800-63B-4, que sustituye a la revisión 3 desde el 1/8/2025, pide al menos 15 caracteres cuando la contraseña es el único factor, como aquí (§ 3.1.1.2). D-PASSWORD cita NIST con 12. ¿Se quedan los 12 o pasan a 15? Cambiarlo toca D-PASSWORD, ADR-0011, dos textos de G2 y la política de Identity Platform (T14).
    - **Los reservados:** ADR-0013 («Consecuencias») deja para T4 y el PO si la lista necesita más entradas, porque solo chocan las variantes confusables. Hoy «cocotta_oficial» o «soporte_cocotta» se aceptan. ¿Se añaden entradas?
- 2026-11-26 · **Las respuestas del PO a T4, aplicadas** el mismo día, en la misma rama: D-PASSWORD15 y D-ALIASBRAND (tabla «Decisiones»), y los dos pendientes que quedaban fuera de lo autorizado. Ruta: delegada, con el mismo redactor. Un día de calendario (D-MEASURE).
  - **Antes, una corrección** (`94f03b5`; 22 líneas cambiadas): las pruebas del alias, de la clave y de la contraseña tenían como caracteres literales las marcas que se combinan, los de ancho cero, los de dirección, el signo de kelvin y una «а» cirílica, que no se ven o no se distinguen de las latinas. Ahora son escapes `\u…`, como antes de T4. Las pruebas no cambian de sentido: 318 en verde.
  - **D-PASSWORD15** (`fcf22f6`; 35 añadidas y 32 quitadas): `PASSWORD_MIN_LENGTH` es 15. Rojo: con el mínimo de 12, fallaron 4 pruebas (el mínimo publicado y las contraseñas de 12, 13 y 14 puntos de código); verde con 15. ADR-0011 pone 15 en la política de Identity Platform, dentro de su margen de 6 a 30, y cita NIST SP 800-63B-4 § 3.1.1.2, comprobado en `https://pages.nist.gov/800-63-4/sp800-63b/authenticators/` el 26/11/2026.
  - **D-ALIASBRAND** (`74ed1f9`; 92 y 16): `BRAND_ALIAS` en `alias-lists.ts`, y `parseAlias` rechaza como `reserved` toda clave que contenga la de «cocotta». Rojo: 9 fallos (la constante, siete alias como «cocotta_oficial» o «la_c0c0tta_de_ana», y la propiedad); verde después. Dos propiedades nuevas: cualquier alias construido alrededor de una forma de «cocotta» que se lee como ella se rechaza, y un alias cuya clave no la contiene recibe la misma respuesta que sin la regla. «soporte_tecnico», «admin2» y «coco_tta» se siguen aceptando. ADR-0013 § 2 y «Consecuencias» lo dicen.
  - **Los pendientes** (`995132e`; 14): el apartado «Licencia» del `README.md` nombra los datos de Unicode y el módulo generado bajo la Unicode License v3 (ADR-0013 § 5), y ADR-0011 anota la forma del código de invitación.
  - **En la bóveda** (`148298b`; 40 y 27): los dos textos de G2 § 15, con la misma voz y en borrador pendiente de la aprobación del PO:
    - `cuenta.campo.contrasena.ayuda`: «Al menos 15 caracteres. No hace falta mezclar mayúsculas, números ni símbolos: una frase que recuerdes sirve.»
    - `cuenta.contrasena.error.corta`: «Error: la contraseña necesita al menos 15 caracteres.»

    § 15 cambia su estado, c6 y la nota de «Textos», y gana su entrada en el registro de cambios. La prueba del catálogo espera ahora esos dos borradores, 15 en los dos textos y ningún 12. **Ya fallaba antes de este cambio:** `dc23e30` aprobó en el catálogo los tres textos de D-CODEATTEMPTS y D-ONBOARDINGAJUSTES, pero la prueba los seguía esperando como borradores, y daba 3 fallos; `prueba_catalogo.txt` no se había regenerado y seguía diciendo 0. Rojo, con la prueba nueva y el catálogo viejo: 4 fallos. Verde: 0 fallos, la copia `icu_g2.json` idéntica byte a byte (`cmp`) y `prueba_catalogo.txt` regenerado.

  - **Comprobaciones:** `pnpm format:check`, `pnpm lint` y `pnpm typecheck` sin errores; `pnpm test`, 73 archivos y 1.297 pruebas en verde; `pnpm test:domain`, 10 archivos y 338 pruebas, al 100 % de sentencias, ramas, funciones y líneas; `pnpm check:no-coverage-ignore`, ninguno en 167 archivos. Docker ya respondía (29.8.0), y `pnpm test:coverage`: 81 archivos y 1.412 pruebas en verde, con 99,88 % de sentencias, 98,2 % de ramas, 100 % de funciones y 100 % de líneas. La revisión nativa no se ejecutó: queda para el orquestador.
  - **Pregunta para el PO:** NIST SP 800-63B-4 también exige («SHALL», § 3.1.1.2) comparar la contraseña con una lista de contraseñas comunes, esperables o filtradas, y D-PASSWORD no lo pide. ¿Se añade, por ejemplo en T7, o queda como desvío escrito en ADR-0011?
- 2026-11-26 · **Los dos textos de la contraseña, aprobados** por el PO (bóveda, `126516f`): el error tal cual y una ayuda nueva, «Al menos 15 caracteres. Puedes usar una frase con espacios, como tres o cuatro palabras que recuerdes.»
- 2026-11-26 · **D-PASSWORDWORDS: las palabras del contexto en la contraseña, sin lista.** Ruta: delegada, con el mismo redactor, porque escribe en dos repositorios y en más de 2 archivos no triviales.
  - **Por qué no hay lista** (tabla «Decisiones»). El PO había pedido el 26/11/2026 la lista de las 100.000 contraseñas más usadas del NCSC, filtrada a las de 15 o más (D-PASSWORDLIST), y el redactor se detuvo antes de incorporarla:
    - la web del NCSC deja reutilizar su contenido con la Open Government Licence v3.0, y Have I Been Pwned no pone condiciones a Pwned Passwords;
    - pero la OGL v3.0 no cubre los datos personales, y entre las 331 entradas de 15 o más hay una con forma de dirección de correo personal y muchas con forma de nombre y apellidos, a menudo con un año.

    El PO decidió entonces no adoptar ninguna lista. Las fuentes y las razones están en ADR-0011. La copia descargada para revisarla estaba fuera del repositorio y se borró.

  - **La regla** (`a6d7e6f`; 284 añadidas y 36 quitadas, 60 de ellas en ADR-0011). `checkPassword(password, context?)` recibe, si se conocen, el alias y el correo (`PasswordContext`), y rechaza con `contains_context` una contraseña que contenga «cocotta», que se comprueba siempre, el alias o la parte del correo antes de su última «@», o el correo entero si no tiene ninguna. La longitud se sigue comprobando primero.
    - **La comparación:** sin distinguir mayúsculas, con `toLowerCase`, y en NFC, solo para comparar. Lo que se cuenta y lo que se envía no cambia.
    - **Las palabras cuentan desde 4 puntos de código** (`PASSWORD_CONTEXT_MIN_LENGTH`), medidos en la forma que se compara. Una palabra vacía o muy corta nunca rechaza todo: «ana» no rechaza «una banana muy grande». Un alias de 3 caracteres no se comprueba.
    - **La respuesta** sigue siendo uno de cuatro valores fijos, sin la contraseña. `index.ts` exporta la constante y el tipo nuevos, y `checkPassword(password)` sigue valiendo, porque el contexto es opcional.
  - **Rojo y verde.** Con la regla anterior, 14 de las 44 pruebas de la contraseña fallaron: la constante, «cocotta» en cuatro posiciones, el alias, el correo, la última «@», el correo sin «@», NFC y la propiedad. Verde: 44 de 44.

    Con mutaciones, dos sobrevivieron al principio: el correo sin «@» cortado en su último carácter y `indexOf` en lugar de `lastIndexOf`. Dos ejemplos nuevos las matan. Las demás fallan todas: el mínimo en 3, sin NFC, sin minúsculas, el mínimo en 0, `every` en lugar de `some` y una palabra que falta tomada como encontrada.

    Tres propiedades de fast-check:
    - una palabra de 4 o más, en cualquier caja y con lo que lleve alrededor, se rechaza;
    - una de menos de 4 nunca cambia la respuesta;
    - el contexto solo puede añadir `contains_context`.

  - **ADR-0011:** el apartado de la contraseña cita NIST SP 800-63B-4 como buena práctica, no como requisito, y nombra el art. 32 del RGPD como la norma que obliga. Gana dos apartados:
    - «Las palabras del contexto», con la comparación y dónde se comprueban: en el alta, en la API; en la web, antes de enviar, también en c9, donde solo la aplica la web. Identity Platform no lo hace;
    - «Sin lista de contraseñas comunes», con sus cuatro razones.

    También ganan entradas las alternativas, las consecuencias, los supuestos comprobados y las fuentes. D-PASSWORD15, en la tabla «Decisiones», ya dice «la buena práctica que recomienda».

  - **En la bóveda** (`34dd1db`; 44 añadidas y 17 quitadas): `cuenta.contrasena.error.contexto`, «Error: la contraseña no puede contener «cocotta», tu alias ni tu correo.», en borrador pendiente de la aprobación del PO, con su `uso`, que cita G2 § 15. § 15 cambia su estado, c6, «Textos» y su tabla, y gana su entrada en el registro de cambios. El `uso` de `cuenta.contrasena.error.corta` ya no dice que no hay otra regla.

    Rojo: con la prueba nueva y el catálogo viejo, 3 fallos (las 99 claves, el mensaje de estado en minúscula y el texto fijado). Verde: `node prueba_catalogo.mjs > ../icu/prueba_catalogo.txt` termina con 0 y 0 fallos, y la copia `icu_g2.json` es idéntica byte a byte (`cmp`).

  - **Comprobaciones:** `pnpm format:check`, `pnpm lint` y `pnpm typecheck` sin errores. `pnpm test`: 73 archivos y 1.321 pruebas en verde. `pnpm test:domain`: 10 archivos y 362 pruebas, al 100 % de sentencias, ramas, funciones y líneas. `pnpm check:no-coverage-ignore`: ninguno en 167 archivos. Docker respondía (29.8.0), y `pnpm test:coverage` dio 81 archivos y 1.436 pruebas en verde, con 99,89 % de sentencias, 98,23 % de ramas, 100 % de funciones y 100 % de líneas. La revisión nativa no se ejecutó: queda para el orquestador.

- 2026-11-26 · **El texto de las palabras del contexto, aprobado.** El PO aprueba `cuenta.contrasena.error.contexto` tal como está («Error: la contraseña no puede contener «cocotta», tu alias ni tu correo.»). En la bóveda, `3654d3b`; la prueba del catálogo sale con código 0. La fecha de D-PASSWORDWORDS se corrige al 26/11/2026, el día en que el PO la tomó (`5385296` y, en la bóveda, `15a17ad`).

- 2026-11-29 · **La revisión nativa del tramo 3, en cuatro partes,** cada una con el consentimiento del PO, con riesgo medio y la lente de fiabilidad:

  | Parte | Commits | Revisión | Resultado |
  | --- | --- | --- | --- |
  | 1 | `753f719`, los datos de Unicode | — | Sin revisión nativa: sus 9.931 líneas superan el límite de contexto (`lens_context_budget_exceeded`) y no se pueden partir. No se creó ninguna autoridad. La cubre la prueba que fija su SHA-256 frente al archivo oficial |
  | 2 | `d4f068c`, la regla del alias | `review-fcb83073405c7894` | Aprobada tras una corrección |
  | 3 | `c62b16f` y `fba2c9c` | `review-1399b61849a49aad` | Aprobada sin correcciones |
  | 4 | `f145a0a` a `9073a15` | `review-36ce212864a0490c` | Aprobada sin correcciones |
  - **El hallazgo de la parte 2** era falso. Decía que la prueba del esqueleto esperaba una «ñ» precompuesta y que fallaría. En `d4f068c`, el valor esperado ya era «n» más U+0303, y la prueba pasaba; pero las dos formas se ven iguales en pantalla.
  - **La corrección obligatoria** (`ce2c9f2`, sobre `d4f068c`): los caracteres invisibles de esa prueba, como escapes `\u`, el mismo cambio que `94f03b5` hace después en la rama. Pasan 18 de 18. El validador dirigido la aprobó. La punta ya tiene esos escapes, así que la corrección no se lleva a la rama.

- 2026-11-29 · **El tramo 3, fusionado** en `develop` con el PR #43 (`9e17c90`).
- 2026-11-29 · **T5 hecha: el puerto `IdentityProvider` y su adaptador de Firebase.** Ruta: delegada, con un redactor, porque es sensible para la seguridad, escribe más de 2 archivos no triviales y lee más de 4. Un día de calendario, el 29/11/2026 (D-MEASURE). Rama `feat/m2-identity`, desde `develop` en `9e17c90`. Commits `f48c529` (la negativa a arrancar; 291 líneas) y `29173a7` (el puerto, el adaptador y sus pruebas; 1.143 añadidas y 14 quitadas, sin las 387 del lockfile), más el de este documento.
  - **La dependencia,** con el permiso del PO: `firebase-admin` 14.5.1, con licencia Apache-2.0 y publicada el 12/11/2026, que trae 47 paquetes.
    - **`ignoredOptionalDependencies`** deja fuera `@google-cloud/firestore` y `@google-cloud/storage`, sus dependencias opcionales, que la API nunca carga. En pnpm 11 es el ajuste vigente. La documentación de pnpm 12 lo da por obsoleto en favor de `overrides` con `:optional`, que llegó en la 12.17: al subir de versión, hay que cambiarlo.
    - **`@firebase/util` trae un script de instalación** para Firebase App Hosting: con `FIREBASE_WEBAPP_CONFIG`, puede pedir esa configuración a Google y la escribe en el paquete, con los hosts de los emuladores de ese momento. `allowBuilds` lo deja sin ejecutar, y el paquete conserva su valor por defecto, que no devuelve nada.
    - **`testcontainers` 12.2.2** pasa a dependencia de desarrollo directa de la API, para construir la imagen del emulador. Ya estaba en el lockfile, en la misma versión, como dependencia de `@testcontainers/postgresql`: no se descarga nada nuevo.
    - `pnpm audit --prod`: ninguna vulnerabilidad conocida. La CI usa Snyk, que no se ejecutó aquí.
  - **La negativa a arrancar** (`f48c529`): `readIdentitySettings` (`accounts/adapters/identity/identity-settings.ts`) se lee en `main.ts`, como `parsePort`.
    - **`FIREBASE_PROJECT_ID`,** siempre obligatoria, con la regla de Google para un ID de proyecto. El nombre dice el proveedor y qué es, y no es ninguno de los que el Admin SDK lee por su cuenta (`GOOGLE_CLOUD_PROJECT` y `GCLOUD_PROJECT`): la API pasa el proyecto siempre, y nada lo adivina de la máquina.
    - **`FIREBASE_AUTH_EMULATOR_HOST`** impide arrancar si existe `K_SERVICE`, también vacía, o si el proyecto no empieza por `demo-`, y también si está vacía o no es `host:puerto`. `NODE_ENV` no cuenta. Cada mensaje nombra la variable, y repite el proyecto o el host, que no son secretos.
    - **Comprobado fuera de las pruebas:** la API compilada termina con código 1 y el mensaje en los tres casos (Cloud Run, un proyecto real y sin proyecto), y la imagen de Compose con `K_SERVICE`, también.
  - **El puerto** (`accounts/application/ports/identity-provider.ts`), con su _token_ `IDENTITY_PROVIDER` y sin tipos de NestJS ni de Firebase:
    - `verifyIdToken(token, { checkRevoked })` devuelve el `uid`, `emailVerified` y `signedInAt`, que es `auth_time`, en segundos enteros;
    - `createUser({ uid, email, password })` recibe el `uid`, porque ADR-0011 dice que lo genera la API, y devuelve el que guardó Identity Platform;
    - `deleteUser(uid)` y `revokeRefreshTokens(uid)`.
  - **El correo de verificación, conciliado con ADR-0011:** el Admin SDK no envía correos, y la web llama a `sendEmailVerification`. Así que la parte de la API es solo leer `emailVerified` del token, y el puerto no tiene ninguna operación de correo. Una prueba de integración recorre con el emulador lo que hará la web: pide el correo, sigue el código de su enlace y comprueba que solo un token posterior dice `true`.
  - **El adaptador** (`firebase-identity-provider.ts`) y `IdentityModule.forRoot`, global como `DatabaseModule`:
    - **una app de Firebase con nombre propio,** `cocotta-api`, que el módulo borra al apagarse, también con SIGTERM. `docker compose stop api` tarda 850 ms y termina con 143, como en T3;
    - **`getAuth` lee la variable del emulador una sola vez,** al crear el servicio (comprobado en el código de 14.5.1), y el módulo lo crea al arrancar;
    - **cada error del SDK es un `CodedError` sin causa,** porque el error del SDK guarda la petición, con la contraseña y el correo. Los códigos nuevos de `CODES`:

      | Código | Error del SDK |
      | --- | --- |
      | `IDENTITY_TOKEN_INVALID` | `auth/argument-error`: mal formado, mal firmado o de otro proyecto |
      | `IDENTITY_TOKEN_EXPIRED` | `auth/id-token-expired` |
      | `IDENTITY_TOKEN_REVOKED` | Al verificar: `auth/id-token-revoked`, `auth/user-disabled` y `auth/user-not-found` |
      | `IDENTITY_EMAIL_EXISTS` | `auth/email-already-exists` |
      | `IDENTITY_USER_NOT_FOUND` | Al borrar o revocar: `auth/user-not-found` |
      | `IDENTITY_PROVIDER_UNAVAILABLE` | `app/network-error` y `app/network-timeout` |
      | `IDENTITY_PROVIDER_FAILED` | Cualquier otro error, también uno sin código |

  - **El emulador en Testcontainers** (`test/integration/support/firebase-auth.ts`): construye `docker/firebase-auth`, sin imágenes de terceros, y espera a que responda. El proyecto sale del `Dockerfile`, y la prueba falla si Compose da otro a la API. Las cuentas se borran por la API REST del emulador antes de cada prueba del adaptador. La imagen se llama `cocotta-firebase-auth-test` y se queda en la máquina, 911 MB, para no instalar `firebase-tools` en cada ejecución: la primera tardó 98 s, y las siguientes, 11 s. `docker image rm cocotta-firebase-auth-test` la borra.
  - **En Compose,** el servicio `api` recibe `FIREBASE_PROJECT_ID: demo-cocotta` y `FIREBASE_AUTH_EMULATOR_HOST: firebase-auth:9099`, y espera a que el emulador esté sano. `.env.example` documenta las dos variables para la API ejecutada desde la máquina.
  - **D-SIGNUPPASS, la parte del adaptador** (`test/integration/identity/signup-password.test.ts`): `createUser` con una contraseña reconocible, cuando el alta va bien, cuando el correo ya tiene cuenta y cuando el emulador no responde. La contraseña no está en lo que devuelve, ni en el mensaje, la pila, el JSON, la inspección completa y la cadena de causas del error, ni en nada de lo escrito en `stdout`, `stderr`, la consola o los avisos del proceso durante la llamada. El recorrido por HTTP, los registros y el Sentry falso quedan para T7.
  - **Rojo y verde:**
    - **La negativa:** contra una versión que no comprobaba nada, fallaron 30 de las 40 pruebas; las 10 que pasaban eran las que aceptan. Verde: 40 de 40. Cuatro mutaciones, cada una con una prueba que falla: `K_SERVICE` vacía tomada como ausente, `demo` sin el guion, la variable del emulador vacía tomada como ausente y sin límite de puerto.
    - **Las pruebas unitarias:** la de `CODES` falló, con 2 códigos donde esperaba 9, y otros tres archivos no encontraban los módulos. Verde: 74 pruebas en esos seis archivos.
    - **Las de integración** pasaron, 16 de 16, la primera vez que se ejecutaron, ya con el adaptador escrito. El rojo se observó con mutaciones:
      - reenviar el error del SDK hace fallar 2 pruebas de D-SIGNUPPASS;
      - guardarlo como causa del `CodedError` también, porque la prueba encuentra la contraseña en el error, cuando el correo ya tiene cuenta y cuando el emulador no responde;
      - un usuario borrado tomado como token no válido, y el error de red sin traducir, una prueba cada uno.
    - **El módulo y `createApp`:** pedir siempre `checkRevoked` hace fallar la prueba unitaria del adaptador. Sin `deleteApp`, falla la del módulo, y en las de `createApp` la segunda app choca con el nombre de la primera: NestJS aborta el proceso (código 134). Sin `IdentityModule` en `AppModule.forRoot`, fallan 2 pruebas de `createApp`.
    - **Después del verde,** cuatro casos unitarios para lo que el emulador no puede provocar: un tiempo agotado y errores sin código de Firebase. Quitar el tiempo agotado de la traducción hace fallar uno. Una mutación sobrevive, sin consecuencias: tomar como texto un código que no lo es, porque nunca coincide con ningún caso.
  - **Lo observado en el emulador,** anotado en ADR-0011 («Supuestos»):
    - con él, `verifyIdToken` pregunta siempre por la cuenta, con `checkRevoked` o sin él, así que solo la prueba unitaria ve lo que pide el adaptador;
    - `revokeRefreshTokens` cuenta en segundos enteros, y la prueba espera al segundo siguiente al inicio de sesión;
    - no aplica ninguna política de contraseñas: acepta 6 caracteres, rechaza menos con `WEAK_PASSWORD`, y `getPasswordPolicy` responde 501.
  - **Comprobaciones,** en `29173a7`: `pnpm format:check`, `pnpm lint` y `pnpm typecheck` sin errores; `pnpm lint:control`, 14 reglas; `pnpm check:no-coverage-ignore`, ninguno en 171 archivos. Docker respondía (29.8.0), y `pnpm test:coverage` dio 86 archivos y 1.502 pruebas en verde, con 99,89 % de sentencias, 98,34 % de ramas, 100 % de funciones y 100 % de líneas, y los cuatro archivos nuevos al 100 %. `pnpm test:integration`: 10 archivos y 131 pruebas. `pnpm openapi:check`: al día, sin cambios. `pnpm test:e2e`: 45 pruebas en verde, con la API sana junto al emulador. _gitleaks_ sobre `develop..HEAD`: sin fugas en 2 commits. La revisión nativa no se ejecutó: queda para el orquestador.
  - **Para las tareas siguientes:**
    - **T6:** `IDENTITY_TOKEN_INVALID`, `IDENTITY_TOKEN_EXPIRED` e `IDENTITY_TOKEN_REVOKED` responden 401, e `IDENTITY_PROVIDER_UNAVAILABLE`, 503. El _guard_ no pide `checkRevoked`. Con el emulador, una sesión revocada, desactivada o borrada se rechaza siempre, cosa que Identity Platform solo hace con `checkRevoked`: una prueba del _guard_ no puede apoyarse en esa diferencia.
    - **T7:** el `uid` lo genera la API y se pasa a `createUser`. `IDENTITY_EMAIL_EXISTS` suma el intento de D-CODEATTEMPTS. `IDENTITY_PROVIDER_FAILED` e `IDENTITY_PROVIDER_UNAVAILABLE` acaban en 5xx. Con el emulador, solo el dominio exige los 15 caracteres.
    - **T13:** `revokeRefreshTokens` cuenta en segundos, y `deleteUser` responde `IDENTITY_USER_NOT_FOUND` si el usuario ya no existe.
    - **T14:** `FIREBASE_PROJECT_ID` en el servicio, y la cuenta de servicio de Cloud Run necesita permiso para crear y borrar usuarios, sin comprobar cuál.
- 2026-11-30 · **La revisión nativa del tramo 4,** de `f48c529` a `29173a7` (`review-6257c19c54aed462`), con el consentimiento del PO: riesgo alto por la autenticación, con las cuatro lentes. El commit que anota T5 (`6eb1410`) quedó fuera y se volvió a aplicar encima de la corrección, como `105adff`.
  - **Un hallazgo crítico,** de la lente de resiliencia (R4-HEALTHGAP): nada hablaba con Identity Platform hasta la primera petición, así que un despliegue mal configurado pasaría los controles de Cloud Run. El PO elige comprobarlo al arrancar (D-IDENTITYSTARTUP).
  - **La corrección,** `640efc1`, con 192 líneas de las 200 permitidas: `checkConnection` en el adaptador y `onApplicationBootstrap` en `IdentityModule`, con 3 intentos solo para los fallos de red y 10 s como máximo cada uno, y ADR-0011, «La comprobación al arrancar». Ruta: delegada, porque escribe más de 2 archivos no triviales. Rojo: 15 pruebas unitarias fallaban sin `checkConnection`, y la de integración «no arranca» pasaba sin el gancho. Cinco mutaciones, cada una con pruebas que fallan: repetir todos los fallos, no repetir ninguno, guardar el error del SDK como causa, quitar el plazo de cada intento y quitar el gancho.
  - **Comprobaciones,** en `640efc1`: `pnpm format:check`, `pnpm lint`, `pnpm typecheck` y `pnpm check:no-coverage-ignore` sin errores; `pnpm test:coverage`, 1.512 pruebas en 86 archivos, con 99,89 %, 98,37 %, 100 % y 100 %; `pnpm test:integration`, 133 pruebas en 10 archivos; `pnpm test:e2e`, 45 en verde, con la API comprobando el emulador al arrancar. El orquestador repitió `pnpm test:api`: 209 pruebas en verde.
  - **La validación de la corrección** falló una vez sin llegar a opinar, por un error de transporte del validador. La revisión volvió a ofrecer el mismo paso, se repitió y salió aprobada. Se reconoció y quedó consumida.
  - **Avisos de la revisión, que no bloquean,** para las tareas siguientes:
    - **T6:** `onApplicationShutdown` espera `deleteApp` sin capturar su error (R4-SHUTDOWNGUARD), y ninguna prueba demuestra que una petición en curso termine antes de `deleteApp` (R3-shutdown-ordering-unproven). La línea del comentario de apagado de `create-app.ts` pasa del ancho (R2).
    - **T7:** un código del SDK que no está en la tabla, como un correo con forma no válida, acaba en `IDENTITY_PROVIDER_FAILED` y en 5xx, sin rastro del código original (R3-unmapped-codes-as-provider-failed y R4-ERRORCTX). El contrato del alta debe validar el correo antes de `createUser`.
    - **T13:** la revocación en segundos enteros deja pasar un token emitido en el mismo segundo, y ninguna prueba lo observa (R3-same-second-revocation-race-untested). Al borrar la cuenta, la fila ya no existe, así que el _guard_ lo rechaza igual.
    - **Menores:** el nombre fijo de la app de Firebase (R3), el mismo `auth/user-not-found` traducido a dos códigos según la operación (R2), una prueba que busca «400» en el mensaje (R3) y la imagen de pruebas del emulador que se queda en la máquina (R4).

- 2026-11-30 · **El tramo 4, fusionado** en `develop` con el PR #45 (`e79fe27`). Lleva también `746576c`, que fuerza `@fastify/middie` 9.3.10 por la alerta crítica SNYK-JS-FASTIFYMIDDIE-23050805, con la autorización del PO.
- 2026-11-30 · **T6 hecha: el _guard_ global, la matriz de autorización y CORS.** Ruta: delegada, con un redactor, porque es sensible para la seguridad, escribe más de 2 archivos no triviales (el primer commit crea 28 y cambia 17) y lee más de 4 (los ADR 0002, 0004, 0006 y 0011, las reglas y unos 30 archivos de la API). Un día de calendario, el 30/11/2026 (D-MEASURE). Rama `feat/m2-guard`, desde `develop` en `e79fe27`. `judgment-day` y la revisión nativa quedan para el orquestador.
  - **El _guard_** (`9fa42b1`): `SessionGuard` (`accounts/adapters/http/session.guard.ts`), registrado con `APP_GUARD` en `AppModule`, así que delante de toda ruta, también de las de las pruebas. Sigue el orden de ADR-0011:
    - una ruta con `@Public()` pasa sin que se lea la cabecera;
    - sin `Authorization`, 401 `AUTHORIZATION_MISSING`; con una cabecera que no es exactamente `Bearer`, un espacio y el token, 401 `AUTHORIZATION_MALFORMED`, sin preguntar a Identity Platform. El esquema no distingue mayúsculas;
    - un token que Identity Platform no acepta, 401 con `IDENTITY_TOKEN_INVALID`, `_EXPIRED` o `_REVOKED`; si no responde, 503 `IDENTITY_PROVIDER_UNAVAILABLE`; cualquier otro fallo, 500, que llega a Sentry con su código;
    - un token válido sin fila en `accounts`, 401 `ACCOUNT_NOT_FOUND`;
    - el correo sin verificar, 403 `EMAIL_NOT_VERIFIED`, salvo con `@AllowUnverifiedEmail()`, el decorador que usará `GET /me` (T7);
    - nunca `checkRevoked`: el caso de uso `AuthenticateAccount` llama a `verifyIdToken` solo con el token.
  - **La cuenta actual:** el puerto `AccountRepository` (`exists`) y su adaptador de Kysely, que responde `false`, y nunca falla, para cualquier texto. El _handler_ la recibe con `@CurrentAccount()`, como `SignedInAccount` (el `uid`, si el correo está verificado y `auth_time`), nunca el token; pedirla en una ruta pública responde 500 (`CURRENT_ACCOUNT_MISSING`). `/health` es `@Public()`. `application` no importa NestJS, Kysely ni el contrato.
  - **El cuerpo de los errores, elección técnica de Claude, pendiente de que el PO la confirme** (ADR-0011, «El cuerpo de los errores»): `{ "statusCode": 401, "code": "IDENTITY_TOKEN_EXPIRED" }`, el contrato `ApiError` de `packages/contracts`, con la lista cerrada de los 8 códigos que la API responde hoy. Sin texto, así que no puede llevar un dato; la web elige su texto del catálogo por el código, y el código es el mismo que ven los registros y Sentry. La tabla de estados (`shared/http/error-answers.ts`) y el contrato se comprueban entre sí al compilar. Lo responde `AnswerErrorsFilter`, que extiende `ReportServerErrorsFilter`: un 4xx no se informa ni se registra, y un 5xx llega a Sentry con su código. Nuestro código sigue sin lanzar más que `CodedError`.
  - **La matriz** (`shared/auth/authorization-matrix.ts`), hoy con `GET /health` pública. `pnpm openapi:generate` falla con un endpoint que no está en ella, y escribe desde ella el esquema `bearer`, la `security` de cada operación y sus respuestas 401, 403 y 503; el cliente de la web gana el tipo `ApiError`. Una prueba la compara con `openapi.json`, y otra envía a cada endpoint una petición sin sesión, una con el correo sin verificar y otra verificada, y comprueba que el _guard_ responde lo que dice la matriz. El OpenAPI se genera ahora con `AppModule.forRoot` en modo `preview`, porque ese modo busca los proveedores de cada constructor aunque no los cree; una prueba comprueba que no se abre ninguna app de Firebase.
  - **CORS** (`2904a79`), con la enmienda de ADR-0002: `GET`, `HEAD`, `POST`, `PATCH` y `DELETE`, las cabeceras `Authorization` y `Content-Type` escritas enteras, sin credenciales ni cabeceras expuestas. Sin la lista, `@fastify/cors` devolvía las cabeceras que pidiera la pregunta previa, también `x-other`. `Access-Control-Max-Age` sigue sin fijarse y **no se midió**: en local no se ve el coste, y ninguna pantalla usa todavía la sesión. Lo mide T10.
  - **Los avisos de T5** (`9f4f774`):
    - **R4-SHUTDOWNGUARD:** `IdentityModule` captura el fallo de `deleteApp` y registra un texto fijo, así que el apagado sigue y cierra el _pool_. NestJS 12.5.1 ya capturaba ese fallo, pero lo registra entero, con el texto del SDK: por eso la prueba de `createApp` que comprueba que el _pool_ se cierra pasaba antes del cambio, y la que falla sin él es la del registro.
    - **R3-shutdown-ordering-unproven, demostrado:** una petición que está usando el proveedor de identidad termina, con su app de Firebase todavía viva, antes de que se borre la app.
    - **R2:** la línea del comentario de apagado de `create-app.ts` vuelve al ancho del archivo.
    - **Un hallazgo nuevo, al demostrar R3:** Fastify 5.12.8 solo cierra las conexiones que están libres al empezar a cerrar. Una conexión abierta (_keep-alive_) con una petición en curso seguía abierta después de responder, hasta los 72 s de Fastify, y los ganchos de apagado esperaban más de los 10 s que da Cloud Run. `createApp` responde ahora con `Connection: close` mientras la API se apaga, como Fastify ya hace con una petición que llega entonces (ADR-0004).
  - **Rojo y verde:**
    - **Rojo:** con las pruebas nuevas y sin el código, fallaron 13 de 28 archivos de la API: 8 porque los módulos no existían (`bearer-token`, `authenticate-account`, `access`, `authorization-matrix`, `error-answers` y `account-repository`, este último a través de la ayuda de las pruebas HTTP), 4 pruebas del OpenAPI sin `security` ni `components`, y la de `CODES`, con 9 códigos donde esperaba 14. CORS falló en 6 de 10, con `GET, HEAD` y las cabeceras que pedía la pregunta, `authorization, x-other` incluida. El apagado falló en 2: el registro con texto fijo no existía, y la respuesta en curso decía `keep-alive`; después, el `close()` colgado hizo que la app de la prueba siguiente abortara el proceso (código 134), como anotó T5.
    - **Verde:** las 18 pruebas de integración nuevas pasaron la primera vez que se ejecutaron, ya con el código escrito; el rojo de esas, y de las demás, se observó con mutaciones, cada una deshecha después.
    - **Dos correcciones de las pruebas, no del código:** el falso de Identity Platform construía sus errores en el archivo de la prueba, y Sentry enviaba, como contexto de la pila, las líneas de ese archivo con los tokens; ahora los construye al lanzarlos, como el adaptador. Y el token de ejemplo con forma de JWT de `bearer-token.test.ts` lo marcó _gitleaks_ (`generic-api-key`), así que es `fake-header.fake-payload.fake-signature`.
  - **Mutaciones,** cada una con las pruebas que fallan:

    | Mutación | Falla |
    | --- | --- |
    | El caso de uso no busca la fila | 2 de integración: el token sin cuenta y la fila borrada responden 200 |
    | El _guard_ no mira el correo | La de integración del 403 |
    | `verifyIdToken` con `checkRevoked: true` | La unitaria del caso de uso |
    | `/health` sin `@Public()` | 2 de `/health` (401) y la de la matriz contra el _guard_ |
    | La matriz dice `verified` para `/health` | La de la matriz contra el _guard_ |
    | La matriz nombra `GET /me`, que no existe | La de la matriz contra `openapi.json` |
    | Sin `APP_GUARD` | 22 del _guard_ y de Sentry |
    | Una ruta sin decorador, pública | 15 del _guard_ |
    | El filtro informa de un 4xx | 3 de Sentry y los registros |
    | El filtro responde 500 al 503 | 2, en Sentry y en el _guard_ |
    | La cabecera admite varios espacios | La de dos espacios |
    | El OpenAPI no se para sin la entrada | La del endpoint fuera de la matriz |
    | CORS con `credentials: true` | 7 de CORS |
    | CORS sin `allowedHeaders` | 5 de CORS |
    | `createApp` sin cerrar la conexión abierta | La de `createApp` con la petición en curso |
    | `deleteApp` sin capturar | La del registro de `IdentityModule` |
    | La app de Firebase borrada antes de cerrar el servidor | La del orden de apagado |

  - **Dos commits más, de pruebas:** `6e334c8` cubre la única línea del filtro que ninguna prueba alcanzaba, un error con código cuando la respuesta ya ha empezado: el filtro la termina, como NestJS (con la mutación, la prueba recibe un 503). Y `42f6f2f` deja al emulador 150 s para arrancar: `pnpm test:coverage` arranca ahora tres a la vez, junto al Postgres de cada archivo de integración y las pruebas unitarias, y en una ejecución los 60 s por defecto se agotaron en los tres.
  - **Comprobaciones,** con el código final (`42f6f2f`), repetidas en el commit de este documento: `pnpm format:check`, `pnpm lint`, `pnpm typecheck`, `pnpm lint:control` (14 reglas) y `pnpm check:no-coverage-ignore` (ninguno en 185 archivos), sin errores; `pnpm openapi:check` y `pnpm client:check`, al día. `pnpm test:coverage`: 97 archivos y 1.611 pruebas en verde, con 99,9 % de sentencias, 98,32 % de ramas, 100 % de funciones y 100 % de líneas; `accounts`, `shared/auth`, `shared/http`, `shared/openapi` y `create-app.ts` al 100 % de líneas. **No salió a la primera:** de cuatro ejecuciones, la primera, en `9f4f774`, falló por el emulador (de ahí `42f6f2f`) y por una prueba de `tools/` que pasó de 5 s; la segunda, ya con los 150 s del emulador, por dos de `.claude/hooks` que lanzan `node` y pasaron de 5 s (6 y 18 s); la tercera salió en verde, y la cuarta, con el código final, también. Esas pruebas no son de T6 ni estaban entre los archivos autorizados, y fallan por la carga de la máquina, que T6 aumenta con 10 archivos de pruebas y dos contenedores más. `pnpm test:integration`: 12 archivos y 151 pruebas. `pnpm test:e2e`: 45 en verde, y `docker compose stop api` termina con 143 en 1,8 s; después, `docker compose down` sin `-v`. _gitleaks_ sobre `develop..HEAD`: sin fugas en los 6 commits. `pnpm audit --prod`: ninguna vulnerabilidad conocida.
  - **Para las tareas siguientes:**
    - **T7:** cada endpoint entra en la matriz en el mismo commit que su ruta; el alta con `@Public()` y `GET /me` con `@AllowUnverifiedEmail()`; sus códigos de error, en `API_ERROR_CODES` y en la tabla de estados, con el mismo cuerpo. **Cambiar el alias pide `checkRevoked`** (ADR-0011), y el _handler_ solo recibe `SignedInAccount`, sin el token: T7 decide cómo vuelve a verificarlo, por ejemplo con un tercer nivel de acceso del _guard_ o pasando el token a ese caso de uso.
    - **T10:** la web lee `code` del cuerpo `ApiError` para elegir su texto, y mide el coste de la pregunta previa de CORS para decidir `Access-Control-Max-Age`.
    - **T13:** `DELETE /me` tiene `signedInAt` en `SignedInAccount` para el inicio de sesión reciente, y la misma pregunta que T7 sobre `checkRevoked`.
  - **Sin hacer, fuera de lo autorizado:** ADR-0006 dice que `ReportServerErrorsFilter` «deja la respuesta a NestJS»; ahora `AnswerErrorsFilter` responde los errores con código, y ADR-0011 lo recoge. Unir los dos filtros en uno sería más simple, pero tocaba `shared/observability` y ADR-0006, que no estaban entre los archivos autorizados.
  - **Pregunta para el PO:** ¿se confirma el cuerpo de los errores, `{ statusCode, code }`, sin texto? Es lo que la web leerá desde T10, y lo que T7 amplía con los códigos del alta.
- 2026-11-30 · **`judgment-day` sobre el _guard_ (T6), una ronda,** sobre `e121a00`: dos jueces a ciegas, con el veredicto **APROBADO** y ningún hallazgo grave. Quedan dos avisos, los dos en la traducción de los errores del token del adaptador de T5 (`tokenError`), que el _guard_ es el primero en usar con peticiones reales:
  - **JD-1, de los dos jueces:** con Identity Platform, si falla la petición de las claves públicas de Google (sin conexión, un 5xx), `firebase-admin` 14.5.1 da `auth/argument-error`, el código de un token no válido, y el adaptador respondía 401 sin informar ni registrar. Una caída de ese servicio cerraba todas las sesiones sin que nadie lo viera, aunque el _guard_, el OpenAPI y ADR-0011 prometían un 503.
  - **JD-2, de un juez:** un token cuyo contenido no es un objeto JSON hace que el SDK lance un `SyntaxError` o un `TypeError` sin código, que acababa en `IDENTITY_PROVIDER_FAILED`: un 500, un evento en Sentry y un registro por petición. Cualquiera, sin sesión, podía gastar así la cuota de Sentry.
  - **El PO elige corregir los dos antes del PR**, el 30/11/2026, y confirma el cuerpo de los errores (D-ERRORBODY).
- 2026-11-30 · **Las correcciones de `judgment-day`, en `387a121`.** Ruta: delegada, con un redactor, porque escribe más de 2 archivos no triviales (el adaptador, sus pruebas, las del _guard_ y una ayuda nueva) y lee más de 4 (el código del SDK). El mismo día de calendario (D-MEASURE).
  - **JD-1:** con `auth/argument-error`, el adaptador responde `IDENTITY_PROVIDER_UNAVAILABLE` (503, que llega a Sentry) si el mensaje empieza por «Error while making request: » (una petición sin respuesta) o por «Error fetching public keys for Google certs: » (una respuesta que no son las claves). Es la única señal que deja el SDK: el error no guarda causa ni el código de red. Se compara el principio del mensaje, porque el SDK cita los _claims_ del token en medio de los suyos, y así nadie consigue un 503 escribiendo ese texto en su token.
  - **JD-2:** al verificar un token, y solo ahí, un `SyntaxError` o un `TypeError` sin código responde `IDENTITY_TOKEN_INVALID` (401). Se limita a esos dos tipos, que son los que un token puede provocar en 14.5.1: cualquier otro error sin código no lo causa el cliente, y sigue siendo un 500 que llega a Sentry, en lugar de un 401 silencioso como el de JD-1.
  - **Lo comprobado en el código del SDK** (`firebase-admin` 14.5.1, `jsonwebtoken` 9.0.3 y `jws` 4.0.1), anotado en ADR-0011: la descripción de los avisos era correcta, con tres matices. `UrlKeyFetcher.refresh` solo vuelve a lanzar el error de red; ante una respuesta que no son las claves lanza uno nuevo, con el otro texto. El SDK repite un 503 hasta 4 veces, unos 7 s, antes de fallar. Y hay un tercer token que lanza un `TypeError`: la forma de un token personalizado antiguo con un `d` que no es un objeto.
  - **Las pruebas pasan por el Admin SDK real,** sin emulador y sin red: `test/support/identity-platform.ts` crea una app de Firebase con un Google falso como `httpAgent`, que el SDK usa para pedir las claves, y las claves se generan al ejecutar las pruebas. Una prueba acepta un token bien firmado; tres dan 503 sin conexión, con un 500 y con una respuesta que no es JSON; tres siguen en 401, con un `kid` desconocido, con otra firma y con el texto de un fallo en el `aud`; y tres tokens mal formados dan 401 sin pedir claves. En el _guard_, con el adaptador real, esos tres tokens responden 401 sin Sentry ni registros, y las claves fuera de alcance, 503 con un evento en Sentry. Los tokens se construyen en la ayuda, así que el repositorio no tiene texto con forma de JWT, y _gitleaks_ no encuentra nada.
  - **Rojo y verde:** con las pruebas nuevas y sin el código, fallaron 12 de las 16 nuevas (35 en los dos archivos), cada una por lo esperado: 401 donde se esperaba 503, 500 donde se esperaba 401, `IDENTITY_PROVIDER_FAILED` donde se esperaba `IDENTITY_TOKEN_INVALID`. Las 4 que pasaban son las que ya debían pasar: el token bien firmado y los tres que siguen en 401. En la primera ejecución también falló la del token bien firmado, por un error de la ayuda, que no veía la ruta de la petición; se corrigió antes de escribir el código. Verde: 37 de 37, con 2 pruebas unitarias añadidas tras el verde para lo que el SDK no puede lanzar aquí, como una petición que agotó su plazo.
  - **Mutaciones,** cada una deshecha después, con las pruebas que fallan:

    | Mutación | Falla |
    | --- | --- |
    | Sin el caso del token mal formado | 8: las 2 unitarias, las 3 del SDK y las 3 del _guard_ |
    | Cualquier error sin código, como token mal formado | 3 unitarias con errores sin código |
    | Sin reconocer la falta de las claves | 5: la unitaria del plazo, las 3 del SDK y la del _guard_ |
    | `includes` en lugar de `startsWith` | La del texto del fallo en el `aud` |
    | Sin el texto de `UrlKeyFetcher` | 2 del SDK: el 500 y la respuesta que no es JSON |
    | Sin el texto de `HttpClient` | 3: la unitaria del plazo, la del SDK sin conexión y la del _guard_ |
    | El token mal formado también en `userError` | Las 2 unitarias, que esperan `IDENTITY_PROVIDER_FAILED` al crear, borrar y revocar |

  - **Comprobaciones,** en `387a121`: `pnpm format:check`, `pnpm lint`, `pnpm typecheck`, `pnpm lint:control` (14 reglas) y `pnpm check:no-coverage-ignore` (ninguno en 185 archivos), sin errores. Docker respondía (29.8.0), y `pnpm test:coverage` dio 97 archivos y 1.629 pruebas en verde, con 99,91 % de sentencias, 98,34 % de ramas, 100 % de funciones y 100 % de líneas, y `accounts/adapters/identity` al 100 %. `pnpm test:integration`: 12 archivos y 151 pruebas. `pnpm openapi:check`: al día, sin cambios. _gitleaks_ sobre `develop..HEAD`: sin fugas en 7 commits. Son 504 líneas: 36 de código, 439 de pruebas y su ayuda y 29 de ADR-0011, por encima de las 400 del presupuesto por las pruebas que pasan por el SDK.
  - **Visto y sin tocar, para que el PO decida:** la petición de las claves no tiene plazo propio en 14.5.1. Si Google acepta la conexión y no responde, la verificación espera lo que dure la conexión, y la petición al _guard_ con ella; y un 503 de Google tarda unos 7 s en llegar como 503. Un plazo en el adaptador, como el de `checkConnection`, lo acotaría, pero no era parte de JD-1 ni de JD-2.
- 2026-12-01 · **La revisión nativa del tramo 5, en tres partes,** cada una con el consentimiento del PO y aprobada sin correcciones:

  | Parte | Commits | Riesgo y lentes | Revisión |
  | --- | --- | --- | --- |
  | 1 | `9fa42b1`, el _guard_ | Alto, las cuatro lentes | `review-20030563f704f7c2` |
  | 2 | `2904a79` a `6e334c8`, CORS y el apagado | Medio, la de fiabilidad: llega al presupuesto de 400 líneas | `review-b04afe3f21c62056` |
  | 3 | `42f6f2f` a `11bac64`, con las correcciones de `judgment-day` | Alto, las cuatro lentes | `review-2ac928a0b452a7b7` |
  - **Los avisos que no bloquean,** para las tareas siguientes:
    - **T7 y T13:** el _guard_ nunca pide `checkRevoked`, y los casos de uso reciben la cuenta, no el token, así que cambiar el alias y borrar la cuenta necesitan otra vía: un tercer nivel de acceso en el _guard_ o pasar el token a esos casos de uso (R1-checkrevoked-gap). La revocación solo se prueba contra el emulador, que siempre pregunta por la cuenta (R3).
    - **Un plazo para verificar el token:** ni la petición de las claves ni `verifyIdToken` tienen uno propio (R4-no-timeout-on-identity-call y R4-002). Queda para que el PO decida, junto con el aviso del 30/11/2026.
    - **El texto del SDK:** JD-1 depende del principio de los mensajes de `firebase-admin` 14.5.1 (R1-001, R3 y R4-001). ADR-0011 lo dice, y las pruebas que pasan por el SDK fallan si cambia.
    - **Menores:** la lista de métodos de OpenAPI repetida en una prueba (R2), `Connection: close` sin una prueba en contra (R3), una prueba del apagado que depende de un retardo real (R3), y que `withAuthorization` pisaría un 401, 403 o 503 propio de una ruta (R3).

- 2026-12-01 · **`security-review` sobre la rama,** de `e79fe27` a `11bac64`: ningún hallazgo de gravedad alta o media con una confianza de al menos 8 sobre 10. Comprobó que no hay forma de saltarse el _guard_, el token `Bearer`, la cuenta por petición, el SQL, los errores, lo que sale hacia Sentry y CORS. La sesión tuvo que moverse a la carpeta del repositorio, porque la skill solo corre desde un repositorio git.

- 2026-12-01 · **El tramo 5, fusionado** en `develop` con el PR #49 (`50dd4e1`). La punta de `develop`, `f3f42e5`, lleva además los PR #46, #47 y #48 de Dependabot.
- 2026-12-01 · **T7, en dos tramos.** El orquestador parte T7: el tramo 6 es el alta con invitación, con la prueba de extremo a extremo de D-SIGNUPPASS; el tramo 7, `GET /me`, `PATCH /me`, `PATCH /me/alias` con `@RequireFreshSession()`, y el plazo de 10 s para verificar el token. El PO decide para el tramo 7 D-FRESHSESSION y D-VERIFYDEADLINE, las dos con la opción recomendada (tabla «Decisiones»), y la línea de T7 en «Tareas» cambia con ellas.
- 2026-12-01 · **Tramo 6 hecho: el alta con invitación, `POST /accounts`.** Ruta: delegada, con un redactor, porque es sensible para la seguridad, escribe más de 2 archivos no triviales (el caso de uso, el adaptador de Kysely, el controlador, el _pipe_ del cuerpo y sus pruebas) y lee más de 4 (los ADR 0004, 0006, 0011 y 0013, las reglas, el dominio y unos 30 archivos de la API). Un día de calendario, el 1/12/2026 (D-MEASURE). Rama `feat/m2-signup`, desde `develop` en `f3f42e5`. La revisión nativa queda para el orquestador.
  - **La API depende del dominio** (`f6e8350`). Hasta ahora no lo declaraba: T3 lo dejó fuera porque nada lo usaba. El alta comprueba sus reglas (ADR-0011, punto 1), así que el redactor se detuvo antes de escribir, y el PO autorizó el 1/12/2026 tres archivos más:
    - `apps/api/package.json`, con `@cocotta/domain` como paquete del espacio de trabajo;
    - `pnpm-lock.yaml`, con su enlace (3 líneas);
    - `apps/api/Dockerfile`, que copia el dominio y lo compila antes de `pnpm deploy`, como el contrato.

    `pnpm install` instaló además las versiones del PR #46 de Dependabot, que `develop` ya fijaba y faltaban en la máquina, y ninguna otra. ADR-0004 lo anota, y `pnpm test:e2e` comprueba que la imagen arranca con el dominio dentro.

  - **El caso de uso `SignUp`** (`f6e8350`) sigue el orden de ADR-0011:
    - las reglas del dominio, en el orden del código, el correo, la contraseña con su contexto, el alias y la zona, cada una con su código;
    - una transacción que gasta el código, reserva la clave del alias, inserta la cuenta con un `uid` de la API y crea el usuario;
    - el contador de D-CODEATTEMPTS, después del `ROLLBACK`;
    - y, si la confirmación falla con el usuario creado, `deleteUser`, o `SIGNUP_USER_ORPHANED` para Sentry si eso también falla.

    Cada fallo es un `CodedError` sin causa. Los puertos son `SignUpStore` (con `inTransaction`, la frontera de la transacción), `InvitationCodeHash`, `AccountIds` y `Clock`, este último en `shared/clock`, el primero de la API. El dominio gana `parseEmail`, la forma del correo, al 100 %.

  - **El contrato y los códigos** (`f6e8350`): `signUpRequestSchema` (cinco textos y nada más) y `signUpResponseSchema` (`{ alias, timeZone }`, tal como se guardaron). `CODES` gana 19 códigos, y `API_ERROR_CODES`, 18, cada uno con su estado: los dos 500 del alta quedan fuera del contrato, y `IDENTITY_EMAIL_EXISTS`, que ya existía, entra. Las respuestas, sus estados y los dos errores del tercer intento en un solo código, `IDENTITY_EMAIL_EXISTS_INVITATION_SPENT`, están en ADR-0011, «Las respuestas del alta».
  - **El endpoint** (`7c509dc`):
    - `AccountsController`, `@Public()` y en la matriz;
    - `@ContractBody`, que rechaza un cuerpo que no es el del contrato con 400 `REQUEST_BODY_INVALID`, sin los mensajes de Zod;
    - `KyselySignUpStore`, con el `UPDATE` que gasta el código, `ON CONFLICT DO NOTHING` sobre la clave del alias y el contador con `least(… + 1, 3)` en una sola sentencia fuera de la transacción;
    - el SHA-256 y los UUID, con `node:crypto`;
    - el OpenAPI y el cliente de la web.
  - **Rojo y verde:**
    - **El correo del dominio:** el módulo no existía; verde, 35 pruebas.
    - **Los códigos:** con el código anterior, fallaron 4 de las 10 pruebas de `CODES` y de la tabla de estados.
    - **El caso de uso:** el módulo no existía; verde, 32 pruebas.
    - **HTTP:** antes de la ruta, fallaron las 23 pruebas HTTP. Dos arreglos de las pruebas, no del código: el sustituto de las tablas busca por el texto del código, así que `testingAppModule` sustituye también el _hash_, y las pruebas olvidan lo que NestJS registra al arrancar.
    - **Integración:** las 22 pasaron la primera vez que se ejecutaron, ya con el código escrito; su rojo se observó con las mutaciones.
  - **Mutaciones,** cada una deshecha después, con las pruebas que fallan:

    | Mutación | Falla |
    | --- | --- |
    | El contador dentro de la transacción que se deshace | 3 de integración (los tres intentos, la que deshace la cuenta y la de dos a la vez) y 4 unitarias y HTTP |
    | «Caducada» antes que «usada» en `checkInvitation` | 2 de integración (usada o agotada, y además caducada) y la unitaria del orden |
    | Sin `deleteUser` tras la confirmación fallida | La de integración de la confirmación y 2 unitarias |
    | El controlador registra el cuerpo | 20 de las 22 de integración, por D-SIGNUPPASS (las otras dos se rechazan antes del controlador), y 12 HTTP |
    | El adaptador traduce todo error de `createUser` a `IDENTITY_PROVIDER_FAILED` y guarda el del SDK como causa | 5 de integración: las tres del correo con cuenta, que acaban en 500; la del 503, que encuentra la contraseña en el registro; y la del 500, que no ve su código en Sentry |
    | `@ContractBody` sin el rechazo propio | Las 8 HTTP del cuerpo que no es el del contrato |

  - **La confirmación que falla, de verdad:** la prueba de integración crea, solo en su base de datos, una restricción diferida que Postgres comprueba en el `COMMIT`, así que la confirmación falla con el usuario ya creado en el emulador, y la prueba comprueba que se borra. Un 500 de Identity Platform se provoca con un `uid` que el emulador ya tiene, y un 503, parando el emulador en la última prueba.
  - **Comprobaciones,** con el código de `7c509dc`, repetidas en el commit de este documento:
    - sin errores: `pnpm format:check`, `pnpm lint`, `pnpm typecheck`, `pnpm lint:control` (14 reglas) y `pnpm check:no-coverage-ignore` (ninguno en 197 archivos);
    - `pnpm test:domain`: 11 archivos y 397 pruebas, al 100 %;
    - `pnpm test:coverage`: 102 archivos y 1.746 pruebas en verde, con 99,91 % de sentencias, 98,31 % de ramas, 100 % de funciones y 100 % de líneas, y los archivos nuevos del alta al 100 % de líneas;
    - `pnpm test:integration`: 13 archivos y 173 pruebas;
    - `pnpm openapi:check` y `pnpm client:check`: al día;
    - `pnpm test:e2e`: 45 en verde, con la imagen de la API construida con el dominio. En Compose, `POST /accounts` responde 400 `INVITATION_CODE_INVALID` a un código sin su forma. Después, `docker compose down` sin `-v`;
    - _gitleaks_ sobre `develop..HEAD`: sin fugas.
  - **`pnpm audit --prod` no sale limpio:** un aviso moderado, GHSA-qxr8-q827-836c, en `glob` de 13.0.5 a 14.0.5, que corrige la 14.0.6. Llega por `node-pg-migrate`, con el _override_ a 14.0.3 de `pnpm-workspace.yaml`, y por `@sentry/bundler-plugins`. Ya estaba en el lockfile de `develop`: este tramo solo le añade el enlace del dominio. Corregirlo necesita subir el _override_ y descargar esa versión, fuera de lo autorizado.
  - **Para las tareas siguientes:**
    - **Tramo 7:** `@ContractBody` para los cuerpos de `PATCH /me` y `PATCH /me/alias`, y `SignUpStore` como ejemplo de una transacción por un puerto. El cambio de alias reutiliza `reserveAliasKey` y la regla de ADR-0013 § 7.
    - **T9:** el script de las invitaciones escribe el SHA-256 de la forma canónica, como `sha256InvitationCodeHash`. Un `created_at` por delante del reloj de la API hace que el código responda `INVITATION_CODE_INVALID` hasta que lo alcance.
    - **T11:** la web lee el `code` de cada respuesta del alta (ADR-0011, «Las respuestas del alta»). `IDENTITY_EMAIL_EXISTS_INVITATION_SPENT` pinta dos errores, uno en el correo y otro en el código. `parseEmail` sirve también en la web. Después del 201, la web inicia sesión con lo que se escribió.

- 2026-12-01 · **D-SIGNUPORPHAN, hecho en `9e1f3e3`** (tabla «Decisiones»). El PO cierra así el aviso del usuario que `createUser` crea sin responder. Ruta: delegada, con el mismo redactor, en la misma rama. El mismo día de calendario (D-MEASURE).
  - **El cambio:** tras el `ROLLBACK` de un `IDENTITY_PROVIDER_UNAVAILABLE` de `createUser`, el caso de uso borra el usuario por su `uid`.
    - Borrado, o `IDENTITY_USER_NOT_FOUND`: 503, como antes.
    - Si el borrado falla: 500 `SIGNUP_USER_ORPHANED`, con su código en Sentry y nada más.

    Los demás fallos no cambian, y `createUser` sigue sin plazo propio. ADR-0011 lo anota, en «Sin respuesta de `createUser`», en la tabla de respuestas, en «Consecuencias» y en «Supuestos».

  - **La prueba con el emulador:** un _proxy_ entre el Admin SDK y el emulador (`test/integration/support/identity-proxy.ts`) deja que el emulador cree el usuario y cierra la conexión en lugar de devolver su respuesta. El SDK repite la petición 4 veces tras `ECONNRESET`, unos 7 s, y termina con un error de red. Otro modo no deja pasar el borrado, y cerrar el _proxy_ sustituye a parar el emulador en la última prueba. Las tres pasan por la comprobación de D-SIGNUPPASS de cada alta.
  - **Rojo y verde:**
    - **Unitarias:** fallaron las 4 nuevas (el borrado con el mismo `uid` después del `ROLLBACK`, el usuario que no existía y el borrado que falla, con dos códigos).
    - **HTTP:** fallaron 2.
    - **Integración:** fallaron 3, y la primera lo mostraba: con 503, el usuario seguía en el emulador. Las otras dos respondían 503 en lugar de 500.
    - **Verde:** las 36 unitarias del caso de uso, las 24 HTTP y las 24 de integración. Antes, una se arregló en la prueba, no en el código: la integración Dedupe de Sentry descarta el segundo de dos `SIGNUP_USER_ORPHANED` seguidos, así que la última prueba lee el código en el registro.
  - **La mutación,** sin el borrado y deshecha después: fallan 4 unitarias, 2 HTTP y 3 de integración.
  - **Visto y sin tocar, para que el PO decida,** y respondido el mismo día (entrada siguiente): si solo se pierde la primera respuesta, la repetición del SDK encuentra el `uid` ya creado y responde `auth/uid-already-exists`. Eso acaba en `IDENTITY_PROVIDER_FAILED`, que D-SIGNUPORPHAN no cubre, así que el usuario se queda. Comprobado con un experimento que no se guardó. Además, con Identity Platform caído del todo, el borrado también falla, así que cada alta responde 500 `SIGNUP_USER_ORPHANED` con un evento en Sentry, y no 503.
  - **Comprobaciones,** con el código de `9e1f3e3`, repetidas en el commit de este documento:
    - `pnpm test:coverage`: 102 archivos y 1.753 pruebas en verde, con 99,91 % de sentencias, 98,33 % de ramas, 100 % de funciones y 100 % de líneas, y `sign-up.ts` al 100 %;
    - `pnpm test:integration`: 13 archivos y 175 pruebas.

- 2026-12-01 · **D-SIGNUPORPHAN, ampliada en `77f561f`** (tabla «Decisiones»). El PO responde las dos preguntas de la entrada anterior, con las opciones recomendadas. Ruta: delegada, con el mismo redactor, en la misma rama. El mismo día de calendario (D-MEASURE).
  - **«Limpiarlo igual»:**
    - el adaptador traduce `auth/uid-already-exists` de `createUser` a un código propio, `IDENTITY_UID_EXISTS`, en `CODES` y fuera del contrato, porque nunca llega a una respuesta;
    - el caso de uso lo trata como la falta de respuesta: tras el `ROLLBACK`, borra el usuario por su `uid`, y responde 503 `IDENTITY_PROVIDER_UNAVAILABLE`, o 500 `SIGNUP_USER_ORPHANED` si el borrado falla;
    - `IDENTITY_PROVIDER_FAILED` sigue para cualquier otro rechazo.
  - **«Mantener el 500»:** con Identity Platform caído del todo, la respuesta sigue siendo 500 `SIGNUP_USER_ORPHANED`. ADR-0011 lo dice ahora como decisión, y salen de «Avisos abiertos» las dos preguntas.
  - **Las pruebas:**
    - el _proxy_ de identidad gana dos modos:
      - perder solo la primera respuesta: la repetición del SDK llega al emulador y encuentra el `uid` creado por la primera;
      - responder él mismo `OPERATION_NOT_ALLOWED`, como Identity Platform con el proveedor de correo desactivado;
    - con el segundo, la prueba del 500 por «otro motivo» ya no necesita forzar un `uid` repetido, y desaparece la sustitución de `ACCOUNT_IDS` de la prueba de integración;
    - la del adaptador comprueba `IDENTITY_UID_EXISTS` con un `uid` repetido, e `IDENTITY_PROVIDER_FAILED` con un correo que el SDK rechaza antes de enviarlo.
  - **Rojo y verde:**
    - **Sin el código en `CODES`:** fallaron 7 pruebas, las de `CODES` y de la tabla de estados, 4 unitarias y 1 HTTP.
    - **Con el código y sin el cambio:** fallaron 4 unitarias, 1 HTTP y 2 de integración. La del alta respondía 500 en lugar de 503, y la del adaptador daba `IDENTITY_PROVIDER_FAILED`.
    - **Verde:** las unitarias y HTTP de `accounts` y `shared`, y las 41 de integración del alta y del adaptador.
  - **La mutación,** sin `IDENTITY_UID_EXISTS` entre los fallos que borran el usuario, y deshecha después: fallan 4 unitarias, 1 HTTP y 1 de integración.
  - **Comprobaciones,** con el código de `77f561f`, repetidas en el commit de este documento:
    - `pnpm test:coverage`: 102 archivos y 1.761 pruebas en verde, con 99,91 % de sentencias, 98,33 % de ramas, 100 % de funciones y 100 % de líneas, y `sign-up.ts` y el adaptador al 100 %;
    - `pnpm test:integration`: 13 archivos y 177 pruebas.

    **No salieron a la primera:** la primera ejecución de cada una falló en pruebas de la base de datos que este cambio no toca, porque los Postgres de Testcontainers no estaban sanos a los 120 s («Health check not healthy after 120000ms»), con unos trece contenedores arrancando a la vez. Un solo archivo pasaba en 12 s. La segunda ejecución de cada una salió en verde.
- 2026-12-01 · **La revisión nativa del tramo 6,** cada parte con el consentimiento del PO:

  | Parte | Riesgo y lentes | Revisión | Resultado |
  | --- | --- | --- | --- |
  | `f6e8350`, el caso de uso | Medio, la de fiabilidad | `review-46321255afe516fc` | Aprobada sin correcciones |
  | `7c509dc`, el endpoint | Alto, las cuatro | `review-0cc1420e95bd9bb0` | Un hallazgo crítico: la transacción abierta durante `createUser` podía dejar sin conexiones al resto de la API. El PO elige D-SIGNUPBUSY, corregido en `57d848f`. Como la corrección tocaba el caso de uso de `f6e8350`, fuera del alcance congelado, el PO autoriza una revisión sucesora |
  | `7c509dc` con `57d848f` | Alto, las cuatro | Sucesora `review-0447477d65e73654` | Un hallazgo en la prueba nueva: dos altas a la vez con el mismo alias, que Postgres rechazaría. Corregido en `ad869d3` y aprobada. La primera ejecución del refutador se cortó por el límite de uso, sin cambiar nada, y se repitió |
  | `2686504` a `df7ae4a`, los huérfanos | Medio, la de fiabilidad | `review-38dc1cce9dcf84c4` | Un hallazgo: ADR-0011 prometía un evento de Sentry por alta huérfana. El PO elige D-ORPHANVISIBLE, corregido en `d08ed47` y aprobada |
  - **Comprobaciones** en `df7ae4a`, con el código de las dos primeras correcciones: `pnpm test:coverage`, 102 archivos y 1.771 pruebas en verde, con 99,91 %, 98,33 %, 100 % y 100 %; `pnpm format:check`, `pnpm lint`, `pnpm typecheck`, `pnpm openapi:check` y `pnpm client:check`, sin errores. `d08ed47` solo cambia comentarios y documentación.
  - **`security-review`,** de `f3f42e5` a `d08ed47`: ningún hallazgo de gravedad alta o media con una confianza de al menos 8 sobre 10. Comprobó la invitación, el alias y el `uid`, la compensación, lo que sale hacia las respuestas, los registros y Sentry, y el SQL.
  - **`.atl/`,** el registro de skills que crea la herramienta local, queda fuera con `.git/info/exclude`, que no se sube.
  - **Avisos de las revisiones que no bloquean:**
    - **T11:** el código nuevo `SIGNUP_BUSY` necesita su texto en el catálogo de G2.
    - **El caso de uso del alta** crece: el límite de altas a la vez y la limpieza de huérfanos podrían salir a piezas propias (R2-001, R4-signup-busy-coupling), y el rechazo de `SIGNUP_BUSY` no tiene métrica propia (R4).
    - **`IDENTITY_UID_EXISTS`** solo se usa en el alta, aunque lo traduce el adaptador para cualquier operación (R3-uid-exists-scope).
    - **El contrato del alta** no tiene prueba propia en `packages/contracts` (R3-001).

- 2026-12-02 · **El tramo 6, fusionado** en `develop` con el PR #50 (`0b6e05e`).
- 2026-12-02 · **Tramo 7 hecho: `/me`, D-FRESHSESSION y D-VERIFYDEADLINE.** Ruta: delegada, con un redactor, porque es sensible para la seguridad, escribe más de 2 archivos no triviales (el adaptador de Firebase, el _guard_ y su caso de uso, tres casos de uso nuevos, su puerto y su adaptador de Kysely, el controlador y sus pruebas) y lee más de 4 (los ADR 0004, 0011 y 0013, las reglas, el dominio, G2 § 15 de la bóveda y unos 40 archivos de la API). Un día de calendario, el 2/12/2026 (D-MEASURE). Rama `feat/m2-me`, desde `develop` en `0b6e05e`. La revisión nativa queda para el orquestador.
  - **D-VERIFYDEADLINE** (`3649707`): el adaptador corta `verifyIdToken` a los 10 s con `IDENTITY_PROVIDER_UNAVAILABLE`, 503, que llega a Sentry. Reutiliza el patrón de `checkConnection`, ahora en una función, `withinDeadline`, que usan los dos. Con `checkRevoked`, el mismo plazo cubre el `getUser` del SDK, porque va dentro de la misma llamada. Un comentario dice por qué dejar terminar sola la verificación abandonada no hace daño: solo lee. El Google falso de las pruebas gana un modo que acepta la conexión y no responde, y una prueba HTTP pasa por el Admin SDK real con un plazo corto: 503 al plazo, un evento en Sentry y el token en ningún sitio.
  - **D-FRESHSESSION** (`b86f738`): `@RequireFreshSession()` en `shared/auth/access.ts` es el nivel de acceso `fresh-session`: el _guard_ verifica con `checkRevoked`, y después pide la fila y el correo verificado, como `verified`. El token sigue sin salir del _guard_: `AuthenticateAccount` recibe `{ checkRevoked }`. El proveedor sustituto de las pruebas sabe de una sesión revocada (`revokedSession`), que solo rechaza con `checkRevoked`, como Identity Platform, y la prueba de la matriz contra el _guard_ envía ahora un cuarto token con esa sesión. El OpenAPI lo dice en el 401 de esas rutas. Solo `checkRevoked`: el inicio de sesión reciente queda para T13 (ADR-0011).
  - **`GET /me` y `PATCH /me`** (`20e6066`):
    - **El puerto `AccountSettingsStore`,** con `read`, e `inTransaction` con `lock` (`SELECT … FOR UPDATE`) y `update`, y su adaptador de Kysely, que solo lee las columnas de `/me` y escribe siempre con el `id` de la cuenta.
    - **`GET /me`** (`@AllowUnverifiedEmail()`) responde `alias`, `emailVerified` (del token), `timeZone` (la zona en vigor), `pendingTimeZone`, `onboardingAnswer` y `aliasChange` (`{ allowed, firstAllowedOn }`), lo que piden G2 § 15 (c7, c10 a c12) y el recorrido de las rutas. Ni el id, ni el correo, ni la clave del alias, ni `deletion_protected`, ni ACC-1, con el motivo de cada uno en ADR-0011.
    - **`PATCH /me`** cambia la zona, desde el día local siguiente (D-TZ), y la respuesta de 17a, cada una por su lado. Primero la regla del dominio (`TIME_ZONE_INVALID`), después la transacción con la fila bloqueada. Un cuerpo vacío no cambia nada (RFC 7396).
    - **El dominio gana dos funciones,** al 100 %: `settleTimeZone`, la zona como está en un instante, para enseñar como zona en vigor un cambio que ya empezó sin escribir nada; y `changeTimeZone`, la parte de `scheduleTimeZoneChange` que no puede fallar, para una zona que el caso de uso ya comprobó antes de abrir la transacción.
    - **Ninguna ruta de `/me` toma un id:** la cuenta sale de `@CurrentAccount()`, y los contratos son `z.strictObject`, así que un cuerpo con `id` responde 400.
  - **`PATCH /me/alias`** (`d6473dc`), con `@RequireFreshSession()`: las reglas 1 a 4 del alias, la fila bloqueada, los 30 días en días locales de la zona en vigor, la clave nueva con `ON CONFLICT DO NOTHING`, que ahora comparten el alta y el cambio (`alias-keys.ts`), y la cuenta apuntando a ella; la anterior se queda en `alias_keys`. El código de cada regla del alias sale de una sola función, que ahora comparten los dos casos de uso (`alias-error.ts`).
  - **Las elecciones, con su motivo** (ADR-0011 y ADR-0013 § 7):
    - **`ALIAS_CHANGE_TOO_SOON` responde 409:** lo impide el estado de la cuenta, no la petición, y repetirla después de la fecha funciona. El 403 ya significa el correo sin verificar, el 429 es para frenar el ritmo y algunos clientes lo repiten solos, y el 422 no lo usa ninguna otra respuesta. El cuerpo no lleva la fecha (D-ERRORBODY): la web la tiene en `aliasChange.firstAllowedOn` de `GET /me`. Su texto es `alias.cambiar.espera` de G2 § 15.
    - **El alias que la cuenta ya tiene** responde 200 sin cambiar nada, también dentro de los 30 días, para que repetir la petición tras perder la respuesta no falle.
    - **Una forma confundible con el alias propio** («rnarta» para «marta») responde 409 `ALIAS_UNAVAILABLE`: su clave existe, la de la propia cuenta, y la regla 5 no hace excepciones.
  - **Rojo y verde:**
    - **D-VERIFYDEADLINE:** sin el código, fallaron 3 de las 5 pruebas unitarias nuevas (las dos de los 10 s, con `checkRevoked` y sin él, y la de la verificación abandonada); las otras dos son las que ya debían pasar. Verde: 87 pruebas en 5 archivos.
    - **D-FRESHSESSION:** fallaron 3 pruebas (las dos de `AuthenticateAccount` y la del OpenAPI), y los 4 archivos que cargan `ProbeController` no cargaban, con `RequireFreshSession is not a function`. Verde: 409 pruebas de la API.
    - **`/me`:** en el dominio fallaron las 5 pruebas nuevas, con `settleTimeZone is not a function`, y después pasaron 402, al 100 %. Las de los casos de uso no encontraban su módulo; verde, 12. Las HTTP respondían 404, las 15; verde, 15. Las 11 de integración pasaron la primera vez que se ejecutaron, ya con el código escrito; su rojo se observó con las mutaciones.
    - **`/me/alias`:** las unitarias no encontraban su módulo; las de `CODES` y de la tabla de estados fallaron, 2; las 9 HTTP respondían 404. Verde: 470 pruebas de la API. Las 22 de integración de `/me` pasaron la primera vez; su rojo, con las mutaciones.
  - **Mutaciones,** cada una deshecha después, con las pruebas que fallan:

    | Mutación | Falla |
    | --- | --- |
    | `verifyIdToken` sin plazo | 4: las 3 unitarias (las dos de los 10 s y la del abandono) y la HTTP del Google que no responde |
    | El _guard_ nunca pide `checkRevoked` | 2 HTTP: la sesión viva que se pregunta y la sesión revocada |
    | Una ruta `fresh-session` sin la puerta del correo | La HTTP de la sesión, la cuenta y el correo |
    | La zona nueva desde hoy y no desde mañana (`changeTimeZone`) | 8: 2 de integración, 2 unitarias y HTTP y 4 del dominio |
    | El `UPDATE` de `/me` sin su `WHERE` (la fila de otra cuenta) | 1 de integración con `PATCH /me` (la de la otra cuenta) y, con el alias, 7 de integración |
    | Los 30 días un día tarde (`>` en lugar de `>=` en `aliasChangeWindow`) | 23: 10 de integración, 10 unitarias y HTTP y 3 del dominio |
    | `PATCH /me/alias` sin `@RequireFreshSession()` | 3: la de la matriz contra el _guard_ y 2 HTTP |
    | La clave retirada, libre si ninguna cuenta la usa | 1 de integración: el alias anterior no vuelve |
    | `lock` sin `FOR UPDATE` | 1 de integración: dos cambios a la vez de la misma cuenta respondían `[200, 200]` |

  - **Dos pruebas más, de integración** (`7e0b01f`): la primera `pnpm test:coverage` dejó dos caminos del adaptador de `/me` sin recorrer, la zona pendiente que se cancela y un id sin fila. Las dos pruebas los recorren, y el adaptador queda al 100 %.
  - **Comprobaciones,** con el código de `7e0b01f`, repetidas en el commit de este documento:
    - sin errores: `pnpm format:check`, `pnpm lint`, `pnpm typecheck`, `pnpm lint:control` (14 reglas) y `pnpm check:no-coverage-ignore` (ninguno en 206 archivos);
    - `pnpm test:domain`: 11 archivos y 402 pruebas, al 100 %;
    - `pnpm test:coverage`: 106 archivos y 1.874 pruebas en verde, con 99,92 % de sentencias, 98,44 % de ramas, 100 % de funciones y 100 % de líneas, y los archivos nuevos de `/me` al 100 %. Docker 29.8.0;
    - `pnpm test:integration`: 14 archivos y 202 pruebas;
    - `pnpm openapi:check` y `pnpm client:check`: al día;
    - `pnpm test:e2e`: 45 en verde. En Compose, `GET /me` y `PATCH /me/alias` sin token responden 401 `AUTHORIZATION_MISSING`. Después, `docker compose down` sin `-v`;
    - _gitleaks_ sobre `develop..HEAD`: sin fugas en 5 commits.
  - **Para las tareas siguientes:**
    - **T8:** la skill `new-endpoint` tiene ya cuatro endpoints de ejemplo: el contrato en `packages/contracts`, `@ContractBody`, el serializador del contrato, la entrada de la matriz en el mismo commit, el código en `CODES`, `API_ERROR_CODES` y la tabla de estados, el puerto con su transacción y `lock`, las pruebas en tres capas con otra cuenta, `pnpm openapi:generate` y `pnpm client:generate`.
    - **T10:** la web lee `GET /me` tras iniciar sesión para elegir entre c7, la pregunta del onboarding y la portada. Un 401 de cualquier ruta es c15.
    - **T11 y T12:** `PATCH /me` con `onboardingAnswer` para 17a y Ajustes; `timeZone` con la zona del dispositivo (D-TZPICK), comparada con `timeZone` y con `pendingTimeZone` después de pasar por `Intl` del navegador (aviso de T4). `PATCH /me/alias` responde la cuenta; `ALIAS_CHANGE_TOO_SOON` pinta `alias.cambiar.espera` con `aliasChange.firstAllowedOn`, que conviene volver a pedir con `GET /me` si el cambio llegó desde otro dispositivo.
    - **T12:** ACC-1 entra en `GET /me` y en su ruta de cambio con D-ACCSYNC; el puerto `AccountSettingsStore` ya tiene la frontera y el bloqueo.
    - **T13:** `DELETE /me` reutiliza `@RequireFreshSession()`, y decide si el inicio de sesión reciente (`signedInAt`) va en el mismo decorador o en otro.
    - **T14:** «`/me` sin token responde 401» ya lo comprueba una prueba de integración.
  - **Sin hacer, fuera de lo autorizado:** las pruebas propias de los contratos nuevos en `packages/contracts` (como R3-001 del tramo 6): el paquete no tiene proyecto de Vitest, y darle uno toca la configuración raíz, que no estaba entre los archivos autorizados. Los contratos se prueban desde la API, en las pruebas HTTP y del OpenAPI.
- 2026-12-02 · **La revisión nativa del tramo 7, en tres partes,** cada una con el consentimiento del PO, con riesgo alto y las cuatro lentes, y aprobadas sin correcciones:

  | Parte | Commits                                                    | Revisión                  |
  | ----- | ---------------------------------------------------------- | ------------------------- |
  | 1     | `3649707` y `b86f738`, D-VERIFYDEADLINE y D-FRESHSESSION   | `review-96ff0ad2ff8bf6e3` |
  | 2     | `20e6066`, `GET /me` y `PATCH /me`                         | `review-cd1dbc6d8a18ce1a` |
  | 3     | `d6473dc` a `2a1663a`, `PATCH /me/alias` y lo que lo anota | `review-824fa6dca621f032` |
  - **Avisos que no bloquean,** para las tareas siguientes:
    - **El plazo de 10 s:** la constante se repite y la verificación abandonada sigue en segundo plano en la ruta caliente del _guard_ (R2, R4). Con `checkRevoked`, el mismo plazo cubre las dos peticiones (R4).
    - **`/me`:** el `SELECT … FOR UPDATE` no tiene plazo propio de espera y no hay métrica de las esperas (R4-lock-no-timeout); dos pruebas de integración dependen del orden de los datos (R3); el contrato de `GET /me` tiene campos que T12 tendrá que ampliar con ACC-1 (R2).
    - **`PATCH /me/alias`:** la sesión reciente cuesta una petición más a Google por cambio (R4-fresh-session-latency); el atajo del mismo alias pasa por el bloqueo (R4); nombres y fechas repetidos en las pruebas (R2, R3).
  - **`security-review`,** de `0b6e05e` a `2a1663a`: ningún hallazgo de gravedad alta o media con una confianza de al menos 8 sobre 10. Comprobó que ninguna ruta de `/me` toca otra cuenta, que `checkRevoked` no se puede saltar, que el plazo no convierte un rechazo en aceptación, que el cambio de alias no toma ni libera claves ajenas, la zona horaria, lo que expone `GET /me`, los errores y el SQL. La primera ejecución se cortó por el límite de uso y se retomó sin cambios.

- 2026-12-02 · **El tramo 7, fusionado** en `develop` con el PR #51 (`1f24612`).
- 2026-12-02 · **T8 hecha: la skill `new-endpoint`.** Ruta: delegada, con un redactor, porque lee más de 4 archivos: los ADR 0004, 0005, 0006 y 0011, las reglas de la API y del dominio, este documento, la skill `new-component`, la comprobación de las skills de terceros y unos 30 archivos de la API, de los contratos y de sus pruebas. Escribe un solo archivo no trivial, la skill, con sus referencias. Un día de calendario, el 2/12/2026 (D-MEASURE). Rama `feat/m2-new-endpoint`, desde `develop` en `1f24612`. La revisión nativa queda para el orquestador.
  - **La skill** (`7a5a37e`), en `.claude/skills/new-endpoint/`, en inglés y con la misma forma que `new-component`, la otra skill propia:
    - `SKILL.md`: cuándo se carga y cuándo no (ni para cambiar un endpoint que ya existe, ni para una migración sola, ni para la web); las reglas fijas; una tabla de decisiones (de quién son los datos, el nivel de acceso, el estado y el código, la transacción con `lock`, lo que sobrevive a un `ROLLBACK`, las llamadas a Identity Platform, CORS y los textos de G2, que decide el PO); trece pasos, del contrato a las comprobaciones y las revisiones de `CLAUDE.md`; y lo que entrega.
    - `references/models.md`: los cuatro endpoints de T7, dónde vive cada pieza, las piezas compartidas, la ayuda de las pruebas, las pruebas de la matriz, que cubren solas cada entrada nueva, el modelo de integración y los comandos.
    - `references/pitfalls.md`: 18 tropiezos de T5 a T7, uno por línea y con su referencia. Entre ellos, el error del Admin SDK que guarda la petición, los mensajes de Zod, la integración Dedupe de Sentry, los sustitutos que copian el estado y esconden las carreras, `lock` sin `FOR UPDATE` y el sustituto que falta en `testingAppModule`.
    - `assets/feature-entry.md`: la entrada de este documento para cada endpoint nuevo.
  - **Los punteros** (`7a5a37e`): `CLAUDE.md`, en «Dónde mirar», junto a `new-component`; y las reglas de la API, al principio de «Endpoints», como las de la web con `new-component`.
  - **Sin rojo y verde:** es documentación para la IA, sin un ejecutor ni un resultado que se pueda ver en rojo. En su lugar, dos comprobaciones de estructura:
    - **`PATCH /me`, por la lista:** cada paso lleva a un archivo o un comando que existe. Son el contrato (`updateMeRequestSchema`, un `z.strictObject`) y el dominio (`changeTimeZone`); el puerto con `lock` y su sustituto en `testingAppModule`; el caso de uso, el adaptador con `forUpdate()` y el controlador sin decorador (`verified`); la entrada de la matriz, el OpenAPI y el cliente; las tres capas de pruebas; las mutaciones de T7; y ADR-0011.
    - **Un script fuera del repositorio** comprueba 182 enlaces, rutas, nombres y comandos de la skill: cada enlace y cada ancla existen; cada ruta existe, con `<module>` como `accounts`; cada nombre de la ayuda de las pruebas está en su archivo; cada `pnpm` es un script de `package.json`, y el proyecto `api` de Vitest existe. Sin fallos. El comando del paso 5, `pnpm exec vitest run --project api <prueba>`, se ejecutó con la prueba de `CODES`: 3 en verde.
  - **Las skills de terceros:** `pnpm check:vendored-skills` necesita red y no se ejecutó. Su código solo compara las skills de la tabla «Incluidas» de `THIRD-PARTY.md` y su licencia, así que una skill propia queda fuera, como `new-component`, y sus 13 pruebas pasan. `.prettierignore` solo salta las carpetas de terceros, así que Prettier formatea la nueva. `tools/` no cambia.
  - **Comprobaciones,** en `7a5a37e`, repetidas en el commit de este documento: `pnpm format:check` y `pnpm lint`, sin errores; `pnpm test`: 92 archivos y 1.672 pruebas en verde; _gitleaks_ sobre `develop..HEAD`: sin fugas.
  - **Para las tareas siguientes:**
    - **T12 y T13:** la ruta de ACC-1, si tiene una propia, y `DELETE /me` son los primeros endpoints con la skill. T13 decide antes si el inicio de sesión reciente va en `@RequireFreshSession()` o en otro decorador: la skill no lo cubre, y pide parar y preguntar.
    - **M3:** las recetas, las fotos y las marcas parten de la skill. Un tropiezo que se repita entra en «Antipatrones vistos» de las reglas de la API y en `references/pitfalls.md`.
- 2026-12-02 · **Las revisiones de T8.**
  - **`code-review` en nivel medio,** porque los dos commits quedaban por debajo del presupuesto y la evaluación nativa no pedía revisión. Encontró dos detalles en la tabla de estados de la skill: faltaba el 404 para un recurso que no existe o es de otra cuenta, y definía el 409 solo como pasajero, contra `ALIAS_UNAVAILABLE`. Corregidos en `2f96fa8`.
  - **La revisión nativa de toda la rama,** con el consentimiento del PO, con riesgo medio y la lente de fiabilidad: aprobada sin correcciones (`review-1ce80f427315eb1f`).
  - **Dos avisos que no bloquean, aplazados por decisión del PO** a la próxima vez que se toque la skill, en T13 o en el primer endpoint de M3:
    - `references/models.md` no nombra `test/support/identity-platform.ts` en su catálogo de ayudas, aunque `references/pitfalls.md` lo recomienda para construir tokens (R3-pitfalls-crossref);
    - el script que comprobó los 182 enlaces, rutas, nombres y comandos de la skill quedó fuera del repositorio, así que esa comprobación solo consta en este documento (R3-unverified-checks). No se añade como herramienta: sería una herramienta nueva, con sus pruebas, para una comprobación de una vez.
- 2026-12-02 · **El tramo 8, fusionado** en `develop` con el PR #52 (`426621a`).
- 2026-12-02 · **T9, el análisis antes de escribir código.** Ruta: delegada, con un redactor, porque es sensible para la seguridad, escribe más de 2 archivos no triviales (dos scripts con sus casos de uso, puertos y adaptadores, y sus pruebas) y lee más de 4 (los ADR 0003, 0004, 0005, 0007, 0011 y 0013, las reglas, este documento y unos 30 archivos de la API). Rama `feat/m2-demo-accounts`, desde `develop` en `426621a`. El redactor se detuvo antes de escribir, porque una cuenta cuya contraseña publica el README abría cuatro decisiones que ningún documento tomaba:
  - **lo que un visitante puede cambiar** con nuestra API: `PATCH /me/alias` retira el alias para siempre (ADR-0013 § 6);
  - **cómo se protege en Identity Platform:** cualquiera puede cambiar su contraseña (`updatePassword`) o su correo (`verifyBeforeUpdateEmail`) con la clave pública de la web, e Identity Platform solo deja desactivar el alta y el borrado desde el cliente; sus funciones de bloqueo no cubren esos cambios (documentación de Firebase, leída con Context7 el 2/12/2026);
  - **las otras cuentas de demo:** cuántas, con qué alias y con qué contraseña en la demo pública;
  - **las credenciales del README,** frente a «Claude nunca escribe credenciales».

  Además, _gitleaks_ 8.30.1 no marca una frase de palabras en minúscula con espacios, ni en `.ts`, ni en `.json`, ni en `.md`, y sí una contraseña aleatoria (`generic-api-key`), comprobado en una carpeta temporal fuera del repositorio. El PO las responde el mismo día con las opciones recomendadas (tabla «Decisiones»: D-READMEALIAS, D-READMERESTORE, D-DEMOACCOUNTS y D-READMECREDS).

- 2026-12-03 · **T9 hecha: las cuentas de partida.** Ruta: delegada, con el mismo redactor (trigger: más de 2 archivos no triviales y más de 4 leídos, en la entrada anterior). Dos días de calendario, el 2/12/2026 y el 3/12/2026 (D-MEASURE). El redactor se detuvo una segunda vez antes de D-READMEALIAS, porque necesitaba archivos fuera de lo autorizado; el PO los autoriza el 3/12/2026, en cuatro grupos: el contrato `ApiError`, el OpenAPI y el cliente de la web; los dos comandos de la raíz; la exclusión de cobertura de los dos puntos de entrada, con ADR-0005; y el paso nuevo de `check:setup-failure`.
  - **El script de las invitaciones** (`3036d84`): `pnpm db:invitation`, con `DATABASE_URL` y nada más. El caso de uso `CreateInvitation` pide 24 bytes al puerto `RandomBytes`, construye el código con `invitationCodeFromRandom`, la caducidad con `invitationExpiresAt` y guarda el SHA-256 de la forma canónica con el mismo `InvitationCodeHash` del alta. Solo devuelve el código cuando la fila está guardada, y el comando lo enseña una vez, en seis grupos de cuatro, sin escribir nunca la URL (ADR-0011).
  - **Las cuentas de demo** (`730b9cc`): `pnpm db:demo-accounts` lee `apps/api/seeds/demo/accounts.json`, con la cuenta del README (`demo`, `demo@example.com`) y las privadas `pruebas_uno` y `pruebas_dos`, cada una con su `uid` fijo, y lo comprueba con las reglas del dominio del alta. El caso de uso `SetUpDemoAccounts` usa tres puertos:
    - `DemoAccountStore`, con la misma sentencia de `alias_keys` que el alta;
    - `DemoIdentityUsers`, cuyo adaptador crea el usuario con el correo ya verificado y traduce los errores del SDK como el del alta, sin causa;
    - `PasswordSource`: 15 bytes en base64url, 20 caracteres y 120 bits.

    La cuenta del README se restaura en cada ejecución (D-READMERESTORE): en Identity Platform, el correo, la contraseña, el correo verificado, la cuenta activada y las sesiones terminadas; en su fila, Europe/Madrid, sin zona pendiente, sin respuesta de 17a, sin ACC-1 y protegida. Las privadas usan en el emulador las contraseñas de usar y tirar del archivo, y fuera de él una sorteada, que se enseña una vez; una que ya existe conserva la suya, salvo con `--reset-password <alias>`; y una borrada se anota y se salta, porque su alias está retirado (D-DEMOACCOUNTS). Compose la ejecuta en un paso nuevo, `demo-accounts`, con la imagen `seed`, después de las semillas y con el emulador sano, y la API lo espera. El proyecto del emulador sigue escrito una sola vez en `compose.yaml`, con un ancla de YAML, porque la ayuda de las pruebas de integración lo lee de ahí.

  - **El alias congelado de la cuenta del README** (`c261629`, D-READMEALIAS): `PATCH /me/alias` responde 403 `ACCOUNT_PROTECTED` después de las reglas 1 a 4 del dominio y del bloqueo de la fila, antes del mismo alias, los 30 días y la clave. El código entra en `CODES`, en `API_ERROR_CODES` y en la tabla de estados. `PATCH /me` sigue permitido y `GET /me` no gana ningún campo. La columna sigue llamándose `deletion_protected`, elección técnica que el PO da por buena, y el puerto de `/me` la lee como `protected` (ADR-0011). `withAuthorization` junta ahora el 403 que documenta una ruta con el del _guard_, en lugar de sustituirlo, que era el aviso R3 de la revisión del tramo 5.
  - **El texto de G2,** aprobado por el PO el 3/12/2026 y añadido a la bóveda por el orquestador en `6073b5e` (G2 § 15, el catálogo, su copia y la prueba del catálogo, con 100 claves en § 15 y 0 fallos): `alias.cambiar.protegido`, «Error: el alias de la cuenta de prueba no se puede cambiar.»
  - **Lo demás** (`bd8dabb` y `5ff6f5f`): los comandos de la raíz, con sus notas en `CLAUDE.md` y el README; los dos puntos de entrada de una línea fuera de la cobertura, con el motivo de los demás, en la configuración y en ADR-0005; `check:setup-failure` rompe también el paso `demo-accounts`, y una prueba falla si la API de `compose.yaml` espera un paso que la comprobación no rompe; y tres pruebas para los caminos que la primera cobertura dejó sin recorrer.
  - **Sin entrada de _gitleaks_** (D-READMECREDS): el _hook_ revisó `accounts.json` y el README con la contraseña publicada, sin fugas. Sí marcó, como `generic-api-key`, las contraseñas sorteadas falsas de la primera versión de una prueba unitaria; ahora son constantes con nombre, y el commit se rehízo.
  - **Rojo y verde:**
    - **Las invitaciones:** los dos archivos nuevos de pruebas unitarias no encontraban sus módulos, y la de `nodeRandomBytes` fallaba con un `TypeError`; verde, 10 pruebas. Las 4 de integración pasaron la primera vez, ya con el código escrito.
    - **Las cuentas de demo:** los cuatro archivos nuevos de pruebas unitarias no encontraban sus módulos; verde, 325 pruebas de `accounts` y `shared/errors`. Las 8 de integración pasaron la primera vez; su rojo, con las mutaciones. En Compose, el primer `up` creó las tres cuentas, y el segundo restauró la del README y dejó las privadas como estaban.
    - **D-READMEALIAS:** fallaron 8 pruebas: la de `CODES`, la de la tabla de estados, tres unitarias de `ChangeAlias`, la HTTP del 403 y las dos del OpenAPI. Verde: 515 pruebas de `accounts` y `shared`, y las 25 de integración de `/me`.
    - **El paso de `check:setup-failure`:** con la herramienta anterior, la prueba nueva fallaba, porque `SETUP_STEPS` no existía; verde, 11.
  - **Mutaciones,** cada una deshecha después, con las pruebas que fallan:

    | Mutación                                          | Falla                         |
    | ------------------------------------------------- | ----------------------------- |
    | El _hash_ del código con guiones                  | 1 unitaria y 2 de integración |
    | Una contraseña privada cambiada en silencio       | 3 unitarias                   |
    | Las sesiones de la cuenta del README sin terminar | 2 unitarias                   |
    | La contraseña del emulador fuera del emulador     | 5 unitarias                   |
    | El alias retirado sin saltar                      | 1 unitaria                    |
    | La fila del README sin borrar la respuesta de 17a | 1 de integración              |
    | Otra contraseña en el README                      | La e2e                        |
    | `ChangeAlias` sin mirar la cuenta del README      | 3 unitarias y 1 HTTP          |
    | Esa comprobación después del mismo alias          | 1 unitaria                    |
    | El 403 del _guard_ sustituye al de la ruta        | 2 del OpenAPI                 |
    | El adaptador no lee `deletion_protected`          | 1 de integración              |

  - **Comprobaciones,** con el código de `5ff6f5f`, repetidas en el commit de este documento:
    - sin errores: `pnpm format:check`, `pnpm lint`, `pnpm typecheck`, `pnpm lint:control` (14 reglas), `pnpm check:no-coverage-ignore` (ninguno en 223 archivos), `pnpm openapi:check` y `pnpm client:check`;
    - `pnpm test:coverage`: 114 archivos y 1.946 pruebas en verde, con 99,81 % de sentencias, 97,83 % de ramas, 100 % de funciones y 100 % de líneas. Docker 29.8.0;
    - `pnpm test:integration`: 16 archivos y 216 pruebas;
    - `pnpm test:e2e`: 46 en verde, con la cuenta del README, que inicia sesión con lo que publica el README, responde en `GET /me` y recibe 403 al cambiar su alias. Después, `docker compose down` sin `-v`;
    - _gitleaks_ sobre `develop..HEAD`: sin fugas en 6 commits;
    - `pnpm audit --prod`: solo el aviso moderado de `glob`, GHSA-qxr8-q827-836c, que ya estaba en `develop` («Avisos abiertos»).
    - **Sin ejecutar:** `pnpm check:setup-failure`, que borra los volúmenes del proyecto al terminar y habría borrado los datos locales del PO. Lo ejecuta la CI en `End-to-end`. Tampoco la revisión nativa, que queda para el orquestador.
  - **Para las tareas siguientes:**
    - **T10:** la web inicia sesión con la cuenta del README en local, porque Compose la crea en cada `up`; la e2e de T10 puede leer su correo y su contraseña del README, como `e2e/tests/demo-accounts.spec.ts`.
    - **T12:** decidir si Ajustes esconde «Cambiar el alias» en la cuenta del README. Hoy la API responde 403 `ACCOUNT_PROTECTED`, que la web pinta con `alias.cambiar.protegido`, y `aliasChange` de `GET /me` no sabe del alias congelado. Esconderlo pediría un campo en `GET /me` (D-READMEALIAS). ACC-1 en la cuenta del README: con D-ACCSYNC, las preferencias de un visitante pasarían al siguiente; el script las borra en cada ejecución, pero T12 decide si esa cuenta las guarda.
    - **T13:** `DELETE /me` responde 403 `ACCOUNT_PROTECTED` a la cuenta del README, que se reconoce por `deletion_protected` (ADR-0011).
    - **T14, lo que hace el PO:**
      - **Las cuentas de demo, desde su máquina:** `pnpm db:demo-accounts`, con `DATABASE_URL` (la conexión directa de Neon), `FIREBASE_PROJECT_ID` y unas credenciales de Google con permiso para gestionar los usuarios de Identity Platform (`gcloud auth application-default login`), sin la variable del emulador.
      - **Nunca como job de Cloud Run:** el script enseña las contraseñas que sortea, y Cloud Logging las guardaría.
      - **Las contraseñas de `pruebas_uno` y `pruebas_dos`** salen en la terminal una sola vez, para su gestor de contraseñas. Si pierde una, `pnpm db:demo-accounts --reset-password <alias>`.
      - **Si la cuenta del README deja de funcionar,** porque un visitante cambió su contraseña o su correo en Identity Platform, el mismo comando la restaura.
      - **Las invitaciones:** `pnpm db:invitation`, con `DATABASE_URL` y nada más.
      - **La política de contraseñas de Identity Platform** (15 caracteres) no afecta a las cuentas de demo: la frase del README tiene 25.
  - **Sin hacer, fuera de lo autorizado:** el espejo de Engram de este documento (`odd/m2-cuentas/tasks`), que actualiza el orquestador.
- 2026-12-03 · **El texto de `ACCOUNT_PROTECTED`, aprobado por el PO** el 3/12/2026 (bóveda, `6073b5e`): `alias.cambiar.protegido`, «Error: el alias de la cuenta de prueba no se puede cambiar.», en G2 § 15 y en su catálogo. La prueba del catálogo cuenta ahora 100 claves de § 15, sin fallos.
- 2026-12-03 · **La revisión nativa del tramo 9, en tres partes,** cada una con el consentimiento del PO, con riesgo medio y la lente de fiabilidad, y aprobadas sin correcciones:

  | Parte | Commits | Revisión |
  | --- | --- | --- |
  | 1 | `3036d84`, el script de las invitaciones | `review-7123bc740a807c00` |
  | 2 | `730b9cc`, las cuentas de demo y la del README | `review-2fe0a44c4d9cc146` |
  | 3 | `315c878` a `893627a`, D-READMEALIAS, los comandos, la cobertura y la documentación | `review-1543108ab5b65b7a` |
  - **Avisos que no bloquean,** para cuando se vuelvan a tocar los scripts: la base de datos que no se crea dentro del `try` del comando de las invitaciones y un `finally` que podría tapar su resultado (R3); que una invitación repetida choque en la tabla no está probado (R3); la salida de las contraseñas sorteadas en el comando de las cuentas de demo no tiene prueba propia, y el resultado de la cuenta del README se nombra igual al crearla que al restaurarla (R3); el puerto de los ajustes y una prueba del comando con nombres poco claros (R3).

- 2026-12-03 · **`security-review`,** de `426621a` a `893627a`: ningún hallazgo de gravedad alta o media con una confianza de al menos 8 sobre 10. Comprobó el azar y el _hash_ de las invitaciones, que las contraseñas de usar y tirar solo llegan al emulador, las contraseñas sorteadas, `--reset-password`, que restaurar no pisa a nadie, `ACCOUNT_PROTECTED`, el SQL y Compose. Deja una nota para T14 (sección «Avisos abiertos»).

- 2026-12-03 · **El mapeo de T10,** de solo lectura, por un agente delegado:
  - **La web hoy:** una sola página, sin rutas, y el cliente de openapi-fetch sin el token. Ni `wouter`, ni `firebase`, ni `@cocotta/domain` están entre sus dependencias.
  - **Los textos:** todos los de T10 en G2 § 15 están aprobados. Faltan claves para el `h1` de c9 al verificar el correo y en su estado de error, para la espera mientras c9 comprueba el código y para el título de cada pantalla en la pestaña (WCAG 2.4.2).
  - **La CSP:** no hay ninguna, ni cabeceras de seguridad, y ningún ADR las trata.
  - **Lighthouse:** solo se mide después de desplegar `main` (ADR-0005 y ADR-0007), y `main` espera a T14. T10 vigila el _bundle_ de entrada, de 113,85 kB con gzip en `v0.2.0`.
  - **`Access-Control-Max-Age`** (ADR-0002): su coste depende del tiempo de ida y vuelta hasta Cloud Run, que en local no se ve. T10 cuenta las preguntas previas por pantalla, y T14 decide el valor con el tiempo real.
  - **Preguntas para el PO,** de una en una, al llegar a su tarea: dónde se cierra sesión antes de T12, los textos que faltan, la forma de la CSP y el punto abierto de la casilla «Mostrar la contraseña».

- 2026-12-03 · **T10.1 hecha: las rutas con wouter.** Ruta: delegada, con un redactor, porque escribe más de 2 archivos no triviales (la app, el título de las pantallas, el enlace y sus pruebas) y lee más de 4 (ADR-0012, las reglas de la web, este documento, la app, el enlace, `vite.config.ts`, las e2e y el código de wouter). Un día de calendario, el 3/12/2026 (D-MEASURE). Rama `feat/m2-web-routes`, desde `develop` en `8925b2c`. Un commit de código, `764cdcf`. La revisión nativa queda para el orquestador.
  - **La dependencia** (D-WEBDEPS): `wouter` 3.13.0 en `apps/web`, con versión exacta, con `regexparam` 3.0.0, que entra con ella, y `use-sync-external-store` 1.7.0, que ya estaba en el _lockfile_. Al instalar, pnpm también movió el `source-map-js` de `magicast` de 1.2.2 a 1.2.4, las dos ya en el _lockfile_; se deshizo a mano para no subir nada más, y `pnpm install --frozen-lockfile` lo acepta.
  - **Las rutas** (ADR-0012, ampliado con D-ROUTES y con «Cómo navega la web»): `/` es la portada, con su `h1` «Cocotta» y el estado de la API. Cualquier otra dirección lleva a la portada, en su lugar en el historial (`Redirect` con `replace`), sin texto, porque G2 no tiene ni lámina ni texto para una página que no existe. Las direcciones de c1, c7, c8 y c9 quedan escritas en ADR-0012, sin construir: llegan con T10.6, T10.8 y T10.9.
  - **La cabecera** (D-HEADERLINK): «Cocotta» deja de ser un `h1` y pasa a ser el `Link` de wouter a `/`, con el aspecto del título que tenía, a su tamaño fijo, 44 px de alto y el anillo de foco de G1 § 3.5. La cabecera sale de `main`, así que la página tiene las regiones `banner` y `main`, y «Accesibilidad» sigue arriba a la derecha (D-ACCENTRY). La portada enseña «Cocotta» dos veces, en la cabecera y en su `h1`, como pide D-HEADERLINK.
  - **El foco y el desplazamiento** (`app/screen-focus.tsx`): el título de cada pantalla es `ScreenTitle`, su único `h1`, con el tamaño fluido del rol `h1` y `tabIndex={-1}`. `ScreenFocus` cuenta los cambios de dirección; un título que aparece tras un cambio lleva la página arriba y el foco a sí mismo antes del pintado, y la primera carga no mueve nada, aunque una redirección la lleve a la portada, tampoco con el doble efecto de `StrictMode`. Un título fuera de `ScreenFocus` lanza `SCREEN_FOCUS_MISSING`, un código nuevo de `CODES`.
  - **Los enlaces:** `Link` de `shared/ui` navega con el `Link` de wouter cuando su destino es una ruta de la app (una `/` sin otra `/` ni `\` detrás) y sigue siendo un `<a href>`. Un clic con una tecla de modificación o con otro botón, un ancla, otro sitio, `//sitio`, `/\sitio` y un enlace con `external` son del navegador. Sus props no cambian, y sus historias tampoco: ningún estado nuevo. Además, el `Router` de la app hace que un enlace a la página abierta sustituya su entrada del historial, como el navegador, con la opción `aroundNav` de wouter.
  - **Las páginas cargadas aparte:** la portada va en el JavaScript de entrada, porque es el primer pintado. Las siguientes se cargarán con `React.lazy` desde T10.6; T10.1 no prepara nada para ellas. El foco funcionará igual con ellas, porque cada título se encarga de sí mismo cuando aparece.
  - **La PWA:** `navigateFallback`, con `navigateFallbackDenylist: [/^\/licenses\//]`, ya sirve la estructura de la app en un enlace profundo. Una prueba nueva de `e2e/tests/service-worker.spec.ts` lo comprueba sin red, y `vite.config.ts` no cambia.
  - **Las reglas de la web** ganan una línea, «Rutas y pantallas»: un enlace a una ruta de la app navega con wouter, nunca con un `<a href>` suelto, y el título de cada pantalla es `ScreenTitle`.
  - **`e2e/tests/accessibility.spec.ts` no cambia:** recorre los estados de la única página, y el enlace de la cabecera está en todos ellos, así que axe ya lo mira en los cuatro temas.
  - **Rojo y verde:**
    - `test/shared/ui/atoms/link/link.test.tsx`: 12 pruebas nuevas. En rojo, falla la que navega con el router («changes the screen without loading the page again»); las otras 11 describen lo que el navegador ya hacía con un `<a href>` y protegen que siga así. Verde, todas.
    - `test/app/app.test.tsx`: 10 pruebas. En rojo, 5 fallan: las dos del enlace «Cocotta», la cabecera fuera de `main`, el clic en la página abierta y la dirección desconocida. Verde, todas.
    - `test/app/screen-focus.test.tsx`: 8 pruebas, primero sin el módulo y después contra un sustituto vacío (un `h1` sin más y un proveedor que no hace nada): 5 fallan. Las 3 que pasan protegen la primera carga, y las mutaciones de abajo prueban que fallan cuando deben. Verde, todas.
    - `test/shared/errors/codes.test.ts`: falla la lista, sin `SCREEN_FOCUS_MISSING`; verde.
    - En verde, los 6 archivos de `test/app`, del enlace y de `CODES`: 64 pruebas.
    - `e2e/tests/routes.spec.ts`, escrita después del código: el rojo se vio al reconstruir la imagen de la web con `app.tsx`, `app.module.css` y `link.tsx` de `5a6abd7`, con las 3 pruebas en rojo. Con el código nuevo, la primera ejecución completa falló en una de ellas por un error de la prueba: daba por hecho un historial de 1 entrada, y Playwright guarda también la de `about:blank`. Ahora cuenta las entradas desde la portada, y pasa.
  - **Mutaciones,** cada una deshecha después, con las pruebas que fallan:

    | Mutación | Falla |
    | --- | --- |
    | El título toma el foco en toda aparición, también en la primera carga | 6 unitarias |
    | La primera pantalla, anotada sin la cuenta de cambios | 1 unitaria, con `StrictMode` |
    | La dirección desconocida, sin `replace` | 1 unitaria |
    | Sin sustituir la entrada al enlazar la página abierta | 1 unitaria |
    | `/\sitio`, leída como una ruta de la app | 1 unitaria |
    | Todos los destinos por el router | 4 unitarias |

  - **Comprobaciones,** con el código de `764cdcf`:
    - `pnpm format:check`: todos los archivos con el formato de Prettier;
    - `pnpm lint`, `pnpm lint:css` y `pnpm typecheck`: sin errores;
    - `pnpm lint:control`: las 14 reglas saltan como deben;
    - `pnpm check:no-coverage-ignore`: ninguno en 225 archivos;
    - `pnpm test`: 99 archivos y 1.757 pruebas en verde;
    - `pnpm test:web`: 36 archivos y 508 pruebas en verde. No imprime la cobertura, así que se midió con Vitest desde `apps/web`, sobre `src` sin los `.d.ts`, las historias ni `main.tsx`: 100 % de sentencias, 98,8 % de ramas, 100 % de funciones y 100 % de líneas. `app/` y el enlace, al 100 %; las 4 ramas sin cubrir están en `shared/observability` y ya estaban;
    - `VITE_API_BASE_URL=http://127.0.0.1:3000 pnpm build:web`: el JavaScript de entrada pasa de 391,45 kB (119,94 kB con gzip) a 397,67 kB (122,51 kB con gzip), 2,57 kB más con gzip, y el CSS de 38,24 kB (6,56 kB) a 39,29 kB (6,64 kB). Frente a los 113,85 kB de `v0.2.0`, la entrada ya estaba 6,09 kB por encima antes de T10.1, y ahora lo está 8,66 kB;
    - `pnpm build:storybook`: compilado; `pnpm test:stories`: 533 en verde;
    - `pnpm test:e2e`: en la primera ejecución, 49 en verde y 1 en rojo, el error de la prueba ya contado; en la segunda, 50 en verde, también `accessibility-settings.spec.ts:169`, la que falla a veces. Después, `docker compose down` sin `-v`;
    - `pnpm audit --prod`: solo el aviso moderado de `glob`, GHSA-qxr8-q827-836c, que ya estaba en `develop` («Avisos abiertos»); ninguno de wouter;
    - _gitleaks_ sobre `develop..HEAD`: sin fugas en 2 commits.
  - **El tamaño:** el commit añade 668 líneas y quita 33, con 20 del _lockfile_; de las de autor, unas 410 son pruebas. Pasa de las 400 de referencia porque es una sola unidad: el router sin el foco o sin los enlaces dejaría la navegación a medias.
  - **Para las tareas siguientes:**
    - **T10.6:** la primera pantalla cargada aparte, con `React.lazy` y su `Suspense`, en su dirección de ADR-0012 y con `ScreenTitle` como título. Las pantallas de `features/` lo importan de `app/screen-focus.tsx`; si se prefiere que `features/` no importe de `app/`, se mueve a `shared/` en esa tarea.
    - **`TabBar`:** pinta todavía `<a href>` sueltos. Cuando la use la primera pantalla, navega con wouter, como pide la regla nueva.
    - **`e2e/tests/accessibility-settings.spec.ts:64`** mide «Accesibilidad» frente al `h1`, que ahora es el de la portada, dentro de `main` y debajo de la cabecera. Sigue pasando, porque el título solo ocupa su texto, pero D-ACCENTRY se comprobaría mejor frente a «Cocotta», el enlace de la cabecera. Ese archivo quedaba fuera de lo autorizado en T10.1.
    - **El enlace de la cabecera** conserva el tamaño fijo del rol `h1`, el aspecto que tenía; el `h1` de cada pantalla usa el fluido, como piden las reglas de la web. En un teléfono se ven algo distintos.
  - **Sin hacer, fuera de lo autorizado:** el espejo de Engram de este documento (`odd/m2-cuentas/tasks`), que actualiza el orquestador.
- 2026-12-03 · **La revisión nativa de T10.1,** de `5a6abd7` a `912b200`, con el consentimiento del PO: riesgo medio y la lente de fiabilidad, aprobada sin correcciones (`review-057142e2b36a85eb`). Dos avisos que no bloquean, para la próxima vez que se toquen las rutas:
  - ninguna prueba de `App` demuestra que navegar a otra pantalla añade una entrada al historial; solo se prueba que la misma pantalla la sustituye (R3, `app.tsx`);
  - `Link` no tiene prueba con un `href` vacío ni con una ruta relativa sin «/», que hoy pasan al navegador (R3, `link.tsx`).
- 2026-12-03 · **T10.2 hecha: el token `form.max-width` y la plantilla `FormPage`, con la skill `new-component`.** Ruta: delegada, con un redactor, porque escribe más de 2 archivos no triviales (el token, la plantilla, sus pruebas, sus historias y los estilos calculados) y lee más de 4 (G2 § 15 y su anexo A, G1, este documento, las reglas de la web, ADR-0009, ADR-0012, el diálogo, `ScreenTitle` y las e2e de las historias). Un día de calendario, el 3/12/2026 (D-MEASURE). Rama `feat/m2-web-routes`. Un commit de código, `d62b33f`. La revisión nativa queda para el orquestador.
  - **El token** (D-FORMLAYOUT, G2-T14): `form.max-width`, 30 rem, en `packages/tokens/tokens/component/product.json`, junto a `overlay.max-width`. Sale como `--cc-form-max-width: 30rem`. Mide lo mismo que `overlay.max-width`, pero es otro token, para que cada uno pueda cambiar sin el otro. Las variables comunes pasan de 390 a 391, las 386 de G1 más los 5 tamaños fluidos, y por tema siguen siendo 60. El README de los tokens lo cuenta. El espejo en la bóveda (G1 y el anexo A de G2) lo hace el orquestador.
  - **Dónde:** `shared/ui/templates/form-page/`, el nivel de plantilla del diseño atómico (D-FORMPAGE), con sus pruebas en `apps/web/test/shared/ui/templates/form-page/`.
  - **La plantilla:** `FormPage` recibe `titleId` y `titleValues`, el título de la pantalla, que pinta con `ScreenTitle`, su único `h1`; `leadId` y `leadValues`, la entradilla, que es opcional; y, como hijos, los grupos de la página, cada uno un `FormPageGroup`. No tiene datos ni estado.
  - **El `<form>` lo pone la pantalla:** la plantilla no pinta ni `<form>` ni ninguna región. La pantalla la envuelve en su propio `<form>` y decide qué hace al enviarlo, así que el envío, la espera de «Enviando» y sus errores se quedan en el contenedor de su funcionalidad (ADR-0004). Además, Ajustes (c10) y los pasos de borrar la cuenta (c13) no envían ningún formulario, y el `main` ya lo da `app.tsx`. Una prueba comprueba que un botón de envío de un grupo envía el formulario de la pantalla.
  - **Lo que comprueba:** sus props no tienen un conjunto cerrado de valores que se lea en un mapa, así que no hay `Object.hasOwn`. Lo que comprueba es el título: si el catálogo lo deja vacío, como un `select` con un valor que no conoce, la pantalla tendría un `h1` sin nombre al que llevar el foco, así que lanza `FORM_PAGE_TITLE_EMPTY`, un código nuevo de `CODES`, como `RADIO_GROUP_OPTION_UNNAMED`.
  - **De dónde salen sus valores** (G2 § 15, «Anatomía»: «Página de formulario» y «Medidas de la página»): la columna mide `calc(100% - 2 × space.gutter)`, como mucho `form.max-width`, y va centrada, como el diálogo; entre grupos, y entre la entradilla y el primer grupo, `space.stack-xl` (24); dentro de un grupo, `space.stack-lg` (16); la entradilla, en `body` y `text.secondary`, como 17a. G2 no dice dos cosas, y van como preguntas para el PO: la distancia entre el título y la entradilla, que es `space.stack-md` (12), los 14 de 17a en el tablero según D-SPACING14; y el ancho de lo que va en un grupo: un campo o un botón ocupa la columna, como `.full` en las pantallas del tablero, y un enlace conserva su ancho, al principio, como `.btn-t` (`align-self: flex-start`).
  - **`ScreenTitle` pasa a `shared/ui/screen/`:** `ScreenTitle`, `ScreenFocus` y su CSS salen de `app/`, porque una plantilla de `shared/ui` no importa de `app/`. Las pantallas de `features/` tampoco tendrán que hacerlo, lo que T10.1 dejaba para T10.6. Sus 8 pruebas se mueven con ellos y siguen en verde. `app.tsx` solo cambia la importación, y ADR-0012, solo la ruta.
  - **Catálogo:** ninguna clave nueva. `contrasena.restablecer.titulo`, `contrasena.restablecer.texto` y `cuenta.campo.correo`, que proponía el reparto para las historias, están en el catálogo de G2, pero todavía no en `es-ES.json`, que quedaba fuera de lo autorizado. Las historias usan claves que ya están: la hoja de reporte de 14b como página («Reportar receta», su entradilla, el campo de detalles, la declaración, «Enviar reporte» y «Cancelar») y los ajustes de accesibilidad como una página con varias secciones.
  - **Historias** (`Templates/FormPage`, a pantalla completa): «With Lead», «Without Lead», «One Group» y «Several Groups», cada una dentro de `ScreenFocus` y, salvo la de los ajustes, dentro del `<form>` de su pantalla. `pnpm test:stories` las pasa por axe en los cuatro temas sin tocar la prueba. Con la entradilla en `border.subtle`, fallan las 3 historias con entradilla en los cuatro temas, 12 en total, y «Without Lead» pasa. Se restauró.
  - **Estilos calculados en Chromium** (`e2e/stories/computed-styles.spec.ts`): en los cuatro temas, la columna de `form.max-width` en el centro de una página de 1.280 px, la entradilla en `text.secondary` y `body` a `space.stack-md` del título, los grupos a `space.stack-xl`, y lo que lleva un grupo a `space.stack-lg` y del ancho de la columna. Fuera del bucle de los temas: `space.gutter` a cada lado en una página de 320 px, con el primer grupo a `space.stack-xl` del título cuando no hay entradilla; tres secciones a `space.stack-xl`; y un solo grupo con el campo y el botón a `space.stack-lg`.
  - **La skill `new-component`** gana una fila en «Decision Gates»: la maqueta de una página, sin datos ni estado, es una plantilla de `shared/ui/templates/<nombre>/`, con las mismas reglas. **ADR-0009** gana la ampliación del nivel de plantilla, y **las reglas de la web**, una línea: las pantallas de formulario usan `FormPage` y la envuelven en su propio `<form>`.
  - **Rojo y verde:**
    - `packages/tokens/test/build-tokens.test.ts`: con la cuenta en 386 + 5 y una prueba nueva de `--cc-form-max-width`, fallan 2 de 37; con el token, 37 de 37.
    - `test/shared/errors/codes.test.ts`: falla la lista, sin `FORM_PAGE_TITLE_EMPTY`; verde.
    - `test/shared/ui/templates/form-page/form-page.test.tsx`: 14 pruebas contra un sustituto vacío (un `FormPage` y un `FormPageGroup` que no pintan nada, con un CSS vacío): fallan 12. Las 2 que pasan protegen ausencias: sin entradilla, y sin regiones ni `<form>` propios. En verde, 14 de 14, tras corregir dos errores de la prueba: jsdom calcula los 30 rem como `480px`, y la pantalla anterior necesita su propio `ScreenTitle`, porque el primer título que aparece cuenta como la primera carga.
    - `test/shared/ui/screen/screen-focus.test.tsx`: las 8 pruebas de T10.1, movidas con el módulo, en verde.
    - Las 6 pruebas de Chromium se escribieron después de la plantilla, así que las prueban las mutaciones de abajo.
  - **Mutaciones,** cada una deshecha después, con las pruebas que fallan:

    | Mutación | Falla |
    | --- | --- |
    | La columna sin `max-width` | 2 unitarias, y 4 en Chromium: la del ancho, en los cuatro temas. La de 320 px pasa, porque ahí el límite no actúa |
    | `stack-lg` y `stack-xl` cambiados entre sí | 2 unitarias y las 6 en Chromium |
    | Sin la comprobación del título vacío | 1 unitaria |

  - **Comprobaciones,** con el código de `d62b33f`:
    - `pnpm format:check`: todos los archivos con el formato de Prettier;
    - `pnpm lint`, `pnpm lint:css` y `pnpm typecheck`: sin errores;
    - `pnpm lint:control`: las 14 reglas saltan como deben;
    - `pnpm check:no-coverage-ignore`: ninguno en 229 archivos;
    - `pnpm test`: 100 archivos y 1.772 pruebas en verde; `pnpm test:tokens`: 37 en verde;
    - `pnpm test:web`: 37 archivos y 522 pruebas en verde. Medida como en T10.1, con Vitest desde `apps/web`, sobre `src` sin los `.d.ts`, las historias ni `main.tsx`: 100 % de sentencias, 98,82 % de ramas, 100 % de funciones y 100 % de líneas. `form-page.tsx`, `screen-focus.tsx`, `codes.ts` y `app.tsx`, al 100 %;
    - `pnpm tokens:build`: emite `--cc-form-max-width: 30rem`;
    - `VITE_API_BASE_URL=http://127.0.0.1:3000 pnpm build:web`: el JavaScript de entrada pasa de 397,67 kB (122,51 kB con gzip) a 397,72 kB (122,53 kB con gzip), 0,02 kB más con gzip, por la ruta nueva de `ScreenTitle` y el código nuevo; `FormPage` no entra hasta que la use una pantalla. El CSS pasa de 39,29 kB (6,64 kB) a 39,32 kB (6,65 kB), con la variable nueva. Frente a los 113,85 kB de `v0.2.0`, la entrada está 8,68 kB por encima;
    - `pnpm build:storybook`: compilado; `pnpm test:stories`: 555 en verde, 22 más que en T10.1 (16 de axe y 6 de estilos calculados);
    - `pnpm test:e2e`: **no se pudo ejecutar.** Hacía falta, porque cambia `app.tsx` y se mueve `ScreenTitle`, pero Docker no estaba en marcha. Se abrió Docker Desktop y su motor no llegó a arrancar en unos 7 minutos: la distribución `docker-desktop` de WSL siguió parada. Queda pendiente. Mientras tanto, las 10 pruebas de `test/app/app.test.tsx` y las 8 de `ScreenTitle` pasan con la importación nueva, y `pnpm build:web` compila;
  - **El tamaño:** el commit añade 763 líneas y quita 15. De ellas, unas 410 son pruebas (287 unitarias, 107 en Chromium y 17 de los tokens), y 198, historias. Pasa de las 400 de referencia porque es una sola unidad: el token sin la plantilla no lo usaría nadie, y la plantilla sin sus historias ni sus medidas en Chromium no cumpliría `new-component`.
  - **Preguntas para el PO,** de una en una:
    - **La distancia entre el título y la entradilla** de una página de formulario: G2 § 15 no la da. Mientras tanto, `space.stack-md` (12), los 14 de 17a en el tablero según D-SPACING14.
    - **El ancho de lo que va en un grupo:** G2 § 15 no lo dice. Mientras tanto, los campos y los botones ocupan la columna y los enlaces conservan su ancho, al principio, como dibuja el tablero las demás pantallas de G2.
  - **Para las tareas siguientes:**
    - **T10.6:** cada pantalla de formulario envuelve `FormPage` en su `<form noValidate>` y su `onSubmit`. Ojo con el doble margen: `.page` de `app/app.module.css` ya pone `space.gutter` a los lados, y un ancho máximo de 40 rem escrito a mano. Dentro de él, la columna de `FormPage` quedaría a dos `gutter` del borde en un teléfono. T10.6 decide si la página deja el margen a la plantilla; ese archivo quedaba fuera de lo autorizado en T10.2.
    - **c10, Ajustes (T10.6 y T12):** cada sección es un `FormPageGroup`, con su título `h2` como primer hijo, a `space.stack-lg` de lo que sigue. Si hace falta una `section` con nombre, se añade a `FormPageGroup`, con su prueba.
    - **Los textos de c1, c7, c8 y c9** entran en `es-ES.json` con sus pantallas, desde el catálogo de G2.
    - **ADR-0004** dibuja el árbol de `apps/web/src` con `shared/ui/atoms/` y `shared/ui/molecules/`, sin `templates/` ni `screen/` (ni `modal/` ni `tokens/`, que ya faltaban). Quedaba fuera de lo autorizado.
    - **La skill `new-component`** solo cambia en «Decision Gates», como se pidió. Su «Activation Contract» y su descripción siguen hablando de átomos y moléculas, y dicen «Not for a page».
  - **Sin hacer, fuera de lo autorizado:** el espejo de Engram de este documento (`odd/m2-cuentas/tasks`) y el token en la bóveda, que hace el orquestador.
- 2026-12-03 · **Lo que el orquestador cierra de T10.2:**
  - **ADR-0004 y la skill `new-component`** (`f805343`): el árbol de `apps/web/src` gana `shared/ui/templates/` y `shared/ui/screen/`, y la skill dice en su descripción, en su «Activation Contract» y en su paso de carpetas que también hace plantillas.
  - **El token en la bóveda** (`b5acad5`): `form.max-width` entra en G1, en `tokens/component/product.json` y en el README de `tokens/`, con 505 tokens por tema, y G2 lo marca como adoptado en el anexo A y en sus puntos abiertos.
  - **La revisión nativa de T10.2,** de `77419fc` a `f805343`, con el consentimiento del PO: riesgo medio y la lente de fiabilidad, aprobada sin correcciones. Tres avisos que no bloquean:
    - la regla que deja a un enlace con su ancho dentro de un grupo solo se prueba leyendo el CSS, sin ningún enlace de verdad en una historia ni en Chromium (R3);
    - la entradilla no se protege si su texto sale vacío, como sí el título (R3);
    - `pnpm test:e2e` no se ejecutó, porque Docker no arrancó. `pnpm test:stories` sí pasó, con las medidas de `FormPage` en Chromium; lo que falta es el foco de `ScreenTitle` en su carpeta nueva, en el navegador (R3).
  - **D-PASSWORDEYE en G2** (bóveda, `1b18639`): la anatomía del botón con el ojo en el campo de texto de § 0.2, y § 15 y el uso de `cuenta.campo.contrasena.mostrar` lo siguen. El punto abierto queda cerrado, y la prueba del catálogo sigue sin fallos.
  - **Docker:** el motor de Docker Desktop sigue sin arrancar, con la distribución `docker-desktop` de WSL parada. Se avisa al PO.
- 2026-12-03 · **T10.3 hecha: `TextField` con su tipo y el botón para mostrar la contraseña, con la skill `new-component`.** Ruta: delegada, con un redactor, porque escribe más de 2 archivos no triviales (el campo, su CSS, sus pruebas, sus historias y los estilos calculados) y lee más de 4 (G2 § 0.2 y § 15, su catálogo, este documento, las reglas de la web, el campo, el icono, el botón de icono y las e2e de las historias). Un día de calendario, el 3/12/2026 (D-MEASURE). Rama `feat/m2-web-routes`. Un commit de código, `005682b`. La revisión nativa queda para el orquestador.
  - **Dónde:** se amplía la molécula `shared/ui/molecules/text-field/`, con sus pruebas en `apps/web/test/shared/ui/molecules/text-field/`. Ninguna carpeta nueva.
  - **La prop nueva, `kind`:** un conjunto cerrado que pone juntos el `type`, el propósito de autocompletado y lo que hace el teclado, así que una pantalla no puede montar una mezcla que no encaje, como una contraseña con mayúsculas automáticas. `TextField` no acepta `type` ni `autoComplete` sueltos. Se lee con `Object.hasOwn`, y un valor desconocido lanza `TEXT_FIELD_KIND_UNKNOWN`, un código nuevo de `CODES`. Sin `kind`, es `text`, el campo de siempre. Los tipos de `autoComplete` de React ya solo admiten los valores de la norma, así que un valor inventado no compila.
  - **Los valores de cada tipo,** con los valores de la norma HTML de autocompletado, comprobados el 3/12/2026 en `https://html.spec.whatwg.org/multipage/form-control-infrastructure.html#autofill`:

    | `kind` | `type` | `autocomplete` | Además | Por qué |
    | --- | --- | --- | --- | --- |
    | `text` | `text` | — | — | El campo de siempre, como los detalles de 14b; el navegador hace lo de siempre |
    | `email` | `email` | `username` | `inputmode="email"` | El correo es el nombre de la cuenta. La norma define `current-password` como «la contraseña actual de la cuenta que identifica el campo del nombre de usuario», y `username` y `email` son del mismo grupo de controles, que admite `type="email"`. Con `username`, el gestor de contraseñas une el correo a su contraseña al iniciar sesión (c1), al darse de alta (c4) y al pedir el enlace (c8). La guía de formularios de Chromium (`https://www.chromium.org/developers/design-documents/form-styles-that-chromium-understands/`) lo pone igual, con `type="email"`. `email` habría ofrecido las direcciones de contacto guardadas, sin unirlas a la contraseña |
    | `current-password` | `password` | `current-password` | — | Iniciar sesión (c1) y borrar la cuenta (c14) |
    | `new-password` | `password` | `new-password` | — | Una contraseña que se elige (c4 y c9): la norma la define así, y el gestor puede proponer una |
    | `code` | `text` | `off` | — | El código de una invitación (c4) se usa una vez: la norma reserva `off` para «un valor que nunca se volverá a usar». `one-time-code` es para verificar la identidad, y este código no la verifica |
    | `alias` | `text` | `nickname` | — | El nombre público de la cuenta (c4 y c11): la norma define `nickname` como «apodo, nombre en pantalla», y es uno de los propósitos de WCAG 1.3.5 |

    Todos salvo `text` llevan además `autocapitalize="none"`, `autocorrect="off"` y `spellcheck="false"`, como pide el punto abierto de G2 § 15 para el código, el correo y el alias. **También las contraseñas:** mientras se ven son `type="text"`, y entonces un teclado las pondría en mayúscula o las corregiría, y el corrector del navegador las subrayaría o, con la revisión ortográfica en la nube, las enviaría a revisar.

  - **El botón con el ojo** (D-PASSWORDEYE, G2 § 0.2): en `current-password` y `new-password`, un `<button type="button">` dentro del campo, al final de la línea, con el icono `eye`, que pasa a `eye-off` mientras se ve lo escrito. Su nombre es siempre «Mostrar la contraseña» (`cuenta.campo.contrasena.mostrar`), del icono, como en `IconButton`; `aria-pressed` dice si está pulsado, y `aria-controls`, qué campo enseña. Nunca empieza pulsado. Pulsarlo solo cambia el `type` del mismo `input` entre `password` y `text`: lo escrito no cambia, la página no recibe ningún cambio y el foco se queda en el botón. Va detrás del campo, así que es la siguiente parada del tabulador. Sigue funcionando en un campo inactivo, porque solo enseña lo escrito.
  - **No es un `IconButton`:** ese átomo no tiene `aria-pressed` ni `aria-controls`, y su carpeta quedaba fuera de lo autorizado. El campo dibuja su botón con las mismas reglas que el botón de icono de la cabecera, en `.reveal` de su CSS, y las pruebas en Chromium comparan los dos con los mismos tokens.
  - **De dónde salen sus valores** (G2 § 0.2, «Campo de texto» y «Botones de icono de la cabecera»): el botón mide `size.touch.min` × `size.touch.min` (44 × 44), con el icono a `icon.size.md` (24) en `text.primary`, sin fondo propio y con el radio `radius.chip`; está a `border-width.control` (1,5) del borde de la derecha, dentro del borde, y centrado en el alto del campo, en la misma celda de una cuadrícula que el `input`, sin posición absoluta. No cambia de color al pasar el puntero ni al pulsarlo, y al pulsarlo se hunde `button.pressed-offset` (D-HEADERICONSTATE); lleva el anillo de G1 § 3.5, con `focus.width-contrast-more` en los temas a 7:1. El relleno del final del campo de contraseña pasa a `size.touch.min`; los otros tres lados siguen en `space.stack-md`.
  - **Catálogo:** cinco claves de G2, byte a byte, en orden: `cuenta.campo.contrasena`, `cuenta.campo.contrasena.ayuda`, `cuenta.campo.contrasena.mostrar`, `cuenta.campo.correo` y `cuenta.contrasena.error.corta`, esta para la historia del error. `message-ids.d.ts` no cambia: deriva los tipos de `es-ES.json`.
  - **Iconos:** `eye` y `eye-off` de Lucide, una línea cada uno en `lucide-icons.ts`. La prueba de `Icon` recorre ese mapa, así que no hubo que tocarla, y los dibuja con el trazo de G1.
  - **Historias** (`Molecules/TextField`): «Email», «Password Hidden», «Password Shown» (con el botón enfocado y pulsado desde `play`), «New Password» (con su ayuda), «Password Error» (`cuenta.contrasena.error.corta` bajo la ayuda) y «Password Inactive». Las de antes no cambian. `pnpm test:stories` las pasa por axe en los cuatro temas sin tocar la prueba. Con el texto del campo y la ayuda en `border.subtle`, fallan las cuatro historias activas de contraseña en los cuatro temas; «Email» pasa, porque está vacío y no tiene ni pista ni ayuda, y «Password Inactive» también, porque axe no mide un control con `aria-disabled`. Se restauró.
  - **Estilos calculados en Chromium** (`e2e/stories/computed-styles.spec.ts`): en los cuatro temas, el botón en `text.primary` y sin fondo, igual al pasar el puntero, hundido al pulsarlo, y el anillo de foco del tema. Fuera del bucle de los temas: el botón de 44 × 44 dentro del borde, a `border-width.control` del final y centrado en el alto, con el icono a `icon.size.md` y el relleno del final en `size.touch.min`; lo escrito, más largo que el campo en una página de 320 px, sin llegar debajo del botón, oculto y a la vista; y el tabulador, que pasa del campo al botón, el clic y Espacio, que enseñan y ocultan lo escrito sin cambiarlo y con el foco en el botón. Chromium dibuja el borde de 1,5 px como 1 px, así que el botón, a 1,5 px del borde, puede entrar medio píxel en la caja del texto, nunca su icono; la prueba lo descuenta.
  - **`sheet.stories.tsx` y `form-page.stories.tsx` no cambian:** usan el campo de siempre, que sigue igual. Una historia de `FormPage` más cerca de c1 necesitaría el título y los botones de c1, que entran en el catálogo con su pantalla (T10.6); con el título del reporte de 14b quedaría más lejos de c1, no más cerca.
  - **Las reglas de la web** ganan una línea, «Qué pide un campo»: `TextField` lo dice con `kind`, y las contraseñas llevan el botón de D-PASSWORDEYE.
  - **Rojo y verde:**
    - `test/shared/ui/molecules/text-field/text-field.test.tsx`: 23 pruebas nuevas y una cambiada («does not sink», que ahora admite el hundimiento de `.reveal:active` y de nada más). Contra el campo de `889c70b`, que solo pintaba `type="text"`, fallan 18 de 42: las 17 nuevas de los tipos y del botón, y la cambiada. Las 6 nuevas que pasan protegen lo que no debe cambiar: el tipo `text`, el campo sin `kind` y que ni el texto, ni el correo, ni el código ni el alias tienen botón. En verde, 42 de 42, tras corregir dos errores de la prueba: jsdom reparte `padding` en sus lados lógicos, así que el correo tiene 12 px al final y no un valor vacío, y lee `background: transparent` como `none`, así que se comprueba `background-color`.
    - `test/shared/errors/codes.test.ts`: falla la lista, sin `TEXT_FIELD_KIND_UNKNOWN`; verde.
    - Las 11 pruebas de Chromium se escribieron después del campo, así que las prueban las mutaciones de abajo. La de lo escrito falló primero por un error de la prueba: a 1.280 px el texto cabía en el campo y no llegaba al final; ahora se mide a 320 px.
  - **Mutaciones,** cada una deshecha después, con las pruebas que fallan:

    | Mutación | Falla |
    | --- | --- |
    | El nombre cambia con el estado (`cuenta.campo.contrasena` mientras se ve) | 2 unitarias |
    | El botón sin `type="button"`, así que envía el formulario | 1 unitaria |
    | Lo escrito se borra al pulsar (el `input` se vuelve a montar con `key`) | 1 unitaria |
    | El campo empieza mostrando lo escrito (`useState(true)`) | 7 unitarias |
    | Sin el relleno del final | 1 unitaria, y 2 en Chromium: la del tamaño y la de lo escrito |
    | El foco pasa al campo al pulsar | 1 unitaria |

  - **Comprobaciones,** con el código de `005682b`:
    - `pnpm format:check`: todos los archivos con el formato de Prettier;
    - `pnpm lint`, `pnpm lint:css` y `pnpm typecheck`: sin errores;
    - `pnpm lint:control`: las 14 reglas saltan como deben;
    - `pnpm check:no-coverage-ignore`: ninguno en 229 archivos;
    - `pnpm test`: 100 archivos y 1.795 pruebas en verde, 23 más que en T10.2;
    - `pnpm test:web`: 37 archivos y 545 pruebas en verde. Medida como en T10.1, con Vitest desde `apps/web`, sobre `src` sin los `.d.ts`, las historias ni `main.tsx`: 100 % de sentencias, 98,86 % de ramas (349 de 353), 100 % de funciones y 100 % de líneas. `text-field.tsx`, `codes.ts`, `icon.tsx` y `lucide-icons.ts`, al 100 %; las 4 ramas sin cubrir siguen en `shared/observability`;
    - `VITE_API_BASE_URL=http://127.0.0.1:3000 pnpm build:web`: el JavaScript de entrada pasa de 397,72 kB (122,53 kB con gzip) a 398,77 kB (122,92 kB con gzip), 0,39 kB más con gzip, por las cinco claves del catálogo, los dos iconos de Lucide (el mapa de iconos va en la entrada con `Icon`) y el código nuevo; `TextField` no entra hasta que lo use una pantalla. El CSS no cambia: 39,32 kB (6,65 kB). Frente a los 113,85 kB de `v0.2.0`, la entrada está 9,07 kB por encima;
    - `pnpm build:storybook`: compilado; `pnpm test:stories`: 590 en verde, 35 más que en T10.2 (24 de axe y 11 de estilos calculados);
    - `pnpm test:e2e`: no se ejecutó, porque Docker sigue sin arrancar, y T10.3 no cambia ninguna pantalla ni ninguna ruta, así que no la necesita;
    - _gitleaks_, en el pre-commit: sin fugas.
  - **El tamaño:** el commit añade 703 líneas y quita 23. De las añadidas, 444 son pruebas (280 unitarias y 164 en Chromium) y 79, historias. Pasa de las 400 de referencia porque es una sola unidad: los tipos y el botón comparten el `input` y sus pruebas, y `new-component` pide sus historias y sus medidas en Chromium.
  - **Preguntas para el PO,** de una en una:
    - **El botón con el texto al 200 %:** `icon.size.md` es 1,5 rem, así que el icono mide 48 px y el botón, como dice G2, 44 × 44, con el relleno del final igual. El icono sobresale 2 px a cada lado, y puede tapar el final de lo escrito. Los botones de icono de la cabecera miden «44 × 44 como mínimo» y crecen con el icono. Mientras tanto, el botón se queda en `size.touch.min`, como dice G2. ¿Crecen el botón y el relleno con el icono? **Respondida** por el PO el 3/12/2026: sí (D-EYEGROW), hecho en la entrada siguiente.
    - **El borde del campo al pasar el puntero por el ojo:** el botón está encima del `input` y no dentro, así que, con el puntero sobre él, el borde del campo vuelve a `border.strong`. G2 no lo dice. Mientras tanto, se queda así. **Respondida** por el PO el 3/12/2026: el campo sigue con el borde de pasar el puntero (D-EYEHOVER), hecho en la entrada siguiente.
  - **Para las tareas siguientes:**
    - **T10.6:** c1 usa `kind="email"` con `cuenta.campo.correo` y `kind="current-password"` con `cuenta.campo.contrasena`; c14, `current-password`. Cada pantalla les da su `name`.
    - **T11:** c4 usa `kind="code"` con `alta.campo.codigo` y su ayuda, `kind="email"` con `alta.campo.correo.ayuda`, `kind="new-password"` con `cuenta.campo.contrasena.ayuda` y `kind="alias"` con `cuenta.campo.alias`, su ayuda y `maxLength={24}`; c11, `alias`. Sus claves entran con sus pantallas. El alias en minúsculas (T0-30) lo decide la pantalla o una prop nueva del campo, con su prueba.
    - **T10.8:** c9 usa `kind="new-password"` con `cuenta.campo.contrasena_nueva`.
    - **`IconButton`** podría ganar `pressed` y `controls` para que el campo lo use y no copie sus reglas. Quedaba fuera de lo autorizado.
  - **Sin hacer, fuera de lo autorizado:** el espejo de Engram de este documento (`odd/m2-cuentas/tasks`), que actualiza el orquestador.
- 2026-12-03 · **D-EYEGROW y D-EYEHOVER en el campo de contraseña,** tras la revisión nativa de `005682b` a `d3abc80`, aprobada y cerrada según el orquestador. Ruta: delegada, con el mismo redactor. Un commit de código, `395c97a`, encima de `d3abc80`.
  - **D-EYEGROW:** el botón pasa de `width` y `height` fijos a `min-width` y `min-height` en `size.touch.min`, como `IconButton`, así que crece con su icono, que `Icon` dibuja a 1 em de `icon.size.md`. El relleno del final del campo es `max(size.touch.min, icon.size.md)`, el ancho que toma el botón, porque no tiene relleno ni borde. Con el texto al 200 %, el icono y el botón miden 48 px, y lo escrito no llega debajo.
  - **D-EYEHOVER:** la regla de pasar el puntero va en la caja que tiene el `input` y el botón (`.control:hover > .input`), así que el borde `control.border-hover` sigue con el puntero sobre el ojo. No se usa `:has()`: el repositorio no tiene `browserslist`, `vite.config.ts` no fija `build.target`, y Vite 8.4 compila para su objetivo por defecto, `chrome111`, `edge111`, `firefox114` y `safari16.4`, y Firefox no tiene `:has()` hasta la 121. La regla de pulsar pasa también por la caja (`.control > .input:active`), para que pese lo mismo que la de pasar el puntero y, escrita después, gane al pulsar el campo.
  - **Dos avisos de la revisión:**
    - **Campo inactivo:** el botón sigue funcionando, porque solo enseña lo escrito, que no cambia; no lleva `aria-disabled`, y el campo sigue `readOnly`.
    - **Correo mal escrito:** cada pantalla envía su formulario con `noValidate` (D-FORMPAGE), así que el navegador nunca enseña su propio mensaje para un correo como `demo@`. El formulario se envía, el campo no dice nada por su cuenta y la pantalla da el error de G2 § 15 con `errorId`. Sin `noValidate`, `type="email"` lo pararía: `checkValidity()` da `false`.
  - **Rojo y verde** (`text-field.test.tsx`): 4 pruebas cambiadas y 3 nuevas, de 45.
    - **Rojo observado:** contra el CSS de `d3abc80`, fallan las 4 cambiadas: la regla de pasar el puntero en la caja, la de pulsar en la caja, el relleno del final con `max()` y el botón con `min-width` y `min-height` y sin `width` ni `height` fijos.
    - **Rojo no observado:** las 3 nuevas pasan contra `d3abc80`, porque describen lo que ya había: el `input` y el botón en la misma caja, el campo inactivo y el correo con `noValidate`. Protegen ese comportamiento.
    - **Verde:** 45 de 45, tras corregir un error de la prueba del relleno: esperaba el texto `max(44px, 1.5rem)`, y jsdom sí resuelve `max()`, así que da `44px` con el icono a 1,5 rem. Ahora mide también `48px` con el icono a 3 rem; esa versión final no se vio en rojo contra `d3abc80`, y la prueba la mutación del relleno fijo.
    - **Chromium** (`e2e/stories/computed-styles.spec.ts`), escritas después del CSS, así que las prueban las mutaciones:
      - en los cuatro temas, el borde `control.border-hover` del campo con el puntero sobre el ojo;
      - fuera del bucle de los temas, con el texto al 200 %, el botón de 48 px con el icono dentro, dentro del borde, y el relleno del final al menos tan ancho como el botón.
  - **Mutaciones,** cada una deshecha después:

    | Mutación | Falla |
    | --- | --- |
    | El botón fijo en 44 (`width` y `height`) | 1 unitaria, y la de Chromium al 200 % |
    | El relleno del final fijo en `size.touch.min` | 1 unitaria, y la de Chromium al 200 % |
    | Pasar el puntero solo sobre el `input` (`.input:hover`) | 1 unitaria, y 4 en Chromium, una por tema |
    | Pulsar fuera de la caja (`.input:active`), que pesa menos que pasar el puntero | 1 unitaria, y 4 en Chromium: el borde de pulsar del campo, una por tema |

  - **Comprobaciones,** con el código de `395c97a`:
    - `pnpm format:check`: todos los archivos con el formato de Prettier;
    - `pnpm lint`, `pnpm lint:css` y `pnpm typecheck`: sin errores;
    - `pnpm lint:control`: las 14 reglas saltan como deben;
    - `pnpm check:no-coverage-ignore`: ninguno en 229 archivos;
    - `pnpm test`: 100 archivos y 1.798 pruebas en verde;
    - `pnpm test:web`: 37 archivos y 548 pruebas en verde. Cobertura medida como en T10.1: 100 % de sentencias, 98,86 % de ramas (349 de 353), 100 % de funciones y 100 % de líneas; `text-field.tsx`, al 100 %;
    - `VITE_API_BASE_URL=http://127.0.0.1:3000 pnpm build:web`: la entrada no cambia, 398,77 kB (122,92 kB con gzip), porque `TextField` todavía no entra en ella; el CSS tampoco, 39,32 kB (6,65 kB);
    - `pnpm build:storybook`: compilado; `pnpm test:stories`: 595 en verde, 5 más (4 del borde con el puntero en el ojo y 1 del texto al 200 %);
    - `pnpm test:e2e`: no se ejecutó, porque Docker sigue sin arrancar y no cambia ninguna pantalla;
    - _gitleaks_, en el pre-commit: sin fugas.
  - **El tamaño:** 162 líneas añadidas y 26 quitadas, de ellas 146 añadidas en pruebas.
  - **Sin hacer, fuera de lo autorizado:** el espejo de Engram de este documento, que actualiza el orquestador.
- 2026-12-03 · **Las revisiones nativas de T10.3,** con el consentimiento del PO, riesgo medio y la lente de fiabilidad, las dos aprobadas sin correcciones:
  - **`889c70b` a `d3abc80`,** los tipos del campo de texto y el ojo (`review-4c2e93d3eccfdf06`). Sus tres avisos los cierra el seguimiento: el campo de contraseña inactivo y el correo mal escrito con `noValidate` ganan una prueba cada uno, y el borde con el puntero sobre el ojo es D-EYEHOVER.
  - **`d3abc80` a `513df25`,** D-EYEGROW y D-EYEHOVER (`review-f16601589dbf9979`). La evaluación lo dejaba pendiente por pequeño, y se revisa antes del PR porque cierra el tramo. Un aviso que no bloquea: el borde al pasar el puntero depende ahora de que el campo sea hijo directo de su caja, y solo se prueba en la variante de contraseña (R3).
  - **La de T10.2** fue `review-a9a14363ad8ba41b`.
- 2026-12-03 · **T10.4 hecha: el SDK web de Firebase, cargado solo cuando hace falta.** Ruta: delegada, con un redactor, porque escribe más de 2 archivos no triviales (el cargador, su configuración, `buildDefines`, ESLint y sus pruebas) y lee más de 4 (ADR-0011, ADR-0006, ADR-0008, las reglas de la web, este documento, `main.tsx`, `report-errors.ts`, `sentry-config.ts`, `build-defines.ts`, `eslint.config.mjs`, `tools/lint-control.mjs`, Compose y el código del SDK). Un día de calendario, el 3/12/2026 (D-MEASURE). Rama `feat/m2-web-session`, desde `develop` en `71e27ff`. Un commit de código, `5e59d88`. La revisión nativa queda para el orquestador.
  - **La dependencia** (D-WEBDEPS): `firebase` 13.4.0 en `apps/web`, con versión exacta, que trae 65 paquetes al _lockfile_, entre ellos `@firebase/auth` 1.13.11 y `@firebase/app` 0.16.7. Al instalar, pnpm volvió a mover el `source-map-js` de `magicast` de 1.2.2 a 1.2.4, como en T10.1; se deshizo a mano, y `pnpm install --frozen-lockfile` lo acepta. Otro cambio se queda, porque lo causa `firebase`: `@firebase/database-compat`, que llega con `firebase-admin`, enlaza ahora sus dependencias _peer_ opcionales, `@firebase/app` y `@firebase/app-compat`, que antes no estaban en el espacio de trabajo. La imagen de la API las instalará sin cargarlas nunca.
  - **La configuración** (ADR-0011, «La configuración pública»): tres variables públicas, `VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_PROJECT_ID` y `VITE_FIREBASE_AUTH_EMULATOR_HOST`. `buildDefines` las lee con `readIdentityConfig` (`shared/identity/identity-config.ts`), que devuelve una configuración congelada, y la compilación se para sin la clave o sin el proyecto, con un valor imposible o con el emulador en un proyecto que no empieza por `demo-`. El mensaje nombra la variable sin repetir su valor. La del emulador vacía significa sin emulador. Con `pnpm dev:web`, cada una que falta toma la de Compose: `demo-cocotta`, `127.0.0.1:9099` y la clave de relleno `emulator-accepts-any-key`, y las comprobaciones se hacen igual.
  - **`VITE_FIREBASE_AUTH_DOMAIN` no hace falta:** en el código de `@firebase/auth` 1.13.11, `authDomain` solo se exige al abrir una ventana emergente o una redirección, y la web inicia sesión con correo y contraseña.
  - **El cargador** (`shared/identity/identity-loader.ts`): `importIdentitySdk` es el único `import()` de `firebase/auth` y `firebase/app`, y nombra lo que toma de cada uno; `createIdentityLoader(config, importSdk)` devuelve `LoadIdentity`, una función que da el `Auth`. No carga nada hasta la primera llamada, todas reciben el mismo `Auth`, también las que llegan mientras carga, y tras un fallo la siguiente lo vuelve a intentar. Arranca con `initializeApp`, solo con la clave y el proyecto, `initializeAuth` con `indexedDBLocalPersistence` y sin resolvedor, y `connectAuthEmulator` con `disableWarnings: true` solo si la compilación nombra un emulador. `initializeAuth` tampoco lee el emulador de la cookie `__FIREBASE_DEFAULTS__`, como haría `getAuth`.
  - **Dos códigos nuevos de `CODES`, sin causa:** `IDENTITY_SDK_UNAVAILABLE`, si el SDK no llegó, y `IDENTITY_SDK_START_FAILED`, si llegó y rechazó la configuración. El reparto pedía uno; son dos para que T10.6 pueda informar a Sentry solo del segundo, que es un fallo del código, y no de la falta de red, como piden las reglas de la web.
  - **ESLint** (ADR-0008): `firebase`, `firebase/*` y `@firebase/*` no se importan de forma estática en ningún archivo de `apps/web/src`, tampoco en el cargador, salvo los tipos; y no se cargan con `import()` fuera del cargador, también con una plantilla (`no-restricted-syntax`). `sentry.ts`, que no tenía la regla de importaciones, ahora tiene la de Firebase. El control negativo, `tools/lint-fixtures/web-identity.ts`, comprueba 7 líneas.
  - **El control sigue en 14 reglas,** no en 15 como preveía el reparto: cuenta reglas de ESLint y de Stylelint, y la protección usa dos que ya estaban bajo control, la de importaciones de typescript-eslint y `no-restricted-syntax`.
  - **Compose y la imagen:** el servicio `web` pasa las tres variables con el emulador, la del proyecto escrita como `demo-cocotta`, porque una prueba de integración de la API busca una sola línea `FIREBASE_PROJECT_ID:` en `compose.yaml`. `docker/web/Dockerfile` las declara como `ARG`, junto a `VITE_API_BASE_URL`, sin `ENV`, como las demás: un `ARG` ya llega como variable del entorno a `pnpm … run build`.
  - **Rojo y verde:**
    - `test/app/build-defines.test.ts`: 24 pruebas nuevas de Firebase, todas en rojo contra el `buildDefines` de `219610a`; las 11 de antes, con la configuración completa, siguen en verde. Verde, 35 de 35.
    - `test/shared/identity/identity-loader.test.ts` e `identity-config.test.ts`: primero sin los módulos, y después contra sustitutos vacíos (una configuración sin valores y un cargador que siempre rechaza): fallan 17 de 18. La que pasa protege que no se cargue nada antes de pedir la sesión. Verde, 18 de 18, tras corregir un error de la prueba del importador real: Vitest carga la versión de Node del SDK, cuya persistencia es en memoria, así que ahora compara lo que entrega el importador con lo que exporta el paquete.
    - `test/shared/errors/codes.test.ts`: falla la lista, sin los dos códigos; verde.
    - `pnpm lint:control`, con las entradas de Firebase quitadas de la configuración: no se detecta ninguna de las 7 líneas del control; restaurada, pasa.
  - **Mutaciones,** cada una deshecha después, con las pruebas que fallan:

    | Mutación | Falla |
    | --- | --- |
    | El emulador, conectado sin host | 1 unitaria |
    | Sin la comprobación de `demo-` | 2 unitarias, al compilar y en `pnpm dev:web` |
    | Sin memoizar la carga | 1 unitaria |
    | La causa, conservada en `IDENTITY_SDK_UNAVAILABLE` | 1 unitaria |
    | La causa, conservada en `IDENTITY_SDK_START_FAILED` | 1 unitaria |
    | Sin volver a intentarlo tras un fallo | 1 unitaria |
    | `popupRedirectResolver: undefined` escrito en las dependencias | 1 unitaria |
    | El aviso del emulador en la página (`disableWarnings: false`) | 1 unitaria |
    | Los valores de Compose también al compilar | 11 unitarias |

    Además, con `pnpm lint`, el cargador rechaza una importación estática de `firebase/auth` y admite sus tipos y su `import()`, y `sentry.ts` rechaza `firebase/app`.

  - **Comprobaciones,** con el código de `5e59d88`:
    - `pnpm format:check`: todos los archivos con el formato de Prettier;
    - `pnpm lint`, `pnpm lint:css` y `pnpm typecheck`: sin errores;
    - `pnpm lint:control`: las 14 reglas saltan como deben, con 12 controles;
    - `pnpm check:no-coverage-ignore`: ninguno en 231 archivos;
    - `pnpm test`: 102 archivos y 1.840 pruebas en verde, 42 más;
    - `pnpm test:web`: 39 archivos y 590 pruebas en verde. Medida como en T10.1: 100 % de sentencias, 98,95 % de ramas (380 de 384), 100 % de funciones y 100 % de líneas; `identity-config.ts`, `identity-loader.ts`, `build-defines.ts` y `codes.ts`, al 100 %. Las 4 ramas sin cubrir siguen en `shared/observability`;
    - `VITE_API_BASE_URL=http://127.0.0.1:3000 VITE_FIREBASE_API_KEY=placeholder VITE_FIREBASE_PROJECT_ID=demo-cocotta pnpm build:web`: compila. Sin las variables de Firebase, falla con «VITE_FIREBASE_API_KEY is required to build the web»; con el emulador y un proyecto que no es `demo-`, con el mensaje de `demo-`;
    - el JavaScript de entrada no tiene `identitytoolkit`, `securetoken`, `firebase`, `@firebase`, `initializeAuth`, `connectAuthEmulator` ni `demo-cocotta`. Es el único `.js` de la compilación: nada importa todavía el cargador, así que no hay trozo de Firebase;
    - `pnpm build:storybook`: compilado; `pnpm test:stories`: 595 en verde, las mismas;
    - `docker compose config --quiet`: sin errores, sin el motor de Docker;
    - `pnpm audit --prod`: el aviso moderado de `glob` de siempre y dos nuevos de `@grpc/grpc-js` 1.9.16, uno alto (GHSA-m9gg-hp2v-232j) y uno bajo (GHSA-f596-whhp-79r4), que llega con `firebase` por `@firebase/firestore` («Avisos abiertos»);
    - `pnpm test:e2e`: no se ejecutó, porque Docker sigue sin arrancar. Hace falta, porque cambia la compilación de la imagen de la web en Compose;
    - _gitleaks_, en el pre-commit: sin fugas.
  - **El JavaScript de entrada** pasa de 398,77 kB (122,92 kB con gzip) a 398,88 kB (122,96 kB con gzip), 0,04 kB más, por los dos códigos de `CODES`. El CSS no cambia: 39,32 kB (6,65 kB). Frente a los 113,85 kB de `v0.2.0`, la entrada está 9,11 kB por encima.
  - **Los trozos de Firebase,** medidos aparte compilando solo el cargador con Vite 8.4, porque la app todavía no los genera: `firebase/auth`, 60,14 kB (17,53 kB con gzip), y `firebase/app`, 27,73 kB (9,12 kB con gzip), sin el código de las ventanas emergentes ni de las redirecciones. Unos 26,8 kB con gzip, que crecerán con las funciones de T10.5 y T10.6.
  - **El tamaño:** el commit añade 804 líneas de autor y quita 23, sin las 849 del _lockfile_. De las añadidas, 433 son pruebas y el control negativo, y unas 40, ADR-0011. Pasa de las 400 de referencia porque es una sola unidad: la regla de ESLint sin el cargador no protegería nada, y la configuración sin el cargador no la leería nadie.
  - **Para las tareas siguientes:**
    - **T10.5:** `main.tsx` crea el cargador con `createIdentityLoader(readIdentityConfig(import.meta.env))` y lo pasa hacia abajo, como el cliente de la API. El token sale del método `getIdToken()` del `User` de `auth.currentUser`, sin funciones nuevas del SDK. Cuando la app importe el cargador, la compilación generará los trozos de Firebase: hay que medir entonces la entrada y esos trozos.
    - **T10.6:** cada función del SDK que use una pantalla, como `signInWithEmailAndPassword` o `sendEmailVerification`, entra por su nombre en `IdentitySdk` y en el `import()` de `importIdentitySdk`, y cada fallo se traduce a un `CodedError` sin causa. Solo `IDENTITY_SDK_START_FAILED` es un fallo del código que se informa.
    - **El _service worker_** precarga todos los `.js` de la compilación (`globPatterns` de `vite.config.ts`), así que los trozos de Firebase se descargarán al instalar la PWA, aunque la página no los pida, como ya pasa con el de Sentry. T10.5 o T10.6 deciden si se excluyen, como las fuentes `latin-ext`; ese archivo solo cambió aquí en un comentario.
    - **`tools/check-deploy-config.mjs`** no conoce las variables de Firebase. Las añade T14, con la CI («Avisos abiertos»).
  - **Sin hacer, fuera de lo autorizado:** el espejo de Engram de este documento (`odd/m2-cuentas/tasks`), que actualiza el orquestador.
- 2026-12-03 · **La revisión nativa de T10.4,** de `219610a` a `170b97b`, con el _override_ de D-GRPCOVERRIDE (`bcf7d89`): con el consentimiento del PO, riesgo medio y la lente de fiabilidad, aprobada sin correcciones (`review-eb8ea9a15f59d278`). Dos avisos que no bloquean:
  - la compilación de `main` necesita ya las variables de Firebase, que la CI todavía no pasa; está en «Avisos abiertos», para T14 (R3);
  - ninguna prueba lanza dos llamadas a la vez mientras la carga del SDK falla, y otra después (R3, sugerencia).
- 2026-12-03 · **T10.5 hecha: la sesión de la web, el token en cada petición, la señal de c15 y el hueco de la cabecera.** Ruta: delegada, con un redactor, porque escribe más de 2 archivos no triviales (la sesión, su proveedor, el _middleware_ del cliente, la lectura del código, el hueco de la cabecera, la app y sus pruebas) y lee más de 4 (ADR-0011, ADR-0006, las reglas de la web, este documento, `main.tsx`, la app, el cliente, el cargador, el contrato `ApiError`, el enlace, la observabilidad y el código de Firebase, openapi-fetch y Sentry). Un día de calendario, el 3/12/2026 (D-MEASURE). Rama `feat/m2-web-session`. Un commit de código, `f739944`. La revisión nativa queda para el orquestador.
  - **La sesión** (`shared/session/session.ts`): `createSession(cargador, reportError)` guarda un estado pequeño y cerrado: `unknown` hasta que el SDK responde, `signed-out` o `signed-in`, con `emailVerified` y `expired`, la señal de c15. Crearla no carga nada. `SessionProvider` empieza a seguirla en un efecto, después del primer render, y `useSession()` la lee con `useSyncExternalStore`; fuera del proveedor lanza `SESSION_PROVIDER_MISSING`. `main.tsx` crea un solo cargador con `readIdentityConfig` y una sola sesión, y la pasa al cliente y a la app.
  - **Sin funciones nuevas en `IdentitySdk`:** la sesión sigue el SDK con el método `onIdTokenChanged` del `Auth` que ya da el cargador, y el cliente pide el token con el método `getIdToken` del `User`. En `@firebase/auth` 1.13.11, la función `onIdTokenChanged` de `firebase/auth` solo llama a ese método (`getModularInstance(auth).onIdTokenChanged(…)`), y los métodos de una clase siempre van en la compilación, así que añadirla por su nombre solo sumaba un envoltorio. Además, el método tiene el tipo correcto, `User | null`; el de la función dice `User`. El comentario del cargador y ADR-0011 lo explican, y las funciones de T10.6 sí entran por su nombre.
  - **Sin el SDK:** con `IDENTITY_SDK_UNAVAILABLE`, `signed-out` y nada a Sentry. Con `IDENTITY_SDK_START_FAILED`, `signed-out` y un informe con su código, una sola vez también con el doble efecto de `StrictMode`: el primer seguimiento, ya parado, no informa.
  - **El cliente con el token** (`shared/api/session-middleware.ts`, con `client.use`): con sesión, `await user.getIdToken()` antes de cada petición, sin `true`, y `Authorization: Bearer <token>`; sin sesión o con `unknown`, ninguna cabecera; y nunca hacia otro origen que el de la API, aunque una llamada pase otro `baseUrl`. `SignedInUser`, el tipo de la persona que ve el cliente, no admite `forceRefresh`, así que `getIdToken(true)` no compila ahí. Si el SDK no da el token, la petición no sale y el cliente falla con `IDENTITY_TOKEN_UNAVAILABLE`, un código nuevo, sin causa y sin informar. `createApiClient(baseUrl, session?)` solo lo pone con la sesión: las pruebas del estado de la API lo siguen creando sin ella.
  - **La señal de c15:** un 401 a una petición que llevó el token de la persona que sigue con la sesión la marca `expired`; un 401 sin token, un 403 o un 200, no. Cada petición recuerda quién la firmó (un `WeakMap` por `Request`), así que la respuesta a una sesión anterior no marca la de otra persona. La marca sigue con un token nuevo de la misma persona, porque el SDK renueva los de una cuenta que la API ya no acepta, y termina al cerrar sesión o al entrar otra persona.
  - **El código del cuerpo** (`shared/api/api-error-code.ts`): `apiErrorCode` lee con `apiErrorSchema` lo que openapi-fetch da en `error` (el cuerpo como JSON, su texto si no lo es, o `undefined` sin cuerpo), y devuelve su código de `API_ERROR_CODES`. Con un cuerpo que no es JSON, vacío, de NestJS o con un código desconocido, devuelve `API_ERROR_STATUS`, el código de la web para un estado de error sin más. Recibe el cuerpo ya leído porque openapi-fetch lee el de la respuesta antes de devolverla. Nadie lo usa aún: lo usan las pantallas de T10.6, así que no está en el JavaScript de entrada.
  - **Lo que Sentry puede ver del token: nada,** sin tocar `shared/observability` ni ADR-0006:
    - la miga de una petición de `@sentry/browser` 11.20.0 solo lleva `method`, `url` y `status_code` (`_getFetchBreadcrumbHandler` en `integrations/breadcrumbs.js` y `parseFetchArgs` en `instrument/fetch.js` de `@sentry/core`). La `Request`, con sus cabeceras, solo va en la pista que recibe `beforeBreadcrumb`, que no se envía;
    - `scrubBreadcrumb` rehace la miga con esos tres datos, sin parámetros, así que tampoco saldría una cabecera que el SDK añadiera. Una prueba nueva de `scrub-event.test.ts` lo comprueba con un token centinela en tres sitios de la miga;
    - `dataCollection.httpHeaders` es `false`;
    - y openapi-fetch 0.17.0 se queda con el `globalThis.fetch` que encuentra al crear el cliente (`createClient`), que `main.tsx` crea antes de que Sentry cargue y envuelva `fetch`. Hoy las peticiones del cliente ni siquiera dejan miga. Nada depende de eso.
  - **La cabecera (c16)** (`features/session/`, contenedor y vista): un hueco de 44 × 44 (`size.touch.min`) a la izquierda de «Accesibilidad», con `display: inline-flex` para que mida lo mismo en la cabecera y en una historia. `unknown`: vacío; `signed-out`: el `Link` «Iniciar sesión» (`sesion.iniciar.enlace`, copiado byte a byte del catálogo de G2) a `/sign-in`, que hasta T10.6 lleva a la portada; `signed-in`: vacío, con un `TODO(T10.6)` para «Perfil». La cabecera agrupa el hueco y «Accesibilidad» en `.actions`, sujeto a su borde derecho, así que el enlace crece hacia la izquierda y nada más se mueve. Tres historias, una por estado, que `pnpm test:stories` pasa por axe en los cuatro temas, y tres pruebas de Chromium en los estilos calculados: el hueco vacío mide exactamente `size.touch.min` en los dos estados vacíos, y con el enlace mide lo que el enlace, al menos 44 × 44.
  - **CORS:** sin sesión, `GET /health` sigue siendo una petición simple, sin pregunta previa. Con sesión, cada petición lleva `Authorization`, que no es una cabecera simple, así que el navegador pregunta antes; sin `Access-Control-Max-Age`, guarda la respuesta 5 s, como dice el estándar Fetch. T10.5 no puede contarlas por pantalla, porque no hay pantallas con sesión ni Docker: **las cuenta la e2e de T10.6**, y T14 decide el valor. La API no cambia.
  - **Rojo y verde:**
    - primero sin los módulos: 6 archivos no cargan y `codes.test.ts` falla la lista, sin `IDENTITY_TOKEN_UNAVAILABLE` ni `SESSION_PROVIDER_MISSING`;
    - después, contra sustitutos vacíos (una sesión siempre `unknown`, un proveedor que no hace nada, un cliente sin _middleware_, una lectura que siempre devuelve `API_ERROR_STATUS` y un hueco sin estilos ni enlace), fallan 66 de 116: `session.test.ts`, 11 de 14; `session-provider.test.tsx`, 7 de 8; `session-middleware.test.ts`, 9 de 14; `api-error-code.test.ts`, 30 de 38; `session-slot.test.tsx`, 6 de 8; y `app.test.tsx`, 3 de 12. Las que pasan protegen lo que el sustituto ya no hace, como no cargar el SDK al pintar o no enviar la cabecera sin sesión, y las mutaciones prueban que fallan cuando deben;
    - la prueba nueva de `scrub-event.test.ts` pasa desde el principio: comprueba lo que `scrubBreadcrumb` ya hacía;
    - verde, todas, y una más de después: la cabecera no sale tras cerrar sesión (ver las mutaciones).
  - **Mutaciones,** cada una deshecha después, con las pruebas que fallan:

    | Mutación                                                              | Falla       |
    | --------------------------------------------------------------------- | ----------- |
    | `getIdToken(true)` en lugar de `getIdToken()` (además, no compila)    | 1 unitaria  |
    | La cabecera sale tras cerrar sesión: la sesión no olvida a la persona | 2 unitarias |
    | Un 401 ignorado                                                       | 1 unitaria  |
    | El SDK cargado al pintar, en lugar del efecto                         | 3 unitarias |
    | El token hacia otro origen                                            | 1 unitaria  |
    | El error del SDK, conservado como causa                               | 1 unitaria  |
    | El 401 de una sesión anterior marca la actual                         | 1 unitaria  |
    | Un 403 contado como un 401                                            | 1 unitaria  |
    | `expired` olvidado con un token nuevo de la misma persona             | 1 unitaria  |
    | `expire` sin mirar de quién es la sesión                              | 2 unitarias |
    | Un seguimiento ya parado informa (dos informes con `StrictMode`)      | 2 unitarias |
    | `IDENTITY_SDK_UNAVAILABLE` informado como un fallo                    | 2 unitarias |
    | Sin dejar de seguir el SDK al desmontar                               | 2 unitarias |
    | Avisar a la página de cada token, aunque nada cambie                  | 2 unitarias |
    | `emailVerified` siempre `true`                                        | 2 unitarias |
    | El código leído sin el esquema                                        | 2 unitarias |
    | El hueco sin su tamaño                                                | 4 unitarias |
    | «Iniciar sesión» también con `unknown`                                | 3 unitarias |

    La primera versión de la sesión devolvía la persona solo con `signed-in`, y además la olvidaba al cerrar sesión. Cada guarda tapaba la mutación de la otra, así que se quitó la primera, que sobraba, y se añadió la prueba de cerrar sesión.

  - **Comprobaciones,** con el código de `f739944`:
    - `pnpm format:check`: todos los archivos con el formato de Prettier;
    - `pnpm lint`, `pnpm lint:css` y `pnpm typecheck`: sin errores;
    - `pnpm lint:control`: las 14 reglas saltan como deben;
    - `pnpm check:no-coverage-ignore`: ninguno en 239 archivos;
    - `pnpm test`: 107 archivos y 1.926 pruebas en verde, 86 más que en T10.4;
    - `pnpm test:web`: 44 archivos y 676 pruebas en verde. Medida como en T10.1: 100 % de sentencias, 99,06 % de ramas (421 de 425), 100 % de funciones y 100 % de líneas. Los archivos nuevos y cambiados, al 100 %; las 4 ramas sin cubrir siguen en `shared/observability`;
    - `VITE_API_BASE_URL=http://127.0.0.1:3000 VITE_FIREBASE_API_KEY=placeholder VITE_FIREBASE_PROJECT_ID=demo-cocotta pnpm build:web`: compila;
    - el JavaScript de entrada no tiene `identitytoolkit` ni `securetoken`, que solo están en el trozo de `firebase/auth`. Sí tiene ahora el nombre del proyecto y los de `initializeAuth` y `connectAuthEmulator`, porque el cargador ya va en la entrada; los dos nombres son claves de un objeto del cargador, no el código del SDK;
    - `pnpm build:storybook`: compilado; `pnpm test:stories`: 619 en verde, 24 más que en T10.4 (12 de axe y 12 de estilos calculados, de las tres historias del hueco en los cuatro temas);
    - `pnpm audit --prod`: solo el aviso moderado de `glob`, GHSA-qxr8-q827-836c («Avisos abiertos»);
    - `pnpm test:e2e`: no se ejecutó, porque Docker sigue sin arrancar. Hace falta: la imagen de la web carga ahora el SDK tras el primer pintado y conecta con el emulador, y la cabecera enseña «Iniciar sesión» en todas las pantallas que recorren las e2e y axe.
  - **El JavaScript de entrada** pasa de 398,88 kB (122,96 kB con gzip) a 406,15 kB (125,69 kB con gzip), 2,73 kB más con gzip. De ellos, 0,70 kB son `readIdentityConfig`, cuyos mensajes de la compilación llegan ahora al navegador (medido compilando con la configuración escrita a mano en `main.tsx`, sin subirlo); el resto, la sesión, el _middleware_, el cargador, el enlace de `shared/ui`, que la página no usaba, y la ayuda de Vite para el primer `import()` de la compilación sin Sentry. El CSS pasa de 39,32 kB (6,65 kB) a 40,53 kB (6,80 kB), por el CSS del enlace. Frente a los 113,85 kB de `v0.2.0`, la entrada está 11,84 kB por encima.
  - **Los trozos de Firebase ya existen,** cargados después del primer pintado: `firebase/auth`, 60,14 kB (17,64 kB con gzip); `@firebase/app`, 27,73 kB (9,17 kB con gzip); y el de `firebase/app`, 0,10 kB (0,12 kB con gzip). Unos 26,9 kB con gzip, 0,3 kB más que lo medido en T10.4 compilando solo el cargador. El _service worker_ los precarga: 15 entradas, 666,20 KiB.
  - **El tamaño:** el commit añade 1.377 líneas de autor y quita 55. De las añadidas, 954 son pruebas, la ayuda del SDK falso y la e2e de las historias, y unas 30, ADR-0011 y las reglas. Pasa de las 400 de referencia porque es una sola unidad: el cliente necesita la sesión para saber a quién pedir el token, la sesión sin el cliente no recibiría nunca la señal de c15, y el hueco de la cabecera es lo único que la página enseña de ella hoy.
  - **Para las tareas siguientes:**
    - **T10.6:** c15 se dibuja con `useSession()` cuando el estado es `signed-in` con `expired`. Una pantalla con sesión espera a `signed-in` antes de pedir nada: mientras la sesión es `unknown`, el cliente no pone el token, y la API respondería 401 sin marcar la sesión. Cada pantalla elige su texto con `apiErrorCode(error)`, y `API_ERROR_STATUS` es el error sin más. El enlace de icono «Perfil» va en el hueco, donde está el `TODO(T10.6)` de `session-slot-view.tsx`, con `user` y `nav.perfil`. Las funciones del SDK de las pantallas, como `signInWithEmailAndPassword` o `sendEmailVerification`, entran por su nombre en `IdentitySdk` y en el `import()` del cargador, y la sesión necesitará recibirlas: hoy `LoadIdentity` solo da el `Auth`.
    - **T10.6, CORS:** su e2e cuenta las preguntas previas de cada pantalla con sesión, para que T14 decida `Access-Control-Max-Age` (ADR-0002).
    - **T10.9:** tras verificar el correo, el token nuevo (`getIdToken(true)`) y quizá `user.reload()` para `emailVerified`, por la sesión y no por el cliente, cuyo tipo no admite forzar la renovación. Hay que comprobar en el SDK cuál de las dos avisa a `onIdTokenChanged` con `emailVerified` al día.
    - **El _service worker_** precarga los trozos de Firebase al instalar la PWA (`globPatterns` de `vite.config.ts`), como el de Sentry. Lo decide T10.6; ese archivo quedaba fuera de lo autorizado.
    - **`readIdentityConfig` en la entrada:** 0,70 kB con gzip de mensajes que solo sirven al compilar. Si se quieren ahorrar, `buildDefines` podría escribir la configuración ya comprobada y `main.tsx` leerla sin volver a comprobarla; se usó `readIdentityConfig` porque lo pedía el reparto.
  - **Sin hacer, fuera de lo autorizado:** el espejo de Engram de este documento (`odd/m2-cuentas/tasks`), que actualiza el orquestador.
- 2026-12-03 · **La revisión nativa de T10.5,** de `f625240` a `a806593`, con el consentimiento del PO: riesgo medio y la lente de fiabilidad, aprobada sin correcciones (`review-db6f99ff61b578bf`).
  - **Un aviso que no bloquea (R3):** la señal de c15 y su vuelta atrás dependen de que el SDK entregue el mismo objeto `User` en toda una sesión, y otro al entrar otra persona. Las pruebas solo lo comprueban con el SDK falso. La e2e de T10.6a y T10.6b, con el SDK de verdad contra el emulador, tiene que comprobarlo.
  - **Dos intentos fallaron antes por la autenticación del revisor:** el CLI `claude` de la máquina tenía la sesión de OAuth caducada. El PO la renovó con `claude.cmd` y `/login`, porque la política de ejecución de PowerShell bloquea `claude.ps1`, y la lente se relanzó en la misma transacción, sin un consentimiento nuevo.
- 2026-12-03 · **T10.6a hecha: c1 con c2 y c3, las rutas con sesión, la elección tras `GET /me`, el título de la pestaña y un solo margen.** **SEG.** Ruta: delegada, con un redactor, porque escribe más de 2 archivos no triviales (la identidad, la sesión, la pantalla, la guarda, la app y sus pruebas) y lee más de 4 (G2 § 15 y su catálogo, ADR-0011, ADR-0012, las reglas de la web, este documento, la app, la sesión, el cliente, el cargador, la plantilla, el campo, las e2e y el código de `@firebase/auth`, wouter, openapi-fetch y Playwright). Un día de calendario, el 3/12/2026 (D-MEASURE). Rama `feat/m2-web-session`. Seis commits, desde `13afc1b`: `e1ccb67` (la identidad y la sesión), `171f790` (la guarda y la vuelta), `f6a1447` (c1), `9804bdc` (la ruta, el título de la pestaña y el margen), `58beb42` (las e2e) y `9fa1939` (los ADR y las reglas). Se escribió como un solo commit, `28b8026`, y se partió así, con el permiso del PO, porque la revisión nativa rechazó sus unas 2.700 líneas por no caber en su contexto (`lens_context_budget_exceeded`); el árbol final es el mismo. La revisión nativa queda para el orquestador.
  - **La identidad del cargador** (ADR-0011, «Cómo inicia sesión la web»): `createIdentityLoader` da ahora una `Identity` sobre el `Auth`, con `onIdTokenChanged`, `signIn` y `signOut`. `signInWithEmailAndPassword` entra por su nombre en `IdentitySdk` y en el `import()`; `signOut` es el método del `Auth`, porque la función de `firebase/auth` solo lo llama, como `onIdTokenChanged` en T10.5.
  - **Los fallos del SDK** (`shared/identity/identity-failures.ts`), comprobados en el código de `@firebase/auth` 1.13.11: `auth/invalid-credential` (con la protección contra la enumeración de correos), `auth/wrong-password`, `auth/user-not-found`, `auth/user-disabled`, `auth/invalid-email` y `auth/missing-password` dan `IDENTITY_CREDENTIALS_REJECTED`; `auth/too-many-requests`, `IDENTITY_SIGN_IN_THROTTLED` (D-BRUTE); `auth/network-request-failed`, `IDENTITY_NETWORK_FAILED`; cualquier otro, `IDENTITY_SIGN_IN_FAILED`, que se informa. Un fallo al cerrar sesión, `IDENTITY_SIGN_OUT_FAILED`. Cinco códigos nuevos de `CODES`, todos sin causa: el `FirebaseError` de `auth/user-disabled` lleva el correo en `customData.email`.
  - **La sesión** gana `signIn` y `signOut`, que las pantallas usan con `useSessionActions()`. Al terminar `signIn`, la página y el cliente ya tienen a la persona, aunque el SDK no haya avisado todavía a su oyente, así que `GET /me` lleva el token; el SDK entrega después el mismo `User`, y el estado no cambia dos veces.
  - **c1** (`features/sign-in/`, contenedor, vista y recorrido): `FormPage` dentro del `<form noValidate>` de la pantalla, con «Correo electrónico» (`kind="email"`), «Contraseña» (`kind="current-password"`) con su ojo, y en el segundo grupo «Iniciar sesión» (principal, `size.touch.detail`), con el mensaje del formulario encima, «¿Olvidaste tu contraseña?» (`/reset-password`) y «¿Tienes una invitación? Crea tu cuenta» (`/sign-up`, una propuesta para T11). Sin entradilla, porque G2 no la da a c1. El mensaje y el botón son un solo elemento de su grupo, para que las regiones vivas, vacías, no añadan el hueco del grupo encima del botón; con mensaje, queda a `space.stack-lg`. Ningún error va en un campo, y G2 no enseña en c1 el error de formato del correo (su uso lo dice), así que no se comprueba antes de enviar. La vista lee lo escrito del formulario al enviarlo: la contraseña no pasa por el estado de React.
  - **c2 y c3:** las credenciales y el freno dan los textos neutros; sin red, o sin el SDK, `comun.sin_conexion`; el SDK que no arranca o un fallo inesperado, `comun.error_servidor`. Mientras envía, «Iniciar sesión» queda inactivo y enfocable (`aria-disabled`), con «Info: iniciando sesión…», y una segunda pulsación, o Intro en un campo, no envía nada (una referencia, no el estado). Lo escrito y el foco se quedan donde estaban.
  - **Catálogo:** diez claves de G2, byte a byte: `app.titulo_pestana`, `comun.error_servidor`, `comun.sin_conexion` y `sesion.iniciar.alta`, `.bloqueo`, `.boton`, `.enviando`, `.error`, `.olvido` y `.titulo`.
  - **Tras `GET /me`:** el correo sin verificar, según el SDK o la API, va a `/verify-email`, que hasta T10.6b lleva a la portada; si no, a la vuelta de la dirección o a la portada. **Un usuario de Identity Platform sin cuenta aquí** (401 `ACCOUNT_NOT_FOUND`) cierra sesión y ve `sesion.iniciar.error`, la elección técnica del orquestador, escrita en ADR-0011: así ninguna respuesta dice si una cuenta existe. **Cualquier otro fallo tras entrar también cierra sesión**, elección técnica de Claude, escrita en ADR-0011: c1 nunca se queda con media sesión.
  - **La guarda** (`app/route-guard.tsx`, ADR-0012): `RequireSession` no pinta nada con `unknown`, lleva a `/sign-in?next=…` sin sesión, a `/verify-email` con el correo sin verificar, salvo en c7, y pinta la pantalla con él verificado; hoy no la usa ninguna ruta, y la prueban rutas hechas para sus pruebas. `GuestRoute`, la de c1, no pinta nada con `unknown` y lleva a la portada a quien llega con sesión, salvo mientras c1 retiene la ruta para terminar su recorrido. Cada redirección ocupa el lugar de la dirección en el historial.
  - **La vuelta** (`features/sign-in/return-path.ts`): solo una ruta de la app, una `/` sin otra `/` ni `\` detrás y sin caracteres de control, porque el analizador de URL quita los tabuladores y los saltos de línea, y `/`, un tabulador y `/evil` serían `//evil`. `https://…`, `//…`, `/\…`, un esquema o una ruta relativa llevan a la portada.
  - **Las pantallas cargadas aparte:** c1 es la primera, con `React.lazy` y un `Suspense` con `fallback={null}` en `app.tsx`; el patrón queda en ADR-0012.
  - **El título de la pestaña** (D-T10TEXTS, WCAG 2.4.2): `ScreenTitle` pone «{pantalla} · Cocotta» con el texto de su `h1`, leído de la página tras cada pintado; la portada lleva `home` y se queda con «Cocotta».
  - **Un solo margen:** `.page` ya no pone `space.gutter` a los lados; lo ponen la cabecera y `.screen`, la clase de las pantallas que no son de formulario, como la portada. La columna de `FormPage` queda a un `gutter` del borde en un teléfono y centrada en `form.max-width`; la portada y la cabecera no cambian. Los 40 rem de la página siguen escritos a mano: G1 no tiene token para ese ancho.
  - **Historias** (`Features/SignIn`): «At Rest», «Wrong Credentials», «Throttled», «Offline», «Server Error» y «Sending». `pnpm test:stories` las pasa por axe en los cuatro temas sin tocar la prueba.
  - **e2e, escritas y sin ejecutar, porque Docker no arranca:**
    - `e2e/tests/sign-in.spec.ts`: la cuenta del README, leída del README con las expresiones de `demo-accounts.spec.ts` (`e2e/support/readme-account.ts`), entra y llega a la portada sin «Iniciar sesión» en la cabecera; la contraseña equivocada da el error neutro, con lo escrito y el foco en el botón; un usuario creado solo en el emulador (`EMULATOR_SIGN_UP_URL`) da el mismo error y sigue sin sesión; y desde la cabecera, el foco en el título, «Iniciar sesión · Cocotta» en la pestaña, el propósito de cada campo y el tabulador del título al correo.
    - **CORS:** cuenta las preguntas previas a la API, por ruta, con el protocolo de las herramientas de Chromium (`Network.requestWillBeSent`), porque Playwright no las entrega como peticiones de la página y, con una ruta interceptada, las responde él mismo (comprobado en el código de Playwright 1.65.1). Exige la de `/me` y anota el total en el informe y en la salida, para T14. Tras entrar, `GET /health` también lleva el token, así que también la pregunta.
    - `e2e/tests/accessibility.spec.ts`: tres estados nuevos de c1 en su patrón, en reposo, con el error neutro y enviando (con la petición al emulador retenida), con axe en los cuatro temas.
    - **El mismo `User` tras renovar el token** (aviso de la revisión de T10.5): no se comprueba aquí. El `User` vive dentro del trozo del SDK y de la sesión, y la página no enseña nada que dependa de él hasta c15 (T10.6b). Forzar la renovación desde la prueba obligaría a cambiar el registro del SDK en IndexedDB (`firebaseLocalStorage`) y a esperar su sondeo, detalles internos de `@firebase/auth` que no se pueden ejecutar aquí para comprobarlos.
  - **Rojo y verde:**
    - **Rojo observado,** contra sustitutos vacíos (una guarda que pinta siempre, una vuelta que no acepta nada, un recorrido que siempre falla con `comun.error_servidor`, una vista y un contenedor que no pintan nada y una traducción de fallos vacía) y contra el código de `13afc1b`: en 16 archivos, fallan 99 de 242. `identity-failures.test.ts`, 17 de 17; `sign-in-view.test.tsx`, 14 de 14; `sign-in-container.test.tsx`, 11 de 11; `sign-in.test.ts`, 15 de 19; `return-path.test.ts`, 9 de 21; `route-guard.test.tsx`, 8 de 12; `app.test.tsx`, 7 de 19; `session.test.ts`, 6 de 20; `identity-loader.test.ts`, 5 de 17; `screen-focus.test.tsx`, 4 de 12; `session-provider.test.tsx`, 2 de 10; `codes.test.ts`, 1 de 3. Las que pasan protegen lo que el sustituto ya cumplía, como rechazar una vuelta o no pintar nada, y las mutaciones prueban que fallan cuando deben.
    - **Verde:** todas a la primera, salvo una prueba de la vista que buscaba la región viva del formulario y encontraba antes la del campo del correo.
    - **Rojo no observado:** las 4 pruebas del hueco encima del botón se escribieron después de su CSS; la de la segunda pulsación se corrigió tras sobrevivir a su mutación, porque comprobaba antes de que el cargador respondiera. Las prueban las mutaciones.
  - **Mutaciones,** cada una deshecha después, con las pruebas que fallan:

    | Mutación                                                   | Falla       |
    | ---------------------------------------------------------- | ----------- |
    | El error neutro, en el campo de la contraseña              | 2 unitarias |
    | `auth/user-not-found` separado de la contraseña equivocada | 1 unitaria  |
    | El error del SDK, con el correo, guardado como causa       | 1 unitaria  |
    | Una vuelta insegura aceptada (`//evil` y `/\evil`)         | 4 unitarias |
    | Caracteres de control aceptados en la vuelta               | 4 unitarias |
    | Una página con sesión pintada con `unknown`                | 1 unitaria  |
    | c1 pintada con `unknown`                                   | 2 unitarias |
    | El usuario sin cuenta aquí, sin cerrar su sesión           | 3 unitarias |
    | `GuestRoute` sin retener la ruta                           | 3 unitarias |
    | Una segunda pulsación envía otra vez                       | 1 unitaria  |
    | La sesión espera al oyente del SDK para tener a la persona | 4 unitarias |
    | La portada como «Cocotta · Cocotta» en la pestaña          | 2 unitarias |
    | La página con su propio margen alrededor de un formulario  | 1 unitaria  |
    | El mensaje sin hueco encima del botón                      | 2 unitarias |
    | Una cuenta sin verificar, enviada a la vuelta              | 1 unitaria  |
    | El freno leído como credenciales                           | 2 unitarias |

  - **Comprobaciones,** con el código de `9fa1939`, el mismo árbol que tenía `28b8026`:
    - `pnpm format:check`: todos los archivos con el formato de Prettier;
    - `pnpm lint`, `pnpm lint:css` y `pnpm typecheck`: sin errores;
    - `pnpm lint:control`: las 14 reglas saltan como deben;
    - `pnpm check:no-coverage-ignore`: ninguno en 247 archivos;
    - `pnpm test`: 113 archivos y 2.048 pruebas en verde, 122 más que en T10.5;
    - `pnpm test:web`: 50 archivos y 798 pruebas en verde. Medida como en T10.1: 100 % de sentencias, 99,2 % de ramas (502 de 506), 100 % de funciones y 100 % de líneas. Los archivos nuevos y cambiados, al 100 %; las 4 ramas sin cubrir siguen en `shared/observability`;
    - `VITE_API_BASE_URL=http://127.0.0.1:3000 VITE_FIREBASE_API_KEY=placeholder VITE_FIREBASE_PROJECT_ID=demo-cocotta pnpm build:web`: compila;
    - el JavaScript de entrada no tiene `identitytoolkit`, `securetoken`, `signInWithPassword` ni `firebase`; el trozo de c1, tampoco;
    - `pnpm build:storybook`: compilado; `pnpm test:stories`: 643 en verde, 24 más que en T10.5 (las seis historias de c1 en los cuatro temas);
    - `pnpm audit --prod`: solo el aviso moderado de `glob`, GHSA-qxr8-q827-836c («Avisos abiertos»);
    - `pnpm --filter @cocotta/e2e run typecheck` y ESLint sobre `e2e`: sin errores;
    - `pnpm test:e2e`: no se ejecutó, porque Docker sigue sin arrancar. Hace falta: es la primera pantalla con sesión de verdad contra el emulador y la API;
    - _gitleaks_, en el pre-commit: sin fugas.
  - **El JavaScript de entrada** pasa de 406,15 kB (125,69 kB con gzip) a 409,44 kB (126,86 kB con gzip), 1,17 kB más con gzip: la guarda, la vuelta, `signIn` y `signOut` de la sesión, la traducción de fallos, los cinco códigos, las diez claves del catálogo y la ayuda de `lazy`. El CSS pasa de 40,53 kB (6,80 kB) a 40,59 kB (6,81 kB). Frente a los 113,85 kB de `v0.2.0`, la entrada está 13,01 kB por encima.
  - **Los trozos nuevos:** el de c1, 6,54 kB (2,63 kB con gzip), con su CSS, 6,65 kB (1,40 kB con gzip), el del campo, la plantilla y el botón, que la portada no usaba. El de `firebase/auth` pasa de 60,14 kB (17,64 kB) a 68,75 kB (20,06 kB con gzip), por `signInWithEmailAndPassword`. El _service worker_ precarga 17 entradas, 690,78 KiB.
  - **El tamaño:** los seis commits añaden 2.536 líneas y quitan 99: `e1ccb67`, 523 y 64; `171f790`, 373 y 0; `f6a1447`, 1.110 y 1; `9804bdc`, 268 y 28; `58beb42`, 214 y 0; y `9fa1939`, 48 y 6. De las añadidas, 1.785 son pruebas (1.571 unitarias y 214 e2e), 50 son historias y 48, los ADR y las reglas; el código son unas 650. Cada commit compila y pasa sus pruebas por separado. `f6a1447` pasa de las 400 de referencia porque c1 es una sola unidad, su vista, su contenedor y su recorrido, y siete de cada diez de sus líneas son pruebas.
  - **Para las tareas siguientes:**
    - **T10.6b, c15:** el 401 de `ACCOUNT_NOT_FOUND` marca la sesión `expired` un instante, hasta que c1 la cierra: c15 no debe taparla mientras c1 retiene su ruta. Y «Iniciar sesión otra vez» lleva a c1 con `signInHref` de la pantalla abierta, pero la sesión caducada sigue siendo `signed-in`, así que `GuestRoute` la llevaría a la portada: c15 cierra sesión antes, o `GuestRoute` deja pasar una sesión `expired`.
    - **T10.6b, rutas:** `/settings` y `/verify-email` entran con `RequireSession` y con `React.lazy`, como c1. c7 decide qué ve una cuenta ya verificada en `/verify-email`; hoy la guarda la deja pasar. Cerrar sesión, con `useSessionActions().signOut`, que deja la página sin sesión al terminar, y `IDENTITY_SIGN_OUT_FAILED` si falla.
    - **T10.6b, el mismo `User`:** con c15 a la vista, su e2e puede comprobar que la marca sigue tras un token nuevo de la misma persona, que es lo que depende de que el SDK entregue el mismo objeto.
    - **T10.6b, «Perfil»:** el `TODO(T10.6b)` del hueco de la cabecera (`session-slot-view.tsx`).
    - **T10.8:** «¿Olvidaste tu contraseña?» no lleva todavía el correo escrito a c8 (WCAG 3.3.7, G2 § 15). Nunca en la dirección: por ejemplo, en el estado del historial, con la navegación de wouter.
    - **T11:** confirmar o cambiar `/sign-up`, la dirección del alta a la que ya enlaza c1 (ADR-0012).
    - **El _service worker_** sigue precargando los trozos de Firebase al instalar la PWA (`globPatterns` de `vite.config.ts`), y ahora también el de c1. Sin decidir: ese archivo quedaba fuera de lo autorizado.
    - **Sin red y sin el _service worker_,** un trozo de pantalla que no llega lanza el fallo de la importación, sin una pantalla de error propia.
  - **Sin hacer, fuera de lo autorizado:** el espejo de Engram de este documento (`odd/m2-cuentas/tasks`), que actualiza el orquestador; `vite.config.ts`, para la precarga; y `e2e/tests/demo-accounts.spec.ts`, que podría leer la cuenta del README con `e2e/support/readme-account.ts` en vez de repetir sus expresiones.

- 2026-12-04 · **La revisión nativa de T10.6a, en tres partes,** cada una con el consentimiento del PO, con riesgo medio y la lente de fiabilidad, y aprobadas sin correcciones. Los dos commits de T10.6a se partieron antes en siete (el mismo código, comprobado con `git diff 28b8026 9fa1939` vacío), porque la revisión rechazó el commit entero, de unas 2.700 líneas, con `lens_context_budget_exceeded`:

  | Parte | Commits | Revisión |
  | --- | --- | --- |
  | 1 | `e1ccb67` y `171f790`, la identidad, la sesión y las rutas protegidas | `review-baca6bc6ed80916e` |
  | 2 | `f6a1447`, la pantalla c1 | `review-b7fddb19c8ea47e6` |
  | 3 | `9804bdc` a `e47e13b`, la ruta, el margen, el título, la e2e y los documentos | `review-b331a4d6027988df` |
  - **Avisos que pasan a T10.6b:**
    - `auth/missing-email` no está entre los fallos de credenciales, así que un correo vacío da el error genérico y se informa, en vez del neutro (R3);
    - `RequireSession` no mira `expired`; c15 tiene que tapar el contenido con esa señal (R3);
    - el título de la pestaña puede leer un `h1` todavía sin texto y escribir «undefined · Cocotta» un instante (R3, sugerencia);
    - c1 llama a `navigate` y cambia su estado tras la espera del inicio de sesión aunque la pantalla ya se haya cerrado (R3).
  - **Avisos que quedan abiertos:** la importación de una pantalla cargada aparte, si falla, no tiene pantalla de error ni texto en G2; la e2e de la cuenta huérfana y de la cuenta del README espera a Docker o a la CI; enviar los campos vacíos no tiene prueba propia; y la vuelta con fragmento solo se prueba en unitarias (R3).

- 2026-12-04 · **T10.6b hecha: c7, c15, cerrar sesión, el Ajustes mínimo y el enlace de icono «Perfil».** **SEG.** Ruta: delegada, con un redactor, porque escribe más de 2 archivos no triviales (la identidad, la sesión, tres pantallas, la guarda, la app, un átomo nuevo y sus pruebas) y lee más de 4 (G2 § 0.2 y § 15 y su catálogo, ADR-0011, ADR-0012, las reglas de la web, este documento, la app, la sesión, el cliente, el cargador, la plantilla, los átomos de la cabecera, las e2e y el código de `@firebase/auth` 1.13.11 y wouter 3.13.0). Un día de calendario, el 4/12/2026 (D-MEASURE). Rama `feat/m2-web-session`. Nueve commits desde `210f643`, cada uno con sus pruebas y por debajo de las 1.200 líneas que pidió el orquestador, porque la revisión nativa rechaza un candidato de unas 2.700 (`lens_context_budget_exceeded`). La revisión nativa queda para el orquestador.

  | Commit    | Qué                                                       | Añadidas y quitadas |
  | --------- | --------------------------------------------------------- | ------------------- |
  | `3a52d76` | Los tres avisos de la revisión de T10.6a, y `useOnScreen` | 125 y 7             |
  | `88d51d9` | c15, su puerta y `useSignOut`                             | 575 y 40            |
  | `b37ffd9` | La sesión reenvía el correo y vuelve a leer a la persona  | 368 y 16            |
  | `f3a0cb1` | c1 dice «has cerrado la sesión»                           | 137 y 7             |
  | `6a300fc` | c7                                                        | 985 y 4             |
  | `480b84a` | `IconLink`, «Perfil», «Volver» y Ajustes                  | 630 y 43            |
  | `e852d87` | Las e2e de c7, Ajustes y c15, y sus estados en axe        | 407 y 1             |
  | `177f54f` | ADR-0011, ADR-0012 y las reglas de la web                 | 58 y 12             |
  | `0deb4ba` | Las ramas sin cubrir de c7 y de cerrar sesión             | 130 y 21            |

  En total, 3.415 líneas añadidas y 151 quitadas, más este documento. Cada commit compila y pasa sus pruebas por separado; `f3a0cb1` se comprobó solo, con el resto del árbol apartado, porque se separó de c7 para que este no pasara de 1.200.

  - **Los avisos de T10.6a** (`3a52d76`): `auth/missing-email` da el error neutro; el título de la pestaña no cambia mientras el `h1` no tiene texto; y c1 no navega ni cambia su estado si la persona se fue mientras iniciaba sesión, con `useOnScreen` (`shared/ui/screen/`).
  - **c15** (ADR-0012): `ExpiredSessionGate` la pinta en lugar de las pantallas, en cualquier dirección y con la cabecera, mientras la sesión está `expired`, salvo en `/sign-in`, donde solo ocurre mientras c1 retiene la ruta. `ScreenInPlace` da el foco a su título aunque la dirección no cambie, también en la primera carga. «Iniciar sesión otra vez» cierra sesión y abre `/sign-in?next=<ruta y consulta>` en el lugar de la entrada; si cerrar falla, `comun.error_servidor` y se informa `IDENTITY_SIGN_OUT_FAILED`. Usa `FormPage`, sin formulario. Textos: `sesion.caducada.titulo`, `.texto` y `.boton`.
  - **Cerrar sesión** (D-AUTHEXTRA), desde c7 y Ajustes, con `useSignOut` (`features/session/`): cierra sesión y abre `/sign-in` con `SIGNED_OUT_STATE` en el estado del historial, nunca en la dirección. c1 lo lee con `useHistoryState` y, tras su primer pintado, dice «Info: has cerrado la sesión en este dispositivo.» (`sesion.cerrada`) donde van los mensajes de su formulario; un error al iniciar sesión ocupa después ese sitio. Un fallo al cerrar: `comun.error_servidor` y el informe con su código.
  - **c7, `/verify-email`** (`features/verify-email/`), dentro de `RequireSession`: el título, `verificar.texto` con el correo aislado entre FSI y PDI, «Ya lo verifiqué» (principal, con los mensajes encima), `verificar.ayuda` encima de «Reenviar el correo» (secundario, descrito por ella) y «Cerrar sesión» (neutro). No envía ningún correo al abrirse: el primero lo pide el alta (T11). Una cuenta verificada que llega va a la portada.
    - **«Reenviar el correo»:** `verificar.reenviado` (Info); con el freno de Identity Platform, `verificar.demasiados` (Aviso); sin red, `comun.sin_conexion`; cualquier otro fallo, `comun.error_servidor`, informado como `IDENTITY_VERIFICATION_FAILED`.
    - **«Ya lo verifiqué»:** la sesión vuelve a leer a la persona (`reload()`) y pide un token nuevo (`getIdToken(true)`), y después la web pide `GET /me` con él. Solo si los dos dicen verificado va a la portada; si no, `verificar.pendiente` (Aviso). Mientras comprueba, los dos botones quedan inactivos, y c7 retiene la ruta, porque el SDK puede decir verificado antes que la API. Un 401 lleva a c15.
    - **El SDK, comprobado en `@firebase/auth` 1.13.11:** `sendEmailVerification` entra por su nombre en `IdentitySdk` y en el `import()`; `reload` y `getIdToken` son métodos del `User` y no entran, como `signOut` (ADR-0011). **Lo que quedaba abierto en T10.5:** `reload()` y `getIdToken(true)` avisan a `onIdTokenChanged` con el mismo `User` ya leído (`_notifyListenersIfCurrent`), así que la sesión ve `emailVerified` al día; además lo lee al terminar, como `signIn`. Tres códigos nuevos: `IDENTITY_SESSION_ENDED`, `IDENTITY_VERIFICATION_FAILED` e `IDENTITY_VERIFICATION_THROTTLED`.
    - **El correo** sale de `email()` de la sesión, no de su estado, y solo se pinta en c7.
  - **Ajustes, `/settings`** (D-SETTINGSMIN, `features/settings/`), dentro de `RequireSession`, solo con el correo verificado: «Ajustes» con `FormPage` y la sección «Cuenta» como `FormPageGroup` con su `h2` (`ajustes.cuenta`), «Cerrar sesión» neutro y `sesion.cerrar.ayuda` debajo, que lo describe.
  - **«Perfil»** (`new-component`): `IconLink`, un átomo nuevo en `shared/ui/atoms/icon-link/`, la variante de enlace del botón de icono de la cabecera. Es el `Link` de wouter, un `<a href>`, con la clase de `icon-button.module.css`, no una copia: 44 × 44, el icono a `icon.size.md`, sin color al pasar el puntero ni al pulsar, hundido 1 px al pulsar y el anillo de G1 (D-HEADERICON y D-HEADERICONSTATE). Llena el hueco de la sesión con `user` y `nav.perfil`, en lugar del `TODO(T10.6b)`. Sin valores nuevos ni preguntas de tokens. El control negativo del contraste de la skill no aplica: no tiene texto, y axe no mide el color de un icono.
  - **«Volver»** (G2 § 15, c10), elección técnica de Claude escrita en ADR-0012: el mismo `IconLink`, con el icono propio `atras` y `comun.volver`, a la izquierda de «Cocotta» solo en Ajustes, y lleva a la portada, la pantalla de encima mientras Perfil no tiene más. Volver atrás en el historial no sirve: tras las redirecciones, que ocupan el lugar de su entrada, la anterior puede ser otro sitio. La cabecera sujeta su grupo de la derecha con su margen, y no cambia nada más.
  - **Catálogo:** diecisiete claves de G2, byte a byte: `ajustes.cuenta` y `.titulo`; `comun.volver`; `sesion.caducada.boton`, `.texto` y `.titulo`; `sesion.cerrada`, `sesion.cerrar` y `.ayuda`; y `verificar.ayuda`, `.demasiados`, `.pendiente`, `.reenviado`, `.reenviar`, `.texto`, `.titulo` y `.ya`.
  - **Historias:** `Features/SessionExpired` (3), `Features/VerifyEmail` (8), `Features/Settings` (3) y `Atoms/IconLink` (3); `Features/SessionSlot/SignedIn` enseña «Perfil». Los estilos calculados miden en Chromium el enlace de icono como el botón de icono, en los cuatro temas.
  - **e2e, escritas y sin ejecutar, porque Docker no arranca** (`e2e/tests/session.spec.ts`, `verify-email.spec.ts` y `accessibility.spec.ts`, con `e2e/support/accounts.ts`):
    - **Ajustes:** la cuenta del README entra, abre «Perfil», llega a Ajustes con el foco en su título y «Volver», cierra sesión y c1 dice «Info: has cerrado la sesión en este dispositivo.» en `/sign-in`, sin nada más en la dirección.
    - **c7:** una cuenta nueva, con un código de `invitation:create` dentro del contenedor de la API y `POST /accounts`, entra y llega a c7; «Reenviar el correo» da el Info, «Ya lo verifiqué» el Aviso, y tras aplicar en el emulador el código de ese correo (`oobCodes` y `accounts:update`), va a la portada. Otra cuenta cierra sesión desde c7.
    - **c15 con la cuenta del README:** `GET /health` con su token responde 401 (`page.route`), porque esa cuenta no se borra; c15 aparece en la portada con el foco, sigue en Ajustes, y «Iniciar sesión otra vez» lleva a `/sign-in?next=%2Fsettings` y de vuelta a Ajustes.
    - **c15 de verdad:** una cuenta nueva cuya fila se borra con `psql` en el contenedor de Postgres; «Ya lo verifiqué» recibe el 401 de la API. **El mismo `User`** (aviso de T10.5): otra pestaña de la misma persona pide un token nuevo, el SDK de la primera lo lee de IndexedDB y avisa con el mismo objeto, y c15 tiene que seguir 2 s después, más de dos sondeos de 800 ms. Revocar los tokens de actualización no servía: el _guard_ solo mira `checkRevoked` en las rutas de D-FRESHSESSION, y `GET /me` no es una.
    - **axe en los cuatro temas:** c7 en reposo y con `verificar.pendiente` (un usuario solo del emulador, con `GET /me` respondido por la prueba), Ajustes y c15.
  - **Rojo y verde:**
    - **Rojo observado,** contra sustitutos vacíos o antes del código: los avisos de T10.6a, 4 de 4; la puerta de c15, 2 de 17 contra una que siempre pinta el contenido; c15, 6 de 6; la app con c15, 1; la identidad y la sesión de c7, 22 de 117 en 4 archivos; el recorrido de c7, 20 de 20; la señal de c1, 9 (7 de la lectura del estado y 2 de la pantalla); el contenedor de c7, 12 de 13 (la que no envía nada al abrirse ya pasaba con el sustituto); la app con c7, 2; `IconLink`, 3 de 3; el hueco, 2; Ajustes, 4 de 4; la app con Ajustes, 5 de 5.
    - **Rojo no observado:** la prueba de `ScreenInPlace` se escribió justo después de su código; se vio fallar quitando la condición. Las de `0deb4ba` cubren ramas de código ya escrito; la del freno de `useSignOut` falla al quitarlo.
    - **Verde:** todas, salvo dos correcciones de las propias pruebas: la de la señal de c1 buscaba una sola región `status`, y había tres; y una prueba de la app que esperaba c7 desde la portada se quitó, porque la portada es pública.
  - **Mutaciones,** cada una deshecha después, con las pruebas que fallan, sobre las 894 de la web:

    | Mutación                                                       | Falla |
    | -------------------------------------------------------------- | ----- |
    | c15 pintada en c1 mientras retiene la ruta                     | 1     |
    | Cerrar sesión, también «Iniciar sesión otra vez», sin cerrarla | 11    |
    | La vuelta de c15 no se pasa                                    | 1     |
    | La vuelta de c15 es la dirección entera, no una ruta           | 2     |
    | «Ya lo verifiqué» sin token nuevo (`getIdToken()` sin `true`)  | 1     |
    | «Ya lo verifiqué» sin volver a leer a la persona               | 7     |
    | «Perfil» como `<button>`                                       | 7     |
    | Cerrar sesión desde Ajustes sin el «Info» de c1                | 2     |
    | c1 sin leer el estado del historial                            | 4     |
    | `/settings` con el correo sin verificar                        | 1     |
    | c7 sin retener la ruta mientras comprueba                      | 1     |
    | c7 envía un correo al abrirse                                  | 3     |
    | El título de c15 sin el foco (`ScreenInPlace` sin efecto)      | 3     |
    | `useSignOut` sin su freno ante dos llamadas                    | 1     |

  - **Comprobaciones,** con el código de `0deb4ba`:
    - `pnpm format:check`: todos los archivos con el formato de Prettier;
    - `pnpm lint`, `pnpm lint:css` y `pnpm typecheck`, con la e2e: sin errores;
    - `pnpm lint:control`: las 14 reglas saltan como deben;
    - `pnpm check:no-coverage-ignore`: ninguno en 264 archivos;
    - `pnpm test`: 120 archivos y 2.149 pruebas en verde, 101 más que en T10.6a;
    - `pnpm test:web`: 57 archivos y 899 pruebas en verde. Medida como en T10.1: 100 % de sentencias (932), 99,32 % de ramas (592 de 596), 100 % de funciones y 100 % de líneas. Los archivos nuevos y cambiados, al 100 %; las 4 ramas sin cubrir siguen en `shared/observability`;
    - `VITE_API_BASE_URL=http://127.0.0.1:3000 VITE_FIREBASE_API_KEY=placeholder VITE_FIREBASE_PROJECT_ID=demo-cocotta pnpm build:web`: compila;
    - el JavaScript de entrada no tiene `identitytoolkit`, `securetoken`, `signInWithPassword` ni `sendOobCode`, que solo están en el trozo de `firebase/auth`; los trozos de c7, Ajustes, c15 y `useSignOut`, tampoco;
    - `pnpm build:storybook`: compilado; `pnpm test:stories`: 727 en verde, 84 más que en T10.6a (las 17 historias nuevas en los cuatro temas, y 16 de estilos calculados);
    - `pnpm audit --prod`: solo el aviso moderado de `glob`, GHSA-qxr8-q827-836c («Avisos abiertos»);
    - `pnpm test:e2e`: no se ejecutó, porque Docker sigue sin arrancar. Hace falta: es la primera vez que se verifica un correo, se borra una fila y se usan dos pestañas contra el emulador y la API;
    - _gitleaks_, en el pre-commit de cada commit: sin fugas.
  - **El JavaScript de entrada** pasa de 409,44 kB (126,86 kB con gzip) a 413,91 kB (128,10 kB con gzip), 1,24 kB más con gzip: unos 0,5 kB de las 17 claves del catálogo, que van en la entrada, y el resto, la puerta de c15, `IconLink`, `ScreenInPlace`, `useOnScreen`, las funciones nuevas de la sesión y de la identidad, los tres códigos y la señal de c1. El CSS no cambia: 40,58 kB (6,82 kB con gzip). Frente a los 113,85 kB de `v0.2.0`, la entrada está 14,25 kB por encima.
  - **Los trozos nuevos:** c7, 3,18 kB (1,39 kB con gzip) y 0,44 kB de CSS (0,21 kB); Ajustes, 1,08 kB (0,57 kB) y 0,74 kB de CSS (0,25 kB); c15, 0,92 kB (0,51 kB) y 0,11 kB de CSS; `useSignOut`, compartido, 0,51 kB (0,35 kB); y la plantilla, que sale del trozo de c1 porque la usan cuatro pantallas, 1,53 kB (0,79 kB) y 3,33 kB de CSS (0,85 kB). El de c1 baja a 5,47 kB (2,28 kB). El de `firebase/auth` pasa de 68,75 kB (20,06 kB) a 69,73 kB (20,39 kB), por `sendEmailVerification`. El _service worker_ precarga 26 entradas, 703,40 KiB.
  - **Para las tareas siguientes:**
    - **T10.7, la CSP (D-CSP):** `connect-src` necesita `identitytoolkit.googleapis.com` (también `sendOobCode`) y `securetoken.googleapis.com` (el token nuevo de «Ya lo verifiqué»), y el emulador en local. La e2e de la CSP puede recorrer c7, Ajustes y c15 con los ayudantes de `e2e/support/accounts.ts`.
    - **T10.8 y T10.9:** el estado del historial de c1 (`SIGNED_OUT_STATE` y `SignInArrivalId`) sirve para otros «Info:» de llegada, como `contrasena.nueva.hecho`. c9, tras `applyActionCode`, puede usar `refreshEmailVerification` de la sesión para el token nuevo, y retener la ruta como c7.
    - **T11:** el alta pide el primer correo de verificación con `sendEmailVerification` de la sesión, justo después de iniciar sesión; c7 nunca lo hace. Tras verificar, c7 lleva a la portada: T11 lo cambia por el onboarding.
    - **T12:** las otras cuatro secciones van antes de «Cuenta», cada una en su `FormPageGroup` con su `h2`. «Volver» lleva a la portada; si Perfil crece (M4), decidir si lleva allí.
    - **T13:** «Borrar la cuenta» va al final de «Cuenta»; `cuenta.borrada` es otro «Info:» de llegada a c1, con su estado del historial. Las demás sesiones ya ven c15 (la e2e de la fila borrada).
    - **Las preguntas al PO:** G2 no da la distancia entre un botón y su ayuda (c7, encima de «Reenviar el correo»; c10, debajo de «Cerrar sesión»): va la del grupo, `space.stack-lg`. G2 no tiene texto para «Ya lo verifiqué» mientras comprueba, así que solo queda inactivo. Y la portada es pública: una cuenta sin verificar la ve, aunque D-PASSWORD dice que solo ve c7; las rutas con sesión sí la llevan a c7.
    - **El mensaje encima del botón** (`.send` y `.message`) se repite en c1, c7, c15 y Ajustes: candidato a una molécula de `shared/ui`, con `new-component`, cuando llegue otra pantalla.
    - **La e2e** usa `docker compose exec` en los servicios `api` y `postgres`; la CI ya ejecuta Compose. La comprobación del mismo `User` espera 2 s, porque nada en la página cambia al recibir el token.
  - **Sin hacer, fuera de lo autorizado:** el espejo de Engram de este documento (`odd/m2-cuentas/tasks`), que actualiza el orquestador; `vite.config.ts`, para la precarga de los trozos; y `e2e/tests/sign-in.spec.ts` y `demo-accounts.spec.ts`, que podrían usar `signInWith` de `e2e/support/accounts.ts`.

- 2026-12-04 · **La revisión nativa de T10.6b, en tres partes,** cada una con el consentimiento del PO, todas aprobadas sin correcciones:

  | Parte | Commits | Riesgo y lentes | Revisión |
  | --- | --- | --- | --- |
  | 1 | `3a52d76` a `b37ffd9`, las correcciones de c1, c15 y el reenvío del correo | Medio, fiabilidad | `review-d3a0a5552cf78db3` |
  | 2 | `f3a0cb1` y `6a300fc`, el aviso de c1 y c7 | Medio, fiabilidad | `review-da1f05297e20c22e` |
  | 3 | `480b84a` a `61914dc`, «Perfil», Ajustes, las e2e y los documentos | Alto, por los procesos que lanza la e2e; las cuatro lentes | `review-82f7d729aa963604` |
  - **Avisos que pasan a T10.6c, la unidad de correcciones:**
    - c7 quitó su guarda síncrona contra una segunda pulsación de «Ya lo verifiqué» o «Reenviar el correo», y ninguna prueba lo cubre (R3 y R4);
    - «Cerrar sesión» en c7 no espera a una comprobación o un reenvío en curso, y su resultado puede tapar el error de cerrar sesión (R3);
    - el reenvío no prueba su guarda si la pantalla se cierra, y `held` no vuelve a `false` (R3);
    - reintentar cerrar sesión tras un fallo no tiene prueba (R3);
    - e2e: el correo de `reachVerifyEmail` solo usa `Date.now()` (R2), la fecha fija del _fixture_ de `GET /me` no se explica (R2), la espera fija de 2 s puede fallar en una CI lenta (R3), y el `DELETE` de `deleteAccountRow` interpola el alias, aunque lo filtra antes (R1, sugerencia).
  - **También en T10.6c, de D-PASSWORD:** una cuenta sin verificar solo ve c7. Hoy puede ver la portada, que es pública.
  - **Sigue abierto:** ninguna pantalla cargada aparte, ahora también Ajustes, tiene pantalla de error si su trozo no llega (R4).

- 2026-12-04 · **T10.6c hecha: las correcciones de las revisiones de T10.6a y T10.6b.** **SEG**, porque cambia lo que ve cada cuenta. Ruta: delegada, con un redactor, porque escribe más de 2 archivos no triviales (la guarda, la app, la sesión, c7 y sus pruebas, las e2e) y lee más de 4 (este documento, las reglas de la web, ADR-0011, ADR-0012, el catálogo de G2, la app, la guarda, la sesión, c7, `useSignOut`, las e2e y el código de `@firebase/auth` 1.13.11). Un día de calendario, el 4/12/2026 (D-MEASURE). Rama `feat/m2-web-session`. Tres commits desde `04357ef`, cada uno con sus pruebas y por debajo de las 1.000 líneas que pidió el orquestador. La revisión nativa queda para el orquestador.

  | Commit | Qué | Añadidas y quitadas |
  | --- | --- | --- |
  | `52cadd0` | La puerta del correo sin verificar, con ADR-0012 y la e2e de c7 | 308 y 70 |
  | `a5fa6a0` | c7: los dos estados, una llamada cada vez y cerrar sesión gana | 421 y 38 |
  | `38a640e` | Los arreglos de las e2e | 37 y 14 |

  En total, 766 líneas añadidas y 122 quitadas, más este documento. De las 70 quitadas de `52cadd0`, casi todas son la sangría de `app.tsx`, que gana un nivel.

  - **D-PASSWORD en todas las rutas** (`52cadd0`, ADR-0012, «la puerta del correo sin verificar»): `UnverifiedEmailGate` (`app/route-guard.tsx`) rodea las pantallas en `app.tsx`, dentro de `ExpiredSessionGate`, así que c15 sigue ganando. Una cuenta con sesión y el correo sin verificar va a `/verify-email` desde cualquier otra dirección, también la portada y una dirección desconocida, en el lugar de esa entrada del historial. Decide al pintar, con `Redirect`, así que la página que sustituye nunca se monta: la portada no llega a pedir el estado de la API. `RequireSession` ya no mira el correo, así que la regla vive en un solo sitio. `/sign-in` queda como estaba: c1 retiene la ruta mientras inicia sesión y lleva ella misma a c7, y quien llega con sesión va a la portada y de allí a c7, sin que se pinte ninguna de las dos. Quien no tiene sesión y la cuenta verificada siguen viendo la portada. La e2e de c7 comprueba «Cocotta» y una carga de `/`.
  - **Los estados de c7** (`a5fa6a0`, D-C7TEXTS): las dos claves, copiadas byte a byte del catálogo de G2 con un guion, y comprobadas por sus bytes. Mientras corre cada botón, `Status` dice su «Info:» en el sitio de los mensajes, como c1; dos historias nuevas, `Checking` y `Sending`, y `Busy` pasa a ser «Cerrar sesión» pulsado durante una llamada, el único estado que queda sin mensaje con los botones inactivos.
  - **Una llamada cada vez:** vuelve la guarda síncrona, un _ref_ común a «Ya lo verifiqué» y «Reenviar el correo», así que una segunda pulsación antes de que React pinte los botones inactivos no hace nada. La prueba pulsa dos veces dentro de un mismo `act`, sin que React pinte entre medias.
  - **«Cerrar sesión» tiene la última palabra:** de las tres opciones, la de ignorar el resultado tardío, porque esperar dejaría a la persona sin su única salida mientras una petición no responde. Un contador de pulsaciones de «Cerrar sesión» marca como tardía la llamada que empezó antes: termina sin mensaje y sin navegar, y solo deja activos los botones. **Encontrado al probarlo:** si cerrar sesión funcionaba y la comprobación terminaba después, la sesión volvía a ver a la persona y abría de nuevo la sesión de la página, porque `refreshUser` devuelve el `User` con el que empezó. Ahora `refreshEmailVerification` rechaza con `IDENTITY_SESSION_ENDED` si la sesión ya no tiene esa persona (`shared/session/session.ts`).
  - **`held` vuelve a soltarse:** c7 retiene la ruta mientras comprueba y, después, solo si el SDK dice verificado y la API no lo confirmó; si el SDK no respondió, se queda como estaba. `checkVerification` dice para eso lo que leyó el SDK (`sessionVerified`). Así, tras «pendiente», una verificación desde otra pestaña lleva a la portada, y el SDK solo nunca la manda allí si la API dijo que no.
  - **El reenvío y la pantalla que se va:** React no hace nada con el estado de una pantalla desmontada, así que la prueba deja c7 montada y le dice que la persona se fue, con los _refs_ de `useOnScreen`.
  - **Reintentar cerrar sesión** (`useSignOut`): el primer intento falla, el segundo cierra la sesión y va a c1.
  - **Las e2e** (`38a640e`), escritas, comprobadas con los tipos y ESLint y sin ejecutar, porque Docker no arranca:
    - `uniqueId()` en `e2e/support/accounts.ts`, la hora y una parte al azar, para `signUpUnverified` y para el correo de `reachVerifyEmail`;
    - la fecha fija de `aliasChange.firstAllowedOn` del _fixture_ de `GET /me` lleva su comentario: el contrato pide una y c7 no la enseña;
    - `deleteAccountRow` pasa el alias a psql como la variable `alias`, con `:'alias'`, y conserva la guarda del formato. psql no lee sus variables con `--command`, así que la sentencia va por su entrada, en un _heredoc_ que el shell deja tal cual, con `ON_ERROR_STOP`. Comprobado sin Docker con un `psql` falso que escribe lo que recibe: con `e2e_abc123`, con una comilla y `DROP TABLE` y con `$(…)` y comillas invertidas, la sentencia no cambia y el alias llega como un solo argumento. Que psql lo cite bien espera a Docker o a la CI;
    - **la espera de 2 s:** no hay una señal en la primera pestaña. En `@firebase/auth` 1.13.11, su SDK lee IndexedDB cada 800 ms y, con la misma persona, pide el token sin forzarlo (`_onStorageEvent`), así que no hace ninguna petición, y la página no cambia salvo que la prueba falle. La segunda pestaña sí da una: la prueba espera ahora su petición al _endpoint_ del token, que prueba que hubo token nuevo, y la espera pasa a 5 s, seis vueltas, explicada en el código.
  - **Rojo y verde:**
    - **Rojo observado,** contra un sustituto de la puerta que pinta siempre las pantallas, o antes del código: la puerta, 10 (6 de la guarda, con el cambio de `RequireSession`, y 4 de la app); las 7 restantes de la puerta ya pasaban, porque describen lo que no debe cambiar. c7, 19: 8 de `checkVerification` y 11 del contenedor. La sesión, 1.
    - **Rojo no observado:** el reintento de cerrar sesión ya funcionaba; se vio fallar quitando `leaving.current = false`. «Comprueba otra vez cuando termina la primera» y «sigue reteniendo la ruta tras el no de la API, también con un fallo» ya pasaban con `held` sin soltarse; protegen el cambio.
    - **Verde:** todas, sin cambiar ninguna prueba para que pasara.
  - **Mutaciones,** cada una deshecha después, con las pruebas que fallan, sobre las 930 de la web:

    | Mutación                                                          | Falla |
    | ----------------------------------------------------------------- | ----- |
    | La cuenta sin verificar ve la portada                             | 8     |
    | La puerta redirige en un efecto, tras pintar la página            | 3     |
    | La puerta también actúa en c1                                     | 1     |
    | Sin la guarda síncrona en c7                                      | 2     |
    | La comprobación o el envío tardío tapan el error de cerrar sesión | 3     |
    | `held` nunca se suelta                                            | 2     |
    | El reenvío cambia su estado con la persona ya fuera               | 1     |
    | La sesión vuelve a ver a la persona tras cerrar sesión            | 2     |
    | Un fallo al cerrar sesión deja puesta su guarda                   | 1     |

  - **Comprobaciones,** con el código de `38a640e`:
    - `pnpm format:check`: todos los archivos con el formato de Prettier;
    - `pnpm lint`, `pnpm lint:css` y `pnpm typecheck`, con la e2e: sin errores;
    - `pnpm lint:control`: las 14 reglas saltan como deben;
    - `pnpm check:no-coverage-ignore`: ninguno en 264 archivos;
    - `pnpm test`: 120 archivos y 2.180 pruebas en verde, 31 más que en T10.6b;
    - `pnpm test:web`: 57 archivos y 930 pruebas en verde. Medida como en T10.1: 100 % de sentencias (956), 99,35 % de ramas (615 de 619), 100 % de funciones y 100 % de líneas. Los archivos cambiados, al 100 %: `route-guard.tsx` (24 ramas), `app.tsx`, `verify-email-container.tsx` (33), `verify-email.ts` (20), `verify-email-view.tsx`, `session.ts` (29) y `use-sign-out.ts`; las 4 ramas sin cubrir siguen en `shared/observability`;
    - `VITE_API_BASE_URL=http://127.0.0.1:3000 VITE_FIREBASE_API_KEY=placeholder VITE_FIREBASE_PROJECT_ID=demo-cocotta pnpm build:web`: compila, y la entrada sigue sin `identitytoolkit`, `securetoken`, `signInWithPassword` ni `sendOobCode`;
    - `pnpm build:storybook`: compilado; `pnpm test:stories`: 735 en verde, 8 más que en T10.6b (las 2 historias nuevas en los cuatro temas);
    - `pnpm test:e2e`: no se ejecutó, porque Docker sigue sin arrancar;
    - _gitleaks_, en el pre-commit de cada commit: sin fugas.
  - **El JavaScript de entrada** pasa de 413,91 kB (128,10 kB con gzip) a 414,17 kB (128,14 kB con gzip), 0,04 kB más con gzip: la puerta y las dos claves del catálogo. El trozo de c7 pasa de 3,18 kB (1,39 kB) a 3,69 kB (1,56 kB). El CSS no cambia. El _service worker_ precarga 26 entradas, 704,15 KiB.
  - **Para decidir:** mientras la sesión es `unknown`, la portada se pinta como hasta ahora (ADR-0011: la página no espera al SDK), así que una cuenta sin verificar que abre `/` la ve hasta que el SDK responde y entonces pasa a c7. Ocultarla mientras tanto retrasaría el primer pintado de todos los visitantes hasta que llega el SDK. Queda escrito en ADR-0012; si el PO quiere lo contrario, es un cambio de ADR-0011.
  - **Para las tareas siguientes:**
    - **T10.7, la CSP (D-CSP):** la e2e de c15 ya espera la petición a `securetoken.googleapis.com/v1/token`, el origen que `connect-src` tiene que permitir con `identitytoolkit`.
    - **T10.9:** `refreshEmailVerification` rechaza con `IDENTITY_SESSION_ENDED` si la persona cerró sesión mientras se leía; c9 lo recibe igual que c7. c9 la abre una cuenta sin verificar, a veces con su sesión abierta en ese navegador, así que `/auth/action` necesita su excepción en `UnverifiedEmailGate`, como c7, o la puerta la mandaría a c7 antes de aplicar el código.
    - **T11:** el alta inicia sesión con el correo sin verificar y después pide el primer correo. En cuanto la sesión se abre, la puerta mandaría la pantalla del alta a c7, y `useOnScreen` cortaría lo que queda; su dirección necesita la misma excepción que c1, que retiene la ruta mientras termina.
  - **Sin hacer, fuera de lo autorizado:** `.claude/rules/web.md` todavía dice que una pantalla con sesión va dentro de `RequireSession` y no nombra `UnverifiedEmailGate`; el espejo de Engram de este documento (`odd/m2-cuentas/tasks`), que actualiza el orquestador.

- 2026-12-04 · **La revisión nativa de T10.6c no se pudo hacer,** por un fallo de Gentle AI. Su evaluación dio riesgo alto con el motivo `dangerous_sink`, seguramente por el `sh -c` con `psql` del ayudante de la e2e, y su propio inicio no acepta ese motivo: «unsupported negotiated START risk reason "dangerous_sink"» (`candidate_context_unavailable`). Reintentarlo fallaría igual.
  - **El fallo ya está informado y corregido:** es el issue cerrado [#5195](https://github.com/Gentleman-Programming/gentle-ai/issues/5195) de `Gentleman-Programming/gentle-ai`. La corrección (`c13d4b7`) sale publicada desde la v4.1.0, y la última estable es la v5.1.0. La versión instalada aquí, `4.0.0-20260928233426-d96a5d4f021b`, es anterior a esa corrección, así que, con el permiso del PO para informar, no se abre ni se comenta nada: lo que toca es instalar una versión con la corrección.
  - **Con el OK del PO, se salta la revisión nativa de este cambio solamente,** con la invocación «Saltar esta vez» de Gentle AI, que respondió `declined_this_candidate` sobre el mismo objetivo. Las revisiones futuras siguen activas. El código de T10.6c, de `04357ef` a `4f0d833`, lo cubre el `security-review` del tramo 11 antes del PR.
  - **Además,** `4f0d833` añade a las reglas de la web la línea de `UnverifiedEmailGate`, con la excepción que necesitarán c9 y el alta.

- 2026-12-04 · **T10.7 hecha: la CSP y las cabeceras de seguridad (D-CSP, ADR-0014).** **SEG.** Ruta: delegada, con un redactor, porque escribe más de 2 archivos no triviales (el generador de la política, `buildDefines`, `vite.config.ts`, las dos configuraciones de las cabeceras, la configuración de Zod y sus pruebas) y lee más de 4 (este documento, las reglas de la web, ADR-0002, ADR-0006, ADR-0007, ADR-0011, la compilación, `theme.js`, las cabeceras, las e2e y el código de `@firebase/auth` 1.13.11, `@sentry/core` 11.20.0, `zod` 4.6.7, `vite-plugin-pwa` y axe-core). Un día de calendario, el 4/12/2026 (D-MEASURE). Rama `feat/m2-web-session`. Cinco commits desde `fbab59d`, cada uno con sus pruebas y por debajo de las 1.000 líneas que pidió el orquestador. La revisión nativa queda para el orquestador.

  | Commit | Qué | Añadidas y quitadas |
  | --- | --- | --- |
  | `909dac6` | La `<meta>` con la política, generada al compilar | 545 y 9 |
  | `55e8cd0` | Las tres cabeceras en `_headers` y en nginx | 125 y 24 |
  | `32356d3` | Zod sin probar `eval` (`jitless`) | 78 y 1 |
  | `c0cef57` | La e2e de la política y de las cabeceras | 167 y 0 |
  | `6d411e2` | ADR-0014, su fila del índice, los enlaces de ADR-0011 y la regla | 148 y 3 |

  En total, 1.063 líneas añadidas y 37 quitadas, más este documento. De las añadidas, 709 son pruebas y la e2e, y 148, documentación.

  - **La política** (`src/app/content-security-policy.ts`): `contentSecurityPolicy` es una función pura que da las doce directivas siempre en el mismo orden: `'self'` en `default-src`, `script-src`, `style-src`, `img-src`, `font-src`, `manifest-src`, `worker-src` y `form-action`; `'none'` en `object-src`, `base-uri` y `frame-src`; y `connect-src` con `'self'`, el origen de la API sin ruta, `identitytoolkit` y `securetoken`, el origen del DSN de Sentry solo con DSN y `http://<emulador>` solo si la compilación lo nombra. Nada `unsafe-*`, ni `data:`, ni `blob:`. Una dirección que una política no puede nombrar, sin `http` ni `https` o con una IPv6, para la compilación con un error que nombra la variable sin repetir su valor. `buildContentSecurityPolicy` (`build-defines.ts`) la saca de los mismos valores que comprueba `buildDefines`.
  - **La `<meta>`:** el plugin `cocotta:content-security-policy`, con `apply: 'build'` y `order: 'post'`, la escribe justo después de `<meta charset>`, antes de cualquier script o estilo; sin `charset`, la compilación se para. `pnpm dev:web` no la lleva, porque Vite sirve código en línea para recargar los cambios: comprobado con `createServer` sobre la configuración real. `injectRegister: 'script'` fija que la PWA registre su _worker_ desde `registerSW.js`.
  - **Comprobado en la compilación:** `index.html` no tiene ningún script sin `src`, ningún `<style>` ni ningún atributo `style`; el CSS no tiene `data:`, porque las fuentes pasan de 4 kB; y el código de la web no usa `style={}`, `data:` ni `blob:`. `theme.js` cambia la letra con `style.setProperty`, que la política deja.
  - **Los hosts de Identity Platform,** comprobados en `@firebase/auth` 1.13.11: todo va al `apiHost`, `identitytoolkit.googleapis.com` (`signInWithPassword`, `sendOobCode`, `lookup` al volver a leer a la persona o al abrir la página con sesión, `v2/passwordPolicy` y `v2/recaptchaConfig`), y cada token nuevo, al `tokenApiHost`, `securetoken.googleapis.com` (`/v1/token`). Con el emulador, los dos van a `http://<emulador>/<host>/…`. Ningún otro host con correo y contraseña; `@firebase/app` no hace peticiones. Si el PO activara reCAPTCHA Enterprise para correo y contraseña, el SDK cargaría `https://www.google.com/recaptcha/enterprise.js`, que la política bloquea (ADR-0014, «Límites»).
  - **Las cabeceras:** `Content-Security-Policy: frame-ancestors 'none'`, `X-Content-Type-Options: nosniff` y `Referrer-Policy: strict-origin-when-cross-origin`, en `/*` de `_headers` y en cada `location` de nginx, porque una con `add_header` propio no hereda los del bloque `server`. La caché no cambia. `pages-headers.test.ts` lee ahora los dos archivos, con la herencia de nginx y cómo elige su `location`, y comprueba las mismas cabeceras y la misma caché en cada ruta.
  - **Encontrado al abrir la compilación en Chromium:** sin Docker, con la compilación servida por `e2e/support/static-server.ts` y un guion de Playwright fuera del repositorio, la portada y c1 daban una violación de `script-src` (`eval`) en el JavaScript de entrada. Era Zod 4.6.7, el de `@cocotta/contracts`, que prueba `new Function('')` al definir un esquema de objeto (`allowsEval`); lo captura y sigue sin compilar, pero el navegador lo cuenta. El redactor se detuvo, y el PO autorizó el 4/12/2026 cuatro archivos más: `src/app/zod-config.ts` llama a `config({ jitless: true })`, `main.tsx` lo importa antes que nada, y `zod` 4.6.7 pasa a ser una dependencia directa de la web, la misma versión que traían los contratos. El _lockfile_ solo gana las tres líneas de esa dependencia; `pnpm install --frozen-lockfile` lo acepta y no se descargó nada.
  - **La comprobación en Chromium, repetida tras `32356d3`** con la compilación del emulador: la portada con su _worker_, las fuentes, el trozo de Firebase, la petición a la API y c1 con su CSS, sin ninguna violación; un script en línea de control sigue bloqueado, así que el oyente funciona.
  - **La e2e** (`e2e/tests/content-security-policy.spec.ts`, escrita, comprobada con los tipos y ESLint, y sin ejecutar, porque Docker no arranca): la `<meta>` antes de cualquier script, con los orígenes de Compose y nada `unsafe-*`; la página que sirve nginx sin scripts ni estilos en línea; las tres cabeceras en `/`, `/sign-in`, `theme.js`, `sw.js`, el manifiesto y el script de entrada; y ningún `securitypolicyviolation`, recogido con un oyente en `document` desde antes del primer script, ni mensaje de la CSP en la consola, en la portada con su _worker_, en c1, al iniciar sesión con la cuenta del README, en Ajustes y al volver a abrir la página con sesión. axe-core 4.14.1 solo usa `new Function` al aplicar otro idioma, así que las e2e de axe no deberían dar violaciones; se verá al ejecutarlas.
  - **Rojo y verde:**
    - **La política:** contra sustitutos vacíos, fallan 46 de las 53 pruebas nuevas; las 7 que pasan dicen lo que la política no puede tener, y las mutaciones prueban que fallan cuando deben. Verde, 88 de 88 en los dos archivos.
    - **Las cabeceras:** fallan las 42 de seguridad, 7 rutas por 3 cabeceras en los dos sitios; las 14 de la caché ya pasaban en los dos, lo que prueba que la lectura de nginx es correcta. Verde, 56 de 56.
    - **Zod:** contra un `zod-config.ts` vacío, fallan las 3: Zod llama tres veces a `Function` mientras los contratos definen y leen sus esquemas, `jitless` no está y `main.tsx` no lo importa primero. Verde, 3 de 3.
  - **Mutaciones,** cada una deshecha después, con las pruebas que fallan:

    | Mutación                                            | Falla |
    | --------------------------------------------------- | ----- |
    | `'unsafe-inline'` en `script-src`                   | 6     |
    | El emulador sin su host (`http://undefined`)        | 8     |
    | La ruta de la API en su origen                      | 9     |
    | El plugin también en `pnpm dev:web` (sin `apply`)   | 1     |
    | La `<meta>` antes del `charset`                     | 2     |
    | El DSN entero en lugar de su origen                 | 4     |
    | Sin `nosniff` en la `location /assets/` de nginx    | 1     |
    | Las cabeceras solo en el bloque `server` de nginx   | 21    |
    | Sin `Referrer-Policy` en Pages                      | 7     |
    | `frame-ancestors` dos veces en `/assets/*` de Pages | 1     |
    | Sin `config({ jitless: true })`                     | 2     |
    | `zod-config` importado después de los contratos     | 1     |

  - **Comprobaciones,** con el código de `6d411e2`:
    - `pnpm format:check`: todos los archivos con el formato de Prettier;
    - `pnpm lint`, `pnpm lint:css` y `pnpm typecheck`, con la e2e: sin errores;
    - `pnpm lint:control`: las 14 reglas saltan como deben;
    - `pnpm check:no-coverage-ignore`: ninguno en 266 archivos;
    - `pnpm test`: 122 archivos y 2.285 pruebas en verde, 105 más que en T10.6c;
    - `pnpm test:web`: 59 archivos y 1.035 pruebas en verde. Medida como en T10.1: 100 % de sentencias (988), 99,36 % de ramas (621 de 625), 100 % de funciones y 100 % de líneas. `content-security-policy.ts` (8 ramas), `build-defines.ts` (16) y `zod-config.ts`, al 100 %; las 4 ramas sin cubrir siguen en `shared/observability`;
    - `VITE_API_BASE_URL=http://127.0.0.1:3000 VITE_FIREBASE_API_KEY=placeholder VITE_FIREBASE_PROJECT_ID=demo-cocotta pnpm build:web`, con y sin `VITE_FIREBASE_AUTH_EMULATOR_HOST=127.0.0.1:9099`: compila, y la `<meta>` solo cambia en `http://127.0.0.1:9099` al final de `connect-src`;
    - `pnpm build:storybook`: compilado; `pnpm test:stories`: 735 en verde, las mismas, porque Storybook tiene su propia configuración de Vite;
    - `pnpm audit --prod`: solo el aviso moderado de `glob`, GHSA-qxr8-q827-836c («Avisos abiertos»);
    - `docker compose config --quiet`: sin errores, sin el motor de Docker;
    - `pnpm test:e2e`: no se ejecutó, porque Docker sigue sin arrancar. Hace falta: es la primera vez que la página de Compose lleva la política, y todas las e2e la recorren con ella;
    - _gitleaks_, en el pre-commit de cada commit: sin fugas.
  - **El tamaño:** `index.html` pasa de 1,06 kB (0,53 kB con gzip) a 1,56 kB (0,74 kB). El JavaScript de entrada, de 414,19 kB (128,15 kB con gzip) en `fbab59d` a 414,17 kB (127,92 kB); el CSS no cambia, 40,58 kB (6,82 kB). El _service worker_ precarga 26 entradas, 704,63 KiB.
  - **Para las tareas siguientes:**
    - **T10.8 y T10.9:** c8 y c9 solo llaman a `identitytoolkit` (`sendOobCode`, `resetPassword` y `update`), que la política ya deja; entran en la e2e de la política con sus estados.
    - **T13 y M3:** las fotos y las URL firmadas necesitarán su origen en `img-src` y quizá en `connect-src`, en `contentSecurityPolicy` con su prueba y en ADR-0014.
    - **T14:** las comprobaciones de ADR-0014 en la demo publicada (las tres cabeceras, la `<meta>` sin el emulador y la consola sin mensajes de la CSP), y, si cabe, las cabeceras en `pnpm check:deployment`. reCAPTCHA Enterprise no se puede activar en Identity Platform sin ampliar la política.
    - **`zod`** se sube a la vez en la web y en los contratos.
  - **Sin hacer, fuera de lo autorizado:** el espejo de Engram de este documento (`odd/m2-cuentas/tasks`), que actualiza el orquestador.

- 2026-12-04 · **La revisión nativa de T10.7,** de `fbab59d` a `ff7affc`, con el consentimiento del PO: riesgo alto, por el código de seguridad de `content-security-policy.ts`, y las cuatro lentes (`review-b93a0e6d182a1d3e`). **Pide una corrección:** R4-unexecuted-csp-e2e, crítico. La CSP se aplica en toda la web desde el primer despliegue, y la e2e que la comprueba sobre la web compilada y servida nunca se ha ejecutado, porque Docker no arranca.
  - **El PO decide esperar a Docker:** la revisión queda abierta, en `correction_required`, hasta que Docker Desktop vuelva. Entonces se pasa la e2e completa y se hace la corrección con lo que salga. Las otras opciones eran una prueba sin Docker sobre la web compilada, servida con el servidor estático de Storybook, o abandonar la revisión.
  - **El tramo 11 queda parado** hasta entonces: ni su `security-review` ni su PR.

- 2026-12-04 · **Docker vuelve, y la e2e completa del tramo 11 se ejecuta por primera vez:** 88 en verde y 3 en rojo, las tres del _service worker_, que se activaba pero no tomaba la página abierta. Era un fallo de T10.7: con `injectRegister: 'script'`, que pide la CSP, `vite-plugin-pwa` 2.0.0 deja de activar `clientsClaim` y `skipWaiting`, que solo pone por su cuenta con `'auto'`.
  - **La corrección de la revisión de T10.7** (`f027ded`, 5 líneas añadidas y 1 quitada, sobre `ff7affc`): `vite.config.ts` declara los dos, y ADR-0014 explica por qué. Con ella, `pnpm test:e2e`: **91 de 91 en verde**, con la e2e de la CSP, las de c1, c7, c15, Ajustes, cerrar sesión y la del _service worker_. El `sw.js` compilado vuelve a llamar a `clientsClaim()`. Después, `docker compose down` sin `-v`.
  - **La revisión nativa de T10.7** (`review-b93a0e6d182a1d3e`): la validación dirigida aprueba la corrección, y la revisión queda cerrada. Avisos que no bloquean: el CSP sin `report-to` es lo que decidió D-CSP (R4); las cabeceras de nginx repetidas en sus tres bloques podrían ir en un `include` (R2); la prueba de las cabeceras quita los comentarios de nginx antes de leer las comillas, y un `#` dentro de un valor la confundiría (R2); y `build-defines.test.ts` repite un ayudante de `content-security-policy.test.ts` (R2, sugerencia).
  - **El commit del documento `c2e2874`** pasa a ser `ded736d`, encima de la corrección, porque no estaba subido.

- 2026-12-04 · **`security-review` del tramo 11,** de `71e27ff` a `f48c4c8`, que cubre también T10.6c: ningún hallazgo de gravedad alta o media con una confianza de al menos 8 sobre 10. Comprobó:
  - que la vuelta `next` solo acepta una ruta de la app y que `navigate` no puede salir del origen;
  - que el token solo va al origen de la API;
  - que el token, la contraseña y el correo no llegan a un registro, un error, una URL, el historial ni Sentry;
  - que la CSP no admite comillas ni `;` en sus orígenes;
  - que las cabeceras se aplican en Pages y en cada bloque de nginx;
  - que el inicio de sesión no distingue cuentas;
  - que no hay sumideros de XSS;
  - el ayudante de la e2e.
  - **La nota:** las páginas de error 4xx que nginx genera por su cuenta no llevan las cabeceras, porque faltan con `always`; no son contenido de la app.

- 2026-12-04 · **La e2e de la CI falla en Ajustes, y se corrige en `309ad59`.** Ruta: delegada, con un redactor, porque escribe más de 2 archivos no triviales (`useOnScreen`, su prueba y la e2e). En el PR #55, el paso «in Ajustes (c10)» de `accessibility.spec.ts`, en el tema claro, terminaba en la portada («Cocotta») y no en Ajustes.
  - **La causa, una carrera:** la cabecera enseña «Perfil» en cuanto se abre la sesión, mientras c1 aún espera `GET /me`. Al pulsarlo, Ajustes se carga aparte, dentro del único `Suspense` de `app.tsx`, y React enseña el _fallback_ y deja c1 montada pero oculta: desconecta sus efectos de _layout_, no los normales. `useOnScreen` solo pasaba a `false` al limpiar un `useEffect`, así que c1 seguía «en pantalla» y, si `/me` llegaba antes que Ajustes, mandaba a la persona a la portada. c7 y `useSignOut` usan el mismo `useOnScreen`.
  - **La corrección:** `useOnScreen` usa `useLayoutEffect`, así que una pantalla que oculta `Suspense` cuenta como fuera, y vuelve a contar si se enseña otra vez. El paso de `accessibility.spec.ts` no cambia: pulsar «Perfil» pronto es válido.
  - **Las pruebas, primero en rojo:** una unitaria en `use-on-screen.test.tsx`, que oculta la pantalla tras una perezosa que nunca llega (en rojo: el ref seguía en `true`), y una e2e en `session.spec.ts` que retrasa 3 s la pantalla de Ajustes y 1,5 s `GET /me` (en rojo contra Compose: terminaba en «Cocotta»). Las dos en verde con la corrección, tras reconstruir la web, y en rojo otra vez al volver a `useEffect` (mutación).
  - **Comprobaciones:** `pnpm format:check`, `pnpm lint` y `pnpm typecheck` sin fallos; `pnpm test`, 2.286 de 2.286; `pnpm test:web`, 1.036 de 1.036, con `use-on-screen.ts` al 100 %; `pnpm test:e2e`, 92 de 92, con Ajustes en los cuatro temas. Después, `docker compose down` sin `-v`. La revisión nativa queda para el orquestador.

- 2026-12-04 · **La revisión nativa del arreglo de la carrera de «Perfil»,** de `8610f54` a `58ebca7`, con el consentimiento del PO: riesgo medio y la lente de fiabilidad, aprobada sin correcciones. Dos avisos que no bloquean: la e2e nueva depende de dos retrasos fijos, 3 y 1,5 s, y de que el trozo de Ajustes se siga llamando `settings-container-*.js`; si el nombre cambia, la prueba deja de reproducir la carrera sin fallar (R3).

- 2026-12-06 · **T10.8 hecha: c8 y c9 para restablecer la contraseña, con `@cocotta/domain` en la web.** **SEG**, porque c9 maneja el código de un solo uso del enlace. Ruta: delegada, con un redactor, porque escribe más de 2 archivos no triviales (la identidad, la sesión, dos pantallas, la guarda, la app, sus pruebas y las e2e) y lee más de 4 (G2 § 15 y su catálogo, ADR-0011, ADR-0012, las reglas de la web, este documento, la app, la guarda, la sesión, el cargador, c1, la plantilla, el campo, el dominio, las e2e y el código de `@firebase/auth` 1.13.11 y wouter 3.13.0). Un día de calendario, el 6/12/2026 (D-MEASURE). Rama `feat/m2-web-email-links`, desde `develop` en `ab0030f`. Ocho commits, cada uno con sus pruebas y por debajo de las 1.200 líneas que pidió el orquestador. La revisión nativa queda para el orquestador.

  | Commit | Qué | Añadidas y quitadas |
  | --- | --- | --- |
  | `a06322b` | Las tres funciones del SDK en la identidad y la sesión, con seis códigos | 527 y 9 |
  | `89c39d2` | c8, `@cocotta/domain` en la web y en su imagen, y D-DOMAINSIDEEFFECTS con ADR-0004 | 944 y 5 |
  | `628ac8f` | El correo escrito en c1, a c8 por el estado del historial | 337 y 44 |
  | `818679d` | c9 en `/auth/action`: el código fuera de la dirección, las dos puertas y el estado de error | 600 y 7 |
  | `0ebd882` | El recorrido y las vistas de la contraseña nueva | 699 y 0 |
  | `0408f52` | c9 restablece la contraseña | 430 y 9 |
  | `5fc2db9` | Las e2e, y c8 y c9 en axe | 247 y 0 |
  | `b0f0e4c` | ADR-0011, ADR-0012 y las reglas de la web | 41 y 2 |

  En total, 3.825 líneas añadidas y 76 quitadas, más este documento. De las 44 quitadas de `628ac8f`, casi todas son la ayuda `openInHistory` de la prueba de c1, que sube de nivel para servir a dos grupos. `0ebd882` y `0408f52` eran un solo commit de 1.138 líneas, partido en dos para quedar lejos del límite; los dos compilan y pasan sus pruebas por separado.

  - **La parada:** al compilar c8, el trozo de c8 llevaba el cuadro de confusables de Unicode del alias, aunque la web solo importaba `parseEmail`. El paquete solo tiene la entrada `"."`, y `alias.ts` calcula al cargarse las claves reservadas, algo que la compilación no puede dar por puro. El redactor se detuvo y lo midió fuera del repositorio: marcando el dominio sin efectos al cargarse, el resultado pasa de 2.474 a 1.234 bytes, sin el cuadro. El PO autorizó `"sideEffects": false` (D-DOMAINSIDEEFFECTS), con su frase en ADR-0004; `pnpm build:api` compila y `pnpm test:api` pasa, 526 de 526.
  - **La identidad** (ADR-0011, «Cómo restablece la contraseña la web»): `sendPasswordResetEmail`, `verifyPasswordResetCode` y `confirmPasswordReset` entran por su nombre en `IdentitySdk` y en el `import()`, comprobadas en el código de `@firebase/auth` 1.13.11. `verifyPasswordResetCode` llama a `checkActionCode`, que no gasta el código. La sesión las da a las pantallas sin cambiar su estado y sin pedir a nadie con sesión. Seis códigos nuevos, todos sin causa: `IDENTITY_ACTION_CODE_REJECTED`, `IDENTITY_EMAIL_REJECTED`, `IDENTITY_PASSWORD_REJECTED`, `IDENTITY_PASSWORD_RESET_FAILED`, `IDENTITY_RESET_EMAIL_FAILED` e `IDENTITY_RESET_THROTTLED`. `auth/user-not-found` y `auth/user-disabled` al pedir el enlace son un enlace enviado (AUTH-2), y `auth/weak-password`, que no está en `SERVER_ERROR_MAP`, llega con el nombre del código del servidor.
  - **c8, `/reset-password`,** dentro de `GuestRoute`, como c1, y cargada aparte: el título, la entradilla, «Correo electrónico», «Enviar el enlace» con el mensaje encima y «Volver a iniciar sesión». La forma del correo se comprueba con `parseEmail` del dominio y va en su campo, con el foco. **Cualquier correo con forma de correo recibe la misma confirmación neutra,** también sin cuenta y también con el freno de Identity Platform, porque G2 no tiene texto para él en c8. Sin red, `comun.sin_conexion`; cualquier otro fallo, `comun.error_servidor`, informado con su código. **Una persona con sesión va a la portada,** porque en el recorrido de G2 solo se llega a c8 desde c1. Mientras envía, el botón queda inactivo y sin mensaje: G2 no tiene «Info:» para c8.
  - **El correo de c1 en c8** (WCAG 3.3.7): el formulario de c1 recoge el clic normal en «¿Olvidaste tu contraseña?» antes que el router, lee el campo y abre c8 con el correo en el estado del historial (`typedEmailState`), nunca en la dirección. Un clic con una tecla modificadora sigue siendo del navegador. c8 lo lee una vez, como el texto con el que empieza su campo, y sustituye su entrada del historial por otra sin estado.
  - **c9, `/auth/action`** (`features/email-action/`), sin guarda: `EmailLinkRoute`, en el JavaScript de entrada, lee `mode` y `oobCode` una vez, los guarda en memoria y sustituye la entrada del historial por `/auth/action` sola antes del primer pintado, y solo entonces pide la pantalla, que se carga aparte. `continueUrl` y los demás parámetros no se leen. **Las dos puertas la dejan:** `UnverifiedEmailGate`, a una cuenta sin verificar, con una línea en ADR-0012, y `ExpiredSessionGate` nunca la tapa con c15.
  - **El restablecimiento:** «Info: comprobando el enlace…» bajo «El enlace del correo» mientras `verifyPasswordResetCode` responde, una sola vez también con `StrictMode`; después, «Elige una contraseña nueva» con «Contraseña nueva» (`new-password`), su ayuda, el ojo y `maxLength` de 4.096, y «Guardar la contraseña»; al guardar, «Hecho:» con «Iniciar sesión» hacia c1. Un código usado o caducado, al llegar o al guardar, da el estado de error con «Pedir otro enlace» hacia c8; un `mode` desconocido o un enlace sin código, también, hasta T10.9. Sin red al comprobar, `comun.sin_conexion` bajo el mismo título, sin botón: el código ya no está en la dirección, y la persona vuelve a abrir el enlace del correo. Cada estado ocupa el lugar del anterior con su título en foco (`ScreenInPlace`).
  - **La regla de la contraseña en la web,** antes de enviarla: `checkPassword` del dominio, con el correo que devuelve `verifyPasswordResetCode`. **El alias no se conoce en c9,** así que la regla se llama solo con el correo, y «cocotta» se comprueba siempre. Los errores van en el campo (`cuenta.contrasena.error.corta` y `.contexto`), y el rechazo de la política de Identity Platform, también. El correo de la cuenta vive en una referencia del contenedor, nunca en el estado ni en la pantalla, y la contraseña va del formulario al SDK.
  - **Dónde no está el código:** ni en la dirección, ni en el historial, ni en el `Referer` de lo que pide la página después, ni en un error, un registro o Sentry, cuya miga de navegación corta la consulta, comprobado con la dirección de un enlace. La petición del documento y la de los archivos de entrada sí lo llevan al servidor de la web, antes de que corra el JavaScript (ADR-0011).
  - **Catálogo:** quince claves de G2, byte a byte: `contrasena.restablecer.titulo`, `.texto`, `.boton`, `.enviado` y `.volver`; `contrasena.nueva.titulo`, `.boton` y `.hecho`; `cuenta.enlace.titulo`, `.error`, `.otro` y `.comprobando`; `cuenta.campo.contrasena_nueva`; `cuenta.contrasena.error.contexto`; y `cuenta.correo.error.formato`.
  - **Historias:** `Features/ResetPassword` (7), `Features/EmailLink` (4) y `Features/NewPassword` (7), que `pnpm test:stories` pasa por axe en los cuatro temas sin tocar la prueba.
  - **e2e, escritas, comprobadas con los tipos y ESLint y sin ejecutar, porque Docker no arranca** (`e2e/tests/reset-password.spec.ts` y `accessibility.spec.ts`, con `passwordResetCodeInEmulator` en `e2e/support/accounts.ts`):
    - una cuenta de usar y tirar de `signUpUnverified`, nunca la del README: c1 lleva su correo a c8, sin nada en la dirección ni en el historial; la confirmación neutra para ella y para un correo sin cuenta; el código del emulador (`oobCodes`, `PASSWORD_RESET`) en un enlace con `apiKey`, `lang` y un `continueUrl` a otro sitio; la dirección sin consulta; el rechazo de una contraseña con el correo del enlace; «Hecho»; la contraseña antigua ya no entra y la nueva sí, hasta c7, porque la cuenta sigue sin verificar; y el mismo enlace, ya usado, da el estado de error con la sesión sin verificar abierta;
    - c8 con un correo sin forma de correo no pide nada a Identity Platform;
    - axe en los cuatro temas: c8 en reposo, enviado y con el error del campo; y c9 comprobando, con el enlace que ya no sirve, con el error del campo y con la contraseña guardada.
  - **Rojo y verde:**
    - **La identidad y la sesión:** fallan las 46 pruebas nuevas, sin las funciones. Verde, 162 de 162 en sus 7 archivos.
    - **c8:** sus 3 archivos no cargan, y fallan 4 de las 5 pruebas nuevas de la app; la que pasa, quien llega con sesión va a la portada, ya la cumplía la dirección desconocida. Verde.
    - **El correo de c1:** fallan 18 de las nuevas; las que pasan dicen lo que no debe cambiar, como un clic con una tecla modificadora o un estado del historial ajeno. Verde, 302.
    - **c9, la llegada:** sus 3 archivos no cargan, y fallan 7 (5 de la app y las 2 de las puertas). Verde.
    - **c9, el restablecimiento:** 2 archivos no cargan, y fallan 11; las del estado de error ya pasaban, porque el commit anterior lo enseñaba. Verde, 375.
    - **Rojo no observado:** la prueba de la miga de Sentry con la dirección de un enlace pasa desde el principio, porque comprueba lo que `scrubBreadcrumb` ya hacía.
  - **Mutaciones,** cada una deshecha después, con las pruebas que fallan:

    | Mutación                                                                        | Falla |
    | ------------------------------------------------------------------------------- | ----- |
    | El código se queda en la dirección                                              | 4     |
    | `continueUrl`, seguido                                                          | 10    |
    | Un correo sin cuenta recibe otro mensaje (`auth/user-not-found` no es un envío) | 2     |
    | Sin la regla de la contraseña antes de enviar                                   | 7     |
    | Un código caducado da el error genérico en vez del estado de error              | 4     |
    | `/auth/action` lleva a c7 a una cuenta sin verificar                            | 3     |
    | c15 tapa c9                                                                     | 1     |
    | El freno de c8 da otro mensaje                                                  | 2     |
    | c8 envía un correo sin forma de correo                                          | 7     |
    | El correo de c1 viaja en la dirección de c8                                     | 1     |
    | c8 deja el correo en el historial tras leerlo                                   | 2     |
    | La regla, sin el correo del enlace                                              | 2     |
    | El código, comprobado dos veces con `StrictMode`                                | 3     |
    | El error del SDK, conservado como causa                                         | 5     |

  - **Comprobaciones,** con el código de `b0f0e4c`:
    - `pnpm format:check`: todos los archivos con el formato de Prettier;
    - `pnpm lint`, `pnpm lint:css` y `pnpm typecheck`, con la e2e: sin errores;
    - `pnpm lint:control`: las 14 reglas saltan como deben;
    - `pnpm check:no-coverage-ignore`: ninguno en 281 archivos;
    - `pnpm test`: 131 archivos y 2.471 pruebas en verde;
    - `pnpm test:web`: 68 archivos y 1.221 pruebas en verde, 185 más que tras la carrera de «Perfil». Medida como en T10.1: 100 % de sentencias (1.214), 99,48 % de ramas (772 de 776), 100 % de funciones y 100 % de líneas. Los archivos nuevos y cambiados, al 100 %; las 4 ramas sin cubrir siguen en `shared/observability`;
    - `pnpm build:api` compila y `pnpm test:api` pasa, 526 de 526, con `sideEffects: false` en el dominio;
    - `VITE_API_BASE_URL=http://127.0.0.1:3000 VITE_FIREBASE_API_KEY=placeholder VITE_FIREBASE_PROJECT_ID=demo-cocotta pnpm build:web`: compila. Ninguno de los 13 trozos tiene `usuario_eliminado`, `Default_Ignorable_Code_Point`, el mapa `PROTOTYPES` ni la tilde combinante; la entrada no tiene `identitytoolkit`, `sendOobCode` ni `accounts:resetPassword`;
    - `pnpm build:storybook`: compilado; `pnpm test:stories`: 807 en verde, 72 más que en T10.7 (las 18 historias nuevas en los cuatro temas);
    - `docker compose config --quiet`: sin errores, sin el motor de Docker;
    - `pnpm audit --prod`: cinco avisos, ninguno de este tramo, cuyo _lockfile_ solo gana el enlace del dominio: los dos de `glob` (moderados), uno de `minimatch` (bajo) y dos **altos nuevos de `websocket-driver`** (GHSA-mxfr-rg9v-vp3c y GHSA-pgmr-8h6h-x8vv), que llega con `firebase` y `firebase-admin` por `@firebase/database` («Avisos abiertos»);
    - `pnpm test:e2e`: no se ejecutó, porque Docker sigue sin arrancar. Hace falta: es la primera vez que se pide el enlace, se abre `/auth/action` y se cambia una contraseña contra el emulador;
    - _gitleaks_, en el pre-commit de cada commit: sin fugas.
  - **El JavaScript de entrada** pasa de 414,17 kB (127,92 kB con gzip) a 418,84 kB (128,96 kB con gzip), 1,04 kB más con gzip: las quince claves del catálogo, las tres funciones de la sesión y de la identidad con su traducción de fallos, los seis códigos, `EmailLinkRoute` y la ayuda de las dos pantallas cargadas aparte. El CSS no cambia: 40,58 kB (6,82 kB). Frente a los 113,85 kB de `v0.2.0`, la entrada está 15,11 kB por encima.
  - **Los trozos nuevos:** c8, 2,99 kB (1,39 kB con gzip) y 0,11 kB de CSS; c9, 5,01 kB (1,88 kB con gzip) y 0,11 kB de CSS. Antes de D-DOMAINSIDEEFFECTS, el de c8 pesaba 3,77 kB (1,82 kB) con el cuadro de confusables. El de `firebase/auth` pasa de 69,73 kB (20,39 kB) a 71,45 kB (20,83 kB), por las tres funciones. El _service worker_ precarga 32 entradas, 719,35 KiB.
  - **Para las tareas siguientes:**
    - **T10.9, `verifyEmail`:** un `if` más en `readEmailLink` (`features/email-action/email-link.ts`), donde está su comentario, y su caso en `EmailActionContainer`, también con su comentario. `applyActionCode` entra por su nombre en `IdentitySdk` y en el `import()`, con su traducción de fallos, como las tres de T10.8. Su estado de error es `LinkStateView` con `againHref` hacia c7, como dice el uso de `cuenta.enlace.otro`; c7 pide sesión, así que sin ella `RequireSession` lleva a c1 con la vuelta. Tras aplicar el código, si la persona tiene sesión, `refreshEmailVerification` le da el token nuevo, y c9 retiene la ruta como c7. Las dos puertas ya dejan `/auth/action`. Textos: `verificar.enlace.titulo`, `verificar.hecho` y `verificar.continuar`. La e2e puede leer el código `VERIFY_EMAIL` del emulador como `passwordResetCodeInEmulator`.
    - **Sin red al comprobar un enlace,** c9 dice `comun.sin_conexion` y no puede volver a intentarlo, porque el código ya no está en la dirección: la persona vuelve a abrir el enlace del correo. G2 no tiene texto propio para eso, ni «Info:» mientras c8 envía o c9 guarda. Para el PO, si quiere textos.
    - **Restablecer con una sesión abierta** de la misma cuenta en ese navegador: Identity Platform revoca sus tokens de actualización al cambiar la contraseña, así que la sesión termina en su siguiente renovación; mientras, «Iniciar sesión» de c9 lleva a la portada, porque c1 está dentro de `GuestRoute`.
    - **La e2e de la CSP** (`content-security-policy.spec.ts`) no recorre c8 ni c9; quedaba fuera de lo autorizado. Las e2e de T10.8 corren con la política puesta, así que una petición bloqueada haría fallar su recorrido, pero no la nombrarían.
    - **El mensaje encima del botón** (`.send` y `.message`) ya se repite en c1, c7, c8, c9, c15 y Ajustes: candidato a una molécula de `shared/ui`, con `new-component`.
  - **Sin hacer, fuera de lo autorizado:** el espejo de Engram de este documento (`odd/m2-cuentas/tasks`), que actualiza el orquestador; la e2e de la CSP.

- 2026-12-06 · **La revisión nativa de T10.8 y su primera e2e.** Ruta: en línea, porque el orquestador ya tenía el contexto y cada arreglo toca un archivo. La revisión, en cuatro tramos, porque las 2.700 líneas de una sola vez pasan del presupuesto de contexto de la lente (`lens_context_budget_exceeded`):

  | Tramo | Commits | Linaje | Resultado |
  | --- | --- | --- | --- |
  | 1 | de `2fd24a4` a `a06322b` | `review-7ffc17d4838084ed` | Aprobado, sin hallazgos |
  | 2 | de `a06322b` a `628ac8f` | `review-0a19172048e4c935` | Aprobado, con un aviso y una sugerencia |
  | 3 | de `628ac8f` a `0ebd882` | `review-b1b3899eb4282dc2` | Abandonado por el PO (`operator_disposition`): su único hallazgo era falso |
  | 4 | de `0ebd882` a `2358227` | `review-667ac19715eb750e` | Aprobado, con dos avisos y una sugerencia |
  | La prueba del teclado | `81f1df5`, antes del commit | `review-c8956eb848826ac0` | Aprobado, sin hallazgos |
  - **El falso positivo del tramo 3:** un hallazgo CRITICAL decía que `react` no exporta `SubmitEvent`. Sí lo exporta: `@types/react` lo declara, y marca `FormEvent` como obsoleto («FormEvent doesn't actually exist»). `tsc --noEmit` de la web pasa limpio en `0ebd882`, y c1 usa el mismo tipo desde el tramo 10, con la CI en verde. El flujo solo ofrecía una corrección, y no había nada que corregir, así que el PO autorizó abandonar la revisión. Se anota sin repetirla, porque CLAUDE.md no repite una revisión sobre código sin cambios; el código del tramo lo vuelve a cubrir `security-review` antes del PR.
  - **Los hallazgos que no bloquean:**
    - **R3-001 (tramo 2, aviso):** el correo de c1 a c8 solo se probaba con clics de ratón. Arreglado en `81f1df5`: una e2e enfoca «¿Olvidaste tu contraseña?», pulsa Enter y comprueba que c8 abre con el correo. Una prueba unitaria no lo demuestra, porque jsdom no convierte ninguna tecla en un clic, y la web no tiene `user-event`.
    - **R3-002 (tramo 2, sugerencia):** el `switch` de `requestResetLink` no tiene `default`. Sin cambios: un código nuevo cae en la fila «Cualquier otro» de ADR-0011, que se informa con su código, y esa es la salida prevista.
    - **R3-reporterror-unproved (tramo 4, aviso):** ninguna prueba de `NewPasswordContainer` lleva un fallo desconocido hasta `reportError`. Pasa a T10.9, que toca ese contenedor.
    - **R3-e2e-not-executed (tramo 4, aviso):** resuelto con la e2e de este día.
    - **R3-check-effect-code-reuse (tramo 4, sugerencia):** la referencia `checked` no deja comprobar un segundo código en la misma instancia. Sin cambios: el código solo llega al cargar la página desde el correo, así que un código nuevo siempre es una instancia nueva.
  - **La primera e2e de T10.8,** con el código de `2358227` y la prueba del teclado: 123 pruebas, 122 en verde y una en rojo, el recorrido de `reset-password.spec.ts`. Tras el restablecimiento, la contraseña nueva llevaba a la portada y no a c7.
  - **Restablecer la contraseña verifica el correo.** Comprobado a mano contra el emulador con una cuenta nueva: `emailVerified` es `false` tras el alta y `true` tras `accounts:resetPassword`. El enlace demuestra que la persona lee ese buzón. No era un fallo de c9, sino lo que esperaba la prueba. Arreglado en `e580595`, con la frase en ADR-0011; `reset-password.spec.ts` pasa entero, 3 de 3, contra el mismo Compose, y el tipado de la e2e, también. Esa prueba ya no recorre `/auth/action` con una sesión sin verificar; lo recorrerá la e2e de T10.9, que abre el enlace de verificación con la sesión de una cuenta sin verificar.
  - **`pnpm audit --prod`,** con D-WSDRIVEROVERRIDE: tres avisos, los dos moderados de `glob` y el bajo de `minimatch`; los dos altos de `websocket-driver` ya no salen.
  - **`e580595`,** 19 líneas, queda `under_budget` en la evaluación nativa: se revisa con los commits de T10.9.

- 2026-12-06 · **T10.9 hecha: c9 verifica el correo.** **SEG**, porque c9 maneja el código de un solo uso del enlace y pide el token nuevo de la sesión. Ruta: delegada, con un redactor, porque escribe más de 2 archivos no triviales (la identidad, la sesión, la vista, el recorrido y el contenedor de c9, sus pruebas y las e2e) y lee más de 4 (G2 § 15 y su catálogo, ADR-0011, ADR-0012, las reglas de la web, este documento, c7, c9, la sesión, el cargador, las puertas, la app, las e2e y el código de `@firebase/auth` 1.13.11). Un día de calendario, el 6/12/2026 (D-MEASURE). Rama `feat/m2-web-email-links`, desde `4448ade`. Seis commits, cada uno con sus pruebas y por debajo de las 1.000 líneas que pidió el orquestador, más el de este documento. La revisión nativa queda para el orquestador.

  | Commit | Qué | Añadidas y quitadas |
  | --- | --- | --- |
  | `7333b88` | `applyActionCode` en la identidad y la sesión, con un código nuevo | 206 y 7 |
  | `eea2aca` | Los estados de c9 para verificar: el título, «Hecho:» y «Continuar», con tres textos de G2 | 154 y 21 |
  | `2f0c9b3` | c9 verifica el correo: el modo del enlace, el recorrido, el contenedor y la app | 848 y 36 |
  | `e9a24d7` | R3-reporterror-unproved: el fallo desconocido del restablecimiento, informado por su código | 40 y 0 |
  | `0d884f0` | Las e2e, y c9 al verificar en axe | 169 y 11 |
  | `2b4a027` | ADR-0011 | 27 y 2 |

  En total, 1.444 líneas añadidas y 77 quitadas, más este documento. `eea2aca` y `2f0c9b3` eran un solo commit de 1.059 líneas, partido en dos para quedar por debajo de 1.000: la vista con sus textos, que compila y pasa sus pruebas sola, y lo que la usa.

  - **La identidad y la sesión** (ADR-0011, «Cómo verifica el correo la web»): `applyActionCode(auth, oobCode)` entra por su nombre en `IdentitySdk` y en el `import()`, comprobada en el código de `@firebase/auth` 1.13.11: envía el código solo a `accounts:update`, con los errores de `SERVER_ERROR_MAP`, no espera a que el SDK arranque y no toca el `User` de la página. La identidad y la sesión la dan como `applyVerificationCode`, sin cambiar el estado. Su traducción, `verificationCodeFailure`: un código usado, caducado o de una cuenta deshabilitada o borrada es `IDENTITY_ACTION_CODE_REJECTED`; sin red, `IDENTITY_NETWORK_FAILED`; cualquier otro, también el freno, que Identity Platform no documenta aquí, el código nuevo `IDENTITY_VERIFICATION_CODE_FAILED`. Todos sin causa.
  - **c9 al verificar:** `readEmailLink` acepta `mode=verifyEmail` con su `oobCode`; la dirección lo pierde antes del primer pintado, como el del restablecimiento, y `continueUrl` no se lee. c9 aplica el código una sola vez, también con `StrictMode`, con «Info: comprobando el enlace…» (`cuenta.enlace.comprobando`, el texto de G2 para verificar y para restablecer) bajo «Verificar el correo». Después, «Hecho: tu correo está verificado.» y «Continuar», en la misma vista, cuyas regiones vivas anuncian la respuesta.
  - **El token nuevo y la sesión:** con sesión en ese navegador, c9 pide `refreshEmailVerification` antes de decir «Hecho:», para que la API lea `email_verified: true`, también si la sesión ya decía verificado, porque el SDK puede haber leído a la persona con el token antiguo; sin sesión, nada. **c9 espera a que la página sepa si hay sesión,** porque el SDK la lee de IndexedDB y vuelve a leer a la persona en Identity Platform a la vez que se aplica el código. Retiene su ruta como c7: las puertas ya dejan `/auth/action`. Si el token nuevo falla, el correo ya está verificado y c9 lo dice; como en c7, `IDENTITY_SESSION_ENDED`, la red y el freno no se informan, y lo demás se informa como `IDENTITY_VERIFICATION_FAILED`. Quien perdió la sesión va a c1 con «Continuar»; quien la conserva con el token antiguo, a c7 por la puerta, donde «Ya lo verifiqué» pide otro.
  - **Adónde lleva «Continuar»,** decidido con el uso de `verificar.continuar`: con sesión, a la portada, que es donde va c7 hasta que T11 traiga 17a; sin sesión, a c1. Decide al pulsarse, en el lugar de c9 en el historial. Es un botón, el principal de G2, porque el destino se decide al pulsarlo.
  - **El estado de error:** «El enlace del correo» con «Pedir otro enlace» hacia c7 (`/verify-email`), como dice el uso de `cuenta.enlace.otro`; sin sesión, `RequireSession` lleva a c1 con la vuelta a c7. Sin red, `comun.sin_conexion` bajo «Verificar el correo»; cualquier otro fallo, `comun.error_servidor`, informado por su código.
  - **Un enlace ya usado,** comprobado con el emulador con cuentas de usar y tirar: el mismo enlace otra vez da `INVALID_OOB_CODE`, el estado de error. Un enlace de verificación anterior y sin usar en una cuenta ya verificada, también por restablecer la contraseña, se acepta (`emailVerified: true`), así que c9 dice «Hecho:», que es cierto; restablecer no lo anula. Probado: el estado de error de un código rechazado en las pruebas del contenedor y de la app, y el segundo uso en la e2e. Sin comprobar contra Identity Platform.
  - **Las puertas,** sin cambios: la excepción de `/auth/action` se recorre ahora de verdad. En `app.test.tsx`, una cuenta sin verificar se queda en c9 mientras pasa a verificada, y «Continuar» la lleva a la portada, no a c7; una sesión que la API rechazó ve c9 y no c15. En la e2e, con la sesión de una cuenta de verdad.
  - **R3-reporterror-unproved,** cerrado: dos pruebas de `NewPasswordContainer` llevan `checkResetLink` y `saveNewPassword` a un fallo desconocido y comprueban que `reportError` recibe `IDENTITY_PASSWORD_RESET_FAILED` solo, sin causa, ni código del enlace ni contraseña. El contenedor nuevo de c9 las tiene desde su primer commit, al aplicar el código y al pedir el token nuevo.
  - **Catálogo:** tres claves de G2, byte a byte, comprobadas con sus bytes contra el catálogo de la bóveda: `verificar.enlace.titulo`, `verificar.hecho` y `verificar.continuar`.
  - **Historias:** `Features/EmailLink` gana `VerifyChecking` y `Verified`.
  - **e2e,** en `e2e/tests/verify-email.spec.ts`, junto a c7, porque las dos verifican el correo, con `verificationCodeInEmulator` en `e2e/support/accounts.ts`, que da el código sin usarlo, y que `verifyEmailInEmulator` usa ahora. Cuentas de usar y tirar de `signUpUnverified`, nunca la del README:
    - con la sesión de la cuenta sin verificar: «Reenviar el correo» en c7, el código del emulador en un enlace con `apiKey`, `lang` y un `continueUrl` a otro sitio, la dirección sin consulta, «Hecho:» con el título en foco y en la pestaña, y «Continuar» a la portada, no a c7; el token de la petición siguiente a la API dice `email_verified: true`. El mismo enlace otra vez, el estado de error con «Pedir otro enlace» hacia `/verify-email`;
    - sin sesión: el código de un correo pedido antes de cerrar sesión, «Hecho:», «Continuar» a c1, y al iniciar sesión, la portada;
    - axe en los cuatro temas: c9 comprobando un enlace para verificar y con el correo verificado. Su estado de error es el del restablecimiento, que ya estaba.
  - **Rojo y verde:**
    - **La identidad y la sesión:** fallan 20 de las pruebas nuevas, sin la función. Verde, 157 de 157 en sus 6 archivos.
    - **La vista:** fallan 4; la que pasa, del paso al estado de error, ya tenía el título de siempre. Verde.
    - **c9 al verificar:** `verify-link.test.ts` no carga, y fallan 20 (3 del enlace y su ruta, 12 del contenedor y 5 de la app). Las que pasan: la ruta que quita la consulta, que ya quitaba cualquiera, y las dos de quien se va, que pasaban sin el modo. Verde, 155 de 155 en 9 archivos.
    - **R3-reporterror-unproved:** sin rojo, porque el código ya informaba: la mutación de la tabla lo prueba.
    - **La e2e,** escrita después de la web: con la imagen recompilada sin el token nuevo, el recorrido con sesión falla, porque la cuenta va a c7 y no a la portada.
  - **Mutaciones,** cada una deshecha después, con las pruebas que fallan:

    | Mutación | Falla |
    | --- | --- |
    | El código se queda en la dirección con `verifyEmail` | 3 |
    | Sin el token nuevo tras aplicar el código con sesión | 6, y la e2e |
    | Un código caducado da el error genérico en vez del estado de error (el recorrido) | 3 |
    | La identidad da a `auth/expired-action-code` el código genérico | 1 |
    | El estado de error lleva a otro sitio que c7 | 2 |
    | `reportError` no se llama ante un fallo desconocido al aplicar el código | 4 |
    | `reportError` no se llama ante un fallo desconocido del token nuevo | 3 |
    | `reportError` no se llama ante un fallo desconocido del restablecimiento | 4 |
    | El código, aplicado dos veces con `StrictMode` | 5 |
    | «Hecho:» antes de que llegue el token nuevo | 1 |
    | «Continuar» siempre a la portada | 3 |
    | El token pedido antes de saber si hay sesión | 6 |
    | El título de un enlace para verificar, mientras comprueba | 4 |

  - **Comprobaciones,** con el código de `2b4a027`:
    - `pnpm format:check`: falla solo por `.atl/.skill-registry.cache.json`, que escribe una herramienta de fuera del repositorio y que Git no ve (`.git/info/exclude`); los archivos del repositorio, comprobados con `git ls-files` y Prettier, tienen su formato;
    - `pnpm lint`, `pnpm lint:css` y `pnpm typecheck`, con la e2e: sin errores;
    - `pnpm lint:control`: las 14 reglas saltan como deben;
    - `pnpm check:no-coverage-ignore`: ninguno en 283 archivos;
    - `pnpm test`: 133 archivos y 2.538 pruebas en verde;
    - `pnpm test:web`: 70 archivos y 1.288 pruebas en verde, 67 más que en T10.8. Medida como en T10.1: 100 % de sentencias (1.285), 99,51 % de ramas (824 de 828), 100 % de funciones y 100 % de líneas. Los archivos nuevos y cambiados, al 100 %; las 4 ramas sin cubrir siguen en `shared/observability`. En una ejecución entera, una prueba que no es de esta tarea, la del correo sin forma en `reset-password-container.test.tsx`, falló una vez por la carga y pasó sola y al repetir;
    - `VITE_API_BASE_URL=http://127.0.0.1:3000 VITE_FIREBASE_API_KEY=placeholder VITE_FIREBASE_PROJECT_ID=demo-cocotta pnpm build:web`: compila; la entrada no tiene `accounts:update` ni `identitytoolkit`;
    - `pnpm build:storybook`: compilado; las historias, por axe: 815 en verde, 8 más (las 2 nuevas en los cuatro temas);
    - `pnpm test:e2e`: 133 pruebas en verde, a la primera, contra el Compose recompilado con `--build`: 10 más que en T10.8, las 2 de c9 al verificar y sus 2 estados en axe en los cuatro temas;
    - `pnpm audit --prod`: tres avisos, los dos moderados de `glob` y el bajo de `minimatch`;
    - _gitleaks_, en el pre-commit de cada commit: sin fugas.
  - **El JavaScript de entrada** pasa de 418,84 kB (128,96 kB con gzip) a 419,51 kB (129,05 kB con gzip), 0,09 kB más con gzip: la función de la sesión, el código nuevo y los tres textos. El CSS no cambia: 40,58 kB (6,82 kB). El trozo de c9 pasa de 5,01 kB (1,88 kB) a 7,30 kB (2,35 kB), y el de `firebase/auth`, de 71,45 kB (20,83 kB) a 71,60 kB (20,85 kB). El _service worker_ precarga 32 entradas, 722,42 KiB.
  - **Para las tareas siguientes:**
    - **T11:** «Continuar» de c9 lleva a 17a si falta la respuesta del onboarding, que da `GET /me`; hoy va a la portada, como c7. El alta pide el primer correo de verificación (`sendEmailVerification`), y su e2e puede sustituir el «Reenviar el correo» con el que la de T10.9 pide el enlace.
    - **T14:** comprobar con Identity Platform lo que el emulador hace con un enlace de verificación anterior en una cuenta ya verificada (aquí, «Hecho:»), y recorrer c9 con las plantillas de verdad.
    - **La e2e de la CSP** sigue sin recorrer c9; las de T10.9 corren con la política puesta.
    - **`pnpm format:check` y `.atl/`:** si la herramienta que escribe `.atl/` sigue en la máquina, `.prettierignore` podría dejar fuera esa carpeta; quedaba fuera de lo autorizado.
  - **Sin hacer, fuera de lo autorizado:** el espejo de Engram de este documento (`odd/m2-cuentas/tasks`), que actualiza el orquestador; la e2e de la CSP; `.prettierignore`.

- 2026-12-06 · **El cierre del tramo 12: la revisión nativa de T10.9, `security-review` y `code-review`.** Ruta: en línea, porque cada paso toca un archivo o solo lee. La revisión nativa, en dos tramos:

  | Tramo | Commits | Linaje | Resultado |
  | --- | --- | --- | --- |
  | 1 | de `81f1df5` a `2f0c9b3` | `review-6bfb33de37dd6a6e` | Aprobado, sin hallazgos |
  | 2 | de `2f0c9b3` a `bf30bd9` | `review-c2db8b851ec425fc` | Aprobado, con un aviso y dos sugerencias |
  - **R3-verifylink-no-session-error-unproved (aviso):** ninguna e2e recorría lo que ADR-0011 dice de un enlace de verificación que ya no sirve sin sesión. Arreglado en `c5a55a2`: el recorrido sin sesión vuelve a abrir el enlace usado, ve el estado de error y sigue «Pedir otro enlace» hasta c1 con la vuelta a c7 (`/sign-in?next=%2Fverify-email`). `verify-email.spec.ts` pasa, 4 de 4, contra Compose; tipos, formato y _lint_, limpios. Queda `under_budget` en la evaluación nativa, como `e580595`.
  - **R3-healthurl-import-scope (sugerencia):** sin cambios: `HEALTH_URL` existe en `e2e/support/environment.ts` desde `0f9b079`.
  - **R3-axe-pending-route (sugerencia):** sin cambios: la petición que queda pendiente es a propósito, para que axe vea c9 comprobando el enlace, y Playwright quita sus rutas al acabar cada prueba.
  - **`security-review` del tramo,** de `develop` a `bf30bd9`: sin hallazgos. Repasó el código del enlace en la dirección, el historial, el `Referer` y Sentry; la contraseña; `continueUrl`; el correo de c1 a c8; las excepciones de las puertas; el token tras `applyActionCode`; AUTH-2 en c8; XSS, y el Dockerfile y el _override_ de `websocket-driver`. Dos comportamientos propios de Identity Platform, ya aceptados en ADR-0011: el código llega a los registros de acceso del servidor web, y un enlace de verificación se aplica al llegar, sin un paso de confirmación.
  - **`code-review` en nivel medio** de `628ac8f` a `0ebd882`, el tramo 3 de T10.8 que quedó sin revisión nativa: un detalle menor. Las dos puertas comparan la dirección exacta, y la `Route` de wouter también acepta `/auth/action/` y otras mayúsculas: con una plantilla de Identity Platform que lleve la barra final, una cuenta sin verificar iría a c7 sin aplicar el enlace. Sin cambios: la plantilla lleva la dirección exacta, que se comprueba en T14.

- 2026-12-06 · **El tramo 12, fusionado, y T11 repartida en el tramo 13.** Ruta: delegada, solo documentación, en este documento. Un día de calendario, el 6/12/2026 (D-MEASURE).
  - **El PR #56 del tramo 12, fusionado** en `develop` (`edc58ad`), con T10 cerrada. La rama siguiente es `feat/m2-web-signup`, para el tramo 13.
  - **El PO da acceso de lectura a toda la bóveda** para este trabajo: G2 está en `03-Marca/06_Guia_Marca_A/G2_Laminas_Producto.md`, § 4 y § 15, y su catálogo, en `03-Marca/06_Guia_Marca_A/G2/icu/catalogo_G2.json`.
  - **Las respuestas del PO,** de una en una y en sus palabras: «/sign-up (Recomendado)», «/onboarding, por pasos (Recomendado)», «Una prop del campo (Recomendado)», «Solo reservar el hueco (Recomendado)», «Un texto nuevo para aprobar», «maxLength=4096, sin texto (Recomendado)» y «De momento portada hasta 17c». Son D-SIGNUPROUTE, D-ONBOARDINGROUTE, D-ALIASLOWER, D-LEGALSLOT, D-SIGNUPBUSYTEXT, D-PASSWORDCAP y D-ONBOARDINGNEXT (tabla «Decisiones»); D-SIGNUPBUSYTEXT queda pendiente de aprobar.
  - **La exploración de G2** mostró que 17b es 17a con una opción elegida y que s2 es la misma pantalla a 320 pt y al 200 %: no son pasos, así que `/onboarding` tiene una sola pregunta (D-ONBOARDINGROUTE).
  - **Lo que la bóveda no tiene:** ningún texto para `SIGNUP_BUSY` ni para el tope de 4.096 caracteres de la contraseña (D-SIGNUPBUSYTEXT, D-PASSWORDCAP).
  - **Una incoherencia menor en el catálogo de la bóveda:** su `$meta` da `cuenta.contrasena.error.contexto` como borrador, mientras que su `uso` dice aprobado el 26/11/2026. Se resuelve al copiarla en T11.2.
- 2026-12-06 · **T11.1 hecha: los tipos `code` y `alias` del campo de texto, la prop que lo muestra en minúsculas y los dos topes.** Ruta: delegada, con un redactor, porque escribe más de 2 archivos no triviales (el campo, sus pruebas y sus historias) y lee más de 4 (G2 § 0.2, «Campo de texto», y § 15, su catálogo, las reglas de la web, la skill `new-component`, este documento, el campo, sus pruebas y sus historias, y el dominio). Un día de calendario, el 6/12/2026 (D-MEASURE). Rama `feat/m2-web-signup`. La revisión nativa queda para el orquestador.
  - **El código de la invitación** (`kind="code"`) ya tenía sus atributos desde T10.3, en la tabla de los tipos: `type="text"`, `autocomplete="off"`, sin `inputmode` propio, y sin corrector, sin mayúsculas automáticas y sin autocorrección (`AS_WRITTEN`). T11.1 escribe el porqué junto al tipo: `one-time-code` es el propósito del código que verifica la identidad y llega en un mensaje (HTML), y este no verifica nada, así que se queda en `off`, «un valor que no se reutiliza nunca»; lleva letras, así que el teclado es el de texto y nunca el de números. Añade el caso con su nombre y la historia `Code`, y toma del catálogo de G2 `alta.campo.codigo` y `alta.campo.codigo.ayuda`, que están byte a byte iguales que en la bóveda.
  - **El alias, en minúsculas** (D-ALIASLOWER): la prop nueva `lowercase` del campo, que c4 y c11 darán a su alias y ningún otro campo pide. Muestra y entrega al _page_ la minúscula de lo escrito, también en `defaultValue` y en `value`, y lo hace en el propio campo, con el carrito puesto: el cursor se queda donde la persona escribe, contado sobre el texto ya en minúsculas (`İ` ocupa dos lugares en minúsculas y uno escrito), y lo pegado entra entero. Con un método de entrada que compone —el teclado predictivo de un teléfono, el de un idioma sin alfabeto latino— no se reescribe nada hasta que la composición termina, porque reescribirlo la cortaría; hasta entonces el _page_ recibe lo escrito y la minúscula llega en el commit. El caso está probado con `compositionStart` y `compositionEnd` de jsdom, que es hasta donde llega: falta verlo en un teclado de verdad.
  - **Los dos topes** (D-FIELDLIMIT, D-PASSWORDCAP): el tipo se lleva su límite de las constantes del dominio, 24 del alias (`ALIAS_MAX_LENGTH`) y 4.096 de la contraseña nueva (`PASSWORD_MAX_LENGTH`), y el `maxLength` que pase la pantalla sigue ganando. El navegador para ahí, así que ninguno necesita texto y el campo no corta nada por su cuenta; los dos se prueban en los bordes, 23, 24 y 25 caracteres de alias y 4.095 y 4.096 de contraseña. Las historias `Alias` (que llega en mayúsculas y se ve en minúsculas) y `NewPassword` lo enseñan en el taller.
  - **El contador visible del alias no existe, y no se echó en falta:** el reparto del tramo 13 pedía «`maxLength` 24 con el contador visible», y era un error del reparto, no una decisión del PO: D-FIELDLIMIT (17/11/2026, ADR-0009) resuelve el límite de un campo con `maxLength` y sin mensaje de error, y G2 § 0.2 lo dice igual, mientras que § 15 da el límite en la ayuda, «de 3 a 24 caracteres», que ya es la clave `cuenta.campo.alias.ayuda`. El catálogo de G2 no tiene ninguna clave de contador (se buscaron «restantes», «{max}», «de {max}», «/{max}» y «contador»), así que el alias se queda con sus 24 caracteres y su ayuda, sin contador y sin texto nuevo. El orquestador lo decide así el 6/12/2026.
  - **Rojo y verde.** Rojo: las 9 pruebas nuevas del alias y de la contraseña nueva, 56 en el archivo, con `pnpm --filter @cocotta/web exec vitest run test/shared/ui/molecules/text-field/text-field.test.tsx`, 9 fallos y 47 en verde; el caso del código y el de preservar el texto tal cual pasaban ya, porque sus atributos son de T10.3 y el `onChange` sigue igual sin la prop. Verde: las 56, y `pnpm test:web`, 1.299 de 1.299 en 70 archivos.
  - **Comprobaciones:** `pnpm typecheck` y `pnpm lint` en verde, y `pnpm test:stories`, 823 de 823 en 4 min 12 s, con `Code` y `Alias` en los cuatro temas. `pnpm lint:css` no se ejecutó porque no cambió ningún CSS.
  - **Sin hacer, fuera de lo autorizado:** una línea en `.claude/rules/web.md` que nombre `lowercase` y los dos topes del tipo, como la que ya nombra `kind`.

- 2026-12-06 · **T11.2 hecha: c4, «Crea tu cuenta», en `/sign-up`.** Ruta: delegada, con un redactor, porque escribe más de 2 archivos no triviales (la vista, su CSS, sus historias, el contenedor, la zona del dispositivo, la ruta, la guarda, el catálogo, sus pruebas y el ADR) y lee más de 4 (G2 § 15 y su catálogo, ADR-0012, las reglas de la web, este documento, c1, c8, la plantilla de formulario, el campo de texto, la guarda, la app y las pruebas de la app). Un día de calendario, el 6/12/2026 (D-MEASURE). Rama `feat/m2-web-signup`, desde `84c046e`. La revisión nativa queda para el orquestador.
  - **La pantalla** (`features/sign-up/sign-up-view.tsx`), como pide G2 § 15, c4: `FormPage` con `alta.titulo` y `alta.entradilla`; un grupo con los cuatro campos en el orden de la lámina —el código, el correo, la contraseña y el alias, cada uno con su ayuda—, con los tipos de T11.1 y el alias con `lowercase` (D-ALIASLOWER); otro grupo con la nota de la zona, los dos huecos de Legal, «Crear la cuenta» con el mensaje de la forma encima y «¿Ya tienes cuenta? Inicia sesión» debajo, que vuelve a c1. Los cuatro campos se pintan sin valor y sin `onChange`, así que guardan lo escrito y un error no se lo lleva; la vista no los lee, porque enviarlos es de T11.3. El formulario es de la pantalla y lleva `novalidate` (D-FORMPAGE): el navegador no enseña nunca su propio mensaje para un `demo@`.
  - **Los estados, por props:** `sending`, el `errorId` de la forma (`comun.sin_conexion` o `comun.error_servidor`) y `fieldErrors`, uno por campo con las claves de c5 y c6. Con un `fieldErrors` nuevo, el foco va al primer campo con error en el orden de la pantalla, y sin él no se mueve (G2 § 15, «Accesibilidad»); los errores de la forma no marcan ningún campo. Las regiones vivas están en la página desde el principio (G2 § 0.5) y en el mismo sitio, así que «Info: creando la cuenta…» ocupa el lugar del error y mientras se envía no queda ninguno de la forma; «Crear la cuenta» queda inactiva y con el foco (`aria-disabled`), como pide G2. El mensaje y el botón son un solo elemento del grupo, para que la separación `space.stack-lg` no caiga entre ellos, y el mensaje solo añade sitio cuando lo hay (`space.stack-lg` por debajo).
  - **La zona horaria** (D-TZ): el contenedor (`sign-up-container.tsx`, `device-zone.ts`) la lee una vez al montarse, con `useState(deviceZone)`, para que la nota no cambie bajo las manos; `Intl.DateTimeFormat().resolvedOptions().timeZone` da el identificador y `timeZoneName: 'long'` en `es-ES`, el nombre. La nota es `alta.zona.nota` con `ajustes.zona.valor` (`{id} ({nombre})`) en su `{zona}`, para que dos zonas con el mismo nombre —Lisboa y Canarias— no se confundan; va en `caption` y `text.secondary`, y no hay selector, porque elegir otra zona es D-TZPICK y llega con T12.
  - **Los huecos de Legal** (D-LEGALSLOT, G2-N19): un `<div className={styles.legal} />` vacío, sin texto y sin control, un elemento del grupo y con `.legal:empty { display: none }`, para que mientras esté vacío no añada la separación del grupo. El comentario del código dice qué entra en él —el aviso del art. 13, con su enlace a la política y su casilla, nunca marcada, y la pregunta de la edad solo si Legal la pide— y de quién son esos textos (P-45 y P-46).
  - **La ruta y las puertas:** `SIGN_UP_PATH` en `features/sign-in/return-path.ts`, con las demás; en `app.tsx`, cargada aparte y dentro de `GuestRoute`, como c1 y c8, así que el enlace de c1, que ya apuntaba a `/sign-up` desde T10.6a, deja de llevar a la portada. **La excepción de `UnverifiedEmailGate`:** `/sign-up` entra en las direcciones que una cuenta sin verificar puede ver, porque el alta abre la sesión antes de preguntar a la API y esa sesión llega sin verificar (T11.3); sin ella, la puerta mandaría a c7 en medio del formulario. Quien llega ya con sesión sigue yendo a la portada y de allí a c7, como en c1. ADR-0012 gana la fila de `/sign-up` en su tabla, la nota de D-ROUTES, el enlace de c1 y una ampliación con las tres cosas.
  - **El catálogo:** 20 claves de la bóveda, byte a byte y en su orden alfabético: `alta.titulo`, `alta.entradilla`, `alta.campo.correo.ayuda`, las cuatro de `alta.codigo.error.*`, `alta.correo.error.no_disponible`, `alta.zona.nota`, `alta.boton`, `alta.enviando`, `alta.ya_tengo`, `onboarding.entradilla`, las seis de `alias.error.*` y `ajustes.zona.valor`. `alta.codigo.error.agotado` entra aunque su uso sea de T11.3, porque c6 lo enseña junto al correo no disponible; `onboarding.entradilla` entra porque la tarea lo nombra, y su pantalla, 17a, llega con T11.4. Sigue sin `alta.error.ocupado` (D-SIGNUPBUSYTEXT, pendiente de aprobar), y la incoherencia de `cuenta.contrasena.error.contexto` —borrador en el `$meta` de la bóveda, aprobado en su `uso`— se queda como está, con la clave ya en el catálogo de la web desde T10.6a.
  - **Las historias:** `Features/SignUp`, 17: c4 tal cual, los seis errores del alias, los dos del código, el correo sin forma, el correo no disponible, el correo no disponible con el código agotado, las dos de la contraseña, sin conexión, el fallo del servidor y mientras envía.
  - **Rojo y verde.** Las pruebas de la vista, del contenedor y de la app se escribieron antes que su código, pero el rojo de los módulos nuevos no se capturó, así que la fuerza de cada regla se comprobó con mutaciones, cada una deshecha después:

    | Mutación | Falla |
    | --- | --- |
    | `/sign-up` fuera de `UNVERIFIED_MAY_SEE` | 1, la de la guarda que deja c4 en su sitio (1 de 32 en el archivo) |
    | El foco recorre los campos al revés | 1, la del primer campo con error (1 de 28) |
    | El alias sin `lowercase` | 1, la del alias en minúsculas (1 de 28) |
    | `SIGN_UP_PATH` a `/signup` | 5: la de la guarda y las cuatro de la app (5 de 85) |

    La única roja de verdad fue una aserción mía mal escrita —`getAttribute('value')` en vez de la propiedad del campo, que es la que cambia el campo—, arreglada en la prueba.

  - **Comprobaciones,** con el árbol de este tramo:
    - `pnpm --filter @cocotta/web exec vitest run test/features/sign-up`: 2 archivos y 30 pruebas en verde;
    - `pnpm --filter @cocotta/web exec vitest run test/app/app.test.tsx test/app/route-guard.test.tsx`: 2 archivos y 85 pruebas en verde;
    - `pnpm test:web`: 72 archivos y 1.336 pruebas en verde, 37 más que en T11.1;
    - `pnpm typecheck`, `pnpm lint` y `pnpm lint:css`: sin errores, y `npx prettier --check` sobre los archivos del tramo, también;
    - `pnpm test:stories`: 891 en verde en 3 min 30 s, 68 más, las 17 historias nuevas en los cuatro temas;
    - `pnpm test:e2e` no se ejecuta: `e2e/tests/routes.spec.ts` no cambia, porque sus recorridos usan direcciones que no son de la app (`/no/such/page` y `/a/deep/link`), y `/sign-up` ya no es una de ellas.
  - **Para las tareas siguientes:**
    - **T11.3:** la vista ya tiene los tres estados que necesita (`sending`, `errorId`, `fieldErrors`) y el contenedor solo pasa `zone`; el envío, la lectura de `code` de cada respuesta, la traducción de cada error de la API a su campo y el texto de `SIGNUP_BUSY` (D-SIGNUPBUSYTEXT) son suyos.
    - **T12:** la nota dice que la zona se cambia en Ajustes y hoy no se puede: D-TZPICK es suya.
    - **Legal (P-45 y P-46):** los dos huecos están reservados y el comentario dice qué entra en ellos; sus textos no son nuestros.
  - **Sin hacer, fuera de lo autorizado:** el espejo de Engram de este documento (`odd/m2-cuentas/tasks`), que actualiza el orquestador; nada en `.claude/rules/web.md`, porque la pantalla no añade ninguna regla de zona nueva.

- 2026-12-06 · **Las respuestas del PO que cierran D-SIGNUPBUSYTEXT, y lo que la revisión nativa de T11.1 dejó a medias.** Ruta: en línea, solo documentación, en este documento.
  - **Las respuestas del PO,** de una en una y en sus palabras: «Propuesta corta», «Sí, escríbelo en la bóveda» y «Reintentar con el mismo modelo». La primera aprueba el texto corto de `SIGNUP_BUSY` en lugar de la primera propuesta del orquestador (D-SIGNUPBUSYTEXT); la segunda autoriza escribirlo en el catálogo de la bóveda, que no se escribió porque el orquestador no pudo lanzar un redactor sobre la bóveda desde esta sesión, así que sigue pendiente; la tercera es para repetir la revisión de T11.1.
  - **La revisión nativa de T11.1** (`84c046e`, linaje `review-2aa18ea237e637c6`, lentes de legibilidad y fiabilidad, con dos ejecuciones del revisor previstas por el relé del anfitrión de Pi) falló dos veces sin veredicto: el modelo revisor agotó su presupuesto de salida de 16.384 tokens razonando antes de responder a la lente de legibilidad. Es un fallo de generación, no un hallazgo sobre el código.
  - **La verificación independiente de T11.1,** con `gentle-ai-verify`, pasó: 56 de 56 pruebas del campo de texto, 251 de 251 pruebas de sus consumidores (c1, c8 y c9) y los tipos. Deja un hallazgo de aviso, F1: con un método de entrada de verdad, el commit del alias puede conservar sus mayúsculas hasta el siguiente evento de entrada, y jsdom no lo reproduce.

- 2026-12-07 · **La revisión nativa de T11.1, aprobada.** Ruta: en línea. Con gentle-ai 5.1.0, que el PO instaló porque la 4.0.0 no podía leer el linaje que había dejado la otra sesión. Un arranque nuevo chocaba con ese linaje, que seguía en `reviewing` sin resultados; su estado ligado volvió a ofrecer las dos lentes, legibilidad y fiabilidad, que se capturaron con Claude Code. Linaje `review-2aa18ea237e637c6`, aprobado y con el acuse hecho. Sin bloqueos, con cinco avisos y una sugerencia, que pasan a seguimiento sin cambiar el código revisado:
  - **R2-001:** el comentario de `LIMITS` en `text-field.tsx` atribuye los 24 caracteres del alias a D-ALIASLOWER, cuando son de D-FIELDLIMIT. Comprobado: es cierto.
  - **R2-002:** ese comentario dice que una pantalla puede dar un límite menor, pero `maxLength ?? LIMITS[kind]` acepta también uno mayor. Comprobado: es cierto; hoy nadie pasa uno mayor.
  - **R3:** ninguna prueba pasa un `maxLength` explícito con `alias` o `new-password`; el cursor tras pasar a minúsculas se calcula con el prefijo, que podría desviarse con letras cuya minúscula depende del contexto (la sigma final griega); y si una composición termina sin `compositionend`, el alias seguiría sin pasar a minúsculas, lo mismo que F1 de la verificación.
  - **Sugerencia:** la prueba del tipo `code` no comprueba que su ayuda llegue por `aria-describedby`.

- 2026-12-07 · **El arreglo de los avisos de la revisión de T11.1** (`12cef6b`), a petición del PO («Arreglo pequeño aparte»). Ruta: en línea, porque es un cambio entendido en un componente, sus pruebas y la regla de la web.
  - **R2-002, en el código y no solo en el comentario:** el campo toma el menor entre el `maxLength` de la pantalla y el límite de su tipo, así que ninguna pantalla puede dejar que el navegador acepte más de lo que admite la regla de la cuenta. Hoy ninguna pasaba uno mayor. **R2-001:** el comentario cita D-FIELDLIMIT para los 24 del alias.
  - **Rojo y verde:** las dos pruebas del límite mayor fallaron antes del cambio (40 en lugar de 24 y 5000 en lugar de 4096) y pasan después. La del cursor con la sigma mayúscula y la de la ayuda del tipo `code` pasaron desde el principio: fijan lo que el campo ya hacía, porque las dos minúsculas de la sigma ocupan un solo lugar.
  - **Sin prueba, a propósito:** la composición que termina sin `compositionend`. Los navegadores lo envían al perder el foco, y jsdom no reproduce un método de entrada de verdad; se queda con F1, para la e2e del alta.
  - **La regla de la web** nombra los dos límites de tipo y `lowercase`, lo que T11.1 había dejado sin hacer.
  - **Comprobaciones:** `pnpm test:web`, 72 archivos y 1.340 pruebas en verde; `pnpm typecheck` y `pnpm lint`, sin errores. La evaluación de riesgo desde `84c046e`, excluyendo los archivos sin seguimiento de T11.2: medio y `under_budget`, sin revisión debida.

- 2026-12-07 · **T11.3 hecha: el envío de c4, la primera sesión y el primer correo, con la respuesta del PO para lo que falla después del 201.** Ruta: delegada, con un redactor, porque escribe más de 2 archivos no triviales (el recorrido del alta, su contenedor, la vista, c1, la app, el campo de texto, sus pruebas, las dos e2e y los ADR) y lee más de 4 (ADR-0011, ADR-0012, las reglas de la web, este documento, G2 § 15 y su catálogo, c1, c8, la sesión, el cliente y el contrato del alta). Un día de calendario, el 7/12/2026 (D-MEASURE). Rama `feat/m2-web-signup`. La revisión nativa queda para el orquestador.
  - **Los commits:**

    | Commit | Qué | Líneas |
    | --- | --- | --- |
    | `ea2156b` | `fix(web)`: el alias pasa a minúsculas al terminar la composición de un método de entrada (F1) | +39 −1 |
    | `401d482` | `feat(web)`: el envío de c4, los errores por su código y la primera sesión | +1.102 −57 |
    | `bf95475` | `test(e2e)`: la e2e del alta, c4 en la de accesibilidad, ADR-0011, ADR-0012 y la regla de la web | +278 −4 |
    | `2964d66` | `feat(web)`: c1 con el correo cuando la cuenta nueva no puede iniciar sesión (D-SIGNUPAFTER201) | +175 −31 |

    `401d482` pasa de las 400 de referencia porque es una sola unidad, el envío con su traducción de cada código; unas 800 de sus líneas son pruebas.

  - **El envío** (`features/sign-up/sign-up.ts`): la web comprueba antes las cuatro reglas del dominio, cada una en su campo y todas a la vez (`parseInvitationCode`, `parseEmail`, `checkPassword` con el alias y el correo escritos, y `parseAlias`), y solo entonces envía `POST /accounts` con el cliente generado y la zona del dispositivo. Cada respuesta se lee por su `code` con `apiErrorCode`: la tabla está en ADR-0011, «Cómo da de alta la web (T11.3)». `IDENTITY_EMAIL_EXISTS_INVITATION_SPENT` pinta los dos errores y lleva el foco al código; `SIGNUP_BUSY`, `alta.error.ocupado` encima de «Crear la cuenta», con lo escrito intacto. Un código nuevo, `SIGN_UP_REQUEST_REFUSED`, informa de las respuestas que ningún campo arregla (`REQUEST_BODY_INVALID`, `TIME_ZONE_INVALID` y `PASSWORD_TOO_LONG`). La clave `alta.error.ocupado` entra en el catálogo de la web byte a byte desde la bóveda (`00705dd`), y `Features/SignUp` gana la historia `Busy`.
  - **Tras el 201:** `signIn` de la sesión con lo escrito, `sendEmailVerification` de la sesión y c7 en el lugar de c4 en el historial. No pide `GET /me`: ADR-0012 corrige la nota de T11.2 que lo decía. La sesión y la identidad no cambian: ya tenían las dos funciones. `app.tsx` pasa a c4 el cliente, `reportError` y la retención de la ruta, como a c1.
  - **D-SIGNUPAFTER201** (tabla «Decisiones»): si falla el inicio de sesión, c4 abre c1 con el correo en el estado del historial, y c1 empieza con él y lo quita del historial, como c8; si falla el primer correo, c4 abre c7 igualmente. c4 nunca repite el alta.
  - **F1 arreglado** (`ea2156b`): Chromium envía el último cambio de una composición antes de `compositionend` y ninguno después, así que el campo escribe la minúscula al terminar la composición. La e2e lo demuestra con el protocolo de DevTools (`Input.imeSetComposition` e `Input.insertText`): antes del arreglo, el alias se quedaba en «MARTA». Sale de «Avisos abiertos».
  - **Rojo y verde:**
    - el envío: 13 pruebas rojas y el archivo del recorrido sin módulo; después, 88 de 88 y 111 de 111 con las de los códigos;
    - la app: la prueba del alta en la app, roja sin el cambio de `app.tsx` (1 fallo) y verde con él (54 de 54);
    - F1 en jsdom: 1 roja de 62, «lowercases the commit when the composition ends», y 62 de 62 después; la que dice que no avisa de nada más al terminar ya pasaba;
    - D-SIGNUPAFTER201 en c4: 6 rojas de 86 (las cinco del recorrido y la del contenedor) y 86 de 86 después;
    - D-SIGNUPAFTER201 en c1: 3 rojas de 47 y 47 de 47 después; la del campo vacío sin correo ya pasaba. Una prueba nueva comprueba que «¿Olvidaste tu contraseña?» sigue llevando a c8 el correo que trajo c4.
  - **Comprobaciones:**
    - antes de `2964d66`, sobre `bf95475`: `pnpm test:web`, 73 archivos y 1.398 pruebas en verde; `pnpm typecheck` y `pnpm lint`, sin errores; `pnpm test:e2e`, 153 en verde en 3,3 min, con Compose recompilado; `pnpm test:stories`, 895 en verde en 4,4 min, 4 más por `Busy`;
    - con `2964d66`: `pnpm test:web`, 73 archivos y 1.403 pruebas en verde; `pnpm typecheck` y `pnpm lint`, sin errores; `pnpm test:e2e`, la suite entera, 154 en verde en 3,1 min, con Compose recompilado: las 5 del alta, las 16 de c4 en la de accesibilidad, y las de c1, c7, c8 y c9. `pnpm test:stories` no se repite, porque ninguna historia cambió desde la ejecución anterior;
    - `npx prettier --check` sobre los archivos tocados, sin avisos, y _gitleaks_ en el pre-commit de cada commit, sin fugas;
    - `pnpm lint:css` no se ejecuta, porque no cambió ningún CSS.
  - **Para las tareas siguientes:**
    - **T11.4:** tras verificar, c7 y «Continuar» de c9 siguen llevando a la portada; T11.4 los lleva a 17a si `onboardingAnswer` es `null`. c1, tras iniciar sesión, también.
    - **T12:** el alias de c11 reutiliza `lowercase`, ya arreglado para los métodos de entrada.
    - **T14:** comprobar con Identity Platform que el primer correo sale tras el alta, con su plantilla, y que la política de contraseñas no rechaza a `signIn` una cuenta recién creada por el Admin SDK.
  - **Sin hacer, fuera de lo autorizado:** el espejo de Engram de este documento (`odd/m2-cuentas/tasks`), que actualiza el orquestador.

- 2026-12-07 · **La revisión nativa de T11.3, aprobada.** Ruta: en línea. Desde `220ce30` hasta `6a134b7`, 26 archivos y 1.679 líneas, con las lentes de riesgo, resiliencia y fiabilidad. La evaluación daba riesgo medio y el orquestador lo subió a alto por seguridad (punto 2: la contraseña y la sesión). El tramo entero desde `84c046e` tenía 2.603 líneas, por encima de lo que las lentes admiten. Linaje `review-c29a1ef3a8801aab`, aprobado y con el acuse hecho, sin bloqueos. T11.2 (`12cef6b`..`220ce30`) se queda sin revisión nativa: riesgo medio, `under_budget`. Quedan para seguimiento:
  - **R4-SIGNUP-RETRY-AMBIGUOUS, crítico pero inferido, sin bloquear:** si la red pierde la respuesta de un alta que sí se creó, c4 dice «sin conexión», y al pulsar otra vez la API responde que el código ya se usó o que el correo no está disponible, sin decir que la cuenta existe. Es un caso real, aunque raro; arreglarlo es una decisión del PO.
  - **R4, aviso:** el primer correo se pide antes de abrir c7 y no cambia el resultado; podría pedirse sin esperar.
  - **R3, aviso:** `signUp` del contenedor confía en que `createAccount` nunca rechaza; si lo hiciera, la ruta quedaría retenida.
  - **R3, sugerencias:** la contraseña demasiado larga en el navegador no se informa, al revés que su rechazo en la API; y falta la prueba de que c4 no navega a c1 si la persona ya se fue.

- 2026-12-07 · **D-SIGNUPLOSTRESPONSE hecha: c4 recupera el alta cuya respuesta se perdió** (R4-SIGNUP-RETRY-AMBIGUOUS de la revisión nativa de T11.3). Ruta: delegada, con el mismo redactor, en la misma rama. El mismo día de calendario (D-MEASURE). Un commit, `66577b1`, con +288 −6 líneas, de ellas unas 200 de pruebas. La revisión nativa queda para el orquestador.
  - **El cambio:** si un envío de c4 no tuvo respuesta de la API, c4 lo recuerda mientras sigue abierta, sin guardar nada de lo escrito. Si un envío posterior recibe `INVITATION_USED`, `ALIAS_UNAVAILABLE`, `IDENTITY_EMAIL_EXISTS` o `IDENTITY_EMAIL_EXISTS_INVITATION_SPENT`, que es lo que respondería tras un alta que sí se creó, c4 inicia sesión con lo escrito, sin repetir el alta. Si puede, sigue como tras un 201: el primer correo, salvo que el correo ya esté verificado, y c7. Si Identity Platform rechaza las credenciales o frena los intentos, queda el error del campo de siempre; si el inicio de sesión tampoco tiene respuesta, `comun.sin_conexion`. ADR-0011 explica el porqué de cada código, en «Cómo da de alta la web (T11.3)».
  - **Por qué esas cuatro negativas y no `INVITATION_SPENT`:** la API gasta el código antes de reservar el alias y de crear el usuario, así que el mismo código responde `INVITATION_USED`, otro código con el mismo alias, `ALIAS_UNAVAILABLE`, y otro alias con el mismo correo, `IDENTITY_EMAIL_EXISTS` o su variante del tercer intento. Un código usado responde `INVITATION_USED` antes que `INVITATION_SPENT`, así que ese solo lo causan otros correos con cuenta.
  - **El inicio de sesión sin respuesta, elección técnica de Claude:** `comun.sin_conexion`, porque es cierto y no dice nada que no se sepa: no se sabe si la cuenta es suya, y el siguiente envío lo vuelve a intentar. El freno da el error del campo, como sin la respuesta perdida, porque c4 no tiene texto para él.
  - **Rojo y verde:** con `pnpm --filter @cocotta/web exec vitest run test/features/sign-up`, 9 rojas de 102 (la que marca la respuesta perdida, las cuatro de la recuperación, la del correo ya verificado, la de la red, la del fallo que se informa y la del contenedor) y 102 de 102 después. Ocho pasaban desde el principio, porque fijan lo que c4 ya hacía: las tres negativas que no disparan nada, las dos de credenciales y freno, las dos sin respuesta perdida (en el recorrido y en el contenedor) y la del contenedor con la cuenta de otra persona.
  - **La e2e** (`e2e/tests/sign-up.spec.ts`): Playwright deja llegar el primer `POST /accounts` a la API con `route.fetch()`, que crea la cuenta (201), y corta su respuesta con `route.abort('connectionreset')`; el segundo envío recibe 410 `INVITATION_USED`, y c4 abre c7 con el correo de la cuenta.
  - **Comprobaciones:**
    - `pnpm test:web`: 73 archivos y 1.419 pruebas en verde;
    - `pnpm typecheck` y `pnpm lint`: sin errores;
    - `pnpm test:e2e`, la suite entera, con Compose recompilado: 155 en verde en 3,1 min, las 6 del alta;
    - `npx prettier --check` sobre los archivos tocados, sin avisos, y _gitleaks_ en el pre-commit, sin fugas;
    - `pnpm test:stories` y `pnpm lint:css` no se ejecutan, porque no cambió ninguna historia ni ningún CSS.
  - **Sin hacer, fuera de lo autorizado:** el espejo de Engram de este documento (`odd/m2-cuentas/tasks`), que actualiza el orquestador.

- 2026-12-07 · **La revisión nativa de D-SIGNUPLOSTRESPONSE, aprobada.** Ruta: en línea. Desde `6a134b7` hasta `20424c3`, 7 archivos y 315 líneas, con las lentes de riesgo, resiliencia y fiabilidad, subida a riesgo alto por seguridad (punto 2). Linaje `review-546e30489f296b3a`, aprobado y con el acuse hecho, sin bloqueos. Quedan para seguimiento:
  - **R4-001, aviso:** la marca de la respuesta perdida no se borra tras recuperar ni tras un error definitivo, así que otro envío posterior con uno de los cuatro rechazos también intenta iniciar sesión. Sin daño visible: si la cuenta no es de la persona, el inicio de sesión falla y sale el error del campo; pero gasta un intento del freno de Identity Platform. **Arreglado el mismo día, a petición del PO** («Arregla el R4-001 y sigue con T11.4»): la marca se olvida cuando Identity Platform rechaza las credenciales, y sigue con el freno, un SDK que no arrancó o la falta de respuesta (ADR-0011, «Cuándo se olvida»). Rojo: la prueba del contenedor (un tercer envío ya no inicia sesión) y la unitaria del resultado fallaron antes del cambio; la del freno pasaba desde el principio. Verde: `pnpm test:web`, 1.421 pruebas; `pnpm typecheck` y `pnpm lint`, sin errores. **Deshecho el mismo día, con el OK del PO** (revisión del tramo 13, progreso del 7/12/2026 más abajo): lo escrito ahora puede no ser lo del envío perdido. Si la persona crea la cuenta con una contraseña y se pierde la respuesta, prueba otra y la rechazan, y vuelve a la primera, la marca ya estaba olvidada y nunca iniciaba sesión; distinguirlo exigiría guardar la contraseña del envío perdido, que D-SIGNUPPASS prohíbe. El coste de deshacerlo: un intento más del freno de Identity Platform por cada negativa, y solo después de una respuesta perdida (ADR-0011, «Cuándo se olvida»).
  - **R1, aviso:** la recuperación depende solo de esa marca del navegador. Sin riesgo nuevo: inicia sesión con lo que la persona escribió, y la contraseña solo va al SDK (D-SIGNUPPASS).
  - **R4 y R3, sugerencias:** ninguna métrica dice cuántas veces se entra en la recuperación, y falta la prueba de `IDENTITY_SDK_START_FAILED` en ese camino.

- 2026-12-07 · **T11.4, en parte: 17a en `/onboarding`, y c7, c9 y c1 llevan a ella mientras falta la respuesta.** Ruta: delegada, con un redactor, en la misma rama. El mismo día de calendario (D-MEASURE). La revisión nativa queda para el orquestador.
  - **Los commits:**

    | Commit | Qué |
    | --- | --- |
    | `ff028c0` | `feat(web)`: 17a en `/onboarding`, su vista con sus historias, su contenedor y `PATCH /me` |
    | `9b92931` | `feat(web)`: c7, «Continuar» de c9 y c1 llevan a 17a mientras `onboardingAnswer` es `null` |
    | El de este progreso | `test(e2e)`: la e2e de 17a, la de volver a preguntar y s2, 17a en la de accesibilidad, ADR-0011, ADR-0012 y la regla de la web |

  - **17a** (`features/onboarding/`): una sola pantalla, con 17b como su estado con una opción elegida. La pregunta es el título `h1` y nombra el grupo de `OnboardingOptions`. Sin respuesta, «Continuar» está inactivo y enfocable, y al pulsarlo dice `onboarding.error` en el pie, encima del botón, que lo describe, sin avanzar. Con respuesta, guarda solo `onboardingAnswer` con `PATCH /me` y el cliente generado, y lleva a la portada en el lugar de 17a (D-ONBOARDINGNEXT). Sin red, `comun.sin_conexion`; con una respuesta de error, `comun.error_servidor`, sin informar; fuera del contrato, informado como `API_CONTRACT_MISMATCH`. No necesitó claves nuevas: las seis de `onboarding.*` y las dos de `comun.*` ya estaban en el catálogo de la web.
  - **Sin `FormPage`, elección técnica de Claude:** el título de la plantilla no tiene `id` para nombrar el grupo, y G2 § 4 dibuja un pie fijo que la plantilla no tiene. La columna toma sus medidas; el pie es `position: sticky` con el fondo de la página (s2, E03-3). El borde de `border.subtle` que el tablero pone encima del pie de s2 no está, porque CSS no sabe si el contenido pasa por debajo. ADR-0012 y la regla de la web lo recogen.
  - **Las entradas:** c1 y c7 leen `onboardingAnswer` del `GET /me` que ya pedían; c9 lo pide al pulsar «Continuar» con sesión, con el botón inactivo mientras tanto. Si c9 no puede leer la cuenta, va a la portada, como antes, porque la pregunta vuelve en el siguiente inicio de sesión (elección técnica de Claude, ADR-0011). En c1, 17a va antes que la vuelta (`next`), que se pierde: es lo que dicen la tarea, G2 § 15 y D-ONBOARDINGNEXT. c7 al abrirse con el correo ya verificado sigue llevando a la portada sin preguntar a la API.
  - **Rojo y verde:**
    - el guardado (`onboarding.test.ts`), la vista y el contenedor: los tres archivos sin módulo en rojo, y 10, 11 y 10 pruebas en verde después; una del contenedor necesitó esperar a la petición, que sale tras el token;
    - la ruta en la app: 3 rojas de 4 (17a con sesión, el guardado y la vuelta desde c1); la del correo sin verificar ya pasaba, por `UnverifiedEmailGate`;
    - c1: 6 rojas de 109 (las 4 del resultado con `onboarded` y las 2 del contenedor que van a 17a) y 109 de 109 después;
    - c7: 4 rojas de 51 y 51 de 51 después;
    - c9: 4 rojas de 19 (17a, el botón inactivo, el contrato y la persona que se fue) y 19 de 19 después; la de sin red ya pasaba, porque iba a la portada. La de la app para c9 hacia 17a se escribió después del código, sin rojo observado;
    - lo que ya llevaba a la portada sigue llevando allí con una respuesta: los datos de prueba de c1, c7 y c9 tienen ahora una respuesta, y sus pruebas de siempre lo comprueban.
  - **La e2e** (`e2e/tests/onboarding.spec.ts`, con cuentas nuevas y verificadas, `signUpVerified`): c1 lleva a 17a, «Continuar» sin respuesta da el error con el foco en el botón, 17b guarda `diario` (leído después con `GET /me`) y el siguiente inicio de sesión va a la portada; salir por «Cocotta» deja `null` y el siguiente inicio de sesión vuelve a 17a; y s2, a 320 px y al 200 %, con la página que se desplaza, deja el error y «Continuar» entre el borde de arriba y el de abajo de la ventana. Playwright no pulsa un control con `aria-disabled` (espera a que deje de estarlo), así que la e2e pulsa ese «Continuar» con Intro. La de c7 (`verify-email.spec.ts`), la de c9 y la del alta (`sign-up.spec.ts`) esperan ahora 17a. La de accesibilidad gana 17a, 17a con su error y 17b en los cuatro temas. **La cuenta del README:** Compose la deja sin respuesta (D-READMERESTORE), así que `readmeCredentials` (`e2e/support/readme-account.ts`) le da una con `PATCH /me` antes de devolver sus datos, para que las e2e que la usan para otras pantallas sigan llegando a la portada o a la vuelta.
  - **Comprobaciones:**
    - `pnpm test:web`: 76 archivos y 1.456 pruebas en verde con `ff028c0`, y 1.467 con `9b92931`;
    - `pnpm typecheck`, `pnpm lint` y `pnpm lint:css`: sin errores;
    - `pnpm test:stories`: 919 en verde en 3,4 min, 24 más por las seis historias de `Features/Onboarding`;
    - `pnpm test:e2e`, la suite entera, con Compose recompilado: 163 en verde y 7 rojas en 9,8 min. Seis eran de esta tarea (Playwright esperaba a que «Continuar» dejara de estar inactivo, y s2 medía también el ancho) y pasan tras el arreglo: 15 de 15 al repetir `onboarding.spec.ts` y los estados de 17a de `accessibility.spec.ts`. **Queda roja** `reset-password.spec.ts:27`, que espera la portada tras iniciar sesión con una cuenta nueva, sin respuesta: ahora llega a 17a, como debe. Su archivo está fuera de lo autorizado;
    - `npx prettier --check` sobre los archivos tocados, sin avisos, y _gitleaks_ en el pre-commit de cada commit, sin fugas;
    - el JavaScript: la entrada mide 422,66 kB (130,09 kB con gzip); el trozo de 17a, 4,04 kB (1,72 kB) y su CSS, 4,15 kB (1,01 kB). Sin cifra de antes para comparar.
  - **Para las tareas siguientes:**
    - **T11.4, cerrada por el orquestador el mismo día:** `e2e/tests/reset-password.spec.ts` espera ahora `/onboarding` y «¿Cómo sueles cocinar?» tras iniciar sesión con la contraseña nueva, porque la cuenta aún no ha respondido. `pnpm test:e2e`, la suite entera con Compose: 170 de 170 en verde en 3,7 min;
    - **T12:** Ajustes reutiliza las opciones de 17a con `OnboardingOptions` y `PATCH /me` (`saveOnboardingAnswer` de `features/onboarding/onboarding.ts` sirve tal cual);
    - **T14:** el visitante de la demo ve 17a al iniciar sesión con la cuenta del README mientras nadie la responde;
    - **M5:** 17c sustituye a la portada como destino de «Continuar» (`OnboardingContainer`).
  - **Sin hacer, fuera de lo autorizado:** la e2e de c8, arriba, y el espejo de Engram de este documento (`odd/m2-cuentas/tasks`), que actualiza el orquestador.

- 2026-12-07 · **Los hallazgos de la revisión del tramo 13, arreglados.** Ruta: delegada, con un redactor, en la misma rama. El PO aprobó el 7/12/2026 una corrección por hallazgo («Sí, me parece bien»), y el 4 queda en «Avisos abiertos». El mismo día de calendario (D-MEASURE).
  - **Los commits:**

    | Commit | Qué |
    | --- | --- |
    | `691ef06` | `fix(web)`: hallazgo 1, c4 con `Europe/Madrid` cuando el navegador no sabe su zona (D-TZFALLBACK) |
    | `259a3ef` | `fix(web)`: hallazgo 2, deshace el arreglo de R4-001 (`9487beb`) |
    | `9b632b6` | `fix(web)`: hallazgo 3, c7 lleva a 17a cuando el correo pasa a verificado por otro camino |
    | `09e64f9` | `test(e2e)`: hallazgo 5, `readmeCredentials` sin efectos y `answerReadmeOnboarding` aparte |
    | El de este progreso | `docs(odd)`: este progreso, D-TZFALLBACK, el hallazgo 4 y el siguiente paso |

  - **1, c4 fallaba sin zona:** `Intl` puede dar `Etc/Unknown`, con la que `timeZoneName` lanza un `RangeError` y c4 no se pintaba. Ahora una zona que falta, `Etc/Unknown` o una que `parseTimeZone` del dominio no acepta se enseña y se envía como `Europe/Madrid`, y una zona válida que `Intl` no sabe nombrar se nombra por su identificador (ADR-0011, D-TZFALLBACK).
  - **2, R4-001 deshecho:** la marca de la respuesta perdida ya no se olvida mientras c4 sigue abierta (ADR-0011, «Cuándo se olvida», y la entrada de R4-001, arriba). Una prueba del contenedor fija el caso de las dos contraseñas: el tercer envío, con la primera, inicia sesión y abre c7.
  - **3, c7 y 17a:** cuando la sesión pasa a verificada sin «Ya lo verifiqué», o c7 se abre con el correo ya verificado, c7 pide `GET /me` con `continuePath` de c9 (`features/email-action/verify-link.ts`), con sus dos botones inactivos, y lleva a 17a mientras `onboardingAnswer` es `null`, o a la portada. Si la API no puede decirlo, a la portada, como antes, y solo se informa la respuesta fuera del contrato. **Elección técnica de Claude:** el caso de abrir c7 ya verificado sigue la misma regla, en lugar de ir a la portada sin preguntar, porque no se distingue de una verificación que llega justo al abrir.
  - **5, la cuenta del README en las e2e:** `readmeCredentials()` solo lee el README. `answerReadmeOnboarding()` responde una vez por proceso de Playwright, y solo la llaman las e2e que inician sesión con esa cuenta y esperan la portada o la vuelta: Ajustes y c15 en la de accesibilidad, la de la CSP con sesión, las tres de `session.spec.ts` y la de `sign-in.spec.ts` que llega a la portada.
  - **Rojo y verde,** con `pnpm --filter @cocotta/web exec vitest run`:
    - 1: 6 rojas (las 5 de `device-zone.test.ts` y la del contenedor) y 111 de 111 en `test/features/sign-up` después; la de una zona normal pasaba desde el principio;
    - 2: la del contenedor de las dos contraseñas, roja, y 111 de 111 después; la del freno pasaba desde el principio y sigue;
    - 3: 6 rojas de 57 en `test/features/verify-email` y 57 de 57 después; tres pruebas de siempre esperan ahora la portada con `findByText`, porque se llega tras la petición;
    - 5: sin prueba unitaria; lo comprueba la suite e2e entera.
  - **Comprobaciones:**
    - `pnpm test:web`: 77 archivos y 1.480 pruebas en verde;
    - `pnpm typecheck` y `pnpm lint`: sin errores;
    - `pnpm test:e2e`, la suite entera, con Compose recompilado: 170 de 170 en verde en 3,9 min;
    - `npx prettier --check` sobre los archivos tocados, sin avisos, y _gitleaks_ en el pre-commit de cada commit, sin fugas;
    - `pnpm test:stories` y `pnpm lint:css` no se ejecutan, porque no cambió ninguna historia ni ningún CSS.
  - **Fuera de lo autorizado:** ADR-0012 dice todavía que c7 lleva a la portada cuando el correo llega verificado por otro camino y al abrirse ya verificado (la sección de c7 y la de T11.4); hay que alinearlo con el hallazgo 3. Y el espejo de Engram de este documento (`odd/m2-cuentas/tasks`), que actualiza el orquestador.

- **La prueba e2e del freno del tema, con el reloj de Playwright** (7/12/2026, fuera de los tramos, a petición del PO): volvió a fallar en la CI de #61, con 795,3 ms frente a un mínimo de 799. El freno espera bien sus 800 ms; lo que fallaba era la medida: la prueba apuntaba la hora de cada cambio cuando el `MutationObserver` avisaba, y en un _runner_ cargado el aviso del primero llega tarde, detrás del repintado de React. En lugar del margen de 50 ms que se había anotado, la página corre ahora sobre el reloj falso de Playwright (`page.clock`): parado mientras se pulsan las seis flechas, la prueba lo avanza a mano y comprueba que el segundo cambio no llega a los 799 ms y sí a los 800. Así comprueba el intervalo exacto y no depende de la máquina.
  - **Mutación:** con el freno acortado 1 ms (`interval() - 1` en `choice-applier.ts`), la prueba falla; se restauró.
  - **Comprobaciones:** la prueba, 5 veces seguidas con `--repeat-each=5`, en verde y en 0,46 s en lugar de 1,9 s; `pnpm test:e2e`, la suite entera con Compose recompilado, 170 de 170 en 3,8 min; ESLint y Prettier, sin avisos.
  - Sale de «Avisos abiertos».

- **El plan de T12** (7/12/2026, rama `feat/m2-web-settings`): un explorador de solo lectura mapeó lo que hay.
  - **Ya existe:** Ajustes en `/settings`, detrás de `RequireSession`, con solo «Cerrar sesión» (D-SETTINGSMIN); `GET /me`, `PATCH /me` (zona y respuesta del onboarding) y `PATCH /me/alias`, con el cliente generado; la columna `accounts.accessibility_preferences`; ACC-1 en el dispositivo con `theme.js`, `cocotta.acc1` y la hoja de la cabecera; y las piezas `saveOnboardingAnswer`, `deviceZone()`, `OnboardingOptions`, el tipo `alias` de `TextField` y `FormPage`.
  - **Falta:** ACC-1 en la API, que no lee ni escribe la columna; ACC-1 con la cuenta en la web y el evento `storage`, que nadie escucha; las secciones de Ajustes; c11 y su ruta; abrir la hoja de accesibilidad desde Ajustes; y las claves `ajustes.*`, `alias.cambiar.*` y `accesibilidad.nota.cuenta` en el catálogo de la web, que sí están en el de la bóveda.
  - **Decisiones del PO:** D-READMEALIASWEB y D-ACCSYNCFAIL. Y una elección técnica, D-ACCSYNCAPI.
  - **Los textos de D-ONBOARDINGAJUSTES:** la fila de la decisión los daba en borrador, y el catálogo de la bóveda, `ajustes.onboarding.ayuda` y `ajustes.onboarding.hecho`, por aprobados el 25/11/2026. El PO confirma el 7/12/2026 que están aprobados tal cual.

- **T12.1, ACC-1 en la API** (7/12/2026, escritor delegado con Opus, D-ACCSYNCAPI): `GET /me` devuelve `accessibility`, con las cuatro elecciones o `null` mientras la cuenta no tenga, y `PATCH /me` lo acepta entero y sustituye lo guardado: gana el último. Vive en `accounts.accessibility_preferences`, que guarda la forma v1 con `v: 1` y la comprueba con su CHECK; el adaptador pone `v` al escribir y lo quita al leer, así que nunca sale de la API. Un objeto parcial, un valor desconocido, un campo de más como `v` o `null` dan 400 `REQUEST_BODY_INVALID` y no escriben nada. El orden y el bloqueo de `UpdateMyAccount` no cambian, y el puerto gana un campo opcional. El contrato exporta `accessibilityChoicesSchema` para la web. ADR-0011 describe el campo.
  - **Rojo y verde:** 11 rojas en las pruebas unitarias y HTTP, porque faltaba el campo, y 532 de 532 después. La capa de integración se escribió después del código: se probó con una mutación, sin escribir la columna en el adaptador, que hace fallar 3 pruebas; se restauró.
  - **Comprobaciones:** `pnpm test:api`, 542 de 542, repetida por la sesión principal; `pnpm test:integration`, 220 de 220; `pnpm test:web`, 1.480 de 1.480; `pnpm typecheck`, `pnpm lint`, `pnpm openapi:check` y `pnpm client:check`, sin errores. `pnpm format:check` solo marca `.atl/.skill-registry.cache.json`, que Git excluye y no es de este cambio. Sin `pnpm test:e2e`: la e2e solo gana una línea en un dato de prueba.
  - Las fijaciones de `/me` de 8 pruebas de la web y de `e2e/tests/accessibility.spec.ts` ganan `accessibility: null`.

- **T12.2, ACC-1 con la cuenta en la web** (7/12/2026, escritor delegado con Opus, D-ACCSYNC, D-ACCSYNCFAIL; `c6a729a`): `features/accessibility-sync/` lleva las elecciones a la cuenta y las trae. `app.tsx` crea una sola sincronización y la pasa a la hoja (`onApplied`, después del freno de D-ACCFLASH), a c1 y a c4.
  - **Al iniciar sesión:** c1 usa el `GET /me` que ya pedía; c4, tras el 201 y en la recuperación de la respuesta perdida. Una cuenta sin elecciones adopta las del dispositivo; una con elecciones manda, salvo que el dispositivo tenga un cambio pendiente para esa misma cuenta, que va primero. La marca de otra cuenta se descarta.
  - **Con sesión:** cada cambio aplicado va entero con `PATCH /me`, de uno en uno, y un cambio hecho durante un envío sale después, así que uno viejo nunca llega el último. La marca se escribe antes de cada envío y se quita con un 2xx que cumple el contrato. Un fallo de red, un 5xx, un 401 o un 403 la dejan, en silencio y sin reintento automático; solo un cuerpo fuera del contrato se informa, con `API_CONTRACT_MISMATCH`.
  - **Reintentos:** con el siguiente cambio, con el evento `online`, al abrir la web con sesión (que nunca aplica lo de la cuenta) y, añadido por el escritor, cuando el correo de la sesión pasa a verificado, porque c4 entra sin verificar y `PATCH /me` responde 403 hasta entonces.
  - **La marca** vive en `cocotta.acc1.pending`, `{v: 1, account: uid}`, y la lee y escribe `theme.js`, porque nada más lee `localStorage`; `cocotta.acc1` no cambia. La sesión da el uid de la cuenta (`accountId()`).
  - **Entre pestañas:** `theme.js` escucha el evento `storage` de `cocotta.acc1`, lo normaliza con sus reglas, lo aplica y avisa con `subscribe()`; la hoja abierta lo enseña sin recargar, y la pestaña que lo recibe no lo vuelve a enviar.
  - **Rojo y verde:** cada regla en rojo antes, salvo la conexión de c4 en su contenedor y la e2e, escritas después del código. Dos mutaciones del módulo hacen fallar una prueba cada una: sin el envío de uno en uno, y sin descartar la marca de otra cuenta.
  - **Comprobaciones del escritor:** `pnpm test:web`, 1.529 de 1.529; `pnpm test:e2e`, 175 de 175 con las 5 nuevas de `accessibility-sync.spec.ts`; `pnpm typecheck` y `pnpm lint`, sin errores. La sesión principal repitió `pnpm test:web` siete veces: la primera, justo después de la e2e del escritor, fallaron 2 pruebas que no se pudieron identificar; las otras seis, 1.529 de 1.529 (ver «Avisos abiertos»).
  - **Verificación independiente** (elemento 4 de riesgo, concurrencia; Opus): todos los puntos pasan salvo un bloqueo, B1. Si la persona cerraba sesión mientras un envío viajaba, el cambio más nuevo que esperaba detrás perdía su marca al confirmarse el viejo, y el siguiente inicio de sesión aplicaba encima las elecciones más viejas de la cuenta. Arreglado en `38dfa9d`: la marca se queda mientras otro cambio de la misma cuenta espera. Las dos pruebas del verificador entran como regresión; la primera falla sin el arreglo. Después, `pnpm test:web`, 1.531 de 1.531, y `pnpm typecheck`, sin errores.
  - **Avisos del verificador, sin arreglar:** A1, dos pestañas de la misma cuenta que envían a la vez pueden hacer que llegue la vieja la última, o que el éxito de una quite la marca que dejó la otra; A2, en la recuperación de la respuesta perdida de c4, si las credenciales escritas eran de una cuenta que ya existía, las elecciones del dispositivo sustituyen las suyas; A3, el cliente no tiene plazo, así que un `PATCH` colgado deja los cambios siguientes en cola, con la marca, hasta que termina o se recarga; A4, el temporizador del freno de la hoja puede saltar después de un cierre de sesión hecho en otra pestaña en menos de 800 ms.
  - Las reglas de la web (`.claude/rules/web.md`) nombran la sincronización, la marca y el evento `storage`.
  - **Revisión nativa** de `c6a729a` y `38dfa9d`, desde `a178807`, con las lentes de riesgo, resiliencia y fiabilidad, tras el consentimiento del PO: aprobada, `review-b9089e8d0eae7010`. El tramo entero desde `505cfca`, con T12.1, no cabía en su presupuesto (`lens_context_budget_exceeded`); T12.1 quedó con su evaluación, riesgo medio y `under_budget`. Seis avisos:
    - R3-001, arreglado en el commit de este progreso: el comentario de la hoja decía que las elecciones de la cuenta al iniciar sesión se ven al momento con la hoja abierta; solo las de otra pestaña, y nadie inicia sesión con la hoja abierta, porque es modal;
    - R1-002, sin cambio: `PATCH /me` exige el correo verificado en la API (T7 y T12.1), y la web solo evita la petición inútil;
    - R4, el reenvío de todas las pestañas al volver la conexión, sin cambio: envían lo mismo, y es el aviso A1;
    - R4, los fallos de `PATCH /me` sin informar, sin cambio: es D-ACCSYNCFAIL, y la API informa sus propios 5xx;
    - R4, un cuerpo HTML de una pasarela informado como `API_CONTRACT_MISMATCH`, sin cambio: lo hace igual `saveOnboardingAnswer`, y queda como aviso;
    - R1-001, el uid en `cocotta.acc1.pending`, sin cambio: no es un secreto, y el SDK de Firebase ya guarda la sesión entera en el mismo navegador.

- **T12.3, las secciones de Ajustes** (7/12/2026, escritor delegado con Sonnet y arreglos de la sesión principal; `5ec937e`): Ajustes lee `GET /me` y enseña, antes de «Cuenta», en el orden de G2 § 15:
  - **el alias,** con «Cambiar el alias», un enlace a `/settings/alias` (c11, T12.4), también en la cuenta del README (D-READMEALIASWEB), o `ajustes.alias.proximo` con el día en que se podrá;
  - **¿Cómo sueles cocinar?,** con las opciones de 17a; elegir guarda al momento con `saveOnboardingAnswer`, con «Hecho:» y `ajustes.onboarding.hecho`, o con el error y la opción guardada de vuelta (D-ONBOARDINGAJUSTES);
  - **la zona horaria,** con su nombre de `Intl`, el cambio pendiente y «Usar la de este dispositivo» solo cuando la del dispositivo, en su forma canónica, es otra que aquella a la que va la cuenta: la pendiente si la hay, y si no la actual (D-TZPICK, c12). Enviarla manda `PATCH /me {timeZone}`, y la fecha del cambio se escribe a mediodía local, para que no cambie de día con la zona del navegador;
  - **Accesibilidad,** con su ayuda y «Abrir los ajustes de accesibilidad», que abre la única hoja de la cabecera con un abridor pequeño (`accessibility-sheet-opener.ts`) que `app.tsx` crea una vez: una hoja, un freno y una sincronización. Al cerrarla, el foco vuelve al botón que la pidió.
  - **Mientras carga o si falla `GET /me`,** G2 no lo dice: solo se ven el título y «Cuenta», con «Cerrar sesión», y el error de la petición (`comun.sin_conexion` o `comun.error_servidor`); un cuerpo fuera del contrato se informa con `API_CONTRACT_MISMATCH`, y un 401 lo atiende la sesión (c15). Sin botón de reintentar, porque no hay texto para él.
  - **La nota de la hoja con sesión,** añadida por la sesión principal: el escritor dejó `accesibilidad.nota.cuenta` en el catálogo sin usarla, porque la vista de la hoja estaba fuera de su superficie. Con sesión, la hoja dice ahora que las elecciones se guardan en la cuenta (D-ACCSYNC, G2 § 14), con una prueba roja antes, una historia y la e2e de Ajustes.
  - **Sin duplicados,** también de la sesión principal: las opciones de 17a viven en `onboarding.ts` (`ONBOARDING_OPTIONS`), y el nombre de una zona en `device-zone.ts` (`zoneName`), para 17a, c4 y Ajustes.
  - **El catálogo** gana 13 claves de la bóveda, byte a byte: las `ajustes.*` que faltaban y `accesibilidad.nota.cuenta`.
  - **La e2e de la cuenta del README:** un ayudante nuevo, `allowAliasChange`, adelanta 31 días `alias_changed_at` con `psql` en el contenedor, solo para alias `e2e_*` y `demo`, con el alias como variable de `psql` y nunca dentro del SQL. En `demo` deja esa fecha cambiada hasta que se recrea Compose; su alias no puede cambiar nunca, así que solo hace que Ajustes enseñe el enlace en lugar del día.
  - **Rojo y verde:** las pruebas del abridor y del contenedor de Ajustes, en rojo antes del código (2 y 27 de 32); la de `app.tsx` y la e2e, escritas después. Sin mutaciones.
  - **Comprobaciones:** `pnpm test:web`, 1.564 de 1.564, `pnpm typecheck` y `pnpm lint`, sin errores, tras los arreglos; `pnpm test:stories`, 983 con axe en los cuatro temas; `pnpm test:e2e`, 184 de 184, con las 9 nuevas de `settings.spec.ts`; `pnpm lint:css`, sin avisos. Una primera pasada tras los arreglos falló por dos errores de la sesión principal, ya corregidos: la historia nueva de la hoja pasaba `withAccount` a un envoltorio que no lo tenía, y la prueba de Ajustes simulaba `device-zone` sin `zoneName`.
  - **Pendiente:** `e2e/tests/accessibility.spec.ts` no recorre Ajustes; axe ya pasa por sus historias en los cuatro temas.
  - **Revisión nativa** de `5ec937e`, desde `a60ba77`, con las lentes de resiliencia, fiabilidad y legibilidad, tras el consentimiento del PO (la evaluación dio riesgo alto por el ayudante de `psql` de la e2e): una corrección y aprobada, `review-40bc4ce592afe039`.
    - **Corregido,** R4-settings-lost-update-race, crítico: guardar la zona sustituía toda la cuenta de Ajustes por la respuesta de su `PATCH /me`, que trae la cuenta como estaba al salir, así que una respuesta de 17a guardada mientras tanto volvía atrás en pantalla, sin error. Arreglado en `aa7149b`: la zona solo pone sus dos campos sobre el último estado, como ya hacía la respuesta. Su prueba de regresión falla sin el arreglo; las de Ajustes, 33 de 33. La validación dirigida lo aprobó.
    - **Sin corregir, como tareas para T12.4 o el cierre** (una corrección por hallazgo, CLAUDE.md): R2-001, el parámetro `opener` de `onOpenAccessibility` lleva el botón, no el abridor; R2-002, el margen del estado de la zona sale de un ternario doble sin comentario; R2-003, el ayudante `api` de las pruebas de Ajustes está repetido en dos bloques; R3, sin prueba para un cuerpo de `/me` que no es JSON, para el foco que vuelve al valor de la zona tras guardarla y para la rama de `canonicalZone` con una zona que `Intl` no conoce; y R3-alias-link-no-route, el enlace a `/settings/alias` sin ruta todavía, que cierra T12.4.

- **T12.4, c11 para cambiar el alias** (7/12/2026, escritor delegado con Sonnet y arreglos de la sesión principal; `e262afb`): c11 vive en `/settings/alias`, detrás de `RequireSession`, sin «Volver» en la cabecera, porque tiene «Cancelar» (G2 § 15).
  - **La pantalla:** el aviso con el alias actual, el campo en minúsculas (D-ALIASLOWER), «Guardar el alias» y «Cancelar». Comprueba las reglas del dominio antes de enviar con los errores de campo de c4, que ahora se comparten desde `sign-up.ts` (`ALIAS_ERRORS` y `ALIAS_REFUSALS`), y envía `PATCH /me/alias` de uno en uno.
  - **Cada negativa con su texto:** los `alias.error.*`, `ALIAS_UNAVAILABLE`, `ALIAS_CHANGE_TOO_SOON` con `alias.cambiar.espera` y el día que da `GET /me`, porque el 409 no lo trae, y en la cuenta del README `ACCOUNT_PROTECTED` con `alias.cambiar.protegido` (D-READMEALIASWEB). Una sesión revocada la atiende la sesión, con c15 (D-FRESHSESSION). `REQUEST_BODY_INVALID` se informa con `API_CONTRACT_MISMATCH`.
  - **Al guardar,** c11 se sustituye en el historial y lleva el alias nuevo a c10 en el estado del historial, nunca en la dirección; c10 lo lee una vez, dice «Hecho: ahora tu alias es @…» bajo el alias y suelta el estado. La sesión principal hizo que el «Hecho:» llegue un render después de la cuenta, para que su región viva ya esté en la página y se anuncie. «Cancelar» vuelve sin enviar nada.
  - **Donde G2 calla:** mientras carga o si falla `GET /me`, c11 solo enseña el título, el error y «Cancelar», porque el aviso necesita el alias actual; el campo empieza vacío, como en c4; el mismo alias que ya tiene se envía y vuelve con «Hecho:».
  - **Los avisos de la revisión de T12.3 resueltos aquí:** R2-001 (el parámetro pasa a `button`), R2-003 (un solo ayudante `api`) y las tres pruebas de R3; R3-alias-link-no-route queda cerrado con la ruta.
  - **Rojo y verde:** el «Hecho:» de c10, en rojo antes; una mutación de `changeAlias` sin `parseAlias` hace fallar 6 pruebas. El resto de las pruebas de c11, las de `app.tsx` y la e2e se escribieron antes del código, pero sin una pasada en rojo aparte.
  - **Una prueba inestable, arreglada:** dos casos de «las reglas del alias, comprobadas antes de enviar» fallaron en dos de tres pasadas de la suite entera y nunca con su archivo solo. El campo toma el foco en un efecto, después de que el mensaje ya está en la página, y la prueba comprobaba el foco sin esperar; ahora lo espera con `waitFor`, como la otra prueba de foco del mismo archivo. Después, tres pasadas seguidas de la suite, 1.616 de 1.616.
  - **Comprobaciones:** `pnpm test:web`, 1.616 de 1.616; `pnpm typecheck`, `pnpm lint` y `pnpm lint:css`, sin errores; `pnpm test:stories`, 1.027 con axe en los cuatro temas; `pnpm test:e2e`, 191 de 191, con las 7 nuevas de `change-alias.spec.ts`.
  - **Evaluación nativa** desde `db87ce9`: riesgo medio, `under_budget`, sin revisión.
  - **Pendiente:** `e2e/tests/accessibility.spec.ts` tampoco recorre c11; axe pasa por sus historias.

- **Las revisiones antes del PR del tramo 14** (8/12/2026, CLAUDE.md, «Qué revisión usar»):
  - **`security-review` de la rama** desde `0de857d`: sin hallazgos. Comprobó que `PATCH /me` solo escribe la cuenta del _guard_, que `accessibility` llega validado y como parámetro, que la marca de pendiente y el evento `storage` no llegan a ningún sumidero, que a Sentry solo va el código, que el uid no se registra y que c11 y Ajustes pintan el alias con React.
  - **`code-review` en nivel medio de T12.1** (`505cfca..f4ae40e`): tres hallazgos. Uno importante, la cuenta del README compartía ACC-1 entre visitas: el PO lo acepta como riesgo (D-READMEACC). Dos menores, sin cambio y como avisos: si la web nueva se despliega antes que la API, el inicio de sesión falla con `API_CONTRACT_MISMATCH` mientras tanto, porque `accessibility` es obligatorio en `meResponseSchema` (para T14, con el orden del despliegue); y los cuatro valores de ACC-1 están escritos en el contrato, el puerto y el tipo de la base de datos, que podrían separarse.
  - **`code-review` en nivel medio de T12.4** (`db87ce9..e262afb`): un hallazgo importante. Al guardar o cancelar en c11 quedaban dos entradas de Ajustes seguidas en el historial, y «Atrás» volvía a Ajustes. Arreglado: si c11 se abrió desde el enlace de Ajustes, «Cancelar» y guardar vuelven con history.back() a la entrada de Ajustes, y el alias guardado pasa a c10 en memoria, dentro de la página, nunca en la dirección ni en el almacenamiento; abierto de otra forma, sustituye su entrada como antes. Las pruebas de c11, con la vuelta rota a propósito, fallan 2 de 40; la e2e gana dos pruebas que vuelven atrás. Comprobaciones: pnpm test:web, 1.617 de 1.617; pnpm test:e2e, 193 de 193; pnpm typecheck y pnpm lint, sin errores.

- **El plan de T13** (8/12/2026, rama `feat/m2-delete-account`): un explorador de solo lectura mapeó lo que hay.
  - **Ya existe:** `@RequireFreshSession` con `checkRevoked`; `signedInAt` en la cuenta de la sesión, leído de `auth_time`, sin ningún uso; `ACCOUNT_PROTECTED` con su 403; la columna `deletion_protected` y el disparador que impide borrar esa fila; las claves de `alias_keys`, que ni se cambian ni se borran, y la clave ajena de `accounts` con `ON DELETE RESTRICT`; `deleteUser` en el puerto de Identity Platform y en su adaptador; la molécula `Dialog`; y las 11 claves de G2 de borrar la cuenta, todas aprobadas el 25/11/2026.
  - **Falta:** `DELETE /me` entero, con su entrada en la matriz; el inicio de sesión reciente; el puerto de las fotos; en la web, volver a pedir la contraseña (no hay `reauthenticateWithCredential` en la identidad ni en la sesión), c13, c14 y sus rutas, y las claves `cuenta.borrar.*` y `cuenta.borrada` en el catálogo.
  - **Decisiones:** del PO, D-DELETERECENT; elecciones de Claude, D-DELETESCREENS y D-DELETEAPI.

- **T13.1, `DELETE /me` en la API** (8/12/2026, escritor delegado con Opus; `1ab6ea1`, `fb6c077`, `dd00877` y `1b6cd88`):
  - **El acceso:** un nivel nuevo, `recent-sign-in`, con `@RequireRecentSignIn()`: todo lo de `fresh-session`, con `checkRevoked`, y un inicio de sesión de hace 5 minutos como mucho, con el límite incluido (D-DELETERECENT). Uno más viejo responde 403 `SIGN_IN_NOT_RECENT` (D-DELETEAPI). El orden del _guard_: el token, la fila, el correo verificado y, al final, lo reciente. Uno posterior al reloj de la API cuenta solo hasta 5 minutos después.
  - **El borrado,** `DeleteMyAccount`, en una transacción: bloquea la fila; sin fila, 401 `ACCOUNT_NOT_FOUND`; la cuenta del README, 403 `ACCOUNT_PROTECTED` sin tocar nada ni llamar a Identity Platform; las fotos, con un puerto nuevo, `AccountPhotos`, que no hace nada hasta M3; la fila; `deleteUser` antes de confirmar, y si falla, todo vuelve atrás con su error. Un usuario que ya no existe cuenta como hecho. Si la confirmación falla con el usuario ya borrado, 500 `ACCOUNT_DELETION_NOT_COMMITTED`, que llega a Sentry con su código y nada más. La clave del alias se queda, retirada. Como mucho dos borrados a la vez por instancia; un tercero, 503 `ACCOUNT_DELETION_BUSY`. Éxito, 204.
  - **Rojo y verde:** 13 pruebas en rojo y 3 archivos que no cargaban antes del código; nueve mutaciones del escritor, cada una con su prueba que falla; las pruebas nuevas de la revisión, en rojo antes de su arreglo.
  - **Verificación independiente** (elementos 1 y 2 de riesgo; Opus): PASS, sin bloqueos. Sus dos sondeos quedan como pruebas de regresión en `fb6c077`: un fallo al confirmar responde un 500 sin nada de la cuenta, y `DELETE /me` solo borra la cuenta de la sesión. Corrigió también dos líneas desfasadas de las reglas de la API y de ADR-0011.
  - **Revisión nativa** de `1ab6ea1` y `fb6c077`, desde `dcea2b7`, con las lentes de riesgo, resiliencia y fiabilidad, tras el consentimiento del PO: una corrección y aprobada, `review-37374d35aff3e0a3`.
    - **Corregido en `dd00877`:** R4-001, crítico, sin tope de borrados a la vez, cuando cada uno tiene una conexión y el bloqueo de su fila mientras Identity Platform responde; R3-1, crítico, el escritor había cambiado la redacción del 503 que el _guard_ publica en todas las rutas: vuelve a la de antes, y al juntarla con el 503 de `DELETE /me` ya no pone «Identity Platform» en minúscula.
    - **Corregido en `1b6cd88`:** R1-001, un inicio de sesión posterior al reloj de la API contaba siempre como reciente; y R3-3, la prueba del fallo al confirmar ahora comprueba que la fila se queda.
    - **Sin cambio:** R1-002, `AccountsModule` exporta `CLOCK` para el _guard_; R3-2 repetía R4-001.
  - **Comprobaciones:** `pnpm test:api`, 583 de 583; `pnpm test:integration`, 228 de 228, con Docker; `pnpm test:web`, 1.619 de 1.619; `pnpm typecheck`, `pnpm lint`, `pnpm openapi:check` y `pnpm client:check`, sin errores.

- **T13.2, la web vuelve a pedir la contraseña y borra** (9/12/2026, escritor delegado con Opus; `cb116ee` y `f249924`), sin pantallas:
  - **La identidad y la sesión** ganan `reauthenticate(password)`, con `EmailAuthProvider` y `reauthenticateWithCredential` cargados por su nombre y comprobados en `@firebase/auth` 1.13.11. El correo es el del usuario del SDK, nunca lo escrito. Sus fallos se leen como los del inicio de sesión; uno desconocido se informa con `IDENTITY_REAUTHENTICATION_FAILED`.
  - **`deleteAccount`** vuelve a pedir la contraseña, envía `DELETE /me` con el token nuevo, que el SDK guarda en el mismo usuario (`_updateTokensIfNecessary`), cierra sesión en el dispositivo y abre c1 con «Info: hemos borrado tu cuenta.» (`ACCOUNT_DELETED_STATE`, en el estado del historial). Una contraseña mal escrita es un error de campo y no envía nada; la cuenta del README da `cuenta.borrar.error.demo` y sigue con sesión; el bloqueo por intentos, la falta de conexión y lo demás dan los textos del inicio de sesión. Un 403 `SIGN_IN_NOT_RECENT` justo después de comprobar la contraseña se informa con `ACCOUNT_DELETION_SIGN_IN_NOT_RECENT`. `useDeleteAccount` borra de uno en uno. La contraseña nunca va al estado, al historial, a un error ni a Sentry.
  - **Rojo y verde:** 34 pruebas en rojo y 2 archivos que no cargaban antes del código; 371 de 371 después.
  - **Verificación independiente** (elemento 2 de riesgo; Opus): PASS, sin bloqueos. Comprobó que la contraseña no se filtra, que `DELETE /me` lleva el token nuevo, el orden, que un cambio de sesión a mitad no envía nada, cada respuesta y el catálogo. Dos sondeos quedan como pruebas en `f249924`.
  - **Revisión nativa** de `1b6cd88`, `cb116ee` y `f249924`, desde `dd00877`, con las lentes de riesgo, resiliencia y fiabilidad, tras el consentimiento del PO: aprobada sin corrección, `review-c19a59777508aa92`. Avisos sin cambio: R4-001, cualquier excepción de la petición se lee como falta de conexión, como en las demás pantallas; R3, que el token nuevo no se prueba contra el SDK real, lo cubre la e2e de T13.3 contra el emulador; R3, informar el 403 de inicio no reciente sin distinguir un desfase de reloj.
  - **Comprobaciones:** `pnpm test:web`, 1.679 de 1.679, y 32 de 32 en `test/features/delete-account` con los sondeos; `pnpm test:e2e`, 193 de 193; `pnpm typecheck` y `pnpm lint`, sin errores. El trozo de `firebase/auth` pasa de 71,60 a 71,70 kB (ADR-0011).
  - ADR-0011 y las reglas de la web lo describen; la línea de T13.1 que decía que la web vuelve a pedir la contraseña con el 403 de inicio no reciente se corrigió.

- **T13.3, c13 y c14** (9/12/2026, escritor delegado con Opus; `743063b`, `97ed6fc` y `386cdb7`):
  - **Ajustes** cierra «Cuenta» con el enlace «Borrar la cuenta». **c13**, en `/settings/delete-account`, enseña los efectos de `cuenta.borrar.efectos` con el alias de `GET /me`, el aviso, «Volver» y «Continuar». **c14**, en `/settings/delete-account/confirm`, pide la contraseña (`current-password`), con «Cancelar» y «Borrar la cuenta», y cada resultado de `useDeleteAccount` (D-DELETESCREENS). Abierta por su dirección, c14 lleva a c13, para que nadie llegue a la contraseña sin ver los efectos.
  - **El historial:** qué pantalla abrió cuál viaja en el estado de cada entrada, no en memoria como en c11, porque «Atrás» de c14 vuelve a c13, que tiene que seguir sabiendo dónde está Ajustes. Desde el enlace de Ajustes nunca quedan dos entradas de Ajustes seguidas; con la dirección escrita a mano sí puede pasar, un límite que ADR-0012 nombra.
  - **Donde G2 calla:** mientras carga o si falla `GET /me`, c13 solo enseña el título, el error y «Volver»; los botones van neutros primero; la sangría de la lista de efectos, 18 px en la lámina, usa `space.stack-lg` (16 px), porque no hay token de 18.
  - **La e2e contra el emulador** borra una cuenta: comprueba el token nuevo tras volver a pedir la contraseña (otro `auth_time`, la prueba que pidió la revisión de T13.2), la fila borrada, el usuario que ya no puede iniciar sesión y la clave del alias que se queda; la contraseña mal escrita no borra nada; la cuenta del README se niega y se queda; y el historial con «Volver», «Cancelar» y «Atrás».
  - **Revisión nativa** de `743063b`, desde `29046e5`, con las lentes de riesgo, fiabilidad y legibilidad, tras el consentimiento del PO: una corrección y aprobada, `review-be04e46c1c6f1a0e`.
    - **Corregido en `97ed6fc`:** R3-duplicate-settings-history, crítico. ADR-0012 prometía que «en ningún caso» quedaban dos entradas de Ajustes seguidas, y con la dirección escrita a mano, desde Ajustes, sí quedan. Una página no puede saber qué entrada tiene detrás, así que la garantía se acota al enlace de Ajustes y el límite queda escrito; la e2e comprueba que c13 y c14 no añaden entradas propias.
    - **Corregido en `386cdb7`,** aunque la revisión no lo pedía: R3-cancel-not-disabled-while-deleting. «Cancelar» seguía activo mientras se borraba, y pulsarlo sacaba de la pantalla sin parar el borrado. Ahora está inactivo, como «Borrar la cuenta». Su prueba falla sin el arreglo.
    - **Sin cambio:** R1-001, que c14 solo se abra desde c13 es una ayuda de la interfaz y no una barrera: la barrera es la API; R2, el clic del enlace recogido antes que el _router_, los efectos separados con `|` en un solo texto del catálogo, el nombre `cocotta` de la marca del historial y el tipo `SaveFailureId` usado también al leer; y la clave de React de cada efecto, que es su texto.
  - **Rojo y verde:** 9 pruebas en rojo y los archivos de c13 y c14 sin cargar antes del código; 229 de 229 en las carpetas tocadas después.
  - **Comprobaciones del escritor:** `pnpm test:web`, 1.733 de 1.733; `pnpm test:stories`, 1.071, con las 11 historias nuevas en los cuatro temas; `pnpm test:e2e`, 209 de 209; `pnpm typecheck`, `pnpm lint` y `pnpm lint:css`, sin errores. La e2e de borrar la cuenta, 8 de 8 después de la corrección.

- **Antes del PR del tramo 15** (14/12/2026): el `security-review` de la rama desde `1e91793` no tiene hallazgos. Comprobó que una cuenta no puede borrar otra, que la del README no se borra, que el inicio reciente no se salta (`auth_time` firmado por Google, y uno ausente se rechaza), que ninguna ruta pierde `checkRevoked` ni el correo verificado, que la contraseña no se filtra y que no hay XSS. No hace falta `code-review`: las tres unidades pasaron su revisión nativa, y el arreglo de «Cancelar» (`386cdb7`) se evaluó como riesgo medio, `under_budget`. **La tanda completa:** `pnpm test:web`, 1.734 de 1.734; `pnpm test:api`, 583 de 583; `pnpm test:integration`, 228 de 228; `pnpm test:stories`, 1.071; `pnpm test:e2e`, 209 de 209; `pnpm typecheck`, `pnpm lint`, `pnpm lint:css` y `pnpm openapi:check`, sin errores.

- 2026-12-15 · **T14.1 y T14.2, el despliegue preparado** (tramo 16), en commits sin publicar:
  - **T14.1:** `e172edf` (los correos, en español), `4cbacdf` (la CI y sus comprobaciones), `5b38be6` y `3094d04` (las correcciones) y `2a137f6` (un comentario en su sitio). **Rojo y verde:** `check-deploy-config`, 8 en rojo; el cargador de la identidad, 1; `check-deployment`, 73, y después 12 y 2 con las correcciones.
  - **T14.2:** `5e94c18` (la guía, el archivo de la configuración y los ADR), `0fe5888` (las cuentas de demo sin clave) y `a0add14` (dos nombres). Los bloques de la guía pasan `bash -n`, y los que no salen de la máquina se ejecutaron contra un servidor falso. Los de `gcloud`, `gh` y Neon no se han ejecutado.
  - **Verificación independiente** (Opus, por los puntos 2 y 5 de alto riesgo): aprobada, sin bloqueos. De sus notas se corrigió:
    - una sola respuesta de la revisión anterior, que no tiene `/me`, hacía fallar el primer despliegue de M2. Ahora se insiste hasta la respuesta correcta;
    - las cuentas de demo, con las credenciales normales de `gcloud`, habrían fallado con toda probabilidad. El PO suplanta a `cocotta-accounts`, sin ninguna clave;
    - tras cambiar la contraseña de Neon, la guía dependía de repetir una ejecución de GitHub, que solo se puede durante 30 días. Ahora crea una revisión nueva con `gcloud`.
  - **Revisión nativa, en dos partes,** porque el conjunto pasa del presupuesto de contexto, cada una con el consentimiento del PO:

    | Parte | Hasta | Riesgo y lentes | Resultado |
    | --- | --- | --- | --- |
    | El código | `2a137f6` | Alto; riesgo y fiabilidad | Aprobada, `review-04e0470db0460c3e`, tras `3094d04`: un 401 o un 403 de `/health` vuelve a fallar al momento (R3-001) |
    | La guía | `0fe5888` | Medio; riesgo y legibilidad | Aprobada sin correcciones, `review-f91ac045f22f943f`. Las dos notas de legibilidad se corrigieron en `a0add14` |

  - **`security-review`** de la rama desde `6361823`: ningún hallazgo. No hace falta `code-review`: el código pasó su revisión nativa.
  - **Comprobaciones:** `pnpm test`, 3.120 de 3.120; `pnpm test:e2e`, 209 de 209, antes de `3094d04`, que solo toca la comprobación del despliegue; `pnpm typecheck` y `pnpm lint`, sin errores.
  - **Tamaño:** unas 1.670 líneas añadidas, por encima de las 400 del presupuesto: la guía y las pruebas son la mayor parte, y la CI no sirve sin la guía.
  - **Sin comprobar hasta T14.3:** todo lo que habla con Google, Neon o Cloudflare. Los avisos de T14 siguen abiertos hasta entonces. Ninguna prueba automática mira que las migraciones usen el secreto directo.

- 2026-12-16 · **T14.3, los pasos M2-1 a M2-8 de la guía, hechos por el PO** en el proyecto real:
  - **Como dice la guía:** Identity Platform activado; la configuración, leída de vuelta con sus 14 valores; los dos roles propios; `cocotta-accounts`, sin clave; y el segundo secreto, con la conexión agrupada. M2-7, el tope de peticiones, se salta.
  - **Las comprobaciones de M2-8:** el alta directa responde `ADMIN_ONLY_OPERATION`; la clave funciona desde la página de Google (`INVALID_OOB_CODE`) y no desde otra web (403).
  - **M2-3 falló:** Google no deja cambiar la dirección de los enlaces. Otras personas cuentan lo mismo, también desde la consola de Firebase y sin respuesta oficial. El PO decide D-EMAILPAGE.
  - **El cambio en la web** (rama `feat/m2-email-return`, tramo 17): cada correo dice adónde vuelve la página de Google, y la sesión pide un token nuevo si el guardado se ha quedado atrás, porque la API respondería 403 hasta una hora. **Rojo y verde:** 17 pruebas en rojo; después, `pnpm test:web`, 1.758 de 1.758, y 200 de 200 en las dos carpetas tras las correcciones; `pnpm test:e2e`, 210 de 210, con la vuelta nueva.
  - **Verificación independiente** (Opus, puntos 2 y 4 de alto riesgo): aprobada, sin bloqueos. Se corrigieron sus notas: la guía no envía una lista vacía de dominios, una prueba más estricta, dos pruebas nuevas y dos afirmaciones de ADR-0011.
  - **Revisión nativa** de `28ab180` a `9633008`, con las lentes de riesgo, resiliencia y fiabilidad, tras el consentimiento del PO: aprobada sin correcciones, `review-58e2e2ac0b6b8cb9`. **Sin cambio:** la contraseña restablecida sin la regla de las palabras del contexto, que el PO acepta con D-EMAILPAGE; la espera de hasta 90 s con Google callado, aceptada en ADR-0011; y los dos avisos del token, en «Avisos abiertos».
  - **`security-review`:** ningún hallazgo. **Comprobaciones del cierre:** `pnpm test`, 3.145 de 3.145; `pnpm typecheck` y `pnpm lint`, sin errores; y `pnpm build:web` compila con una clave de ejemplo y sin el emulador.

- 2026-12-16 · **T14.3 hecha: M2 está en la demo pública.** El PO fusionó el PR #75 en `main` (`c62eb5c`) y recorrió los pasos del M2-9 al M2-12.
  - **La CI de `main`** pasó al tercer intento. Los dos primeros fallaron en `End-to-end` al descargar Postgres y MinIO de Docker Hub, antes de empezar las pruebas, y no se desplegó nada hasta el tercero (ADR-0007).
  - **El despliegue:** la base de datos migrada; la API con el secreto agrupado, su proyecto y sin el emulador; `/me` sin token, 401 `AUTHORIZATION_MISSING`; la web con las tres cabeceras y su CSP; y los cuatro umbrales de Lighthouse, cumplidos.
  - **Las cuentas de demo,** antes que ninguna invitación: las tres, creadas suplantando a `cocotta-accounts`.
  - **Las comprobaciones a mano,** con una invitación y un correo de verdad:

    | Qué | Resultado |
    | --- | --- |
    | Iniciar sesión con la cuenta del README y abrir Ajustes | Bien, sin mensajes de la CSP |
    | El alta, con 14 caracteres y después con 15 o más | Rechazada y aceptada |
    | El correo de verificación, la página de Google y la vuelta | En español; lleva a 17a y a la portada |
    | El enlace del primer correo, ya verificada la cuenta | «Ha caducado o ya se ha usado» |
    | Restablecer la contraseña | Rechaza 14 caracteres; la nueva sirve |
    | El alta directa, sin la API | `ADMIN_ONLY_OPERATION` |
    | Borrar la cuenta | Borrada en Identity Platform y en Neon |

  - **La aplicación de Snyk** falló en el PR #75 por dos avisos nuevos en `main`, sin versión corregida, que llegan con Firebase. No es el fallo de cupo de D-SNYKAPP. El PO fusionó sabiéndolo, y están en «Avisos abiertos».
  - **Salen de «Avisos abiertos»,** resueltos por T14: el orden del despliegue, `DATABASE_URL` y `FIREBASE_PROJECT_ID` en el servicio, las cuentas de demo antes que las invitaciones, las variables de Firebase al compilar, el procedimiento de los usuarios huérfanos y la CSP en la demo.

- 2026-12-17 · **`security-review` de todo M2,** de `v0.2.0` a `4baa050`, con un revisor aparte (Opus) y solo leyendo el código: **ningún hallazgo.** Miró lo que los de cada tramo no podían ver, las uniones entre ellos:
  - **Qué recorrió:** los permisos de cada ruta, el alta y la enumeración de cuentas, `/me` y la cuenta del README, el borrado, la sesión de la web, CORS y el arranque, el despliegue y los datos.
  - **Qué no pudo comprobar:** lo que solo se ve en los servicios reales, para lo que se apoya en las comprobaciones del PO del 16/12/2026. No buscó secretos en el historial de Git, ni revisó las dependencias, la e2e y Storybook. Leyó solo en parte los ADR y las pruebas.
  - **Deja dos dudas,** que pasan a «Avisos abiertos»: los correos que se pueden probar con la cuenta del README y los tres correos por código.

- 2026-12-17 · **La prueba de los correos con la cuenta del README,** que dejó el `security-review`. El PO ejecutó en el proyecto real cuatro peticiones con la sesión de esa cuenta, con `pruebas.uno@example.com`, que tiene cuenta, y `nadie@example.com`, que no:

  | Petición | Respuesta |
  | --- | --- |
  | Pedir el cambio a un correo con cuenta (`sendOobCode`, `VERIFY_AND_CHANGE_EMAIL`) | `Hecho`, con `email` y `kind` |
  | Lo mismo, a un correo sin cuenta | Igual que la anterior |
  | Cambiarlo sin verificar (`accounts:update`), a un correo con cuenta | `OPERATION_NOT_ALLOWED` |
  | Vincularlo con contraseña (`accounts:signUp` con `idToken`), a un correo con cuenta | **`EMAIL_EXISTS`** |

  El cambio de correo no dice nada, como promete la protección. **El alta para vincular sí lo dice,** así que la duda pasa a ser un aviso confirmado, en «Avisos abiertos». El PO lo deja para el final del desarrollo (D-EMAILENUM). La última petición no se probó con un correo sin cuenta, porque podría cambiar el correo de la cuenta del README. No cambió nada: las dos que podían hacerlo dieron error.

- 2026-12-17 · **Las horas del PO en M2** (D-MEASURE), para la nota del hito: 3 h cada día salvo los viernes y los sábados. Del 25/11 al 17/12/2026 son 23 días de calendario y 17 de trabajo, unas **51 h**, a unas 15 h por semana. El Plan del TFM preveía 2,5-3,5 semanas de 17,5 h, entre 44 y 61 h, así que M2 entra en lo previsto. Cada día más hasta la versión suma 3 h.

- 2026-12-17 · **Las puntuaciones de Lighthouse del despliegue de M2,** leídas del archivo `lighthouse-report` de la ejecución de `main` del 16/12/2026 (49891644087, tercer intento), con permiso del PO. Lighthouse 12.6.1, en móvil, contra `https://cocotta.pages.dev/`, tres pasadas:

  | Categoría        | Umbral | M1, mediana | M2, pasadas    | M2, mediana |
  | ---------------- | ------ | ----------- | -------------- | ----------- |
  | Rendimiento      | 90     | 90          | 66, 95 y 94    | 94          |
  | Accesibilidad    | 100    | 100         | 100, 100 y 100 | 100         |
  | Buenas prácticas | 95     | 100         | 100, 100 y 100 | 100         |
  | SEO              | 80     | 82          | 82, 82 y 82    | 82          |
  - **La pasada de 66 vuelve a ser el ejecutor:** 2.846 ms de bloqueo, frente a 15 y 28 ms en las otras dos, con el mismo JavaScript. La mediana se lo salta, como prevé ADR-0007.
  - **Las medianas de las métricas:** primer pintado con contenido, 2,2 s; el elemento más grande, 2,4 s; bloqueo total, 28 ms; desplazamiento del diseño, 0,002; índice de velocidad, 2,5 s.
  - **El rendimiento sube de 90 a 94,** con el JavaScript de entrada en 434 kB. Con tres pasadas por despliegue, esa diferencia puede ser del ejecutor, así que no se atribuye a ningún cambio.
  - SEO sigue en 82, esperando a `meta description` y a un `robots.txt` propio.

- 2026-12-17 · **Las medidas de M2,** para la nota del hito, comparadas con el cierre de M1:
  - **La CI,** con las 133 ejecuciones de `CI` del 25/11 al 17/12/2026, contando solo los trabajos que terminaron bien:

    | Trabajo | M1, mediana | M2, mediana | M2, extremos | M2, mediana de las 5 últimas |
    | --- | --- | --- | --- | --- |
    | `Quality gates`, en cada push (70) | 3 min 1 s | 7 min 32 s | de 3 min 15 s a 9 min 56 s | 8 min 7 s |
    | `End-to-end`, en los PR (42) | 6 min 16 s | 21 min 14 s | de 9 min 5 s a 29 min 28 s | 23 min 38 s |
    | `Dependency vulnerabilities` (45) | 25 s | 26 s | de 21 s a 55 s | 26 s |
    | `Deploy the API` y `Deploy the web`, en `main` (1) | — | 2 min 45 s y 2 min 8 s | — | — |

  - **`End-to-end` se ha triplicado,** sobre todo por las historias: en el PR #79, `pnpm test:stories` tarda 16 min y `pnpm test:e2e`, 6 min 54 s.
  - **Los minutos de Actions, cerca del límite gratuito:** del 1 al 17/12/2026, las ejecuciones de `CI` suman unos 1.397 minutos facturables, redondeando cada trabajo al minuto, y 1.480 con las de Dependabot, frente a 2.000 al mes. Si el ritmo sigue, diciembre puede pasarse. La API de facturación pide un permiso de `gh` que no se solicitó, así que la cifra exacta está en GitHub, en **Settings**, **Billing and licensing**.
  - **Las pruebas,** con `pnpm test:coverage` en el equipo del PO sobre el código de `develop` en `e4a3c71`: 167 archivos y 3.374 pruebas, con 99,5 % de sentencias, 97,93 % de ramas, 100 % de funciones y 99,93 % de líneas. M1 cerró con 64 archivos y 1.011 pruebas. En la CI del PR #79, `pnpm test:e2e` pasa 210 pruebas, frente a 45, y `pnpm test:stories`, 1.071, frente a 533.
  - **La web compilada,** del despliegue del 16/12/2026: el JavaScript de entrada, 434,26 kB, 133,59 kB con gzip; con los trozos que se cargan aparte (Sentry, Firebase y las pantallas), 692,45 kB, 222,87 kB con gzip. CSS, 54,67 kB, 11,57 kB con gzip. Precache, 54 entradas y 876,52 KiB. M1 cerró con 368,32 kB de JavaScript, 38,24 kB de CSS y 12 entradas y 541,10 KiB de precache.
  - **Los hooks no se han medido** en M2.

- 2026-12-17 · **Los criterios de aceptación, uno por uno,** con un explorador de solo lectura (Sonnet) que buscó la prueba de cada uno y una comprobación del padre (la otra cuenta del borrado):

  | Criterio | Veredicto | La prueba |
  | --- | --- | --- |
  | Cuentas | Cumplido | e2e: `sign-in`, `session`, `reset-password`, `sign-up`, `verify-email` y `onboarding`. Sin verificar: 403 en la API (`session-guard.test.ts` y la matriz) y `route-guard.test.tsx` en la web. Las comprobaciones del PO del 16/12/2026 |
  | Alias | Cumplido | Las pruebas del dominio (`alias-format`, `alias-key`, `confusables` y `alias-change`), y en la API, los confundibles, el alias retirado y los 30 días (`sign-up.test.ts` y `me.test.ts`). e2e `change-alias` |
  | Zona horaria | Cumplido | El alta la guarda (`sign-up.test.ts`), `PATCH /me` la cambia, y e2e `settings`. Ajustes ofrece la zona del dispositivo, sin elegir otra (D-TZPICK) |
  | Borrar la cuenta | Cumplido | `me.test.ts`: la fila y el usuario se borran, la clave del alias se queda, y otra cuenta sigue intacta; la del README, 403. e2e `delete-account`. El PO lo comprobó en Identity Platform y en Neon |
  | Autorización | Cumplido | `authorization-matrix.test.ts` recorre `openapi.json`, y `authorization-enforcement.http.test.ts` prueba cada fila sin sesión, sin verificar, revocada y antigua. Las cuatro rutas con sesión tienen su prueba con otra cuenta en `me.test.ts`. Ninguna prueba exige que una ruta nueva traiga la suya: lo pide la skill `new-endpoint` |
  | ACC-1 | Cumplido | e2e `accessibility-sync`, también entre pestañas, y `me.test.ts`. Sus avisos aceptados siguen en esta lista |
  | Seguridad | Cumplido, con un riesgo aceptado | `judgment-day` del _guard_ (T6): aprobado, y sus dos avisos, corregidos en `387a121`. `security-review` de M2: sin hallazgos; de sus dos dudas, una es D-EMAILENUM, que el PO acepta hasta el final del desarrollo. La API no arranca en Cloud Run con el emulador (`identity-settings.test.ts`) |
  | La demo `v0.3.0` | Cumplido el 18/12/2026, con la versión | La cuenta del README funciona en la demo pública (16/12/2026). El tag `v0.3.0` y los PR #76 a #79 llegan con el PR de `develop` a `main` |
  | Legal | Cumplido | P-45 a P-50 en `08-Pendientes.md` de la bóveda, abiertos hasta antes de invitar. No hay ninguna persona real invitada |

  **El punto de control:** M2 llevó unas 51 h frente a 44-61 previstas, sin desvío, así que no se recorta nada.

- 2026-12-17 · **La nota del hito de M2,** en la bóveda: `07-Desarrollo/M2/M2_Cuentas.md` y su línea en el índice de desarrollo (`9050330`, sin publicar). La escribió un redactor aparte (Sonnet), porque resume este documento entero; el padre comprobó los identificadores de las decisiones, los _overrides_ y los pendientes que cita, y corrigió el ejemplo de los alias confundibles y las pruebas intermitentes, que ya tienen causa y arreglo (PR #79). Su fecha de fin queda vacía hasta la versión. Lo que queda de T15: fusionar este documento y publicar `v0.3.0`.

- 2026-12-17 · **Fusionado el PR #79** en `develop` (`66a2cbd`), con la CI en verde: las cinco pruebas de foco esperan también al foco, con `waitFor` (`94ccbb9`). La causa, probada: el efecto que mueve el foco puede correr después de que el texto del error ya esté en la página. Con el foco retrasado 60 ms, las pruebas antiguas fallan y las nuevas pasan; sin moverlo nunca, las nuevas fallan. Sale de «Avisos abiertos» el de las pruebas que fallaban a veces.

- 2026-12-18 · **La versión `v0.3.0`, y M2 cerrado.** El PO fusionó el PR #80 (`b325df8`), con el cierre por escrito, y el #81, de `develop` a `main` (`bf523c9`). El tag anotado `v0.3.0`, del PO, está sobre ese commit.
  - **El despliegue** (ejecución 50182209358), en verde al primer intento: `End-to-end`, 21 min 22 s; `Quality gates`, 6 min 36 s; la API, 2 min 36 s; y la web, 1 min 59 s. Con ella pasan las comprobaciones de la demo y los umbrales de Lighthouse; sus puntuaciones no se han leído, así que las de M2 son las del 16/12/2026.
  - **En la demo pública,** la web responde y el CSS del campo de texto trae la regla que oculta el ojo de Edge (#77).
  - **El calendario:** del 25/11 al 18/12/2026, 24 días. Las horas se quedan en unas 51: el 18 es viernes, y el PO no trabaja los viernes.

## Avisos abiertos

Para el cierre de M2 (T15), que los pasa a la nota del hito:

- **`protobufjs` y `node-fetch`** (aplicación de Snyk en el PR #75, 16/12/2026), sin versión corregida: SNYK-JS-PROTOBUFJS-23786811, moderado, llega a la web por Firestore, que no usamos, y no está en la web compilada; SNYK-JS-NODEFETCH-23982455, bajo, llega a la API por `firebase-admin`, y solo se aprovecha si el servidor al que llama, que es Google, redirige a otro puerto suyo. Volver a mirarlos al subir Firebase.
- **Cualquier cuenta puede saber si un correo está registrado, también la del README** (`security-review` de M2, comprobado por el PO el 17/12/2026): con el _token_ de una sesión, el alta de Google para vincular un correo (`accounts:signUp` con `idToken`) responde `EMAIL_EXISTS` para un correo con cuenta. La documentación de Google lo reconoce: el alta sigue con `EMAIL_EXISTS` aunque la protección esté activada. La contraseña del README es pública, así que lo puede hacer cualquiera, sin invitación y sin el límite de tres correos por código (D-CODEATTEMPTS). **Hoy solo hay cuentas de demo,** con correos de `example.com`. El PO decide mantenerla y retomarlo al final del desarrollo, junto a D-EMAILPAGE (D-EMAILENUM): si antes se invita a personas reales, se decide primero o se las invita sabiéndolo.
- **Los tres correos por código, con muchas peticiones a la vez** (`security-review` de M2, 17/12/2026, sin probar): las que ya esperaban a la misma invitación podrían pasar antes de que suba el contador. Serían unos pocos intentos más, y solo para quien tenga un código.
- **Docker Hub en la CI** (16/12/2026): si sus descargas vuelven a fallar en las máquinas de GitHub, usar una copia pública de las imágenes o reintentar la descarga (ADR-0007).
- **Los correos, al final del desarrollo** (D-EMAILPAGE): decidir si se sigue con la página de Google, en inglés, o se envían los correos con nuestro diseño y otro proveedor. Mientras tanto, una contraseña restablecida no pasa por la regla de las palabras del contexto.
- **El token que se queda atrás, dos avisos** (revisión del tramo 17): si el SDK no puede leer el token guardado, por cualquier motivo, la web da a la persona por verificada sin informar; la API lo decide de todas formas. Y «Ya lo verifiqué» no comprueba si ya hay una renovación en marcha: puede pedir un token de más, con el mismo resultado.
- **Un borrado con la respuesta perdida** (de la verificación de T13.2): si la API borra la cuenta y su respuesta no llega, la persona ve `comun.sin_conexion` y sigue con sesión; al reintentar, la comprobación de la contraseña falla (`auth/user-mismatch` o, con la protección contra la enumeración, «la contraseña no es correcta.»), y no sabe que la cuenta ya no existe hasta que el SDK renueva el token, en menos de una hora.
- **Una fila sin usuario tras un borrado a medias** (T14, de la verificación de T13.1): si `deleteUser` borra en Google pero su respuesta se pierde, o si la confirmación falla con el usuario ya borrado, la fila se queda sin usuario y la persona no puede volver a intentarlo. ADR-0011 lo acepta. El paso M2-13 de la guía dice cómo encontrar y borrar a mano las filas sin usuario, y los usuarios sin fila.
- **Las fotos de M3 y la transacción del borrado** (de T13.1): `AccountPhotos` se llama dentro de la transacción, antes de Identity Platform. Si M3 borra allí archivos guardados y después falla Identity Platform, la vuelta atrás no los devuelve. M3 decide qué va antes y qué después de confirmar.
- **Los valores de ACC-1 en tres sitios** (del `code-review` de T12.1): `accessibilityChoicesSchema` del contrato, `AccessibilityChoices` del puerto y `AccessibilityPreferences` de la base de datos, más el CHECK de la columna. ADR-0004 impide que `application` importe el contrato; una prueba de tipos que los compare evitaría que se separen.
- **ACC-1 con la cuenta, los avisos A1 a A4 de la verificación de T12.2** (progreso del 7/12/2026): dos pestañas que envían a la vez, la recuperación de la respuesta perdida de c4 con una cuenta que ya existía, un `PATCH /me` sin plazo y el freno de la hoja tras un cierre de sesión en otra pestaña. Ninguno pierde la elección del dispositivo salvo A2.
- **La cabecera se sale de la ventana a 320 px con el texto al 200 %** (visto en T11.4): mide 451 px en la portada y en c1, así que toda pantalla se desplaza a los lados (WCAG 1.4.10). No es de 17a; su arreglo está en `app.module.css`.

- **«Continuar» de c9 pregunta por la cuenta de este navegador** (hallazgo de la revisión del tramo 13, sin arreglar por decisión del PO del 7/12/2026): `GET /me` lleva el token de la sesión abierta aquí, que puede no ser la cuenta del enlace. Si otra cuenta tiene la sesión, c9 la lleva a 17a o a la portada según la respuesta de esa otra cuenta. Para seguimiento.
- **Un selector de zona horaria** (D-TZPICK): Ajustes solo ofrece la del dispositivo. Elegir cualquiera de las más de 400 zonas de `Intl` necesita un componente con buscador que G2 no tiene (G2 § 15; G2-N20 cerrado). Para después de M2, cuando se pida.
- **`glob` con el aviso GHSA-qxr8-q827-836c** (T7): `pnpm audit --prod` da un aviso moderado en `glob` 14.0.3, la versión que fuerza el _override_ de `node-pg-migrate`. Ya estaba en `develop`. Lo corrige la 14.0.6, y subir el _override_ necesita el permiso del PO para la descarga. No hace fallar la CI, porque el umbral de Snyk es alto. **Resuelto el 30/12/2026:** `node-pg-migrate` 9.0.1 ya pide `glob` ~14.0.0, así que el _override_ se quita y entra la 14.0.9.
- **La cuenta del README se puede romper desde Identity Platform** (D-READMERESTORE, riesgo aceptado): cualquiera con su contraseña puede cambiarla, o cambiar su correo. Hasta la restauración nocturna de M6, el PO la restaura a mano con `pnpm db:demo-accounts` (ADR-0011 y ADR-0007). Restaurarla no quita una verificación en dos pasos ni un proveedor vinculado que añada un visitante.
- **El _override_ de `@grpc/grpc-js`** (D-GRPCOVERRIDE, desde T10.4): `@firebase/firestore>@grpc/grpc-js` a la 1.14.7, por GHSA-m9gg-hp2v-232j (alto) y GHSA-f596-whhp-79r4 (bajo) de la 1.9.16. Se quita cuando `@firebase/firestore` pida una versión corregida. Con él, `pnpm audit --prod` vuelve a dar solo el aviso de `glob`, y `pnpm test` pasa, 1.840 de 1.840.
- **El _override_ de `websocket-driver`** (D-WSDRIVEROVERRIDE, desde T10.8): `faye-websocket>websocket-driver` a la 0.8.3, por GHSA-mxfr-rg9v-vp3c y GHSA-pgmr-8h6h-x8vv (altos) de la 0.8.2, que llega con `firebase` y `firebase-admin` por `@firebase/database`. Se quita cuando `faye-websocket` o `@firebase/database` resuelvan por sí solos la 0.8.3 o una posterior. Con él, `pnpm audit --prod` da los dos avisos moderados de `glob` y el bajo de `minimatch` (GHSA-3924-r96c-gp9w).
- **La CSP y reCAPTCHA Enterprise** (T10.7): la política no lo admite. Activarlo en Identity Platform para correo y contraseña exige ampliarla con un ADR (ADR-0014).
- **Las dos paradas de la herramienta en la revisión nativa del tramo 13** (T11.1, el 6 y el 7/12/2026): los revisores de legibilidad y de fiabilidad, con `nan/deepseek-v4-flash`, agotaron su presupuesto de salida de 16.384 tokens razonando y no dieron veredicto en cuatro intentos idénticos; con `nan/glm5.3-flash` respondieron. Después, con gentle-ai ya en la 5.1.0, la que el PO instaló porque la 4.0.0 no podía leer el linaje que había dejado la otra sesión, la comprobación previa del proveedor rechazó los veredictos con `managed_assets_outdated`, y el `sync --agent pi` que da como remedio contestó «no managed sync actions needed» las tres veces, mientras `gentle-ai doctor` y el registro de los recursos gestionados coincidían entre sí. La actualización es la circunstancia que coincide, no una causa probada: este repositorio no llegó a establecerla. De T11.1 no queda nada pendiente ni que recuperar: cerró aprobada, con el linaje `review-2aa18ea237e637c6` y el acuse hecho, y su autoridad ya no está porque la aprobación la consumió, que es el final normal de una revisión y no una pérdida. **La regla útil:** un modelo revisor tiene que poder responder a una petición de unos 44 kB dentro de su presupuesto de salida, y una parada que da `sync` como remedio pero sobrevive a tres `sync` es un defecto de la herramienta, no un motivo para reintentar.

## Siguiente paso

**M2 está cerrado** con la versión `v0.3.0` (18/12/2026). Queda:

1. El PR de `docs/m2-release` contra `develop`, que anota la versión.
2. Legal: P-45 a P-50 de la bóveda, antes de invitar a la primera persona real.
3. M3, que empieza por los avisos que le tocan en «Avisos abiertos».

D-EMAILPAGE y D-EMAILENUM se retoman al final del desarrollo.
