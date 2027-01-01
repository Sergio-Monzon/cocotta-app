# ADR-0011 · Identidad y sesiones: el SDK web bajo demanda, el token en `Authorization` y el alta por la API

**Estado:** aceptada el 2026-11-25; actualizada el 2026-11-26 con D-PASSWORD15, la forma del código de invitación y D-PASSWORDWORDS (M2, T4), el 2026-11-29 con lo comprobado al construir el adaptador de Identity Platform (M2, T5), y el 2026-11-30 con la comprobación de Identity Platform al arrancar (M2, T5), con el _guard_, el cuerpo de los errores y la matriz de autorización (M2, T6), y, tras `judgment-day`, con la confirmación del cuerpo de los errores (D-ERRORBODY) y con dos fallos del Admin SDK que el adaptador traduce de otra forma; el 2026-12-01, con el alta por HTTP (M2, T7, tramo 6): su ruta, su respuesta, sus estados y códigos, y los dos errores del tercer intento en un solo código, y el mismo día con D-SIGNUPORPHAN, el usuario que `createUser` pudo crear sin responder, también cuando el SDK repite la petición y encuentra su `uid` ya creado, y la confirmación del 500 con Identity Platform caído; el 2026-12-02, con el plazo de 10 s para verificar el token (D-VERIFYDEADLINE) y con `checkRevoked` en el _guard_, con `@RequireFreshSession()` (D-FRESHSESSION), y con `/me`, la cuenta de la sesión, y el cambio de alias, con el código `ALIAS_CHANGE_TOO_SOON` (M2, T7, tramo 7); y el 2026-12-03, con el script de las invitaciones, las cuentas de demo y el alias congelado de la cuenta del README, con el código `ACCOUNT_PROTECTED` (M2, T9: D-READMEALIAS, D-READMERESTORE, D-DEMOACCOUNTS y D-READMECREDS), con la configuración pública del SDK web, su cargador y el emulador en la web (M2, T10.4), con la sesión de la web, el token en cada petición y la señal de c15 (M2, T10.5), y con el inicio de sesión de la web, sus fallos y la elección tras `GET /me` (M2, T10.6a); el 2026-12-04, con la verificación del correo, cerrar sesión y la sesión caducada en la web (M2, T10.6b), y con el enlace a la CSP de ADR-0014 (M2, T10.7); y el 2026-12-06, con el restablecimiento de la contraseña en la web, c8 y c9 (M2, T10.8); y el 2026-12-07, con la pregunta del onboarding en la web, 17a (M2, T11.4), y con ACC-1 en `/me` (M2, T12.1, D-ACCSYNCAPI); y el 2026-12-08, con borrar la cuenta en la API, `DELETE /me`, el inicio de sesión reciente con `@RequireRecentSignIn()` y el código `SIGN_IN_NOT_RECENT` (M2, T13.1: D-DELETERECENT y D-DELETEAPI); y el 2026-12-15, con lo que prepara el despliegue con Identity Platform y lo que su documentación ya aclara (M2, T14.2); y el 2026-12-16, con la página de Google para los enlaces del correo, la vuelta a la web y el token que se queda atrás (D-EMAILPAGE); y el 2026-12-17, con los correos que se pueden probar con una sesión (D-EMAILENUM) · **Fecha:** 2026-11-25 · **Decide:** Product Owner · **Registro:** M2 (T2), con las decisiones del PO del 25/11/2026 D-REGISTRO, D-AUTHEXTRA, D-INVITE, D-INVITECODE, D-PASSWORD, D-DELETE y D-BRUTE, sus respuestas del mismo día D-SIGNUPPASS, D-EMAILEXISTS y D-CODEATTEMPTS, D-PASSWORD15 del 26/11/2026, D-PASSWORDWORDS del 26/11/2026, y las elecciones técnicas de Claude de `odd/tasks/m2-cuentas.md` · **Completa:** [ADR-0003](0003-login-google-identity-platform.md), que elige Identity Platform detrás del puerto `IdentityProvider`; [ADR-0002](0002-frontend-react-vite-pwa.md), con su enmienda de CORS del mismo día; y [ADR-0004](0004-capas-y-datos.md), las capas

## Contexto

- **ADR-0003 ya decide el proveedor:** Google Identity Platform, con el alta a través del backend (Firebase Admin SDK), el inicio de sesión con el SDK web, el backend que verifica el token, todo detrás de `IdentityProvider`, y el emulador de Firebase Auth en local y en la CI. Este ADR fija cómo se hace cada parte.
- **M2 abre la puerta a personas reales** con un código de invitación (D-REGISTRO). Cualquier correo con un código válido se da de alta, e Identity Platform envía su correo de verificación (D-INVITE). Cada código da de alta una sola cuenta y caduca a los 14 días (D-INVITECODE). La contraseña tiene al menos 15 caracteres (D-PASSWORD15, que corrige los 12 de D-PASSWORD), sin reglas de composición, y no puede contener «cocotta», el alias ni el correo de la persona (D-PASSWORDWORDS). Sin verificar el correo la cuenta solo ve la pantalla que lo pide (D-PASSWORD).
- **La web y la API están en orígenes distintos** (ADR-0002): la web en Cloudflare Pages y la API en Cloud Run.
- **El rendimiento de Lighthouse está en su umbral.** La mediana de `v0.2.0` es 90, justo el umbral de ADR-0007, con un JavaScript de 368,32 kB (113,85 kB con gzip) al cerrar M1.
- **Las pantallas** están en G2 § 15 (c1 a c16), en borrador para el PO.

Vocabulario:

- **Token de ID:** un JWT que firma Google y dice quién es la persona: su `uid`, si su correo está verificado (`email_verified`) y cuándo inició sesión (`auth_time`). Dura una hora.
- **Token de actualización:** lo guarda el SDK web y sirve para pedir tokens de ID nuevos sin volver a escribir la contraseña.
- **Revocar:** invalidar los tokens de actualización de una cuenta, para que ninguna sesión pueda pedir tokens nuevos.
- **Admin SDK:** la biblioteca de Google para el servidor (`firebase-admin`), que crea y borra cuentas y verifica tokens.
- **CSRF:** que otra web haga que el navegador de una persona envíe a nuestra API una petición con sus credenciales, sin que ella lo sepa.

## Decisión

| Pieza | Decisión |
| --- | --- |
| SDK web | `firebase/app` y `firebase/auth`, cargados con `import()` desde un solo módulo de la web, nunca en el JavaScript de entrada |
| Sesión en el navegador | La del SDK, en IndexedDB (`indexedDBLocalPersistence`), sin cookies |
| Token | El de ID, en la cabecera `Authorization: Bearer`, en cada petición a la API |
| Verificación | `verifyIdToken` del Admin SDK, con un plazo de 10 s (D-VERIFYDEADLINE); con `checkRevoked`, solo en borrar la cuenta y cambiar el alias, que lo piden al _guard_ con `@RequireRecentSignIn()` y `@RequireFreshSession()` (D-FRESHSESSION, D-DELETEAPI) |
| _Guard_ | Token válido, y una cuenta con ese `uid` en nuestra base de datos; además, el correo verificado, salvo en `GET /me` |
| Errores | Un cuerpo con el estado y un código fijo, `{ statusCode, code }` (`ApiError`), sin ningún dato de la petición |
| Alta | Por la API, `POST /accounts`, con la invitación, en una sola transacción que llama a Identity Platform antes de confirmarse. Tres altas con un correo que ya tiene cuenta agotan el código (D-CODEATTEMPTS) |
| Alta desde el cliente | Desactivada en Identity Platform, y también el borrado desde el cliente |
| Verificación del correo | El correo de Identity Platform, que pide la web tras el primer inicio de sesión |
| Contraseña | 15 caracteres o más (D-PASSWORD15), sin reglas de composición, en la política de Identity Platform y en el dominio. Sin «cocotta», el alias ni el correo, solo en el dominio (D-PASSWORDWORDS). Sin lista de contraseñas comunes |
| Fuerza bruta | La limitación propia de Identity Platform, como desvío escrito de AUTH-2 (D-BRUTE) |
| Enlaces del correo | En M2, la página de Google, en inglés, con la vuelta a la web (D-EMAILPAGE). La página propia, c9, queda construida y probada, sin uso en la demo |
| Borrar la cuenta | La web vuelve a pedir la contraseña, y la API exige un inicio de sesión de hace 5 minutos como mucho (D-DELETERECENT) |
| Emulador | En local y en la CI. La API no arranca con `FIREBASE_AUTH_EMULATOR_HOST` fuera de un proyecto `demo-` o dentro de Cloud Run |
| Arranque | La API pregunta a Identity Platform por un usuario que no puede existir antes de escuchar, y no arranca si no obtiene respuesta |

## El SDK web, cargado solo cuando hace falta

**Lo que pesa:** `firebase@13.4.0`, con `initializeApp` y las funciones de `firebase/auth` que usan las pantallas de G2 § 15 (iniciar y cerrar sesión, verificar, restablecer, volver a autenticar, los enlaces del correo y el emulador), son **115 kB, 32,6 kB con gzip** (medido con bundlejs el 25/11/2026). Es casi un tercio del JavaScript con gzip de toda la web al cerrar M1, con el rendimiento en su umbral.

- **Un solo módulo de la web lo importa con `import()`,** como `main.tsx` hace con Sentry (ADR-0006), así que Vite lo saca a un trozo aparte. ESLint impide importarlo en otro sitio, con su control negativo, como ya hace con `@sentry/*`.
- **Con `initializeAuth`, no `getAuth`.** La documentación dice que `initializeAuth` sirve «para reducir el tamaño» cuando no se usan `signInWithPopup` ni `signInWithRedirect`, y aquí no se usan. Se le da `indexedDBLocalPersistence`, la primera de las tres que usa `getAuth` por defecto, sin el resolvedor de ventanas emergentes.
- **Cuándo se carga:** al entrar en una ruta que necesita la sesión y, en cualquier otra, después del primer pintado, para saber si hay sesión sin retrasar la página. La cabecera reserva el hueco de 44 × 44 de «Iniciar sesión» o «Perfil» (G2 § 15, c16) hasta saberlo. T10 lo mide con Lighthouse. Desde el 28/12/2026 espera más donde nadie ha iniciado sesión («Cuándo llega el SDK», más abajo).
- **Se descarta la API REST de Identity Toolkit sin SDK.** No pesaría casi nada, pero habría que escribir y mantener lo que el SDK ya resuelve: guardar la sesión, renovar el token, avisar a otras pestañas y aplicar los códigos de los enlaces.

### Cómo lo carga la web (T10.4)

- **Un solo cargador,** `apps/web/src/shared/identity/identity-loader.ts`. `importIdentitySdk` es el único `import()` de `firebase/auth` y `firebase/app` de la web, y nombra lo que toma de cada uno, así que la compilación deja fuera el resto del SDK. `createIdentityLoader` no carga nada hasta que algo pide la sesión; después, todas las llamadas reciben el mismo `Auth`, también las que llegan mientras carga. Si falla, la siguiente llamada lo vuelve a intentar. Recibe el importador como parámetro, así que las pruebas no descargan el SDK ni hablan con Google.
- **Cómo arranca:** `initializeApp` solo con la clave y el proyecto; `initializeAuth` con `indexedDBLocalPersistence` y sin el resolvedor de ventanas emergentes; y, si la compilación nombra un emulador, `connectAuthEmulator(auth, 'http://<host>', { disableWarnings: true })` justo después, antes de cualquier petición. Sin `disableWarnings`, el SDK añadiría a la página un párrafo fijo, en inglés, que axe también revisaría.
- **`initializeAuth` y no `getAuth`, también por el emulador:** `getAuth` se conecta por su cuenta al emulador que diga `__FIREBASE_DEFAULTS__`, que en el navegador también se lee de una cookie con ese nombre. Con `initializeAuth`, solo la compilación decide el emulador.
- **Sin `authDomain`:** el SDK solo lo exige para las ventanas emergentes y las redirecciones, y la web inicia sesión con correo y contraseña. La página de los enlaces de los correos la decide Identity Platform («Los enlaces del correo», más abajo).
- **Los fallos, con un código y sin causa:** `IDENTITY_SDK_UNAVAILABLE` si el SDK no llegó, como sin red, que no es un fallo del código; `IDENTITY_SDK_START_FAILED` si llegó y rechazó la configuración de la compilación, que sí lo es. Así T10.6 decide qué se informa a Sentry. Ninguno guarda el error del SDK: un `FirebaseError` puede llevar el correo de la persona en `customData`, y las tareas siguientes traducen igual cada fallo de las funciones que añadan.
- **Quién lo usa:** desde T10.5, la sesión de la página («Cómo lo envía la web», más abajo). `main.tsx` crea un solo cargador con `createIdentityLoader`, la configuración de la compilación y las dos direcciones de vuelta de los correos (D-EMAILPAGE), y se lo da a la sesión. Cada función del SDK que necesiten las pantallas de T10.6 se añade por su nombre al `import()` del cargador.
- **ESLint lo protege** (ADR-0008): ningún archivo de `apps/web/src` importa `firebase`, `firebase/*` ni `@firebase/*` de forma estática, tampoco el cargador, porque metería el SDK en el trozo de quien lo importe; los tipos sí, porque no dejan nada en el JavaScript. Y solo el cargador puede usar `import()` con ellos, también con una plantilla sin huecos (`no-restricted-syntax`). El control negativo está en `tools/lint-fixtures/web-identity.ts`.
- **Lo que pesa** (3/12/2026, con Vite 8.4, compilando solo el cargador): el trozo de `firebase/auth`, 60,14 kB (17,53 kB con gzip), y el de `firebase/app`, 27,73 kB (9,12 kB con gzip), sin el código de las ventanas emergentes ni de las redirecciones. Crecerá con las funciones de T10.5 y T10.6, hacia los 32,6 kB con gzip que medía bundlejs. El JavaScript de entrada solo gana los dos códigos nuevos, porque nada importa todavía el cargador, así que la compilación de la web aún no genera esos trozos. Desde T10.5 los genera: 60,14 kB (17,64 kB con gzip) y 27,73 kB (9,17 kB con gzip), que la página descarga después del primer pintado.

### La configuración pública (T10.4)

Las lee `buildDefines` al compilar, con `readIdentityConfig` (`apps/web/src/shared/identity/identity-config.ts`), y las escribe en el código. Ninguna es un secreto, y nuestros mensajes no repiten su valor. El registro de la CI sí enseña la clave y el proyecto: GitHub escribe las variables de entorno de cada paso y solo tapa los secretos. No pasa nada, porque la clave es pública por diseño y acaba en el JavaScript de la web.

| Variable | Qué es | Al compilar (`pnpm build:web`) | Con `pnpm dev:web`, si falta |
| --- | --- | --- | --- |
| `VITE_FIREBASE_API_KEY` | La clave web del proyecto | Obligatoria. Solo letras, cifras, guiones y guiones bajos: el SDK rechaza los dos puntos | `emulator-accepts-any-key`, porque el emulador acepta cualquier clave |
| `VITE_FIREBASE_PROJECT_ID` | El proyecto, el mismo que lee la API | Obligatorio, con la regla de Google que también aplica la API | `demo-cocotta`, el de Compose |
| `VITE_FIREBASE_AUTH_EMULATOR_HOST` | `host:puerto` del emulador, sin esquema | Vacía, sin emulador. Con valor, solo con un proyecto `demo-` | `127.0.0.1:9099`, donde Compose lo publica |

- **La compilación se para** sin la clave o sin el proyecto, con un valor que no puede ser correcto, o con el emulador para un proyecto que no empieza por `demo-`, como la API se niega a arrancar con su variable del emulador. El mensaje nombra la variable y ADR-0011. Es un error de configuración al arrancar, la excepción a `CodedError`.
- **Vacía significa sin emulador,** porque Compose y la imagen pasan como `''` un argumento sin valor. Una clave o un proyecto vacíos son un error.
- **Con `pnpm dev:web`,** cada variable que falta toma el valor del emulador de Compose, como `VITE_API_BASE_URL` toma la API de Compose, y las mismas comprobaciones se hacen igual. Para usar un proyecto real en desarrollo hay que dejar vacía la variable del emulador.
- **Compose** compila la web con el emulador: la clave de relleno, `demo-cocotta` y `127.0.0.1:${FIREBASE_AUTH_PORT:-9099}`, la dirección que ve el navegador (`compose.yaml` y `docker/web/Dockerfile`).
- **La CI de `main`** compila la web para la demo pública, así que necesita la clave y el proyecto de Identity Platform, sin el emulador. Desde T14 salen de dos variables de GitHub: `FIREBASE_WEB_API_KEY`, obligatoria, y `GCP_PROJECT_ID`, porque Identity Platform está en el mismo proyecto que la API ([ADR-0007](0007-despliegue.md#enmienda-del-15122026-identity-platform-m2-t14)).
- **Los correos, en español:** el cargador fija `auth.languageCode = 'es'` al crear `Auth` (T14.1), el idioma de la interfaz, y el SDK lo envía en cada petición. Sin él no enviaba ninguno.

### Cuándo llega el SDK (28/12/2026)

- **El problema:** el SDK son tres archivos, y se descargaban a la vez que la portada también para quien nunca ha tenido cuenta ([ADR-0007](0007-despliegue.md#lo-que-la-portada-pide-primero)).
- **Una marca en el dispositivo,** `cocotta.session` en `localStorage` (`src/shared/session/signed-in-mark.ts`). La sesión la pone cuando el SDK dice que hay alguien y la quita cuando dice que no. Vale `1`: no dice quién, ni lleva el correo, el alias o el token.
- **Con la marca,** el SDK se carga como antes. **Sin ella,** espera a `pageLoaded()`, y mientras tanto la cabecera ya ofrece «Iniciar sesión» y la portada no espera a saber si ofrece recetas rápidas.
- **No decide nada más.** La sesión sigue siendo lo que dice el SDK: las rutas que la necesitan esperan a saberla, y los permisos los comprueba la API. Quien ponga la marca a mano solo consigue que el SDK se cargue antes.
- **Si el almacenamiento no se puede leer,** se espera como con la marca. Si el SDK no llega, por ejemplo sin red, la marca se queda.
- **Límite:** quien ya tenía la sesión abierta antes de esta versión no tiene la marca, y ve «Iniciar sesión» un momento y se queda sin el enlace a las recetas rápidas en esa visita a la portada, una sola vez por dispositivo.

## El token en `Authorization`, sin cookies

- **La web pide el token de ID al SDK antes de cada petición** (`getIdToken()`). El SDK lo da de su caché o lo renueva cuando caduca, y la web lo envía en `Authorization: Bearer <token>`.
- **Sin cookies no hay CSRF.** El navegador nunca añade solo una cabecera `Authorization`: solo la pone nuestro código. Una página de otro origen puede hacer que el navegador envíe una petición, pero no con el token. Por eso CORS sigue sin credenciales (enmienda de ADR-0002).
- **El coste, aceptado:** el token y la sesión están en IndexedDB, que cualquier código que corra en nuestro origen puede leer, así que un XSS se llevaría la sesión. Lo frenan React, que escapa lo que pinta, que la web no carga código de terceros en ejecución, y su CSP ([ADR-0014](0014-politica-de-seguridad-de-contenido.md)).

### Cómo lo envía la web (T10.5)

- **El estado de la sesión** (`apps/web/src/shared/session/session.ts`) es pequeño y cerrado: `unknown` hasta que el SDK responde, `signed-out` o `signed-in`, con `emailVerified` y `expired`. Las pantallas lo leen con `useSession()`. Nada guarda el token: el cliente se lo pide al SDK en cada petición.
- **Cuándo se carga el SDK:** `main.tsx` crea una sola sesión con el cargador, y crearla no carga nada. `SessionProvider` empieza a seguirla en un efecto, después del primer render, así que la página no espera al SDK. Donde nadie ha iniciado sesión, llega más tarde («Cuándo llega el SDK», más arriba).
- **Cómo la sigue:** con el método `onIdTokenChanged` del `Auth` que da el cargador. Avisa al iniciar y al cerrar sesión y con cada token nuevo, y empieza por la sesión que el SDK encuentra en IndexedDB. Desde el 16/12/2026 dice también si el token se ha quedado atrás («El token que se queda atrás», más abajo). Es un método de un objeto del SDK, como `getIdToken` del `User`, así que no entra ninguna función nueva en el `import()` del cargador: la función `onIdTokenChanged` de `firebase/auth` solo llama a ese método (`@firebase/auth` 1.13.11).
- **Sin el SDK:** con `IDENTITY_SDK_UNAVAILABLE`, la página sigue sin sesión, con «Iniciar sesión», y no informa de nada. Con `IDENTITY_SDK_START_FAILED` hace lo mismo y además informa a Sentry de ese código, una sola vez, también con el doble efecto de `StrictMode`.
- **El token en cada petición** (`shared/api/session-middleware.ts`, un _middleware_ de openapi-fetch):
  - con sesión, antes de cada petición, `getIdToken()`, sin forzar la renovación, y la cabecera `Authorization: Bearer <token>`;
  - sin sesión, o mientras la página no la conoce, ninguna cabecera;
  - solo hacia el origen de la API, aunque una llamada nombre otra dirección.
- **Sin token:** si el SDK no puede darlo, la petición no sale y el cliente falla con `IDENTITY_TOKEN_UNAVAILABLE`, sin causa, porque el error del SDK puede llevar el correo. No se informa a Sentry: suele ser la falta de red.
- **`getIdToken(true)` no compila en el cliente:** el tipo de la persona que ve (`SignedInUser`) no admite `forceRefresh`, que cuesta una petición a Google cada vez. El token nuevo tras verificar el correo lo pide la sesión, con `refreshEmailVerification` (T10.6b, «Cómo verifica el correo la web»).
- **La señal de c15:** un 401 a una petición que llevó el token de la persona que sigue con la sesión la marca `expired`. Un 401 sin token, o a una sesión que ya terminó cuando llega la respuesta, no marca nada.
  - **Sigue marcada aunque el SDK renueve el token:** el SDK renueva los de una cuenta que la API ya no acepta, como una borrada aquí.
  - **Termina** al cerrar sesión o al entrar otra persona. T10.6 dibuja c15.
- **El código del cuerpo** (`shared/api/api-error-code.ts`): `apiErrorCode` lee con `apiErrorSchema` lo que openapi-fetch da en `error`, el cuerpo ya leído, y devuelve su código. Devuelve `API_ERROR_STATUS`, el código de la web para un estado de error sin más, con un cuerpo que no es JSON, vacío, de NestJS o con un código que esta compilación no conoce. Las pantallas de T10.6 eligen su texto por él (D-ERRORBODY).
- **Sentry nunca ve el token,** sin tocar lo que se envía (ADR-0006):
  - la miga de una petición de Sentry 11.20.0 solo lleva el método, la dirección y el estado (`breadcrumbs.js` de `@sentry/browser` y `instrument/fetch.js` de `@sentry/core`). La petición, con sus cabeceras, va en la pista que recibe `beforeBreadcrumb`, que no sale;
  - `scrubBreadcrumb` rehace cada miga con esos tres datos, sin parámetros, así que tampoco saldría una cabecera que el SDK añadiera. Una prueba lo comprueba con un token centinela;
  - `dataCollection` tiene `httpHeaders: false`;
  - además, openapi-fetch se queda con el `fetch` que encuentra al crear el cliente, antes de que Sentry cargue y envuelva `fetch`, así que hoy las peticiones del cliente ni siquiera dejan miga. Nada depende de eso.
- **La cabecera (c16):** `features/session/` reserva el hueco de 44 × 44 a la izquierda de «Accesibilidad» desde el primer pintado, vacío mientras la sesión es `unknown` en un dispositivo donde alguien la ha iniciado. Sin sesión, enlaza «Iniciar sesión» a `/sign-in`, que hasta T10.6 lleva a la portada. Con sesión, enseña «Perfil», el enlace de icono que abre Ajustes desde T10.6b (D-SETTINGSMIN). El hueco crece hacia la izquierda, así que nada más se mueve.
- **CORS:** sin sesión, `GET /health` sigue siendo una petición simple, sin pregunta previa. Con sesión, cada petición lleva `Authorization`, que no es una cabecera simple, así que el navegador pregunta antes. Sin `Access-Control-Max-Age`, guarda esa respuesta 5 s, como dice el estándar Fetch. T10.5 no puede contarlas por pantalla, porque no hay pantallas con sesión ni Docker: las cuenta la e2e de T10.6. Con el tiempo de ida y vuelta real, medido el 15/12/2026, la cabecera no se fija ([ADR-0002](0002-frontend-react-vite-pwa.md#medida-del-15122026-sin-access-control-max-age)).

### Cómo inicia sesión la web (T10.6a)

**Decide:** Claude, en T10.6a, con el reparto del orquestador, salvo lo que se marca como suyo.

- **El cargador da una identidad** (`Identity`, en `shared/identity/identity-loader.ts`), no el `Auth` desnudo: `onIdTokenChanged`, `signIn` y `signOut`, cada fallo ya convertido en un `CodedError` sin causa. La sesión de la página la recibe como `SessionIdentity`.
  - **`signIn`** llama a `signInWithEmailAndPassword`, que entra por su nombre en `IdentitySdk` y en el `import()` del cargador, porque no es un método de ningún objeto del SDK. El trozo de `firebase/auth` pasa de 60,14 kB (17,64 kB con gzip) a 68,75 kB (20,06 kB con gzip).
  - **`signOut`** usa el método `signOut` del `Auth`, como `onIdTokenChanged` desde T10.5: en `@firebase/auth` 1.13.11, la función `signOut(auth)` de `firebase/auth` solo llama a `getModularInstance(auth).signOut()`.
- **La sesión inicia y cierra sesión** (`signIn` y `signOut` de `shared/session/session.ts`, que las pantallas leen con `useSessionActions()`). Cuando `signIn` termina, la página y el cliente de la API ya tienen a la persona, aunque el SDK todavía no haya avisado a su oyente: así la petición siguiente lleva el token. El SDK entrega después el mismo objeto `User` (`_updateCurrentUser` guarda el de la credencial), y el estado no cambia dos veces. `signOut` deja la página sin sesión en cuanto termina. Ninguna de las dos informa a Sentry: lo decide la pantalla.
- **Los fallos del SDK al iniciar sesión,** leídos solo de su código `auth/…` (`shared/identity/identity-failures.ts`), comprobados en el código de `@firebase/auth` 1.13.11 el 3/12/2026 (`SERVER_ERROR_MAP`, `AuthErrorCode` y `_performFetchWithErrorHandling`):

  | Lo que responde Identity Platform | Código del SDK | Nuestro código | Texto de c1 |
  | --- | --- | --- | --- |
  | `INVALID_LOGIN_CREDENTIALS`, con la protección contra la enumeración de correos, activa por defecto | `auth/invalid-credential` | `IDENTITY_CREDENTIALS_REJECTED` | `sesion.iniciar.error` |
  | Sin esa protección: `INVALID_PASSWORD`, `EMAIL_NOT_FOUND` y `USER_DISABLED` | `auth/wrong-password`, `auth/user-not-found` y `auth/user-disabled` | `IDENTITY_CREDENTIALS_REJECTED` | `sesion.iniciar.error` |
  | Un campo vacío o mal escrito: `INVALID_EMAIL`, `MISSING_EMAIL` y `MISSING_PASSWORD` | `auth/invalid-email`, `auth/missing-email` (T10.6b: `SERVER_ERROR_MAP` no lo tiene, y el SDK lo nombra con el código del servidor en minúsculas y con guiones) y `auth/missing-password` | `IDENTITY_CREDENTIALS_REJECTED` | `sesion.iniciar.error` |
  | `TOO_MANY_ATTEMPTS_TRY_LATER`, el freno de Identity Platform (D-BRUTE) | `auth/too-many-requests` | `IDENTITY_SIGN_IN_THROTTLED` | `sesion.iniciar.bloqueo` |
  | Ninguna respuesta, o ninguna en los 30 s del SDK | `auth/network-request-failed` | `IDENTITY_NETWORK_FAILED` | `comun.sin_conexion` |
  | Cualquier otra, como un proyecto sin el proveedor de contraseña o una clave equivocada | `auth/operation-not-allowed`, `auth/invalid-api-key` y los demás | `IDENTITY_SIGN_IN_FAILED`, que se informa | `comun.error_servidor` |

  El SDK que no llegó (`IDENTITY_SDK_UNAVAILABLE`) es la falta de red: `comun.sin_conexion`. El que rechazó la configuración (`IDENTITY_SDK_START_FAILED`) es `comun.error_servidor`, sin volver a informarlo, porque ya lo informó la sesión al arrancar. **G2 no enseña en c1 el error de formato del correo** (`cuenta.correo.error.formato`, cuyo uso dice que al iniciar sesión todo fallo es el error neutro), así que un correo mal escrito o un campo vacío van a Identity Platform y vuelven como el error neutro: la web no los comprueba antes. **El correo nunca sale de ahí:** el `FirebaseError` de `auth/user-disabled` lo lleva en `customData.email`, y no llega a ningún error, registro ni informe. **La contraseña tampoco:** la pantalla la lee del formulario al enviarlo y se la pasa al SDK, sin guardarla en su estado ni escribirla.

- **El recorrido de c1** (`features/sign-in/sign-in.ts`): Identity Platform comprueba el correo y la contraseña, y después la web pide `GET /me` con el token de la sesión nueva. La persona entra solo si las dos cosas salen bien; entonces va a la vuelta que trae la dirección, o a la portada, o a c7 si el SDK o la API dicen que su correo está sin verificar (D-PASSWORD). **Desde T11.4,** una cuenta verificada cuyo `onboardingAnswer` es `null` va a 17a antes que a la vuelta («Cómo pregunta el onboarding la web», más abajo).
- **Un usuario de Identity Platform sin cuenta aquí. Elección técnica del orquestador** (3/12/2026): `GET /me` responde 401 `ACCOUNT_NOT_FOUND` a un usuario que el _guard_ no deja pasar, como el huérfano de un alta que falló a medias (D-SIGNUPORPHAN) o uno creado a mano en la consola. La web cierra su sesión y enseña `sesion.iniciar.error`, el mismo error que a una contraseña equivocada. **Por qué:** así ninguna respuesta de c1 dice si una cuenta existe, ni en Identity Platform ni aquí (AUTH-1 y AUTH-2).
- **Cualquier otro fallo después de entrar también cierra la sesión. Elección técnica de Claude** (3/12/2026), dentro del mismo recorrido: un 503 `IDENTITY_PROVIDER_UNAVAILABLE`, otro 401, como un token que la API rechaza recién emitido, o un 500 dan `comun.error_servidor`; una petición sin respuesta, o un token que el SDK no pudo dar, `comun.sin_conexion`; y una respuesta 200 fuera del contrato, `comun.error_servidor`, informada como `API_CONTRACT_MISMATCH`. **Por qué:** c1 nunca se queda con media sesión. Sin cerrarla, la guarda llevaría a la portada a una persona que la API no reconoce, y cada petición acabaría en c15. Si cerrar sesión falla, se informa `IDENTITY_SIGN_OUT_FAILED` y c1 enseña `comun.error_servidor`.
- **c15 y el 401 de `/me`:** el 401 de `ACCOUNT_NOT_FOUND` marca la sesión `expired` un instante (T10.5), hasta que c1 la cierra. c15 nunca se pinta en c1 (T10.6b, más abajo).
- **CORS:** la e2e de c1 (`e2e/tests/sign-in.spec.ts`) cuenta las preguntas previas de cada ruta de la API durante el inicio de sesión con la cuenta del README, desde las herramientas del navegador, y lo anota en el informe. Tras entrar, también `GET /health` lleva el token, así que también la pregunta. `Access-Control-Max-Age` no se fija (ADR-0002, medida del 15/12/2026).

### Cómo verifica el correo, cierra sesión y caduca la sesión la web (T10.6b)

**Decide:** Claude, en T10.6b, con el reparto del orquestador; D-AUTHEXTRA, D-PASSWORD y D-SETTINGSMIN son del PO. Las rutas y la guarda están en ADR-0012.

- **La identidad gana dos funciones,** comprobadas en el código de `@firebase/auth` 1.13.11 el 4/12/2026:
  - **`sendEmailVerification`** («Reenviar el correo») llama a la función `sendEmailVerification(user, { url })`, con la vuelta a c7 (D-EMAILPAGE), que entra por su nombre en `IdentitySdk` y en el `import()` del cargador, porque no es un método. El trozo de `firebase/auth` pasa de 68,75 kB (20,06 kB con gzip) a 69,73 kB (20,39 kB con gzip).
  - **`refreshUser`** («Ya lo verifiqué») usa dos métodos del `User`, que siempre van en la compilación: `reload()`, cuyo método solo llama a la función `reload(user)`, y después `getIdToken(true)`. Por eso `reload` no entra por su nombre, como `signOut` y `onIdTokenChanged`: solo añadiría un envoltorio. El token nuevo va después, para que diga al menos lo que dijo la lectura.
  - **Las dos usan a la persona que tiene el SDK** (`auth.currentUser`); sin nadie, fallan con `IDENTITY_SESSION_ENDED`.
- **La sesión ve el correo verificado** (lo que quedaba abierto en T10.5): `reload()` y `getIdToken(true)` avisan a los oyentes de `onIdTokenChanged` con el mismo `User` (`_notifyListenersIfCurrent`, después de guardarlo), y `reload()` ya ha cambiado su `emailVerified`. Desde el 16/12/2026, la sesión solo lo da por verificado cuando el token también lo dice («El token que se queda atrás», más abajo). La sesión, además, lo lee al terminar (`refreshEmailVerification` de `shared/session/session.ts`), como `signIn`, así que no depende de cuándo avise el SDK. Es la misma persona, así que una sesión rechazada sigue rechazada.
- **El token nuevo lo pide la sesión, nunca el cliente de la API:** el tipo de este (`SignedInUser`) sigue sin admitir `forceRefresh`.
- **Los fallos de c7** (`verificationFailure`, en `shared/identity/identity-failures.ts`):

  | Código del SDK | Nuestro código | «Reenviar el correo» | «Ya lo verifiqué» |
  | --- | --- | --- | --- |
  | `auth/too-many-requests`, el freno de los correos de Identity Platform | `IDENTITY_VERIFICATION_THROTTLED` | `verificar.demasiados` | `comun.error_servidor` |
  | `auth/network-request-failed` | `IDENTITY_NETWORK_FAILED` | `comun.sin_conexion` | `comun.sin_conexion` |
  | `auth/user-disabled` y `auth/user-token-expired` (también `USER_NOT_FOUND`): la sesión terminó en otro sitio, y el SDK cierra sesión solo (`_logoutIfInvalidated`) | `IDENTITY_SESSION_ENDED` | `comun.error_servidor` | `comun.error_servidor` |
  | Cualquier otro | `IDENTITY_VERIFICATION_FAILED`, que se informa | `comun.error_servidor` | `comun.error_servidor` |

  Ninguno guarda el error del SDK, que puede llevar el correo.

- **«Ya lo verifiqué»** (`features/verify-email/verify-email.ts`): la sesión vuelve a leer a la persona con un token nuevo, y después la web pide `GET /me` con ese token. El correo está verificado solo si los dos lo dicen (D-PASSWORD); si no, `verificar.pendiente`. Un 401 marca la sesión `expired` (T10.5) y c15 ocupa el lugar de c7; es lo que ve una cuenta borrada desde otro dispositivo. Una respuesta fuera del contrato se informa como `API_CONTRACT_MISMATCH`.
- **c7 no envía ningún correo al abrirse.** El primero lo pide el alta, justo después del primer inicio de sesión (T11, «La verificación del correo», más abajo); c7 solo lo reenvía con «Reenviar el correo».
- **El correo de la persona** sale del `User` del SDK (`email()` de la sesión), nunca del estado de la página, y solo se pinta en c7, aislado entre FSI y PDI como pide G2. No entra en ningún error, registro ni informe.
- **c15** se pinta en lugar de la pantalla mientras la sesión está `expired`, nunca en c1 (ADR-0012). «Iniciar sesión otra vez» cierra sesión y abre c1 con la vuelta; si cerrar sesión falla, c15 se queda con `comun.error_servidor` y se informa `IDENTITY_SIGN_OUT_FAILED`.
- **Cerrar sesión en este dispositivo** (D-AUTHEXTRA), desde c7 y Ajustes: `useSignOut` llama a `signOut` de la sesión y abre c1, que lo dice con `sesion.cerrada`. Un fallo es un fallo del código, porque cerrar sesión solo borra lo que el SDK guarda en el dispositivo: se informa `IDENTITY_SIGN_OUT_FAILED` y la pantalla enseña `comun.error_servidor`.
- **El mismo `User` en toda la sesión** (aviso de la revisión de T10.5): `e2e/tests/session.spec.ts` lo comprueba con el SDK de verdad. Con c15 a la vista por una cuenta borrada aquí, otra pestaña de la misma persona pide un token nuevo; el SDK de la primera lo lee de IndexedDB (lo sondea cada 800 ms, `_POLLING_INTERVAL_MS`) y, como es el mismo `uid`, lo copia en su `User` (`_assign` de `_onStorageEvent`) y avisa con ese mismo objeto. c15 tiene que seguir ahí.

## La verificación en la API

- **`verifyIdToken`** devuelve el token descifrado solo si tiene buena forma, no ha caducado y está bien firmado. Por defecto no comprueba si se revocó.
- **`checkRevoked` cuesta una petición más** a Identity Platform en cada uso: la documentación la llama «una operación cara». Por eso no se pide en todas las rutas, sino solo en las dos operaciones que no tienen vuelta atrás: **borrar la cuenta** y **cambiar el alias**, que retira el anterior para siempre (ADR-0013). Las dos lo piden al _guard_: borrar la cuenta con `@RequireRecentSignIn()`, que además exige un inicio de sesión reciente (T13.1), y cambiar el alias con `@RequireFreshSession()` («El _guard_», D-FRESHSESSION).
- **Sin `checkRevoked` en todo lo demás, una sesión robada dura como mucho una hora** tras revocarla, lo que dura su token de ID. Identity Platform revoca solo los tokens de actualización al borrar o desactivar la cuenta y al restablecer la contraseña, así que el ladrón no puede pedir otro token. **Una cuenta borrada se rechaza al momento,** porque el _guard_ exige su fila en nuestra base de datos.

### Dos fallos que el Admin SDK no distingue (30/11/2026)

`judgment-day` sobre el _guard_ (T6) encontró dos traducciones del adaptador, `FirebaseIdentityProvider`, que el _guard_ es el primero en usar con peticiones reales. El PO decide el 30/11/2026 corregir las dos antes del PR.

- **Sin las claves de Google, 503 y no 401 (JD-1).** Con Identity Platform, `verifyIdToken` sin `checkRevoked` solo habla con Google para pedir las claves públicas con las que comprueba la firma, y las guarda el tiempo que dice su `max-age`. Si esa petición falla, `firebase-admin` 14.5.1 lo da con el código de un token no válido, `auth/argument-error`, y sin causa. Antes, una caída de ese servicio de Google cerraba así todas las sesiones con un 401, sin que nadie lo viera, y la comprobación al arrancar no lo cubre, porque pregunta a Identity Toolkit y no por las claves. Solo el principio del mensaje distingue los dos casos, así que el adaptador responde `IDENTITY_PROVIDER_UNAVAILABLE` (503, que llega a Sentry) cuando empieza por uno de estos dos textos del SDK. Un texto sobre el token nunca empieza así, aunque cite uno de sus _claims_, así que nadie consigue un 503 escribiéndolo en su token.
  - «Error while making request: », de una petición sin respuesta (`HttpClient`, en `lib/utils/api-request.js`), que pierde por el camino su código `app/network-error` o `app/network-timeout`;
  - «Error fetching public keys for Google certs: », de una respuesta que no son las claves, como un 5xx (`UrlKeyFetcher`, en `lib/utils/jwt.js`).
- **Un token cuyo contenido no es un objeto JSON, 401 (JD-2).** Cualquiera puede enviarlo: por ejemplo, con la cabecera `{"typ":"JWT"}` y un contenido que no es JSON o que es `null`. `firebase-admin` 14.5.1 falla entonces sin código, con un `SyntaxError` al descifrarlo o con un `TypeError` al leer sus _claims_, y antes acababa en `IDENTITY_PROVIDER_FAILED`: un 500, un evento en Sentry y un registro por petición, con los que cualquiera podía gastar la cuota de Sentry. Ahora el adaptador responde `IDENTITY_TOKEN_INVALID` (401, sin informar ni registrar), solo al verificar un token y solo con esos dos tipos de error. Cualquier otro error sin código no lo causa un token, y sigue llegando a Sentry.
- **Las dos dependen de 14.5.1.** Unas pruebas pasan por el Admin SDK real, sin emulador y sin red, con un Google falso como `httpAgent` de la app (`test/support/identity-platform.ts`), y fallan si una versión nueva cambia esos textos o esos errores.

### El plazo para verificar el token (D-VERIFYDEADLINE, 2/12/2026)

**Lo decide el PO** el 1/12/2026, con la opción recomendada, tras los avisos de las revisiones del tramo 5. La petición de las claves de Google no tiene plazo propio en `firebase-admin` 14.5.1: si Google acepta la conexión y no responde, la verificación espera lo que dure la conexión, y la petición al _guard_ con ella.

- **El adaptador corta `verifyIdToken` a los 10 s** y responde `IDENTITY_PROVIDER_UNAVAILABLE`: 503, que llega a Sentry. Es el mismo plazo que cada intento de la comprobación al arrancar, y deja sitio a los unos 7 s que el SDK tarda en repetir un 503 de Google.
- **Con `checkRevoked`,** el SDK pide además el usuario (`getUser`) dentro de la misma llamada, así que el mismo plazo cubre las dos peticiones.
- **La verificación abandonada sigue sola.** El SDK no deja cancelarla, y no hace falta: solo lee las claves de Google y, quizá, el usuario. No cambia nada en ningún sitio, y lo que responda después se descarta sin que llegue a un error sin capturar.
- **Cómo se construye:** el mismo patrón que `checkConnection`, una carrera con un temporizador que se limpia siempre (`withinDeadline`, en `firebase-identity-provider.ts`). Las pruebas unitarias fijan los 10 s con temporizadores falsos, con `checkRevoked` y sin él; y una prueba HTTP pasa por el Admin SDK real con un Google falso que acepta la conexión y no responde: el _guard_ responde 503 al plazo, con un evento en Sentry y sin el token.
- **`createUser` sigue sin plazo propio** (D-SIGNUPORPHAN): una creación abandonada sí podría cambiar algo después.

## El _guard_

Global y que niega por defecto (Plan del TFM, «Autorización»). Lo público se marca con `@Public()`: `/health`, el alta y, desde M4, lo publicado ([ADR-0018](0018-recetas-publicas.md)). Para todo lo demás, en este orden:

1. Sin `Authorization: Bearer`, **401**.
2. Si `verifyIdToken` no lo acepta, **401**. En una ruta con `@RequireFreshSession()` o `@RequireRecentSignIn()`, la verificación lleva `checkRevoked`, y una sesión revocada también es un **401** (D-FRESHSESSION).
3. **Si no hay una cuenta con ese `uid` en nuestra base de datos, 401.** Un usuario de Identity Platform sin cuenta aquí no entra: una cuenta borrada, un alta a medias o un usuario creado a mano en la consola.
4. Si `email_verified` no es `true`, **403**, salvo en `GET /me`, que dice a la web en qué estado está la cuenta (D-PASSWORD). Tras verificar, la web pide un token nuevo (`getIdToken(true)`), porque el que tiene sigue diciendo `false`.
5. En una ruta con `@RequireRecentSignIn()`, si el inicio de sesión (`auth_time`) es de hace más de 5 minutos según el reloj de la API, **403** `SIGN_IN_NOT_RECENT` (D-DELETERECENT, D-DELETEAPI, «Borrar la cuenta»).
6. La cuenta actual llega a los casos de uso, que deciden quién es el dueño de qué (`.claude/rules/api.md`).

### Cómo se construye (T6)

- **`SessionGuard`** (`accounts/adapters/http/session.guard.ts`) es el _guard_ global: `AppModule` lo registra con `APP_GUARD`, así que delante de cada ruta de cada módulo, también de las rutas de una prueba. Los pasos 2 y 3 son el caso de uso `AuthenticateAccount`, que llama a `verifyIdToken` con el token y con `checkRevoked` solo si la ruta lo pide, y busca la fila con el puerto `AccountRepository` y su adaptador de Kysely.
- **Cada ruta dice lo que pide** con un decorador de `shared/auth/access.ts`:
  - `@Public()`: cualquiera, y el _guard_ ni siquiera lee la cabecera. Solo `/health`, el alta y las rutas de `/public` (ADR-0018).
  - `@AllowUnverifiedEmail()`: sesión, con el correo verificado o sin verificar. Solo `GET /me` (T7).
  - Sin decorador: sesión y correo verificado. Es lo que niega por defecto.
  - `@RequireFreshSession()`: sesión, correo verificado y una sesión que Identity Platform dice que no se revocó, preguntado en esa misma petición (D-FRESHSESSION, más abajo).
  - `@RequireRecentSignIn()`: todo lo anterior, y un inicio de sesión de hace 5 minutos como mucho. Solo `DELETE /me` («Borrar la cuenta»).
- **La cabecera** tiene que ser exactamente `Bearer`, un espacio y el token, con los caracteres de RFC 6750. El esquema no distingue mayúsculas (RFC 7235). RFC 6750 admite más de un espacio, pero el único cliente es la web, que envía uno, así que cualquier otra forma responde 401 sin preguntar a Identity Platform. Node se queda con la primera de dos cabeceras `Authorization`.
- **La cuenta actual** llega al _handler_ con `@CurrentAccount()`, como `SignedInAccount` (`shared/auth/signed-in-account.ts`): el `uid`, si el correo está verificado y `auth_time`. Nunca el token. Pedirla en una ruta pública es un error del código, y responde 500.
- **`HEAD`:** Fastify responde a `HEAD` con el _handler_ de `GET`, así que el _guard_ también está ahí.

### La sesión sin revocar: `@RequireFreshSession()` (D-FRESHSESSION, 2/12/2026)

**Lo decide el PO** el 1/12/2026, con la opción recomendada, tras los avisos de las revisiones del tramo 5: el _guard_ nunca pedía `checkRevoked`, y los casos de uso solo reciben la cuenta, nunca el token.

- **Un decorador nuevo, `@RequireFreshSession()`,** hace que el _guard_ verifique el token con `checkRevoked` en esa ruta. Una sesión revocada, o con su usuario desactivado o borrado, responde 401 `IDENTITY_TOKEN_REVOKED`, como cualquier otro token que Identity Platform no acepta. Después, como en cualquier ruta, la fila de la cuenta y el correo verificado.
- **El token nunca sale del _guard_.** El caso de uso recibe la cuenta, como en cualquier otra ruta, y no puede olvidarse de pedir la comprobación: la pide la ruta, y la matriz lo dice.
- **Es un nivel de acceso más de la matriz,** `fresh-session`, con sus pruebas: la del _guard_ contra la matriz envía además un token cuya sesión se revocó, que solo rechaza una ruta `fresh-session`; y el OpenAPI documenta en su 401 que la sesión revocada también se rechaza.
- **Solo dos rutas:** `PATCH /me/alias` (tramo 7) y `DELETE /me` (T13), que lo pide con `@RequireRecentSignIn()`. Por eso el cambio de alias tiene su propia ruta, y los cambios de la zona horaria y del onboarding (`PATCH /me`) no pagan la petición de más.
- **Solo `checkRevoked`.** El inicio de sesión reciente que pide «Borrar la cuenta» va en otro decorador, `@RequireRecentSignIn()`, que pide también `checkRevoked` (D-DELETEAPI, «Borrar la cuenta»): cambiar el alias no lo necesita.
- **Con el emulador,** el Admin SDK pregunta siempre por el usuario, así que las pruebas de integración no distinguen las dos verificaciones: lo ven las pruebas unitarias y HTTP, con el proveedor sustituto, que solo rechaza una sesión revocada con `checkRevoked`, como Identity Platform.

### La matriz de autorización

`shared/auth/authorization-matrix.ts` dice, para cada endpoint, lo que pide: `public`, `signed-in`, `verified`, `fresh-session` o `recent-sign-in`. Es la lista que el PO lee y revisa, y la fuente de la seguridad de cada operación del OpenAPI. Tres comprobaciones la mantienen cierta:

- **`pnpm openapi:generate` falla** con un endpoint que no está en ella, y lo nombra.
- **Una prueba compara la matriz con `apps/api/openapi.json`,** y falla si una nombra una operación que la otra no tiene.
- **Otra prueba envía a cada endpoint de la matriz** una petición sin sesión, una con el correo sin verificar, otra con el correo verificado, otra con la sesión revocada y otra con un inicio de sesión de hace más de 5 minutos, y falla si el _guard_ no responde lo que la matriz dice. Así, los decoradores de la ruta y la matriz no pueden decir cosas distintas.

**El OpenAPI declara el token** (`bearer`, de tipo `http`, con `bearerFormat: JWT`) y, en cada operación, `security`: vacía en las públicas, el token en las demás, que además documentan sus respuestas 401, 403 (con `verified`, `fresh-session` y `recent-sign-in`) y 503 con el cuerpo de los errores. En `recent-sign-in`, el 401 dice que se rechaza la sesión revocada, y el 403, el inicio de sesión que no es reciente.

## El cuerpo de los errores (T6)

**Lo elige Claude** el 30/11/2026 como elección técnica, y **el PO lo confirma** el mismo día, con la opción recomendada (D-ERRORBODY). El 401, el 403 y el 503 del _guard_ necesitan un cuerpo que la web pueda leer sin texto, y el 400 del alta llevará «el código de esa regla» (T7).

- **El cuerpo es `{ "statusCode": 401, "code": "IDENTITY_TOKEN_EXPIRED" }`, y nada más:** el estado HTTP y un código fijo de `CODES`. Es el contrato `ApiError` de `packages/contracts`, con la lista cerrada de los códigos que la API responde (`API_ERROR_CODES`), y el OpenAPI lo publica como `components.schemas.ApiError`, así que el cliente de la web tiene su tipo.
- **Los códigos y sus estados,** hoy:

  | Código | Estado | Cuándo |
  | --- | --- | --- |
  | `AUTHORIZATION_MISSING` | 401 | Sin cabecera `Authorization` |
  | `AUTHORIZATION_MALFORMED` | 401 | Con una cabecera que no es `Bearer <token>` |
  | `IDENTITY_TOKEN_INVALID` | 401 | Un token mal formado, también si su contenido no es un objeto JSON, mal firmado o de otro proyecto |
  | `IDENTITY_TOKEN_EXPIRED` | 401 | Un token caducado |
  | `IDENTITY_TOKEN_REVOKED` | 401 | La sesión terminó: revocada, o su usuario desactivado o borrado |
  | `ACCOUNT_NOT_FOUND` | 401 | Un token válido sin cuenta aquí |
  | `EMAIL_NOT_VERIFIED` | 403 | El correo sin verificar, en una ruta que lo pide |
  | `SIGN_IN_NOT_RECENT` | 403 | Un inicio de sesión de hace más de 5 minutos, en una ruta con `@RequireRecentSignIn()` (D-DELETEAPI) |
  | `IDENTITY_PROVIDER_UNAVAILABLE` | 503 | Identity Platform no respondió, ni en 10 s (D-VERIFYDEADLINE), o no se pudieron pedir a Google las claves con las que se comprueba la firma |

- **Por qué así:**
  - la web distingue «inicia sesión otra vez», «verifica tu correo» e «inténtalo más tarde» por el código, y sus textos salen del catálogo de G2, no del cuerpo;
  - el código es el mismo del `CodedError`, así que la respuesta, los registros y Sentry hablan del mismo fallo con la misma palabra;
  - un código fijo no puede llevar un token, un correo ni un `uid`;
  - `statusCode` se llama como en los cuerpos que NestJS ya da a un 404 o a un 500.
- **Dónde se decide:** el código de cada error está en `shared/http/error-answers.ts`, la única tabla de estados de la API. Sus claves son miembros de `CODES`, y el compilador rechaza un código del contrato sin estado o un estado de un código que no está en el contrato. Nuestro código solo lanza `CodedError` (`CLAUDE.md`), y el filtro global, `AnswerErrorsFilter` (`shared/http/answer-errors.filter.ts`), lo convierte en su respuesta.
- **El filtro extiende `ReportServerErrorsFilter`** (ADR-0006), que sigue informando a Sentry de lo que termina en 5xx:
  - un 4xx con código se responde como NestJS responde una `HttpException`: sin informar y sin registrar, porque es la respuesta esperada a una petición equivocada;
  - un 5xx con código llega a Sentry tal cual, con su código, y después se responde con su estado y su cuerpo, y se registra con su código y su pila;
  - todo lo demás sigue como antes: un `CodedError` sin estado en la tabla, como `IDENTITY_PROVIDER_FAILED`, responde 500 con el cuerpo de NestJS y llega a Sentry con su código.
- **Lo que no cubre:** un 404 de una ruta que no existe o un 500 sin código conservan el cuerpo de NestJS, fuera del contrato. La web los trata como un error sin código. T7 añade sus códigos a la lista, con el mismo cuerpo, sin los detalles de la validación («Las respuestas del alta», más abajo).
- **Un cuerpo que no es JSON** tampoco llega al contrato: Fastify lo rechaza antes que NestJS con su propio texto fijo, «Body is not valid JSON but content-type is set to 'application/json'», que nunca repite el cuerpo, y NestJS responde un 400 con ese texto, sin registrarlo ni informar (comprobado en T7 con Fastify 5.12.8 y NestJS 12.6.3). Un cuerpo JSON que no es el del contrato sí responde con el contrato: 400 `REQUEST_BODY_INVALID` (T7).

## El alta con invitación, por la API

Una sola petición pública lleva el código, el correo, la contraseña, el alias y la zona horaria. La API:

1. **Comprueba las reglas en el dominio:** la forma del código, la del correo, la política de la contraseña, con el alias y el correo de la misma petición como palabras del contexto (D-PASSWORD, D-PASSWORD15 y D-PASSWORDWORDS), las del alias (ADR-0013) y que la zona es IANA (D-TZ). Un fallo responde 400 con el código de esa regla, que la web pinta en su campo.
2. **Abre una transacción** y, dentro de ella:
   1. **Gasta el código:** `UPDATE` de la invitación con ese _hash_, sin usar, sin caducar y con menos de tres altas fallidas por un correo que ya tenía cuenta. Si no cambia ninguna fila, lee la invitación para decir si estaba usada, agotada, caducada o no existe, en ese orden (D-INVITECODE y D-CODEATTEMPTS), y deshace.
   2. **Reserva el alias:** inserta su clave en la tabla de claves (ADR-0013). Si ya existe, deshace y responde que no está disponible.
   3. **Inserta la cuenta** con un `uid` que genera la propia API, su alias y su zona horaria.
   4. **Crea el usuario en Identity Platform** con ese `uid`, el correo y la contraseña (`createUser` acepta el `uid`, de 1 a 128 caracteres). Si falla, deshace: el código no se gasta y el alias queda libre. Si no respondió, después borra el usuario que pudo crear (D-SIGNUPORPHAN, más abajo).
3. **Si `createUser` falló porque el correo ya tiene cuenta, cuenta el intento fuera de la transacción deshecha** (D-CODEATTEMPTS): una sola sentencia, que se confirma sola, suma uno al contador de esa invitación si sigue sin usar, y devuelve el total. Dentro de la transacción, el `ROLLBACK` lo desharía. Con tres, el código queda agotado, y la respuesta lleva a la vez el error del correo y el del código agotado (G2 § 15, c6). Los demás fallos no cuentan: ni un alias ocupado, ni una contraseña corta, ni un error de Identity Platform.
4. **Confirma la transacción.** Si eso falla con el usuario ya creado, lo borra (`deleteUser`). Si también falla eso, informa a Sentry con un `CodedError` y nada más: ese usuario no entra, porque no tiene cuenta aquí (punto 3 del _guard_).
5. Responde 201, y la web inicia sesión con ese correo y esa contraseña.

**Por qué en este orden:** lo que falla más a menudo, el código y el alias, se comprueba antes de crear nada en Identity Platform. Dentro de la transacción, el código y el alias quedan bloqueados, así que dos altas a la vez no pueden gastar el mismo código ni quedarse el mismo alias. Y solo hay que compensar en el caso raro de que falle la confirmación.

**Lo que cuesta:** la transacción sigue abierta mientras Identity Platform responde, unos cientos de milisegundos, con una conexión del _pool_ y la fila de la invitación bloqueadas. Con el tráfico de la demo no importa.

**Como mucho dos altas a la vez en cada instancia:** lo decide el PO el 1/12/2026, tras la revisión. Con un Identity Platform lento, no caído, el SDK puede tardar unos dos minutos con sus reintentos, y cada alta en curso retiene una de las 5 conexiones del _pool_ (`MAX_CONNECTIONS`). Sin límite, unas pocas altas a la vez se quedarían con todas, y las demás rutas fallarían tras esperar 10 s una conexión. Con dos, quedan siempre tres para el resto. La tercera alta responde al momento 503 con `SIGNUP_BUSY` («inténtalo más tarde»): no toca la invitación ni cuenta como intento. El orden de arriba no cambia. El límite está en el caso de uso, después de las reglas del dominio, que no usan el _pool_, y antes de abrir la transacción.

**La invitación guarda lo mínimo:** el _hash_ SHA-256 del código, cuándo se creó, cuándo caduca (14 días), cuándo se usó y cuántas altas fallaron porque el correo ya tenía cuenta (D-CODEATTEMPTS). T3 añade ese contador a su migración. Ni el correo de la persona invitada ni la cuenta que creó. El código es aleatorio, así que su _hash_ no se puede adivinar probando, y una copia de la base de datos no sirve para darse de alta. El script con el que el PO crea códigos los enseña una sola vez (T9).

**La forma del código** (T4, en `packages/domain/src/invitation/invitation-code.ts`):

- **24 símbolos de la base 32 de Crockford:** las cifras y las mayúsculas sin «I», «L», «O» ni «U», que se confunden con otras o se leen mal. Son 120 bits, 5 por símbolo.
- **Por qué 120 bits:** la tabla guarda un SHA-256 sin sal. NIST SP 800-63B solo admite guardar así un secreto de 112 bits o más; por debajo pide sal y un esquema de contraseñas (§ 3.1.2.2 de la revisión 4). Con 120 bits, probarlos todos contra una copia de la tabla no es posible.
- **Se enseña en seis grupos de cuatro,** separados por guiones: `0123-4567-89AB-CDEF-GHJK-MNPQ`.
- **Al leerlo,** se quitan los espacios y los guiones, se pasa a mayúsculas, y una «I» o una «L» se leen como «1» y una «O» como «0». Solo cuentan las letras y las cifras ASCII, para que ningún otro carácter se convierta en una de ellas al pasar a mayúsculas, como «ß» en «SS». Lo que no queda en 24 símbolos del alfabeto es un código no válido (`alta.codigo.error.no_valido`), sin buscarlo en la tabla.
- **Cada símbolo sale de un byte aleatorio,** que da el script de T9: 256 es 8 × 32, así que ninguno sale más que otro. La API calcula el SHA-256 de la forma canónica en UTF-8, con un puerto suyo, porque el dominio no tiene funciones de _hash_ (ADR-0004).

**El script de las invitaciones** (T9, 2/12/2026): `npm run invitation:create`, en `apps/api`, con `DATABASE_URL` y nada más. No habla con Identity Platform.

- **El caso de uso `CreateInvitation`** pide 24 bytes al puerto `RandomBytes` (`randomBytes` de Node), construye el código con `invitationCodeFromRandom`, toma el instante del puerto `Clock` y la caducidad de `invitationExpiresAt`, y guarda el SHA-256 de la forma canónica con el mismo `InvitationCodeHash` del alta. Solo devuelve el código cuando la fila ya está guardada.
- **Lo enseña una sola vez,** en seis grupos de cuatro, con el instante en que caduca. Nada lo guarda en claro: ni la tabla, ni un archivo, ni el registro. Tampoco escribe nunca `DATABASE_URL`: si falta o no sirve, dice su código (`DATABASE_URL_MISSING` o `DATABASE_URL_INVALID`).
- **Con el reloj de quien lo ejecuta.** Si va por delante del de la API, el código responde `INVITATION_CODE_INVALID` hasta que la API lo alcanza («El alta por HTTP»).
- **Un código por ejecución,** sin `ON CONFLICT`: dos códigos de 120 bits no coinciden, y si coincidieran, la clave primaria rechazaría el segundo en lugar de dar un código que ya tiene otra persona.
- **Las pruebas:** unitarias del caso de uso, con bytes y reloj elegidos; y de integración contra Postgres, que leen el código de la salida, comprueban la fila y la gastan con el mismo `spendInvitation` del alta, también escrita en minúsculas.

**La contraseña pasa una vez por la API,** en esta petición, para dársela a Identity Platform. Nunca se guarda, ni se registra, ni se compara, y Sentry no recibe cuerpos de petición (ADR-0006). **Lo decide el PO** (D-SIGNUPPASS, 25/11/2026): la API recibe la contraseña por HTTPS en el alta y se la pasa a Identity Platform; nunca la guarda ni la registra. **Una prueba lo demuestra** (T5 o T7): un alta con una contraseña reconocible, también cuando falla (el correo ya tiene cuenta, Identity Platform no responde o la API acaba en 5xx), y ni la salida de los registros de la API ni los eventos del Sentry falso (`apps/api/test/shared/observability/fake-sentry.ts`) la contienen.

**Un correo que ya tiene cuenta** hace fallar `createUser`, y el alta lo dice (G2 § 15, c6). Un mensaje neutro del todo no es posible cuando la persona elige su contraseña al darse de alta: le bastaría con probar a iniciar sesión con ella. **Es un desvío del criterio de AUTH-1**, que solo alcanza a quien tenga un código sin usar. El código no se gasta, para que quien se equivocó de correo pueda corregirlo, pero el intento cuenta: al tercero se agota (D-CODEATTEMPTS), así que un código sirve para probar como mucho tres correos. La documentación de Identity Platform lo reconoce: con la protección contra la enumeración de correos activada, el alta sigue devolviendo `EMAIL_EXISTS`, y recomienda tomar medidas en las altas. Aquí, las medidas son la invitación y ese límite de tres. **El PO acepta el desvío** (D-EMAILEXISTS, 25/11/2026; G2-N21 cerrado).

### El alta por HTTP (T7)

**Elecciones técnicas de Claude** en el tramo 6 de M2, el 1/12/2026, que el orquestador da por buenas antes de construirlas.

- **La ruta es `POST /accounts`:** crea una cuenta en la colección de las cuentas. Es `@Public()` y está en la matriz de autorización como `public`. La cuenta de quien ya tiene sesión será `/me` (tramo 7), así que ninguna ruta con sesión toma de la dirección el id de una cuenta.
- **El cuerpo** (`signUpRequestSchema`, en `packages/contracts`) tiene los cinco campos del punto 1, como textos, y nada más: `invitationCode`, `email`, `password`, `alias` y `timeZone`, tal como los escribió la persona. El contrato solo comprueba que cada uno es un texto. Las reglas de cada campo son las del dominio, para que cada rechazo nombre la suya.
- **Un cuerpo que no es el del contrato** responde 400 `REQUEST_BODY_INVALID` y nada más. Lo hace `@ContractBody` (`shared/http/contract-body.ts`), con el _pipe_ de NestJS para esquemas estándar y un rechazo propio. El rechazo de NestJS respondería con los mensajes de Zod, que nombran los campos y las reglas, y un código fijo no puede llevar ningún valor. Un cuerpo que no es JSON lo rechaza Fastify antes («El cuerpo de los errores»).
- **La respuesta 201 es `{ alias, timeZone }`,** tal como se guardaron: el alias en su forma guardada, en minúsculas y en NFC, y la zona como la nombra `Intl`, que puede no ser la que se envió (Node 24 guarda Asia/Kolkata como Asia/Calcutta). Es lo único que la web no puede saber de antemano. Nada más, porque la web inicia sesión a continuación con lo que escribió la persona, y lee el resto de la cuenta de `GET /me`.
- **El dominio comprueba la forma del correo** (`parseEmail`, en `packages/domain/src/email/email.ts`), antes que la contraseña, para que Identity Platform nunca rechace un correo que la API dejó pasar. Su rechazo acabaría en un 500 sin rastro del motivo, como avisó la revisión de T5.
  - Una sola «@», con átomos de letras, cifras y los símbolos que RFC 5322 admite sin comillas delante, unidos por un punto. Detrás, dos etiquetas o más de letras, cifras y guiones, sin guion en los extremos.
  - Solo ASCII, como el campo `type="email"` de un navegador.
  - Como mucho 64 caracteres antes de la «@», 63 en cada etiqueta y 254 en total (RFC 5321).
  - El correo no se cambia: se pasa a Identity Platform tal como llegó.
- **Un código creado después de ahora** no se puede gastar: el `UPDATE` exige `created_at <= now`, para que la restricción `invitations_used_in_time` no falle si el reloj del script de T9 va por delante del de la API. El dominio lo da por válido, así que la API responde que el código no es válido. Funcionará un momento después.
- **Los puertos del caso de uso `SignUp`:**
  - `SignUpStore`, con `inTransaction` como frontera de la transacción, para que `application` no conozca Kysely, y el contador de D-CODEATTEMPTS fuera de ella;
  - `InvitationCodeHash`, el SHA-256 del punto anterior;
  - `AccountIds`, un UUID aleatorio para cada cuenta;
  - `Clock` (`shared/clock/clock.ts`), el instante con el que se gasta el código y empieza la cuenta de los 30 días del alias (D-ALIASFIRST).
- **D-SIGNUPPASS, por HTTP:** `test/integration/accounts/sign-up.test.ts` envía en todas sus altas la misma contraseña reconocible, también en las que fallan y en las que acaban en 5xx, y después de cada una comprueba que no está en la respuesta, en lo que la API escribió en `stdout`, `stderr`, la consola o su _logger_, ni en lo que llegó al Sentry falso.

### Las respuestas del alta (T7)

Todas con el cuerpo `{ statusCode, code }` del contrato, salvo los 500, que conservan el cuerpo de NestJS y llegan a Sentry con su código. **Los estados los elige Claude**, porque este ADR no los fijaba, con un criterio por clase:

- **400:** la petición está mal, y cambiarla lo arregla. La web pinta el error en su campo.
- **410:** la invitación existió y ya no sirve. Repetir la petición no cambia nada.
- **409:** lo que se pide es de otra persona.
- **503:** Identity Platform no respondió. Repetir más tarde puede funcionar, y no se guardó nada.

| Estado | Código | Cuándo |
| --- | --- | --- |
| 201 | — | La cuenta se creó |
| 400 | `REQUEST_BODY_INVALID` | El cuerpo no es el del contrato |
| 400 | `INVITATION_CODE_INVALID` | El código no tiene su forma, ninguna invitación lo tiene, o se creó después de ahora (`alta.codigo.error.no_valido`) |
| 400 | `EMAIL_INVALID` | El correo no tiene la forma de una dirección |
| 400 | `PASSWORD_TOO_SHORT`, `PASSWORD_TOO_LONG` y `PASSWORD_CONTAINS_CONTEXT` | La contraseña tiene menos de 15 caracteres, más de 4.096, o contiene «cocotta», el alias o el correo |
| 400 | `ALIAS_INVALID_CHARACTERS`, `ALIAS_TOO_SHORT`, `ALIAS_TOO_LONG`, `ALIAS_MISPLACED_DOT` y `ALIAS_RESERVED` | Las reglas 1 a 4 del alias (ADR-0013 § 2) |
| 400 | `TIME_ZONE_INVALID` | La zona no es una zona IANA que la API conozca |
| 410 | `INVITATION_USED`, `INVITATION_SPENT` e `INVITATION_EXPIRED` | La invitación ya dio de alta una cuenta, la agotaron tres correos con cuenta o caducó, en ese orden |
| 409 | `ALIAS_UNAVAILABLE` | La clave del alias ya existe: activa, retirada o confundible (regla 5 de ADR-0013 § 2) |
| 409 | `IDENTITY_EMAIL_EXISTS` | El correo ya tiene cuenta en Identity Platform. Cuenta el intento |
| 409 | `IDENTITY_EMAIL_EXISTS_INVITATION_SPENT` | Lo mismo, en el tercer intento, que agota el código |
| 503 | `IDENTITY_PROVIDER_UNAVAILABLE` | Identity Platform no respondió, o el SDK repitió la petición y encontró su `uid` ya creado, y el usuario que pudo crear se borró o nunca existió (D-SIGNUPORPHAN) |
| 500 | `IDENTITY_PROVIDER_FAILED` | Identity Platform rechazó el alta por otro motivo |
| 500 | `SIGNUP_NOT_COMMITTED` | La confirmación falló con el usuario creado, y se borró |
| 500 | `SIGNUP_USER_ORPHANED` | La confirmación falló, o `createUser` no respondió o encontró su `uid` ya creado, y tampoco se pudo borrar el usuario. También con Identity Platform caído del todo |

Los dos 500 del alta no están en el contrato: la web no puede hacer nada distinto con ellos, y su código es para Sentry.

**Los dos errores del tercer intento, en un solo código.** Al tercer intento con un correo que ya tiene cuenta, la respuesta tiene que llevar a la vez el error del correo y el del código agotado (G2 § 15, c6). El cuerpo sigue siendo `{ statusCode, code }`, con un código más, `IDENTITY_EMAIL_EXISTS_INVITATION_SPENT`, que la web lee como los dos y pinta cada uno en su campo. Así el contrato no cambia de forma, la lista de códigos sigue cerrada y el código sigue siendo el mismo en la respuesta, los registros y Sentry. La otra opción, una lista de códigos en el cuerpo, cambiaría la forma del contrato para un solo caso.

**Dos intentos a la vez en el último:** el contador suma con `least(taken_email_attempts + 1, 3)`, así que nunca pasa de 3, como pide la restricción `invitations_taken_email_attempts_range`. Cada respuesta dice que el código se agotó: con el código combinado, o con `INVITATION_SPENT` si el otro intento ya lo había agotado antes de que este gastara el código. Una prueba de integración lo comprueba con dos altas a la vez.

### Sin respuesta de `createUser` (D-SIGNUPORPHAN)

**Lo decide el PO** el 1/12/2026, con la opción recomendada, «Borrarlo al fallar», y lo amplía el mismo día, también con las opciones recomendadas, «Limpiarlo igual» y «Mantener el 500». Identity Platform pudo crear el usuario sin que la API lo sepa en dos casos de `createUser`:

- **sin respuesta** (`IDENTITY_PROVIDER_UNAVAILABLE`);
- **con su `uid` ya creado** (`auth/uid-already-exists`, que el adaptador traduce a `IDENTITY_UID_EXISTS`). El Admin SDK repite una creación cuya respuesta se perdió con un `ECONNRESET`, y la repetición encuentra el usuario que creó la primera. El `uid` es aleatorio y lo genera esta alta, así que no hay otra forma de encontrarlo ocupado.

Sin esto, el alta se deshacía y ese usuario se quedaba sin cuenta aquí: el _guard_ lo rechaza, pero su correo respondía después que ya tenía cuenta, para siempre.

- **Después del `ROLLBACK`, el caso de uso borra ese usuario por su `uid`.** Es seguro: el `uid` lo generó esta alta, así que no puede ser de otra persona.
- **Si se borra, o no existía** (`IDENTITY_USER_NOT_FOUND`), la respuesta es 503 `IDENTITY_PROVIDER_UNAVAILABLE` en los dos casos, y repetir más tarde puede funcionar. `IDENTITY_UID_EXISTS` nunca llega a una respuesta, así que no está en el contrato.
- **Si el borrado también falla,** se trata como una confirmación fallida: 500 `SIGNUP_USER_ORPHANED`, que llega a Sentry con su código y nada más, ni el correo, ni la contraseña, ni el `uid`.
- **Con Identity Platform caído del todo, se mantiene el 500** («Mantener el 500»). Tampoco se puede borrar, así que cada alta de ese rato responde 500 `SIGNUP_USER_ORPHANED`, y no 503: la API no puede saber si el usuario llegó a crearse.
- **Lo que ve quien opera** (revisión del tramo 6, 1/12/2026, decide el PO): **Sentry avisa con al menos un evento, no con uno por alta.** Su integración Dedupe descarta un evento idéntico al anterior, así que una racha de altas afectadas llega como uno. **El registro de la API sí escribe una línea con el código por cada alta,** y ahí se cuentan. Ningún evento lleva el `uid`, así que tampoco dirían a quién borrar: **los huérfanos se encuentran comparando los usuarios de Identity Platform con la tabla de cuentas,** un procedimiento a mano que está en la [guía](../despliegue.md#m2-13-los-usuarios-y-las-filas-sueltos). En una demo con invitación son pocas cuentas, y un comando nuevo no compensa.
- **Solo en esos dos casos.** `IDENTITY_EMAIL_EXISTS`, `IDENTITY_PROVIDER_FAILED` y los demás fallos siguen igual: el usuario de un correo que ya tiene cuenta es de otra persona.
- **Sin plazo propio para `createUser`.** Una petición abandonada podría crear el usuario después del borrado, y el huérfano volvería. El plazo de D-VERIFYDEADLINE es solo para verificar el token.
- **La prueba de integración** pone un _proxy_ entre el Admin SDK y el emulador (`test/integration/support/identity-proxy.ts`). El emulador crea el usuario, y el _proxy_ cierra la conexión en lugar de devolver su respuesta.
  - Si pierde todas las respuestas, el SDK repite la petición 4 veces tras `ECONNRESET`, con unos 7 s de esperas, y termina con un error de red.
  - Si pierde solo la primera, la repetición responde `auth/uid-already-exists`.
  - En los dos casos, la prueba comprueba que el usuario ya no existe.

### Cómo da de alta la web (T11.3)

**Decide:** Claude, en T11.3, con el reparto del orquestador; D-SIGNUPPASS, D-CODEATTEMPTS, D-SIGNUPBUSY y D-SIGNUPBUSYTEXT son del PO, y los textos, de G2 § 15.

- **Las reglas, antes de enviar** (`features/sign-up/sign-up.ts`): la web comprueba cada campo con la regla del dominio que también aplica la API, y pinta a la vez el error de cada uno que falla, sin enviar nada: la forma del código (`parseInvitationCode`), la del correo (`parseEmail`), la contraseña (`checkPassword`, con el alias y el correo escritos como palabras del contexto, como la API) y el alias (`parseAlias`). No es la barrera: la API las vuelve a comprobar. Una contraseña por encima de 4.096 caracteres, que el campo no deja escribir y que no tiene texto (D-PASSWORDCAP), no se envía y da `comun.error_servidor`.
- **La petición:** `POST /accounts` con el cliente generado y los cinco campos del contrato, los cuatro tal como se escribieron (el alias ya en minúsculas, D-ALIASLOWER) y la zona del dispositivo que la nota de c4 nombra (D-TZ). Nadie tiene sesión en c4, así que no lleva token.
- **Si el navegador no sabe su zona** (D-TZFALLBACK, **lo decide el PO** el 7/12/2026; responde a un hallazgo de la revisión del tramo 13): `Intl` puede dar `Etc/Unknown`, o ninguna, y entonces no sabe nombrarla y la API la rechazaría con `TIME_ZONE_INVALID`. c4 nunca falla por eso (`features/sign-up/device-zone.ts`): si la zona falta, es `Etc/Unknown` o la regla del dominio (`parseTimeZone`) no la acepta, enseña y envía `Europe/Madrid`, la zona de las cuentas de demo, que la persona puede cambiar en Ajustes (T12, D-TZPICK). Si `Intl` no sabe nombrar una zona válida, el nombre es su identificador.
- **El texto de cada respuesta sale de su `code`,** leído con `apiErrorCode`, nunca del cuerpo:

  | Código | c4 |
  | --- | --- |
  | `INVITATION_CODE_INVALID`, `INVITATION_USED`, `INVITATION_SPENT` e `INVITATION_EXPIRED` | En el código: `alta.codigo.error.no_valido`, `.usado`, `.agotado` y `.caducado` |
  | `EMAIL_INVALID` e `IDENTITY_EMAIL_EXISTS` | En el correo: `cuenta.correo.error.formato` y `alta.correo.error.no_disponible` |
  | `IDENTITY_EMAIL_EXISTS_INVITATION_SPENT` | Los dos a la vez: `alta.correo.error.no_disponible` en el correo y `alta.codigo.error.agotado` en el código (D-CODEATTEMPTS); el foco va al código, el primero de la pantalla |
  | `PASSWORD_TOO_SHORT` y `PASSWORD_CONTAINS_CONTEXT` | En la contraseña: `cuenta.contrasena.error.corta` y `.contexto` |
  | Los cinco de las reglas del alias y `ALIAS_UNAVAILABLE` | En el alias: su `alias.error.*` |
  | `SIGNUP_BUSY` | Encima de «Crear la cuenta»: `alta.error.ocupado` (D-SIGNUPBUSYTEXT), sin marcar ningún campo y con lo escrito intacto |
  | `REQUEST_BODY_INVALID`, `TIME_ZONE_INVALID` y `PASSWORD_TOO_LONG` | `comun.error_servidor`, y se informa `SIGN_UP_REQUEST_REFUSED`: ningún campo lo arregla, porque lo escribió la web y no la persona |
  | 503 `IDENTITY_PROVIDER_UNAVAILABLE`, los 500 y cualquier código que esta compilación no conozca | `comun.error_servidor`, sin informar: es el estado de la API, y la API ya informa de sus 500 |
  | Ninguna respuesta, o una que no es JSON | `comun.sin_conexion`, sin informar; un cuerpo que no es JSON da `comun.error_servidor` y se informa como `API_CONTRACT_MISMATCH` |

- **Tras el 201,** la web inicia sesión con el correo y la contraseña escritos, con `signIn` de la sesión, y después pide el primer correo de verificación con `sendEmailVerification` de la sesión, que c7 nunca envía. Entonces abre c7, en el lugar de c4 en el historial, como dice el recorrido de G2 § 15. No pide `GET /me`: la cuenta acaba de crearse sin verificar, así que su destino es c7, y c7 ya pregunta a la API con «Ya lo verifiqué». Mientras tanto, c4 retiene su ruta (ADR-0012).
- **Si algo falla después del 201** (D-SIGNUPAFTER201, **lo decide el PO** el 7/12/2026, con las dos opciones recomendadas). La cuenta ya existe y su código está gastado, así que c4 nunca vuelve a enviar el alta: respondería que el código ya se usó.
  - **Si falla el inicio de sesión** («Ir a c1 con el correo»): c4 abre c1 en su lugar del historial, con el correo escrito en el estado del historial (`typedEmailState`), nunca en la dirección, y sin texto nuevo. c1 empieza con ese correo en su campo, lo quita del historial en cuanto lo lee, como c8, y desde allí la persona inicia sesión y va a c7. Solo se informa `IDENTITY_SIGN_IN_FAILED` cuando es un fallo del código: ni la red, ni el SDK que no llegó, ni el que ya informó la sesión al arrancar, ni el freno lo son.
  - **Si falla el primer correo** («Ir a c7 igualmente»): c4 abre c7 igualmente, porque la sesión ya está abierta y c7 ofrece «Reenviar el correo». Como en c7, solo se informa `IDENTITY_VERIFICATION_FAILED`; ni el freno, ni la red, ni una sesión que terminó mientras tanto.
- **Si se pierde la respuesta de un alta que sí se creó** (D-SIGNUPLOSTRESPONSE, **lo decide el PO** el 7/12/2026, «Arréglalo ahora así»; responde a R4-SIGNUP-RETRY-AMBIGUOUS de la revisión nativa de T11.3). La red puede perder la respuesta después de que la API cree la cuenta y gaste el código: c4 dice `comun.sin_conexion`, y el siguiente envío recibe una negativa que solo explica ese éxito. Por eso, cuando un envío anterior de la misma pantalla no tuvo respuesta, c4 no se queda con esa negativa: inicia sesión con lo escrito en ese momento, sin repetir el alta.
  - **Las negativas que lo disparan,** por el orden del alta de arriba: `INVITATION_USED` (el mismo código, que se gasta antes que nada), `ALIAS_UNAVAILABLE` (otro código con el mismo alias, que se reserva antes de crear el usuario), `IDENTITY_EMAIL_EXISTS` e `IDENTITY_EMAIL_EXISTS_INVITATION_SPENT` (otro código y otro alias con el mismo correo). `INVITATION_SPENT` no: un código usado responde `INVITATION_USED` antes, así que solo lo agotan otros correos. Las demás, como un código caducado o una contraseña corta, tampoco.
  - **Si inicia sesión,** la cuenta era suya, y sigue como tras un 201: pide el primer correo, salvo que el correo ya esté verificado, y abre c7 (D-SIGNUPAFTER201 vale para sus fallos).
  - **Si Identity Platform rechaza las credenciales o frena los intentos,** queda la negativa en su campo, como sin la respuesta perdida, sin informar: es lo esperado cuando el código, el alias o el correo son de otra persona. Otro fallo del SDK también deja la negativa, y se informa `IDENTITY_SIGN_IN_FAILED`.
  - **Si el inicio de sesión tampoco tiene respuesta,** c4 dice `comun.sin_conexion`, que es cierto: todavía no se sabe si la cuenta es suya, y el siguiente envío lo vuelve a intentar.
  - **Lo que se guarda:** solo que un envío de esa pantalla no tuvo respuesta, mientras sigue abierta. Nada de lo escrito, tampoco la contraseña (D-SIGNUPPASS).
  - **Cuándo se olvida:** nunca, mientras la pantalla sigue abierta: cada negativa posterior de las cuatro vuelve a iniciar sesión. El arreglo de R4-001 de la revisión nativa del 7/12/2026 la olvidaba cuando Identity Platform rechazaba las credenciales, y **se deshizo el mismo día, con el OK del PO**, por un hallazgo de la revisión del tramo 13: lo escrito ahora puede no ser lo del envío perdido. Si la persona crea la cuenta con una contraseña y se pierde la respuesta, prueba otra y la rechazan, y vuelve a la primera, esa tercera vez tiene que iniciar sesión. Distinguirlo exigiría guardar la contraseña del envío perdido, que D-SIGNUPPASS prohíbe. El coste: un intento más del freno de Identity Platform (D-BRUTE) por cada negativa, y solo después de una respuesta perdida.
- **La contraseña** se lee del formulario al enviarlo y va en la petición y al SDK, nada más: nunca entra en el estado de la página, en un resultado, en un error ni en `reportError` (D-SIGNUPPASS). Una prueba de la web lo comprueba con una contraseña reconocible en las respuestas que se informan.

## La cuenta de la sesión: `/me` (T7, tramo 7)

**Elecciones técnicas de Claude** del 2/12/2026, dentro de lo que deciden D-TZ, D-TZPICK, D-ONBOARDING, D-ONBOARDINGAJUSTES, D-ALIASFREQ, D-ALIASFIRST y D-FRESHSESSION.

- **Ninguna ruta de `/me` toma el id de una cuenta.** La cuenta sale siempre de la sesión, con `@CurrentAccount()`: no hay un id que cambiar, y un cuerpo que nombra otro campo, como `id`, responde 400 `REQUEST_BODY_INVALID` (los contratos son `z.strictObject`). Las pruebas de integración lo comprueban con dos cuentas: lo que hace una nunca llega a la fila de la otra.
- **Las rutas y lo que piden** (la matriz de autorización):

  | Ruta | Acceso | Para qué |
  | --- | --- | --- |
  | `GET /me` | `signed-in` (`@AllowUnverifiedEmail()`) | La cuenta, también con el correo sin verificar: la web sabe así que tiene que enseñar c7 |
  | `PATCH /me` | `verified` | La zona horaria, la respuesta de 17a, las elecciones de ACC-1 y la imagen de la persona, cada una por su lado |
  | `PUT /me/photo` | `verified` | Una foto propia como imagen de la persona ([ADR-0016](0016-fotos-de-las-recetas.md) § 5, [ADR-0018](0018-recetas-publicas.md)) |
  | `PATCH /me/alias` | `fresh-session` (`@RequireFreshSession()`) | El alias, una vez cada 30 días, con el anterior retirado para siempre (ADR-0013 § 7) |
  | `DELETE /me` | `recent-sign-in` (`@RequireRecentSignIn()`) | Borrar la cuenta, con la contraseña escrita otra vez justo antes («Borrar la cuenta») |

### Lo que responde `GET /me`

Lo que la web necesita para sus rutas (G2 § 15, «El recorrido»), para Perfil › Ajustes (c10 a c12) y para ACC-1 al iniciar sesión, y nada más (`meResponseSchema`, en `packages/contracts`):

| Campo | Qué es | Para qué |
| --- | --- | --- |
| `alias` | La forma guardada (ADR-0013) | c10, y los avisos de c11 y c13, que lo citan |
| `emailVerified` | Lo que dice el token de esta petición, no una columna | Enseñar c7 hasta que se verifique (D-PASSWORD) |
| `timeZone` | La zona en vigor en el instante de la petición, como la nombra `Intl` | `ajustes.zona.valor`, y comparar con la del dispositivo (c12) |
| `pendingTimeZone` | `{ timeZone, startsOn }`: el cambio que espera a su día, o `null` | `ajustes.zona.pendiente` (D-TZ) |
| `onboardingAnswer` | `gusto`, `diario` o `null` | Volver a preguntar 17a si falta, y enseñarla en Ajustes (D-ONBOARDING, D-ONBOARDINGAJUSTES) |
| `aliasChange` | `{ allowed, firstAllowedOn }`: si hoy se puede cambiar el alias, y desde qué día local | «Cambiar el alias» o `ajustes.alias.proximo` (D-ALIASFREQ) |
| `accessibility` | `{ theme, contrast, motion, textScale }`: las cuatro elecciones de ACC-1, o `null` mientras la cuenta no tenga | Al iniciar sesión, la cuenta sin elecciones adopta las del dispositivo, y la que las tiene manda (D-ACCSYNC) |

- **Lo que no va:** el id, que la web no necesita y el SDK ya tiene; el correo, que vive en Identity Platform y la web lee del SDK; la clave del alias, que nunca se enseña (ADR-0013); y `deletion_protected`, porque el error de la cuenta del README llega al intentar borrarla (T13).
- **ACC-1 viaja dentro de `/me`** (D-ACCSYNCAPI, elección técnica de Claude del 7/12/2026), sin una ruta propia: no necesita `checkRevoked`, y así llega en la misma lectura que ya hace el inicio de sesión. Los valores son los de `public/theme.js` en el dispositivo (ADR-0010), y el contrato los publica en `accessibilityChoicesSchema`. La columna `accounts.accessibility_preferences` los guarda con la versión de su forma, `v: 1`, que no sale de la API.
- **Los días son de la cuenta,** como texto `AAAA-MM-DD` (`z.iso.date()`), en la zona en vigor. La web los pinta con `{fecha, date, long}`.
- **Un cambio de zona que ya empezó** se enseña como la zona en vigor, sin escribir nada (`settleTimeZone`, en el dominio). La fila sigue con su cambio pendiente hasta el siguiente cambio de zona, que la asienta (`changeTimeZone`). Los 30 días del alias se cuentan en esa zona en vigor (ADR-0013 § 7).
- **Una cuenta borrada entre el _guard_ y la lectura** responde 401 `ACCOUNT_NOT_FOUND`, como habría respondido el _guard_.

### `PATCH /me`

- **El cuerpo** (`updateMeRequestSchema`) tiene tres campos opcionales: `timeZone`, un texto; `onboardingAnswer`, `gusto` o `diario`; y `accessibility`, las cuatro elecciones de ACC-1. El que falta se queda como estaba. La zona la comprueba el dominio, para que su rechazo tenga su código; la respuesta de 17a es una de dos opciones que la web elige, así que la comprueba el contrato, y el OpenAPI la publica como un `enum`.
- **ACC-1 llega entero** (D-ACCSYNCAPI): las cuatro elecciones, cada una con un valor del dispositivo, y nada más. Sustituyen a las que tenía la cuenta, y gana el último cambio (D-ACCSYNC). Un objeto al que le falta alguna, un valor desconocido, un campo de más o `null` responden 400 `REQUEST_BODY_INVALID`, como cualquier cuerpo fuera del contrato, y no escriben nada.
- **El orden:** primero las reglas del dominio, sin tocar la base de datos (`TIME_ZONE_INVALID`, 400). Después, una transacción que bloquea la fila de la cuenta (`SELECT … FOR UPDATE`), la lee y escribe solo lo que llegó. Con la fila bloqueada, dos cambios de la misma cuenta, o un cambio y un cambio de alias, esperan uno al otro y trabajan sobre lo que dejó el anterior. La zona escribe sus tres columnas juntas, así que las restricciones de la tabla siempre ven la zona y su cambio pendiente como los dejó el dominio.
- **La zona nueva vale desde el día local siguiente,** en la zona en vigor (D-TZ). Pedir la zona en vigor cancela un cambio pendiente; pedir otra sustituye al que esperaba.
- **Un cuerpo sin campos no cambia nada,** como un _merge patch_ vacío (RFC 7396): responde la cuenta tal como está, sin abrir una transacción.
- **La respuesta 200** es la cuenta, como en `GET /me`, para que la web no tenga que volver a pedirla.
- **Las respuestas:** 200; 400 `REQUEST_BODY_INVALID` o `TIME_ZONE_INVALID`; y las del _guard_ (401, 403 y 503).

### Cómo pregunta el onboarding la web (T11.4)

**Decide:** Claude, en T11.4, con el reparto del orquestador; D-ONBOARDING, D-ONBOARDINGROUTE y D-ONBOARDINGNEXT son del PO, y los textos, de G2 § 4. La ruta y las pantallas están en ADR-0012.

- **17a guarda solo la respuesta** (`features/onboarding/onboarding.ts`): `PATCH /me` con `{ onboardingAnswer }` y el cliente generado, nunca con la zona. La respuesta vive en la página hasta que «Continuar» la guarda; salir antes no guarda nada, y la cuenta sigue con `null` (D-ONBOARDINGROUTE).
- **Las respuestas, por su resultado,** como en c7:

  | Lo que pasa | 17a |
  | --- | --- |
  | 200 con la cuenta del contrato | A la portada, en el lugar de 17a (D-ONBOARDINGNEXT) |
  | Ninguna respuesta, o un token que el SDK no pudo dar | `comun.sin_conexion`, con la opción elegida |
  | Cualquier respuesta de error, también el 401, que además marca la sesión `expired` y trae c15 | `comun.error_servidor`, sin informar: la persona eligió una de las dos opciones, así que nada de lo que hizo está mal |
  | 200 que no es JSON, o fuera del contrato | `comun.error_servidor`, informado como `API_CONTRACT_MISMATCH` |

- **Dónde se lee `onboardingAnswer`:** c1 y c7 ya piden `GET /me`, así que lo leen de la misma respuesta, sin otra petición. c9 no la pedía, y la pide al pulsar «Continuar» con sesión.
- **Si el correo de c7 pasa a verificado por otro camino,** como el enlace abierto en otra pestaña, o si c7 se abre con el correo ya verificado, c7 pide `GET /me` con `continuePath`, la misma función de «Continuar» de c9, con sus dos botones inactivos mientras tanto, y lleva en su lugar a 17a mientras `onboardingAnswer` es `null`, o a la portada. Si la API no puede decirlo, va a la portada, como antes, y solo informa de la respuesta fuera del contrato. Antes iba siempre a la portada y se saltaba 17a hasta el siguiente inicio de sesión (hallazgo de la revisión del tramo 13, arreglado con el OK del PO el 7/12/2026).
- **Si c9 no puede leer la cuenta,** sin red, con una respuesta de error o fuera del contrato, «Continuar» lleva a la portada, como antes de T11.4. **Elección técnica de Claude:** el correo ya está verificado, y la cuenta sin respuesta vuelve a ver la pregunta en su siguiente inicio de sesión (D-ONBOARDING), así que no se pierde nada. Solo la respuesta fuera del contrato se informa.
- **La cuenta del README** queda sin respuesta tras cada restauración (D-READMERESTORE), así que cada visitante de la demo ve 17a al iniciar sesión hasta que alguien la responde. Las e2e que inician sesión con ella y esperan la portada o la vuelta le dan una respuesta antes con `answerReadmeOnboarding` (`e2e/support/readme-account.ts`), una vez por proceso de Playwright, porque tratan de otras pantallas; `readmeCredentials` solo lee el correo y la contraseña del README, sin escribir nada.

### `PATCH /me/alias`

Lleva `@RequireFreshSession()`, porque retira el alias anterior para siempre (D-FRESHSESSION), y sigue el orden de ADR-0013 § 7. El cuerpo es `{ alias }` (`changeAliasRequestSchema`), tal como lo escribió la persona; la respuesta 200 es la cuenta, como en `GET /me`, con el alias nuevo y el día desde el que se podrá volver a cambiar.

1. **Las reglas 1 a 4 del alias en el dominio** (ADR-0013 § 2), antes de tocar nada, cada una con su código de 400, los mismos del alta.
2. **Una transacción que bloquea la fila de la cuenta** (`SELECT … FOR UPDATE`). Dos cambios a la vez de la misma cuenta esperan uno al otro: el segundo encuentra los 30 días empezados otra vez.
3. **La cuenta del README no cambia de alias** (D-READMEALIAS, «Las cuentas de demo»): 403 `ACCOUNT_PROTECTED`, sin tocar la tabla de claves, también si pide el alias que ya tiene, y pasen o no los 30 días. Lo dice su fila, así que se lee con el mismo bloqueo.
4. **El mismo alias no es un cambio.** Pedir el alias que la cuenta ya tiene, en su forma guardada, también en mayúsculas, responde 200 con la cuenta tal como está, sin tocar la tabla de claves ni la fecha del último cambio, aunque no hayan pasado los 30 días. Así, repetir la petición tras perder la respuesta no falla.
5. **Los 30 días,** en días locales de la zona en vigor, la misma cuenta que enseña `GET /me` (`aliasChange`): antes, 409 `ALIAS_CHANGE_TOO_SOON`, sin tocar la tabla de claves.
6. **La clave nueva entra en `alias_keys`** con `ON CONFLICT DO NOTHING`, la misma sentencia del alta (`alias-keys.ts`). Si ya está, 409 `ALIAS_UNAVAILABLE`: un alias en uso, uno retirado o uno confundible con cualquiera de los dos. **También la clave de la propia cuenta:** una forma confundible con el alias que ya tiene, como «rnarta» para «marta», es el mismo alias para ADR-0013 y no está disponible. Dos cuentas que piden a la vez la misma clave no se la quedan las dos: la segunda inserción espera a la primera.
7. **La cuenta apunta a la clave nueva** (`alias`, `alias_key` y `alias_changed_at`, con el instante del puerto `Clock`). La anterior se queda en `alias_keys`, retirada: nada la saca de ahí, y un _trigger_ de la tabla lo impediría igual.

**`ALIAS_CHANGE_TOO_SOON` responde 409, elección técnica de Claude del 2/12/2026.** Lo que impide el cambio es el estado de la cuenta, su último cambio, y no la petición: cambiarla no lo arregla, como pide un 400, y repetirla después de la fecha sí funciona. RFC 9110 define el 409 como un conflicto con el estado actual del recurso que la persona puede resolver y volver a enviar. Se descarta el 403, que entonces solo significaba el correo sin verificar, así que la web no podía confundir los dos (desde T9 también lo responde la cuenta del README, siempre con su propio código, `ACCOUNT_PROTECTED`); el 429, que es para frenar el ritmo de las peticiones y que algunos clientes repiten solos; y el 422, que no usa ninguna otra respuesta de la API. **El cuerpo no lleva la fecha** (D-ERRORBODY): `alias.cambiar.espera` la toma de `aliasChange.firstAllowedOn` de `GET /me`, que la web ya tiene, o vuelve a pedirla si este cambio se le adelantó en otro dispositivo.

| Estado | Código | Cuándo |
| --- | --- | --- |
| 200 | — | El alias cambió, o era el que la cuenta ya tenía |
| 400 | `REQUEST_BODY_INVALID` | El cuerpo no es el del contrato |
| 400 | `ALIAS_INVALID_CHARACTERS`, `ALIAS_TOO_SHORT`, `ALIAS_TOO_LONG`, `ALIAS_MISPLACED_DOT` y `ALIAS_RESERVED` | Las reglas 1 a 4 del alias (ADR-0013 § 2) |
| 403 | `ACCOUNT_PROTECTED` | La cuenta del README, cuyo alias nadie puede cambiar (D-READMEALIAS) |
| 409 | `ALIAS_CHANGE_TOO_SOON` | No han pasado 30 días locales desde el último cambio o desde el alta (D-ALIASFREQ, D-ALIASFIRST) |
| 409 | `ALIAS_UNAVAILABLE` | La clave ya existe: en uso, retirada o confundible, también con el alias de la propia cuenta (regla 5) |
| 401 | `IDENTITY_TOKEN_REVOKED` y los demás del _guard_ | Sin sesión, o una sesión revocada (D-FRESHSESSION) |
| 403 | `EMAIL_NOT_VERIFIED` | El correo sin verificar |
| 503 | `IDENTITY_PROVIDER_UNAVAILABLE` | Identity Platform no respondió, ni en 10 s |

**La web cambia el alias en c11** (`/settings/alias`, T12.4): comprueba las reglas del dominio antes de enviar y manda `PATCH /me/alias`; cada 400 de las reglas y el 409 `ALIAS_UNAVAILABLE` salen en el campo, con los `alias.error.*` de c4; `ALIAS_CHANGE_TOO_SOON` pide `GET /me` para decir desde qué día (`alias.cambiar.espera`), porque su cuerpo no lo lleva; y `ACCOUNT_PROTECTED` sale como `alias.cambiar.protegido`, porque Ajustes enseña «Cambiar el alias» también en la cuenta del README (D-READMEALIASWEB). Cualquier otro rechazo es `comun.error_servidor`, y un 401 lo atiende la sesión (c15).

**Las pruebas de integración** cambian el alias a ambos lados de la medianoche local del día 30, con una cuenta dada de alta a las 00:30 de Madrid, cuando en UTC todavía es el día anterior; comprueban que el alias anterior no vuelve, ni para otra cuenta ni para la suya; y lanzan dos cambios a la vez, de dos cuentas al mismo alias y de una cuenta a dos alias, y solo uno gana.

## El alta desde el cliente, desactivada

- **Identity Platform deja desactivar dos acciones del cliente:** darse de alta y borrar la cuenta. Desactivadas, el SDK web recibe `auth/admin-restricted-operation`, y el Admin SDK y la consola siguen creando y borrando cuentas. Es `client.permissions` en la configuración («La configuración de Identity Platform», más abajo).
- **El alta, para que nadie pueda saltarse la invitación** llamando a Identity Platform con la clave pública de la web.
- **El borrado, para que nadie borre su usuario sin borrar su cuenta de aquí,** que dejaría el alias y los datos sin dueño. Borrar pasa siempre por la API.
- **La clave de la web no es un secreto.** La documentación de Firebase dice que solo identifica el proyecto y se puede incluir en el código, así que va en una variable `VITE_`. Recomienda limitar la cuota de `identitytoolkit.googleapis.com`, que se puede llamar con ella: en la guía es un paso opcional y sin cifra, porque una cuota agotada dejaría sin iniciar sesión a todo el mundo. La clave sí se limita a las dos API que usa la web y a dos direcciones: la de Pages y la de la página de Google, `https://<proyecto>.firebaseapp.com`, que llama con esa misma clave (D-EMAILPAGE). No es una barrera: cualquiera puede escribir a mano la cabecera `Referer`.

### La configuración de Identity Platform (T14)

**Está en un archivo,** [`tools/deploy/identity-platform.json`](../../tools/deploy/identity-platform.json), que el PO aplica con un solo `PATCH` y vuelve a leer para compararla ([guía](../despliegue.md#m2-2-la-configuración-desde-un-archivo)). Elección técnica de Claude del 15/12/2026, que el PO confirma al fusionar el PR.

| Campos | Valor | Qué decisión aplica |
| --- | --- | --- |
| `signIn.email` | Activado, con contraseña obligatoria | ADR-0003 |
| `client.permissions` | El alta y el borrado del cliente, desactivados | Este apartado |
| `passwordPolicyConfig` | `ENFORCE`, de 15 a 4.096 caracteres, sin requisitos de caracteres y sin forzar un cambio al iniciar sesión | D-PASSWORD15 |
| `emailPrivacyConfig` | La protección contra la enumeración de correos, activada de forma explícita | AUTH-2 |
| `notification.defaultLocale` | `es` | El idioma de la interfaz, por si una petición llega sin él |

- **Los nombres son los de la referencia REST.** La guía de Google de la política de contraseñas usa otros (`enforcementState`, `constraints`, `minLength`). Por eso leerla de vuelta es obligatorio.
- **El dominio de la web no está en el archivo,** porque depende de `PAGES_ORIGIN`: un segundo `PATCH` lo añade a `authorizedDomains`, sin quitar los que ya hay. Sin él, los correos con vuelta fallan (D-EMAILPAGE).
- **La CI no la aplica:** necesitaría permiso para cambiar la configuración, y quien escribe en `main` podría abrir el alta (ADR-0007).

## La verificación del correo

- **El Admin SDK no envía correos:** solo genera los enlaces, para enviarlos con un servidor propio. Para que los envíe Identity Platform (D-INVITE, sin Brevo), la web llama a `sendEmailVerification` justo después del primer inicio de sesión, y otra vez con «Reenviar el correo».
- **Por eso el puerto `IdentityProvider` no tiene ninguna operación de correo** (T5): la API solo lee `email_verified` del token. Una prueba de integración recorre con el emulador lo que hará la web: pide el correo, sigue el código de su enlace y comprueba que solo un token posterior dice `true`.
- **El límite de Identity Platform** es de 1.000 correos de verificación al día en el plan Spark y de 100.000 en Blaze, y crece con el número de usuarios.
- **El enlace del correo abre la página de Google** (siguiente apartado), que aplica el código y ofrece volver a la web. Al volver, la web pide un token nuevo, para que la API vea `email_verified: true` («El token que se queda atrás», más abajo). Con la página propia, c9, lo haría ella misma («Cómo verifica el correo la web»).

## Los enlaces del correo: la página de Google en M2 (D-EMAILPAGE)

**Lo decide el PO** el 16/12/2026. M2 usa la página de Google, `https://<proyecto>.firebaseapp.com/__/auth/action`. Seguir con ella o enviar los correos nosotros, con nuestro diseño y otro proveedor, se decide **al final del desarrollo**.

**Qué pasó.** El plan era una página propia: cambiar la dirección de los enlaces por `<PAGES_ORIGIN>/auth/action`, con `notification.sendEmail.callbackUri`.

- **Google no deja cambiarla.** El 16/12/2026, en el proyecto real, el `PATCH` respondió `400 EMAIL_TEMPLATE_UPDATE_NOT_ALLOWED`. Otras personas cuentan lo mismo desde 2026, también desde la consola de Firebase y sin respuesta oficial ([petición en Firebase](https://firebase.uservoice.com/forums/948424-general/suggestions/51705265-unable-to-update-action-url-subject-for-email-te) e [incidencia 10188 de `firebase-tools`](https://github.com/firebase/firebase-tools/issues/10188)). Así que añadir Firebase al proyecto, que no se puede deshacer, tampoco parece la solución.
- **La página de Google sí responde.** El mismo día dio 200 en nuestro proyecto, sin añadir Firebase. Su guion, `action.js`, tiene los textos en inglés y lee `continueUrl`, `lang` y `apiKey` de la dirección. El 16/12/2026, con enlaces de verdad, verificó el correo, cambió la contraseña y volvió a la web en los dos casos.

**Lo descartado para M2:** un proveedor de correo, como Brevo o Resend. Sería un tercero más con los correos de las personas, pediría un dominio propio y varias tareas, y la API tendría que poder crear enlaces de contraseña para cualquier cuenta.

**Lo que cambia para la persona:**

- **La página está en inglés y con el aspecto de Google,** no con los textos de G2 ni los colores de G1.
- **La contraseña nueva cumple los 15 caracteres,** porque los exige la política de Identity Platform (D-PASSWORD15). **La regla de las palabras del contexto no se aplica ahí** (D-PASSWORDWORDS): Google no la conoce. El alta la sigue aplicando, en la web y en la API.
- **c9, `/auth/action`, sigue construida y probada,** sin ningún enlace que lleve a ella en la demo. Recibe `mode` y `oobCode`, y usa `applyActionCode` para verificar, y `verifyPasswordResetCode` y `confirmPasswordReset` para la contraseña nueva. Los dos apartados siguientes dicen cómo. No sigue `continueUrl`.

### La vuelta desde la página de Google

- **Cada correo lleva su vuelta,** el `url` de `ActionCodeSettings`, que la página de Google ofrece en un botón: verificar el correo vuelve a c7 (`/verify-email`), y restablecer la contraseña, a c1 (`/sign-in`). Sin `handleCodeInApp`: el código lo aplica Google.
- **Las direcciones las construye `main.tsx`,** con las rutas de `features/sign-in/return-path.ts` y el origen de la página abierta, nunca escrito a mano, y se las da al cargador (`EmailReturn`). `shared/identity` no puede importar de `features`.
- **El dominio de la web tiene que estar en `authorizedDomains`.** Si falta, Google no envía el correo y el SDK da `auth/unauthorized-continue-uri`. Es un fallo de configuración, con el código genérico de cada envío, que se informa: `IDENTITY_VERIFICATION_FAILED` en c4 y c7, e `IDENTITY_RESET_EMAIL_FAILED` en c8. c8 enseña entonces `comun.error_servidor`, no la confirmación neutra. Suponemos que Google mira el dominio antes que la cuenta, y que el fallo es igual para cualquier correo; está sin comprobar («Supuestos»).
- **Adónde llega la persona al verificar:** con sesión en ese navegador, c7 pregunta a la API y lleva a 17a o a la portada; sin sesión, como en otro dispositivo, `RequireSession` lleva a c1.

### El token que se queda atrás

**El problema.** La vuelta es una carga nueva de la página. Al arrancar, el SDK lee la sesión de IndexedDB y vuelve a leer a la persona en Identity Platform, pero conserva su token de ID si le quedan más de 5 minutos: `_reloadWithoutSaving` llama a `getIdToken()` sin forzarlo y después copia `emailVerified` (`@firebase/auth` 1.13.12, leído el 16/12/2026). Durante una hora como mucho, la persona está verificada y su token dice `email_verified: false`. La puerta la dejaría pasar, y la API respondería 403. `test/shared/identity/identity-sdk.test.ts` lo demuestra con el SDK instalado.

**Lo que hace la web** (elecciones técnicas de Claude, 16/12/2026):

- **La identidad compara.** Cada vez que el SDK avisa de una persona verificada, lee el token que guarda (`getIdTokenResult()`, un método del `User`) y dice a la sesión si se ha quedado atrás. Con un token al que le quedan más de 5 minutos, no hace ninguna petición; después, el SDK lo renueva.
- **La sesión pide el token nuevo antes de enseñar a la persona como verificada,** con `refreshUser`, lo mismo que «Ya lo verifiqué». Mientras tanto la sesión sigue como estaba: `unknown` al abrir la página, así que una pantalla con sesión conserva su dirección y c7 no aparece un instante. Si el token ya coincide, no se fuerza nada.
- **Si el token nuevo falla,** la web da el correo por no verificado y la persona queda en c7, donde «Ya lo verifiqué» pide otro. Sin red, con el freno o con la sesión terminada en otro sitio no se informa; cualquier otro fallo, como `IDENTITY_VERIFICATION_FAILED`. Si la sesión terminó, el SDK la cierra y la persona va a c1.
- **Se intenta solo una vez por persona y carga de la página,** así que nunca hay un bucle.
- **Si al token guardado le quedan menos de 5 minutos, o caducó, y no hay red,** no se puede leer, y la persona sigue verificada: el siguiente token será nuevo.
- **Una pestaña que se quedó en c7** avanza sola cuando otra pestaña de Cocotta, en el mismo navegador, obtiene el token nuevo: el SDK lo encuentra en IndexedDB. Si ninguna se abre, queda «Ya lo verifiqué».

**Lo que puede tardar.** Mientras la sesión es `unknown`, una pantalla con sesión está en blanco; la portada se ve. Sin red, los fallos llegan enseguida. Si Google acepta la conexión y no responde, el SDK espera 30 s por petición:

| Caso | En blanco | Después |
| --- | --- | --- |
| El token caducó y Google no responde | 60 s: el SDK intenta renovarlo al arrancar, y leerlo lo intenta otra vez. Antes de este cambio eran 30 s | La pantalla, con la persona verificada |
| El token se quedó atrás y solo falla el servicio de los tokens | 30 s | c7 |
| Lo mismo, y además la segunda lectura de la persona tarda casi 30 s | Unos 60 s | c7 |
| Lo mismo, y la primera lectura también tarda casi 30 s | Unos 90 s, el peor caso encontrado | c7 |

- **Medido** el 16/12/2026, con el SDK instalado (1.13.12, en Node), un Google falso que no responde y un reloj simulado: los cuatro casos. **No** en un navegador ni contra Google.
- **Leído en el código:** los 30 s por petición (`DEFAULT_API_TIMEOUT_MS`), que el SDK baja a 5 s si el navegador dice que no tiene red, y los 5 minutos antes de caducar (`isExpired`).
- **Se acepta para M2:** hace falta que Google acepte la conexión y calle, y recargar la página lo vuelve a intentar.

### Las plantillas

- **Las plantillas de los correos** siguen siendo de Identity Platform, no del catálogo. En todas se pueden cambiar el nombre y la dirección de quien envía, la de respuesta, el asunto y la dirección del enlace; **el cuerpo, solo en el de restablecer la contraseña** ([ayuda de Firebase](https://support.google.com/firebase/answer/7000714), leída el 15/12/2026). Es lo que dice la ayuda; el 16/12/2026, Google rechazó en nuestro proyecto cambiar la dirección. Así que M2 deja los textos de Google y no promete los de G2 en el correo. **El idioma** es el de `auth.languageCode`, que la web fija en español ([documentación de Firebase](https://firebase.google.com/docs/auth/web/manage-users), leída el 15/12/2026).

### Cómo restablece la contraseña la web (T10.8)

**Decide:** Claude, en T10.8, con el reparto del orquestador; D-AUTHEXTRA, D-PASSWORD15, D-PASSWORDWORDS y D-DOMAINSIDEEFFECTS son del PO. Las rutas, las puertas y el correo que viaja de c1 a c8 están en ADR-0012.

- **Tres funciones del SDK entran por su nombre** en `IdentitySdk` y en el `import()` del cargador, comprobadas en el código de `@firebase/auth` 1.13.11 el 6/12/2026, porque no son métodos de ningún objeto: `sendPasswordResetEmail(auth, email)`, `verifyPasswordResetCode(auth, code)`, que llama a `checkActionCode` y devuelve el correo de la cuenta sin gastar el código, y `confirmPasswordReset(auth, code, newPassword)`, que lo gasta. Ninguna necesita a nadie con sesión, y la sesión de la página las da a las pantallas sin cambiar su estado. Desde el 16/12/2026, `sendPasswordResetEmail` lleva la vuelta a c1 (D-EMAILPAGE). La página que abre el enlace la decide Identity Platform, no esa vuelta.
- **c8 pide el enlace** (`features/reset-password/`). Comprueba antes la forma del correo con `parseEmail` del dominio, la misma regla que usa el alta en la API, y la da en su campo (`cuenta.correo.error.formato`) sin pedir nada. **Cualquier correo con forma de correo recibe la misma confirmación neutra** (`contrasena.restablecer.enviado`, AUTH-2): con la protección contra la enumeración de correos, Identity Platform responde igual con cuenta o sin ella y no envía nada sin cuenta; sin la protección, como el emulador, responde `EMAIL_NOT_FOUND` (`auth/user-not-found`) o `USER_DISABLED`, y la identidad los toma como un enlace enviado. **El freno de Identity Platform también da la confirmación neutra:** G2 no tiene texto para él en c8, y uno propio diría a quien prueba muchos correos cuáles contó Identity Platform.
- **c9 restablece la contraseña** (`features/email-action/`). Comprueba el código con `verifyPasswordResetCode` mientras dice «Info: comprobando el enlace…»; si sirve, pide la contraseña nueva, y al guardarla dice «Hecho:» con «Iniciar sesión» hacia c1. **Restablecer la contraseña también verifica el correo:** el enlace demuestra que la persona lee ese buzón, e Identity Platform marca `emailVerified` al confirmar el restablecimiento. Comprobado con el emulador el 6/12/2026: una cuenta sin verificar pasa a verificada, y al iniciar sesión con la contraseña nueva va a la portada, no a c7. Un enlace que ya no sirve, al llegar o al guardar, da el estado de error, con `cuenta.enlace.titulo`, `cuenta.enlace.error` y «Pedir otro enlace» hacia c8; un `mode` desconocido o un enlace sin código, también.
- **La contraseña nueva se comprueba en la web antes de enviarla,** con `checkPassword` del dominio: 15 caracteres como mínimo y sin «cocotta» ni la parte del correo antes de la «@», con el correo que devolvió `verifyPasswordResetCode`. **El alias no se conoce en c9,** así que la regla recibe solo el correo, y «cocotta» se comprueba siempre. El campo para en `PASSWORD_MAX_LENGTH` (D-FIELDLIMIT), así que la persona nunca llega a `too_long`; una contraseña así no se envía. El correo de la cuenta se guarda en una referencia del contenedor, solo para la regla: nunca en el estado de la página ni en la pantalla. La contraseña va del formulario al SDK, como en c1.
- **Los fallos de las tres funciones** (`resetEmailFailure`, `resetEmailAsSent` y `passwordResetFailure` de `shared/identity/identity-failures.ts`), cada uno un `CodedError` sin causa, porque el error del SDK puede llevar el correo, y su petición, el código y la contraseña:

  | Código del SDK | Nuestro código | c8 | c9 |
  | --- | --- | --- | --- |
  | `auth/user-not-found` y `auth/user-disabled`, al pedir el enlace | Ninguno: un enlace enviado | `contrasena.restablecer.enviado` | — |
  | `auth/invalid-email` y `auth/missing-email` | `IDENTITY_EMAIL_REJECTED` | `cuenta.correo.error.formato` | — |
  | `auth/expired-action-code` e `auth/invalid-action-code`, y una cuenta deshabilitada o borrada después (`auth/user-disabled`, `auth/user-not-found` y `auth/user-token-expired`) | `IDENTITY_ACTION_CODE_REJECTED` | — | El estado de error |
  | `auth/weak-password`, que el SDK nombra por el código del servidor, y `auth/password-does-not-meet-requirements` | `IDENTITY_PASSWORD_REJECTED` | — | `cuenta.contrasena.error.corta`, en el campo |
  | `auth/too-many-requests` | `IDENTITY_RESET_THROTTLED` | `contrasena.restablecer.enviado` | `comun.error_servidor`, sin informar |
  | `auth/network-request-failed` | `IDENTITY_NETWORK_FAILED` | `comun.sin_conexion` | `comun.sin_conexion` |
  | Cualquier otro | `IDENTITY_RESET_EMAIL_FAILED` en c8 e `IDENTITY_PASSWORD_RESET_FAILED` en c9, que se informan con su código | `comun.error_servidor` | `comun.error_servidor` |

- **El código del enlace solo vive en la memoria de la página.** Es de un solo uso, pero hasta usarse da acceso a la cuenta:
  - **la dirección y el historial:** c9 lo lee al llegar y sustituye la entrada del historial por `/auth/action`, sin consulta, antes del primer pintado y antes de pedir su pantalla, que se carga aparte (ADR-0012);
  - **el `Referer`:** las peticiones posteriores ya no lo llevan; las de Identity Platform, a otro origen, solo llevarían el origen (`strict-origin-when-cross-origin`, ADR-0014);
  - **Sentry:** el informe de un error no lleva la dirección de la página, y la miga de cada cambio de página lleva las dos direcciones sin su consulta (`scrubEvent` y `scrubBreadcrumb`, ADR-0006), comprobado con la dirección de un enlace en `test/features/email-action/email-link.test.ts`;
  - **ningún error ni registro:** los fallos del SDK se convierten en un código sin causa, y nada de c8 ni de c9 escribe en la consola;
  - **lo que no se evita:** la petición del documento y la de los archivos de entrada, que el navegador hace antes de que corra el JavaScript, llevan el código al servidor de la web, Pages o nginx, en la dirección o en el `Referer`. Es así con cualquier enlace con el código en la consulta, también con la página de Google.
- **El JavaScript:** la entrada gana `EmailLinkRoute`, las tres funciones de la sesión y los textos nuevos. El dominio entra en los trozos de c8 y c9, sin el cuadro de confusables del alias, gracias a `sideEffects: false` en su `package.json` (D-DOMAINSIDEEFFECTS, ADR-0004).

### Cómo verifica el correo la web (T10.9)

**Decide:** Claude, en T10.9, con el reparto del orquestador; D-PASSWORD y D-ROUTES son del PO, y los textos, de G2 § 15. Las rutas y las puertas están en ADR-0012, sin cambios.

- **Una función más del SDK entra por su nombre** en `IdentitySdk` y en el `import()` del cargador, comprobada en el código de `@firebase/auth` 1.13.11 el 6/12/2026: `applyActionCode(auth, oobCode)`, que envía el código solo, sin el token de nadie, a `accounts:update`, y lo gasta. No cambia el `User` de la página ni avisa a `onIdTokenChanged`, así que el token de quien tenga sesión sigue diciendo lo que decía. La identidad y la sesión la dan como `applyVerificationCode`, sin cambiar el estado de la sesión. El trozo de `firebase/auth` pasa de 71,45 kB (20,83 kB con gzip) a 71,60 kB (20,85 kB).
- **c9 verifica el correo** (`features/email-action/`). Con `mode=verifyEmail` y su `oobCode`, que salen de la dirección al llegar como los del restablecimiento, aplica el código una sola vez, también con `StrictMode`, mientras dice «Info: comprobando el enlace…» (`cuenta.enlace.comprobando`, que G2 da para verificar y para restablecer) bajo «Verificar el correo» (`verificar.enlace.titulo`). Después dice «Hecho: tu correo está verificado.» (`verificar.hecho`), con «Continuar» (`verificar.continuar`) debajo. La misma vista va de la comprobación a la respuesta, así que sus regiones vivas la anuncian.
- **El token nuevo, antes del «Hecho:».** La API lee `email_verified` del token, y el de una persona con sesión en ese navegador sigue diciendo `false` después de aplicar el código. Con sesión, c9 pide a la sesión `refreshEmailVerification` (`reload()` y `getIdToken(true)`, como «Ya lo verifiqué» de c7), y solo después dice que el correo está verificado; sin sesión, no pide nada. Lo pide también si la sesión ya dice que el correo está verificado: el SDK puede haber leído a la persona después de aplicar el código, con el token antiguo.
- **c9 espera a saber si hay sesión.** Al arrancar, el SDK lee la sesión de IndexedDB y vuelve a leer a la persona en Identity Platform (`initializeCurrentUser`, con una petición de red), a la vez que c9 aplica el código, así que la página puede no saber todavía si hay sesión cuando el código ya está gastado. Hasta saberlo, c9 sigue diciendo que comprueba el enlace. Mientras tanto **retiene su ruta, como c7:** las dos puertas ya dejan `/auth/action`, así que ninguna saca a la persona de c9 mientras su sesión pasa a verificada.
- **Si el token nuevo falla, el correo ya está verificado,** porque el código está gastado, y c9 lo dice igual. Como en c7, una sesión que terminó mientras tanto (`IDENTITY_SESSION_ENDED`), la falta de red y el freno no se informan; cualquier otro fallo se informa como `IDENTITY_VERIFICATION_FAILED`. Quien sigue con sesión conserva el token antiguo, la sesión lo da por no verificado («El token que se queda atrás») y `UnverifiedEmailGate` lo lleva a c7, donde «Ya lo verifiqué» pide otro. Quien perdió la sesión va a c1 con «Continuar».
- **«Continuar» decide al pulsarse:** sin sesión en ese navegador, a c1, como dice el uso de `verificar.continuar`; con sesión, pide `GET /me` y lleva a la pregunta del onboarding (17a) si su respuesta es `null`, o a la portada si la tiene (T11.4, «Cómo pregunta el onboarding la web», más abajo). Ocupa el lugar de c9 en el historial, porque su dirección ya no tiene el enlace y «Atrás» enseñaría el estado de error. Es el botón principal que dibuja G2, y no un enlace, porque el destino se decide al pulsarlo.
- **Un enlace que ya no sirve** da el estado de error, con «El enlace del correo» (`cuenta.enlace.titulo`), `cuenta.enlace.error` y «Pedir otro enlace» hacia c7, como dice el uso de `cuenta.enlace.otro`. c7 pide sesión, así que sin ella `RequireSession` lleva a c1, con la vuelta a c7. Sin red, `comun.sin_conexion` bajo «Verificar el correo», sin botón, como en el restablecimiento.
- **Lo que hace un enlace ya usado,** comprobado con el emulador el 6/12/2026 con cuentas de usar y tirar:
  - **el mismo enlace, otra vez:** `INVALID_OOB_CODE`, así que el estado de error;
  - **un enlace de verificación anterior, sin usar, en una cuenta ya verificada,** por otro enlace o por restablecer la contraseña: el emulador lo acepta y responde `emailVerified: true`, así que c9 dice «Hecho:», que es cierto. Restablecer la contraseña no anula ese enlace. No se ha comprobado contra Identity Platform; si respondiera `INVALID_OOB_CODE`, c9 daría el estado de error, que también es cierto.
- **Los fallos de `applyActionCode`** (`verificationCodeFailure` de `shared/identity/identity-failures.ts`), cada uno un `CodedError` sin causa, porque el error del SDK puede llevar el correo, y su petición, el código:

  | Código del SDK | Nuestro código | c9 |
  | --- | --- | --- |
  | `auth/expired-action-code` e `auth/invalid-action-code`, y una cuenta deshabilitada o borrada después (`auth/user-disabled`, `auth/user-not-found` y `auth/user-token-expired`) | `IDENTITY_ACTION_CODE_REJECTED` | El estado de error, hacia c7 |
  | `auth/network-request-failed` | `IDENTITY_NETWORK_FAILED` | `comun.sin_conexion` |
  | Cualquier otro, también `auth/too-many-requests`, que Identity Platform no documenta para aplicar un código | `IDENTITY_VERIFICATION_CODE_FAILED`, que se informa con su código | `comun.error_servidor` |

- **El código del enlace** sigue las reglas del restablecimiento (apartado anterior): solo en la memoria de la página, fuera de la dirección y del historial antes del primer pintado, nunca en un error, un registro ni `reportError`, y `continueUrl` no se sigue.
- **El JavaScript:** la entrada pasa de 418,84 kB (128,96 kB con gzip) a 419,51 kB (129,05 kB), por la función de la sesión, el código nuevo y los tres textos. El trozo de c9 pasa de 5,01 kB (1,88 kB) a 7,30 kB (2,35 kB).

## La contraseña (D-PASSWORD, D-PASSWORD15 y D-PASSWORDWORDS)

**NIST SP 800-63B-4 es una referencia, no un requisito.** Es una guía del Gobierno federal de Estados Unidos, que sustituye a la revisión 3 desde el 1/8/2025, y no obliga a Cocotta. Aquí se cita como buena práctica, donde explica el mínimo de 15 y la ausencia de reglas de composición. La norma que obliga es el art. 32 del RGPD, que pide «medidas técnicas y organizativas apropiadas» para un nivel de seguridad adecuado al riesgo y no fija ninguna regla concreta para las contraseñas. **Lo decide el PO** el 26/11/2026 (D-PASSWORDWORDS).

- **15 caracteres como mínimo.** Es lo que recomienda NIST SP 800-63B-4 cuando la contraseña es el único factor de autenticación, como aquí, y 8 cuando hay otro (§ 3.1.1.2). **Lo decide el PO** el 26/11/2026 (D-PASSWORD15), y corrige los 12 de D-PASSWORD.
- **En Identity Platform,** una política de contraseñas con un mínimo de 15 caracteres, sin requisitos de caracteres y en el modo que obliga a cumplirla. La política admite un mínimo de 6 a 30 caracteres y un máximo de 4.096, así que 15 cabe.
- **En el dominio** (T4), la misma regla, de 15 a 4.096 caracteres, con su prueba. La da en su campo, con su código y sin llamar a Google, y es la única que se aplica con el emulador.
- **La política también se aplica a las cuentas que crea el Admin SDK:** con `ENFORCE`, Identity Platform rechaza en `createUser` y `updateUser` una contraseña que no la cumple ([firebase-admin-node, incidencia 3265](https://github.com/firebase/firebase-admin-node/issues/3265), leída el 15/12/2026). `firebase-admin` 14.6.0, la instalada, lo da como `auth/password-does-not-meet-requirements`. El adaptador no tiene un caso para él, así que sería un 500 `IDENTITY_PROVIDER_FAILED`: el dominio comprueba antes los mismos límites, y verlo querría decir que las dos reglas se han separado. Las contraseñas de las cuentas de demo la cumplen: la del README tiene 25 caracteres, y las sorteadas, 20.
- **Cada punto de código de Unicode cuenta como un carácter,** como recomienda la misma guía (§ 3.1.1.2), y la contraseña se cuenta tal como llega, sin normalizarla: NIST recomienda NFC antes de calcular el _hash_, y ese _hash_ es de Identity Platform, que guarda la contraseña como la recibe.
- **La web la comprueba antes de enviar,** para dar el error en su campo (G2 § 15, c6), pero no es la barrera.

### Las palabras del contexto (D-PASSWORDWORDS)

**La contraseña no puede contener** «cocotta», el alias de la persona ni la parte de su correo antes de la «@». Son las primeras palabras que probaría quien la conoce: el alias es público y el correo se comparte. **Lo decide el PO** el 26/11/2026 (D-PASSWORDWORDS).

- **«cocotta» se comprueba siempre;** el alias y el correo, cuando quien llama los conoce. El dominio toma la parte del correo antes de su última «@», porque la de un dominio nunca lleva una; un correo sin «@» se compara entero, así que la regla no depende del orden en que se comprueban los campos.
- **Sin distinguir mayúsculas,** porque «Cocotta2026» se adivina igual que «cocotta2026», con `toLowerCase`, que sigue Unicode sin configuración regional.
- **En NFC, solo para comparar,** porque una «ñ» puede llegar como un carácter o como «n» y la tilde. Lo que se cuenta, lo que se envía a Identity Platform y lo que se guarda no cambia.
- **Una palabra cuenta desde 4 puntos de código,** medidos en la forma que se compara (`PASSWORD_CONTEXT_MIN_LENGTH`). Una vacía está dentro de toda contraseña, y una de 3 o menos está dentro de muchas palabras corrientes, como «ana» en «banana»: la regla rechazaría frases por un motivo que la persona no ve. Un alias de 3 caracteres, el mínimo de D-ALIASLEN, no se comprueba.
- **Contener, no coincidir:** basta con que la palabra aparezca en cualquier parte, con lo que lleve alrededor. No se buscan sus variantes, como «c0cotta»: el esqueleto del alias solo cubre 40 caracteres (ADR-0013), y la contraseña admite cualquiera.
- **La respuesta** es la violación `contains_context`, con el error `cuenta.contrasena.error.contexto` de G2 § 15, que no dice cuál de las tres palabras encontró. Sigue siendo uno de cuatro valores fijos, así que nunca lleva la contraseña.
- **Dónde se comprueba:**
  - **en el alta, en la API,** con el alias y el correo de la misma petición;
  - **en la web, antes de enviar,** en el alta y en la página de la contraseña nueva (c9), con la misma regla del dominio (T10 y T11). En c9, la contraseña va de la web a Identity Platform (`confirmPasswordReset`) sin pasar por la API, así que allí solo la aplica la web, que no es una barrera. En la demo de M2, la contraseña nueva se escribe en la página de Google, que no la aplica (D-EMAILPAGE). La web pasa el correo que devuelve `verifyPasswordResetCode` y, si lo conoce, el alias.
- **Identity Platform no lo comprueba:** su política solo tiene la longitud y los requisitos de caracteres («Supuestos»).

### Sin lista de contraseñas comunes (D-PASSWORDWORDS)

**La contraseña no se compara con ninguna lista de contraseñas comunes, esperables o filtradas,** de NIST ni de ninguna otra fuente. **Lo decide el PO** el 26/11/2026 (D-PASSWORDWORDS), porque:

1. **NIST SP 800-63B-4 no obliga a Cocotta.** Lo pide a los verificadores (§ 3.1.1.2), pero es una guía federal de Estados Unidos.
2. **El RGPD no fija esa regla.** Su art. 32 pide medidas apropiadas al riesgo, sin decir cuáles.
3. **El mínimo de 15 ya deja fuera casi todas.** De las 99.840 contraseñas de la lista del NCSC del Reino Unido, solo 331, un 0,33 %, tienen 15 puntos de código o más (contadas en T4 el 26/11/2026).
4. **La única lista pública revisada tiene posibles datos personales.** Es la de las 100.000 contraseñas más usadas que publicó el NCSC con los datos de Have I Been Pwned, copiada en SecLists. La web del NCSC la deja reutilizar con la Open Government Licence v3.0, pero esa licencia no cubre los datos personales. Entre esas 331 hay una entrada con forma de dirección de correo personal y muchas con forma de nombre y apellidos, a menudo con un año. Nada de la lista entra en el repositorio.

## D-BRUTE: el desvío de AUTH-2

**Lo que pide AUTH-2:** retrasar o bloquear tras un número de intentos fallidos, con el contador por cuenta y nunca por la combinación de correo e IP, para que cambiar de IP en cada intento no lo reinicie, y una prueba que lo ataque así.

**Lo que se hace (D-BRUTE):** la limitación propia de Identity Platform. **Lo que dice su documentación,** comprobada el 25/11/2026:

- La página de límites no da ninguno para los intentos fallidos con contraseña. Solo dice que «se pueden activar protecciones contra el abuso sin aviso» en las cuentas con patrones de tráfico sospechosos.
- El error de demasiados intentos de la API REST dice que bloquea «todas las peticiones de este dispositivo». Habla del dispositivo, no de la cuenta.
- Con la protección contra la enumeración de correos, activada por defecto en los proyectos creados desde el 15/9/2023, un inicio de sesión fallido devuelve `INVALID_LOGIN_CREDENTIALS`, sin decir si falló el correo o la contraseña. Restablecer la contraseña de un correo sin cuenta no envía nada.

**Por qué es un desvío:** la documentación no dice qué se cuenta ni con qué umbral, y lo poco que dice apunta al dispositivo y al tráfico, no a la cuenta. Nada garantiza que el ataque que describe AUTH-2, cambiar de IP en cada intento, acabe bloqueado. Y la API no puede contar los intentos: el inicio de sesión va de la web a Google sin pasar por ella. **Se acepta para la demo:** las cuentas solo existen con invitación, la contraseña tiene al menos 15 caracteres y los mensajes son neutros. **La prueba de rotación de IP de AUTH-2 no se hace en M2,** porque no hay nada nuestro que probar.

## Borrar la cuenta

- **La web vuelve a pedir la contraseña** (`reauthenticateWithCredential`, G2 § 15, c14), y llama a `DELETE /me` con el token nuevo.
- **La API exige un inicio de sesión reciente:** `checkRevoked` y un `auth_time` de **5 minutos como mucho** (D-DELETERECENT, **lo decide el PO** el 8/12/2026). La documentación de Firebase dice que borrar la cuenta exige un inicio de sesión reciente, pero no da el plazo. c14 pide la contraseña justo antes de enviar, así que en el uso normal siempre se cumple, y solo frena un token viejo o robado. Las otras opciones eran 1 minuto, que con una red lenta podía negarse sin motivo, y 15, sin ventaja práctica.
- **Borra en una transacción** la cuenta y lo que depende de ella. La clave del alias se queda, retirada (ADR-0013). **Dentro de la transacción, antes de confirmarla,** llama a `deleteUser`: si Identity Platform falla, no se borra nada y la persona puede repetirlo. Si lo que falla es la confirmación, informa a Sentry, porque ya no hay usuario con el que volver a intentarlo.
- **La cuenta del README se niega con 403** (D-DELETE), con el mismo código que el cambio de su alias, `ACCOUNT_PROTECTED`. Su fila lo dice con `deletion_protected` («Las cuentas de demo»), y el _trigger_ de T3 impide borrarla también desde una consulta a mano.
- **Borrar el usuario revoca sus tokens,** y el _guard_ rechaza a las demás sesiones de la cuenta en su siguiente petición, porque ya no tiene fila: la web les muestra «Tu sesión ha caducado» (c15).

### Cómo se construye (T13.1)

**Elecciones técnicas de Claude** del 8/12/2026 (D-DELETEAPI), dentro de D-DELETE y D-DELETERECENT.

- **Un decorador nuevo, `@RequireRecentSignIn()`,** con su nivel en la matriz, `recent-sign-in`: todo lo de `fresh-session` y, después del correo verificado, que `signedInAt` (el `auth_time` del token) sea de hace 5 minutos como mucho según el reloj de la API (`Clock`), con el límite incluido. Va aparte de `@RequireFreshSession()` porque solo borrar la cuenta lo pide, y cambiar el alias no. La regla está en `shared/auth/recent-sign-in.ts`, y el _guard_ la aplica: el token nunca sale de él. Un token sin `auth_time` da un instante que no es un número, y nunca es reciente. Uno posterior al reloj de la API también lo es, pero solo hasta 5 minutos después, el mismo margen: los relojes de Google y de la API pueden no coincidir, nunca tanto. Lo pidió la revisión nativa de T13.1, porque sin ese límite cualquier instante futuro contaba como reciente.
- **Un inicio que no es reciente responde 403 `SIGN_IN_NOT_RECENT`, y no 401:** la sesión sigue valiendo, y un 401 haría que la web la diera por caducada (c15). La web lo trata como un fallo nuestro (`comun.error_servidor`) y lo informa con su código, porque acaba de comprobar la contraseña: no debería pasar. c14 vuelve a pedirla en cada intento (T13.2). El correo sin verificar se comprueba antes: un inicio reciente no lo arregla.
- **`DELETE /me` responde 204, sin cuerpo,** y no lleva cuerpo en la petición. El caso de uso, `DeleteMyAccount`, hace en una sola transacción, por este orden:
  1. bloquea la fila (`lock`, `SELECT … FOR UPDATE`). Sin fila, `ACCOUNT_NOT_FOUND` (401), como el _guard_ cuando ya no la encuentra: así acaba la segunda de dos peticiones a la vez;
  2. con `deletion_protected`, 403 `ACCOUNT_PROTECTED`, sin tocar nada ni llamar a Identity Platform;
  3. borra la fila, y con ella sus recetas privadas; las públicas se quedan enteras y sin cuenta ([ADR-0018 § 5](0018-recetas-publicas.md#5-borrar-la-cuenta)). La base de datos apunta sola las fotos que se van, en la misma transacción (ADR-0016, M3). No toca `alias_keys`: la clave del alias se queda, retirada (ADR-0013 § 6);
  4. llama a `deleteUser`. Si Identity Platform falla, todo se deshace y responde su error: 503 `IDENTITY_PROVIDER_UNAVAILABLE` si no respondió, o 500 con otro fallo. **`IDENTITY_USER_NOT_FOUND` no es un fallo:** el usuario ya no existe, como tras borrarlo en la consola, y deshacer dejaría una fila que nadie puede usar ni borrar por la API, porque ningún token suyo se acepta ya;
  5. confirma. **Solo después se borran del almacén los archivos de sus fotos** (`AccountPhotos`), porque un almacén no puede deshacer: si falla, la cuenta ya está borrada, la respuesta es 204 y los archivos siguen apuntados para el próximo intento. Si la confirmación falla con el usuario ya borrado, responde 500 con `ACCOUNT_DELETION_NOT_COMMITTED`, que llega a Sentry con su código y nada más, sin el `uid` (D-SENTRY). La fila se queda sin usuario: nadie puede entrar con ella, y se borra a mano con el procedimiento de la [guía](../despliegue.md#m2-13-los-usuarios-y-las-filas-sueltos). Su alias queda retirado, como en cualquier borrado. Puede quedar igual con un 503 `IDENTITY_PROVIDER_UNAVAILABLE` del paso 5, si Identity Platform borró al usuario y su respuesta se perdió: la transacción se deshace y la fila vuelve. Ese código tiene casi siempre causas inocentes, y la guía dice cómo distinguirlo.
- **`deleteUser` no lleva plazo:** escribe, y abandonada podría borrar después (D-VERIFYDEADLINE).
- **Como mucho dos borrados a la vez en cada instancia,** como el alta (`SIGNUP_BUSY`): cada uno tiene una conexión del _pool_ y el bloqueo de su fila mientras Identity Platform responde, y el _pool_ tiene 5. Un tercero responde 503 `ACCOUNT_DELETION_BUSY` antes de tocar la base de datos. Lo pidió la revisión nativa de T13.1.

| Estado | Código | Cuándo |
| --- | --- | --- |
| 204 | — | La cuenta y su usuario se borraron |
| 401 | `IDENTITY_TOKEN_REVOKED` y los demás del _guard_ | Sin sesión, o una sesión revocada (D-FRESHSESSION) |
| 403 | `EMAIL_NOT_VERIFIED` | El correo sin verificar |
| 403 | `SIGN_IN_NOT_RECENT` | Un inicio de sesión de hace más de 5 minutos (D-DELETERECENT) |
| 403 | `ACCOUNT_PROTECTED` | La cuenta del README (D-DELETE) |
| 503 | `IDENTITY_PROVIDER_UNAVAILABLE` | Identity Platform no respondió al verificar el token o al borrar el usuario: no se borró nada |
| 503 | `ACCOUNT_DELETION_BUSY` | La instancia ya tenía dos borrados en marcha: no se tocó nada |
| 500 | `ACCOUNT_DELETION_NOT_COMMITTED` o `IDENTITY_PROVIDER_FAILED` | Fuera del contrato: la confirmación falló con el usuario ya borrado, o Identity Platform rechazó el borrado |

### Cómo lo hace la web (T13.2)

**Elecciones técnicas de Claude** del 9/12/2026, dentro de D-DELETE y D-DELETERECENT. Las pantallas, c13 y c14, llegan en T13.3 (más abajo).

- **Volver a pedir la contraseña:** la identidad gana `reauthenticate`, que construye la credencial con `EmailAuthProvider.credential(correo, contraseña)` y llama a `reauthenticateWithCredential(user, credencial)`, las dos por su nombre en `IdentitySdk` y en el `import()` del cargador, comprobadas en el código de `@firebase/auth` 1.13.11 el 8/12/2026. El correo sale del `User` del SDK, nunca de la pantalla. La sesión la da como `reauthenticate(contraseña)`, que sigue con la misma persona, como `refreshEmailVerification`: una sesión rechazada sigue rechazada, y si la persona cerró sesión mientras tanto, falla con `IDENTITY_SESSION_ENDED`. El trozo de `firebase/auth` pasa de 71,60 kB (20,85 kB con gzip) a 71,70 kB (20,88 kB): `signInWithEmailAndPassword` ya usaba `EmailAuthProvider` por dentro.
- **El token nuevo, sin forzarlo:** `reauthenticateWithCredential` guarda en el mismo `User` el token de la comprobación, con un `auth_time` nuevo (`_updateTokensIfNecessary`), y avisa a `onIdTokenChanged`. El cliente de la API pide el token a ese `User` antes de cada petición, así que `DELETE /me` sale ya con él, sin `getIdToken(true)`.
- **Los fallos al comprobar la contraseña** (`reauthenticationFailure`, en `shared/identity/identity-failures.ts`), leídos como los de iniciar sesión:

  | Código del SDK | Nuestro código | Texto de c14 |
  | --- | --- | --- |
  | `auth/invalid-credential`, `auth/wrong-password` y los demás de las credenciales | `IDENTITY_CREDENTIALS_REJECTED` | `cuenta.borrar.error.contrasena`, bajo el campo |
  | `auth/too-many-requests` (D-BRUTE) | `IDENTITY_SIGN_IN_THROTTLED` | `sesion.iniciar.bloqueo` |
  | `auth/network-request-failed`, o el SDK que no llegó | `IDENTITY_NETWORK_FAILED` | `comun.sin_conexion` |
  | `auth/user-disabled`, `auth/user-token-expired` y `auth/user-mismatch`, que da el SDK a un usuario que ya no existe: la sesión terminó en otro sitio | `IDENTITY_SESSION_ENDED` | `comun.error_servidor` |
  | Cualquier otro | `IDENTITY_REAUTHENTICATION_FAILED`, que se informa | `comun.error_servidor` |

  Con la protección contra la enumeración de correos, un usuario ya borrado puede llegar como `auth/invalid-credential`, y c14 dice entonces que la contraseña no es correcta. Si la comprobación falla, no se envía nada a la API.

- **Las respuestas de `DELETE /me`** (`features/delete-account/delete-account.ts`, que nunca rechaza y lee cada negativa por su código): 204, borrada; 403 `ACCOUNT_PROTECTED`, `cuenta.borrar.error.demo`; 403 `SIGN_IN_NOT_RECENT`, `comun.error_servidor`, y se informa `ACCOUNT_DELETION_SIGN_IN_NOT_RECENT`, porque justo después de comprobar la contraseña solo pasa si los relojes discrepan más de 5 minutos o por un fallo; una petición sin respuesta, o un token que el SDK no pudo dar, `comun.sin_conexion`; cualquier otra, como los 503 o un 500 que la API ya informó, `comun.error_servidor`, sin informar. Un 401 marca además la sesión `expired`, y c15 ocupa el lugar de la pantalla (T10.5).
- **La salida:** con el 204, la web cierra sesión en este dispositivo y abre c1 en el lugar de la pantalla, con `ACCOUNT_DELETED_STATE` en el estado del historial, y c1 dice «Info: hemos borrado tu cuenta.» (`cuenta.borrada`) igual que dice «has cerrado la sesión» (D-AUTHEXTRA). `auth.signOut()` del SDK solo borra lo que guarda el dispositivo, sin preguntar a Google, así que le da igual que el usuario ya no exista. Si aun así falla, la cuenta ya está borrada: se informa `IDENTITY_SIGN_OUT_FAILED` y la persona va a c1 igual; con la sesión todavía abierta en el dispositivo, `GuestRoute` la lleva a la portada, y su siguiente petición a la API acaba en c15.
- **Un borrado cada vez:** `useDeleteAccount` (`features/delete-account/`) no empieza otro mientras uno sigue en marcha, con una `ref`, como c1, y solo cambia el estado de una pantalla que sigue ahí (`useOnScreen`).
- **La contraseña** va del formulario al SDK y a ninguna otra parte: ni al estado, ni al historial, ni a un resultado, un error o `reportError`.

### Las pantallas (T13.3)

**Elecciones de Claude** del 9/12/2026, con G2 § 15 y D-DELETESCREENS. Las direcciones y el historial están en ADR-0012.

- **c13** (`DeleteAccountContainer`) lee `GET /me` para el alias que nombra uno de los efectos, como Ajustes y c11, y no envía nada más. Mientras llega, o si falla, solo enseña el título, el error y «Volver»: sin los efectos no hay «Continuar».
- **c14** (`ConfirmDeletionContainer`) usa `useDeleteAccount` tal cual: el campo de la contraseña es el de c1 (`current-password`), para que el gestor de contraseñas lo rellene. La contraseña mal escrita va bajo el campo, que recibe el foco en cada intento; los demás errores, y «Info: borrando la cuenta…» mientras borra, van encima de «Borrar la cuenta», que queda inactivo y enfocable. «Cancelar» no envía nada.
- **El orden de los botones** es el de G2: el neutro primero, «Volver» o «Cancelar», y después el serio, como en el diálogo de 14c.
- **La e2e contra el emulador** (`e2e/tests/delete-account.spec.ts`) comprueba con el SDK real que `DELETE /me` sale con el token de la comprobación, con un `auth_time` posterior al del inicio de sesión, lo que la revisión de T13.2 dejó para aquí; que la fila y el usuario desaparecen y la clave del alias se queda; y que la cuenta del README no se borra.

## Las cuentas de demo (T9)

**Lo decide el PO** el 2/12/2026, con las opciones recomendadas: D-READMEALIAS, D-READMERESTORE, D-DEMOACCOUNTS y D-READMECREDS (`odd/tasks/m2-cuentas.md`, «Decisiones»).

- **Qué son:** la cuenta del README, que publica su correo y su contraseña para que cualquiera pruebe la demo (ADR-0003), y dos cuentas privadas del PO. Todas empiezan en Europe/Madrid (D-TZ) y con el correo ya verificado, porque un correo de `example.com` no recibe mensajes y nadie podría verificarlo.

  | Cuenta | Alias | Correo | Contraseña |
  | --- | --- | --- | --- |
  | Del README | `demo` | `demo@example.com` | La que publica el README, en `accounts.json` |
  | Privada | `pruebas_uno` | `pruebas.uno@example.com` | En el emulador, la del archivo; fuera de él, sorteada |
  | Privada | `pruebas_dos` | `pruebas.dos@example.com` | Igual |

- **Dónde están:** en `apps/api/seeds/demo/accounts.json`, que solo lleva la imagen `seed` (ADR-0004). Cada cuenta tiene un `uid` fijo, el mismo aquí y en Identity Platform, para que el script la encuentre cada vez. El script comprueba cada campo con las mismas reglas del dominio que el alta: el alias en su forma guardada, el correo, la política de la contraseña con el alias y el correo, y la zona.
- **El script:** `npm run demo:accounts`, en `apps/api`, que desde la raíz es `pnpm db:demo-accounts`. Compose lo ejecuta en cada `up`, contra el emulador, y el PO, contra la demo pública (T14). Para cada cuenta, en el orden del archivo:
  1. **La fila.** Si no existe y la clave del alias está libre, escribe la clave y la fila en una transacción, con la misma sentencia de `alias_keys` que el alta. Si la clave está ocupada, como después de borrar la cuenta, la salta y lo dice: su alias no vuelve nunca (ADR-0013).
  2. **El usuario,** con el Admin SDK, por un puerto propio, `DemoIdentityUsers`, porque `IdentityProvider` crea el correo sin verificar. Sus errores se traducen como los del alta, a un `CodedError` sin causa, porque el error del SDK guarda la contraseña.

  Un rechazo de Identity Platform con código hace fallar solo su cuenta, y el script termina con 1. Un error sin código es un fallo del código, y para el script.

- **La cuenta del README se restaura en cada ejecución** (D-READMERESTORE):
  - en Identity Platform, su correo y su contraseña, el correo verificado y la cuenta activada, y se terminan sus sesiones;
  - en su fila, Europe/Madrid, sin cambio de zona pendiente, sin respuesta de 17a, sin preferencias de ACC-1 (que hasta T12 nadie escribe) y protegida;
  - en `recipe_marks`, sin ninguna marca, tampoco las quitadas (M5, T14, [ADR-0021](0021-marcas-de-cocinada.md)).
- **El alias de la cuenta del README no cambia** (D-READMEALIAS). Cualquiera tiene su contraseña, y un cambio retiraría `demo` para siempre (ADR-0013 § 6): el siguiente visitante encontraría el alias que eligió otro, durante 30 días, y el README ya no diría la verdad.
  - **`PATCH /me/alias` responde 403 `ACCOUNT_PROTECTED`,** después de las reglas 1 a 4 del dominio y del bloqueo de la fila, y antes de todo lo demás (`PATCH /me/alias`, más arriba). `DELETE /me` responde el mismo código (D-DELETE, «Borrar la cuenta»).
  - **Por qué 403:** lo impide la cuenta, no la sesión ni la petición, y ni otra petición ni esperar lo arreglan. No es un 409, que en esta API se resuelve con otra petición o más tarde. Su código propio lo distingue del correo sin verificar.
  - **`PATCH /me` sigue permitido:** la zona y la respuesta de 17a se pueden deshacer, y el script las restaura.
  - **`GET /me` no gana ningún campo,** y su `aliasChange` no sabe de la cuenta del README. Si la web esconde «Cambiar el alias» lo decide T12. Mientras tanto, la web pinta el error con `alias.cambiar.protegido` de G2 § 15, «Error: el alias de la cuenta de prueba no se puede cambiar.», que el PO aprueba el 3/12/2026.
  - **El OpenAPI** documenta ese 403 en la ruta, y el del _guard_, el correo sin verificar, se le añade: `withAuthorization` junta las dos razones, en lugar de quedarse solo con la del _guard_.
  - **La columna sigue llamándose `deletion_protected`,** elección técnica de Claude del 2/12/2026 que el PO da por buena. Marca la cuenta del README, y su nombre dice lo que la propia base de datos impide con el _trigger_ de T3: borrarla. El alias congelado es una regla del caso de uso, como los 30 días, y el puerto de `/me` llama al campo `protected`, por lo que protege. Renombrar la columna pediría una migración y cambiar el tipo `Database` y la prueba del esquema, sin cambiar nada de lo que hace.
- **El riesgo que se acepta** (D-READMERESTORE): con la contraseña publicada y la clave pública de la web, cualquiera puede cambiar en Identity Platform la contraseña (`updatePassword`) o el correo (`verifyBeforeUpdateEmail`, a una dirección suya), o pedir correos de restablecimiento.
  - Identity Platform solo deja desactivar el alta y el borrado desde el cliente («El alta desde el cliente, desactivada»).
  - Sus funciones de bloqueo solo existen antes de crear un usuario, de iniciar sesión, de enviar un correo y de enviar un SMS, y necesitan Cloud Functions, que el TFM no despliega (documentación de Firebase, «Extend Firebase Authentication with blocking functions», leída el 2/12/2026).
  - Así que la cuenta puede dejar de funcionar hasta que el PO vuelva a ejecutar el script. La restauración automática llega con la nocturna, en M6 (ADR-0007).
- **Con su sesión se puede saber si un correo tiene cuenta** (D-EMAILENUM, **lo decide el PO** el 17/12/2026, riesgo aceptado por ahora): vincular un correo con contraseña (`accounts:signUp` con el `idToken` de la sesión) responde `EMAIL_EXISTS` para un correo que ya tiene cuenta, también con la protección contra la enumeración de correos. Lo comprobó el PO en el proyecto real el 17/12/2026; pedir el cambio de correo, en cambio, responde igual en los dos casos. Lo puede hacer cualquier persona con cuenta, y la del README hace que sea cualquiera, sin invitación ni el límite de D-CODEATTEMPTS. La cuenta sigue pública, porque hoy solo hay cuentas de demo, y la decisión se retoma al final del desarrollo, junto a D-EMAILPAGE y el proveedor. Si antes se invita a personas reales, se decide primero o se las invita sabiéndolo.
- **Las contraseñas privadas** (D-DEMOACCOUNTS):
  - **en el emulador,** las de usar y tirar del archivo, que solo valen allí;
  - **fuera de él,** el script sortea una: 15 bytes aleatorios en base64url, 20 caracteres y 120 bits, como un código de invitación. Comprueba la política con el alias y el correo, sortea otra si no la cumple, y la enseña una sola vez. Nunca la guarda ni la registra.
  - **Las de usar y tirar nunca salen del emulador:** el script lo decide por `FIREBASE_AUTH_EMULATOR_HOST`, que `readIdentitySettings` solo admite con un proyecto `demo-` y fuera de Cloud Run.
- **Una cuenta privada que ya existe conserva su contraseña:** el script nunca la cambia en silencio. **Si el PO la pierde,** `pnpm db:demo-accounts --reset-password <alias>` sortea otra, la enseña una vez y termina sus sesiones; en el emulador, vuelve a la del archivo. La del README no lo necesita, porque se restaura siempre.
- **Lo que escribe en la terminal:** una línea por cuenta, con la contraseña solo cuando la acaba de sortear. Nunca `DATABASE_URL` ni las contraseñas del archivo. Como un job de Cloud Run guardaría esa salida en Cloud Logging, una contraseña se sortea desde la máquina del PO (T14).
- **Antes que cualquier invitación** (T14): si alguien se diera de alta antes con el alias `demo`, ese alias no volvería a estar libre y la cuenta del README no se podría crear. El orden es desplegar, que migra la base de datos, ejecutar el script y solo después crear la primera invitación ([guía](../despliegue.md#m2-10-las-cuentas-de-demo)).
- **Con una cuenta de servicio propia, sin clave** (T14.2). Fuera del emulador, el script usa las credenciales por defecto de la máquina (`applicationDefault()`). La documentación del Admin SDK dice que Firebase Authentication no acepta las de usuario que crea `gcloud`, así que el PO abre esa sesión suplantando a `cocotta-accounts`, que solo puede crear, leer y cambiar usuarios (`getUser`, `createUser`, `updateUser` y `revokeRefreshTokens`, que también es un cambio). El motivo de la cuenta está en [ADR-0007](0007-despliegue.md#identidad-wif-y-las-cuentas-de-servicio).
  - **Comprobado el 15/12/2026 sin red,** con credenciales falsas y un servidor local en lugar de Google: `firebase-admin` 14.6.0, con `google-auth-library` 11.3.4, lee ese archivo, pide el _token_ de la cuenta de servicio y llama con él a Identity Platform. No envía `x-goog-user-project`, porque `gcloud` no guarda un proyecto de cuota en ese archivo, y no hace falta: la cuenta de servicio es del mismo proyecto.
  - **Comprobado contra Google** el 16/12/2026: creó las tres cuentas. Si falla, el script dice `IDENTITY_PROVIDER_FAILED`, sin el motivo, tanto si Google no deja suplantar la cuenta como si rechaza la petición. Las filas ya escritas no estorban: repetirlo crea los usuarios que falten. La opción siguiente, un cliente de OAuth propio, se elige entonces.
- **Sin entrada de _gitleaks_** (D-READMECREDS): la contraseña publicada es una frase con espacios, y _gitleaks_ 8.30.1, con sus reglas, no la marca, ni en `accounts.json` ni en el README (comprobado el 2/12/2026 sobre los commits de T9). Una contraseña aleatoria sí la marcaría, como `generic-api-key`. Si una versión futura la marca, la excepción va en `.gitleaksignore`, con su huella (ADR-0005).
- **Las pruebas:**
  - **unitarias** del caso de uso `SetUpDemoAccounts`, con sustitutos;
  - **de integración** del script contra Postgres y el emulador: la creación, la repetición sin cambios, la restauración tras los cambios de un visitante con sus sesiones terminadas, la cuenta borrada, `--reset-password` y el _trigger_ de T3; y el caso de uso con contraseñas sorteadas;
  - **la e2e,** que inicia sesión con el correo y la contraseña que lee del README y llama a `GET /me` en Compose.

## El emulador

- **En local y en la CI,** el emulador de Firebase Auth de Compose, con el proyecto `demo-cocotta` (ADR-0004). Un proyecto `demo-` no tiene recursos reales, así que lo que no esté emulado falla.
- **Con `FIREBASE_AUTH_EMULATOR_HOST` definida, el Admin SDK se conecta solo al emulador y acepta tokens sin firmar,** porque el emulador los emite así. La documentación pide asegurarse de no definirla en producción.
- **Por eso la API no arranca** si la variable está definida y además el proyecto no empieza por `demo-`, o el proceso corre en Cloud Run, que define `K_SERVICE` en todos sus servicios. Lo decide una función pura y probada, como `parsePort`, con un mensaje que nombra la variable (`.claude/rules/api.md`).
- **Cómo se aplica** (T5, `readIdentitySettings`):
  - el proyecto llega en `FIREBASE_PROJECT_ID`, que siempre hace falta y sigue la regla de Google: de 6 a 30 minúsculas, cifras y guiones, empezando por una letra. No se usan `GOOGLE_CLOUD_PROJECT` ni `GCLOUD_PROJECT`, que el Admin SDK lee por su cuenta: la API pasa el proyecto siempre, y nada lo adivina de la máquina;
  - un `K_SERVICE` vacío también cuenta como Cloud Run, y una variable del emulador vacía o que no sea `host:puerto` impide arrancar;
  - el Admin SDK lee la variable una sola vez, al crear el servicio de Auth de la app (`getAuth`), y la API lo crea al arrancar, justo después de comprobarla.
- **`NODE_ENV` no sirve para saberlo:** la imagen de la API lo fija en `production` (`apps/api/Dockerfile`), y Compose usa esa misma imagen con el emulador.
- **El despliegue también lo comprueba** (T14.1, `tools/check-deployment.mjs`): la variable no está en el servicio, ni siquiera vacía, y la CSP de la web no nombra el emulador (ADR-0007).
- **La web** se conecta al emulador con `connectAuthEmulator` solo cuando su compilación lo nombra en `VITE_FIREBASE_AUTH_EMULATOR_HOST`, que solo admite un proyecto `demo-`: lo hacen Compose y `pnpm dev:web`, en local y en la CI, y nunca la demo pública («La configuración pública», T10.4).

## La comprobación al arrancar

**Lo decide el PO** el 30/11/2026, tras la revisión de T5. Sin ella, nada habla con Identity Platform hasta la primera petición que lo necesita, y `/health` no lo usa: un ID de proyecto equivocado pero con buena forma, una cuenta de servicio sin permisos o la salida hacia Google bloqueada pasarían el despliegue y solo fallarían en la primera alta o el primer inicio de sesión.

- **Qué pregunta:** antes de escuchar, `IdentityModule` (`onApplicationBootstrap`, que `listen` ejecuta primero) pide con el Admin SDK el usuario `cocotta-startup-probe`, que no puede existir, porque cada cuenta tiene un UUID. Cualquier respuesta, también `auth/user-not-found`, prueba a la vez el proyecto, las credenciales y la red.
- **Solo se repite lo que no obtiene respuesta:** un error de red o un plazo agotado (`IDENTITY_PROVIDER_UNAVAILABLE`) se intenta hasta 3 veces, con 1 s entre intentos y 10 s como máximo cada uno, porque el Admin SDK, por su cuenta, espera 25 s por petición y repite un plazo agotado 4 veces (código de `firebase-admin` 14.5.1). En el peor caso son 32 s, lejos de los 240 s de la [sonda de arranque por defecto de Cloud Run](https://docs.cloud.google.com/run/docs/configuring/healthchecks), comprobados el 30/11/2026. Cualquier otro fallo (`IDENTITY_PROVIDER_FAILED`: permisos, proyecto o credenciales) para la API al momento. Un fallo al pedir el token de acceso también, porque el SDK lo da como `app/invalid-credential` aunque la causa sea la red.
- **Si falla, la API no arranca:** el `CodedError` sin causa sale de `listen`, y Cloud Run deja el tráfico en la revisión anterior. `/health` sigue sin depender de nada (ADR-0004 y ADR-0007).
- **Lo que cuesta:** la hace cada instancia al arrancar, no solo el despliegue. Con 0 instancias mínimas (ADR-0007), cada arranque en frío añade una llamada a Identity Platform antes de escuchar, y hasta 32 s si no responde. Mientras Identity Platform no responda, no arranca ninguna instancia nueva, cuando sin la comprobación solo fallarían las rutas que lo usan. El PO lo acepta con la decisión.
- **En las pruebas,** las de integración y Compose la hacen contra el emulador. Las unitarias que montan la app sustituyen `checkConnection` con `vi.spyOn`, para no llamar nunca a Google.

## Alternativas

| Alternativa | Por qué no |
| --- | --- |
| El SDK web en el JavaScript de entrada | 32,6 kB con gzip más en cada visita, con el rendimiento de Lighthouse en su umbral |
| La API REST de Identity Toolkit, sin SDK | Habría que escribir la sesión, la renovación del token y los enlaces del correo |
| Cookies de sesión (`createSessionCookie`) | Protegen del XSS, pero la web y la API son sitios distintos, así que serían cookies de terceros, que los navegadores bloquean o separan. Además, obligarían a protegerse del CSRF. Harían falta un dominio propio (P-05) y otra pieza |
| `checkRevoked` en cada petición | Una petición más a Google en todas, que la documentación llama cara. La fila de la cuenta ya rechaza al momento una cuenta borrada |
| Pasar el token al caso de uso que pide `checkRevoked` | El token saldría del _guard_ y llegaría a `application`, y cada caso de uso tendría que acordarse de volver a verificarlo. Con el decorador, lo dice la ruta y lo comprueba la matriz (D-FRESHSESSION) |
| Crear primero el usuario en Identity Platform y después las filas | Habría que borrar el usuario cada vez que el código o el alias fallan, que es lo más frecuente |
| Gastar el código en la primera alta con un correo que ya tiene cuenta | Quien solo se equivocó de correo perdería su invitación |
| No contar esas altas fallidas | Un código sin usar serviría para probar tantos correos como se quisiera |
| Reservar el código y el alias en una transacción, crear el usuario y completar la cuenta en otra | Más estados intermedios que limpiar, para evitar una transacción abierta durante una sola llamada |
| El alta desde el cliente con una condición que pida la invitación | Poner condiciones al alta en Identity Platform exige sus funciones de bloqueo, que corren en Cloud Functions, y el TFM no las despliega (sin comprobar) |
| Un contador de intentos propio | La API no ve los intentos: el inicio de sesión va de la web a Google. Contarlos exigiría que la API recibiera las contraseñas en cada inicio de sesión |
| reCAPTCHA Enterprise en Identity Platform | Otro servicio de Google y otro tratamiento que explicar en el aviso de privacidad. Queda como mejora si la demo se abre a más personas |
| Enviar los correos con otro proveedor, como Brevo o Resend, en M2 | Un tercero más con los correos de las personas, un dominio propio, una API que pueda crear enlaces de contraseña para cualquiera y varias tareas. Se vuelve a decidir al final del desarrollo (D-EMAILPAGE) |
| Añadir Firebase al proyecto para cambiar la dirección de los enlaces | No se puede deshacer, y otras personas tienen el mismo rechazo desde la consola de Firebase |
| Saber si es producción con `NODE_ENV` | La imagen lo fija en `production` también en Compose |
| Comprobar Identity Platform solo en el despliegue (T14) | Nada lo comprobaría hasta T14. Y el motivo para no comprobar la base de datos al arrancar, que Neon puede estar dormido (ADR-0004), no se da en Identity Platform, que no se suspende sin uso |
| Comparar la contraseña con una lista de contraseñas comunes o filtradas, como la del NCSC | El PO no la adopta (D-PASSWORDWORDS): NIST no obliga, el RGPD no fija esa regla, el mínimo de 15 ya deja fuera casi todas y la lista revisada tiene posibles datos personales |
| Contar las palabras del contexto desde 1 o 3 caracteres | Una palabra tan corta está dentro de muchas otras, y la regla rechazaría frases sin motivo visible |
| Buscar también las variantes confusables de las palabras, como «c0cotta» | El esqueleto del alias solo cubre los 40 caracteres de ADR-0013, y la contraseña admite cualquiera. Rechazaría más contraseñas sin un error que lo explique |
| El cuerpo de errores de RFC 9457 (`application/problem+json`, con `type`, `title` y `detail`) | Más campos que mantener, y `title` y `detail` son textos libres que invitan a poner datos. La web no los mostraría: sus textos salen del catálogo |
| El cuerpo de NestJS, `{ statusCode, message, error }` | `message` es texto libre, y el de NestJS está en inglés |
| Que el _guard_ lance `UnauthorizedException` y las demás `HttpException` | Nuestro código solo lanza `CodedError` (`CLAUDE.md`), y el 503 llegaría a Sentry como `ServiceUnavailableException`, sin su código |
| La matriz deducida de los decoradores | No habría nada que comparar: la matriz es lo que alguien decidió, y los decoradores, lo que hace el código |

## Consecuencias

- **El SDK web es un trozo aparte,** y la cabecera espera a saber si hay sesión. T10 lo mide con Lighthouse.
- **La web no se compila sin la clave y el proyecto de Firebase.** La CI de `main` los recibe de `FIREBASE_WEB_API_KEY` y `GCP_PROJECT_ID` desde T14.
- **Un XSS se llevaría la sesión,** porque el token está en IndexedDB. Por eso importa más la CSP de [ADR-0014](0014-politica-de-seguridad-de-contenido.md).
- **Cada código prueba como mucho tres correos que ya tienen cuenta** (D-CODEATTEMPTS). T3 añade el contador a la migración de las invitaciones, y T7 prueba el tercer intento, también con dos a la vez.
- **Un usuario que `createUser` creó sin que la API lo sepa se borra** (D-SIGNUPORPHAN, 1/12/2026): sin respuesta, o cuando la repetición del SDK encuentra su `uid` ya creado.
- **Con Identity Platform caído del todo, cada alta responde 500** `SIGNUP_USER_ORPHANED`, con una línea en el registro por alta y al menos un evento en Sentry, y no 503, porque tampoco se puede borrar y la API no puede saber si el usuario llegó a crearse. El PO lo mantiene el 1/12/2026.
- **La API ve la contraseña en el alta** (D-SIGNUPPASS), y una prueba de T5 o T7 demuestra que no llega a los registros ni a Sentry.
- **Una sesión revocada dura hasta una hora** en todo lo que no es borrar la cuenta ni cambiar el alias. Esas dos rutas llevan `@RequireFreshSession()` y la rechazan al momento, a cambio de una petición más a Identity Platform en cada uso (D-FRESHSESSION).
- **Una petición con sesión espera a Identity Platform como mucho 10 s** (D-VERIFYDEADLINE). Después responde 503, aunque Google contestara un poco más tarde.
- **Al actualizar `firebase-admin`,** el adaptador puede volver a confundir la falta de las claves de Google con un token no válido, porque la reconoce por el texto de 14.5.1. Las pruebas que pasan por el SDK lo detectan.
- **Las cuentas creadas a mano en la consola de Identity Platform no entran** si no tienen su fila. Las de demo las crea el script de T9, con su fila.
- **La protección frente a la fuerza bruta es la de Google, sin umbral conocido.** La prueba de AUTH-2 queda sin hacer.
- **Una contraseña común de 15 caracteres o más se acepta** si no lleva ninguna palabra del contexto, como «qwertyuiopasdfghjkl», que está en la lista del NCSC, porque no se compara con ninguna (D-PASSWORDWORDS).
- **Una contraseña restablecida puede llevar «cocotta», el alias o el correo** (D-EMAILPAGE): la página de Google solo exige la longitud. Con c9 la comprobaría la web, y nadie más, porque va a Identity Platform sin pasar por la API. Cambiar el alias tampoco vuelve a comprobar la contraseña, porque la API no la conoce.
- **Legal tiene que revisar** que Google trata los datos de identidad como encargado, la transferencia, la sesión en IndexedDB y los datos de las invitaciones (`08-Pendientes.md` de la bóveda, del P-45 al P-50).
- **El PO configura Identity Platform con la [guía](../despliegue.md#parte-2-identity-platform-y-las-cuentas-m2)** antes de fusionar en `main`: el archivo de la configuración, el dominio de la web en `authorizedDomains`, la clave de la web limitada y el rol de `cocotta-runtime`. La cuota de Identity Toolkit es opcional.
- **Los textos de los correos son los de Google,** salvo el de restablecer la contraseña, que se podría cambiar según su ayuda, y la página que abren sus enlaces está en inglés (D-EMAILPAGE).
- **Al volver de la página de Google, la web pide un token nuevo** una vez. Con un token que ya coincide, abrir la página no cuesta ninguna petición más.
- **Cambiar el dominio de la web** exige añadir el nuevo a `authorizedDomains` y a los límites de la clave. Sin lo primero, no sale ningún correo.

## Supuestos

**Comprobados en la documentación,** el 25/11/2026:

- Con `FIREBASE_AUTH_EMULATOR_HOST`, el Admin SDK se conecta solo al emulador y acepta sus tokens sin firmar; no hay que definirla en producción.
- `verifyIdToken` comprueba la forma, la caducidad y la firma, y no la revocación; `checkRevoked` es una petición más.
- El token de ID dura una hora. Identity Platform revoca los tokens de actualización al borrar o desactivar la cuenta y al restablecer la contraseña.
- `getAuth` usa por defecto IndexedDB, después `localStorage` y después la sesión de la pestaña; `initializeAuth` deja elegir y reduce el tamaño.
- `createUser` acepta un `uid` de 1 a 128 caracteres y falla si el correo ya existe; su contraseña solo exige 6 caracteres.
- El Admin SDK no envía los correos de los enlaces; el SDK web sí, con las plantillas de Google.
- Las acciones de alta y borrado del cliente se pueden desactivar, el cliente recibe `auth/admin-restricted-operation` y el Admin SDK sigue creando usuarios.
- La política de contraseñas admite un mínimo de 6 a 30 caracteres y un máximo de 4.096, con requisitos de caracteres opcionales.
- La protección contra la enumeración de correos está activada por defecto desde el 15/9/2023 y el alta sigue devolviendo `EMAIL_EXISTS`.
- Los límites de Identity Platform: 100 altas por hora y por IP, y 1.000 correos de verificación al día en Spark.
- Firebase Authentication funciona solo desde centros de datos de Estados Unidos, guarda las IP de los registros unas semanas y borra los datos de una cuenta borrada de sus copias en 180 días.
- Identity Platform es gratis hasta 50.000 usuarios activos al mes con correo y contraseña. Las versiones de la página no coincidían entonces (49.999 o 50.000); leída otra vez el 15/12/2026, dice 50.000.
- La clave de la web de Firebase no es un secreto.
- Cloud Run define `K_SERVICE` en sus servicios.

**Comprobados el 26/11/2026,** al revisar la lista del NCSC (D-PASSWORDWORDS):

- El NCSC publicó el 21/4/2019 las 100.000 contraseñas más repetidas en los datos de Have I Been Pwned, de Troy Hunt. La entrada de su blog que daba el archivo dice hoy «Page removed».
- Según las condiciones de la web del NCSC, su contenido es Crown copyright salvo que se diga otra cosa, y se puede reutilizar sin permiso con la Open Government Licence v3.0, citando la fuente.
- La Open Government Licence v3.0 permite copiar, publicar, distribuir y adaptar, pero no cubre los datos personales.
- Have I Been Pwned dice que Pwned Passwords no tiene requisitos de licencia ni de atribución.
- La copia de SecLists (`100k-most-used-passwords-NCSC.txt`, 835.538 bytes) tiene 99.840 líneas, de las que 331 tienen 15 puntos de código o más. El archivo se descargó para revisarlo, fuera del repositorio, y se borró.

**Comprobados el 29/11/2026,** al construir el adaptador (T5), en el código de `firebase-admin` 14.5.1 y con el emulador de `firebase-tools` 15.34.2:

- El Admin SDK lee `FIREBASE_AUTH_EMULATOR_HOST` al crear el servicio de Auth de cada app (`getAuth`), y desde entonces usa ese valor (`lib/auth/auth-api-request.js` y `lib/auth/base-auth.js`).
- Con el emulador, `verifyIdToken` pregunta siempre por la cuenta, con `checkRevoked` o sin él: rechaza el token de una sesión revocada o de una cuenta desactivada o borrada (`lib/auth/base-auth.js`, y las pruebas de integración). Con Identity Platform, solo con `checkRevoked`.
- `revokeRefreshTokens` cuenta en segundos enteros, con el reloj de quien llama: un token del mismo segundo de la revocación sigue valiendo.
- El error del Admin SDK guarda la petición que falló, con la contraseña y el correo: lo dejan ver las pruebas de D-SIGNUPPASS, al conservarlo como causa, cuando el correo ya tiene cuenta y cuando el emulador no responde. Por eso el adaptador lo traduce a un `CodedError` sin causa.
- El emulador no aplica ninguna política de contraseñas: acepta 6 caracteres y rechaza menos con `WEAK_PASSWORD`, y `getPasswordPolicy` responde 501, sin implementar. Con el emulador, solo el dominio exige los 15 caracteres.

**Comprobados el 30/11/2026,** al construir el _guard_ (T6), con NestJS 12.5.1, Node 24.19.0 y el emulador:

- Con el emulador, el _guard_ responde 401 (`IDENTITY_TOKEN_REVOKED`) al token de un usuario borrado, desactivado o con la sesión revocada, porque el Admin SDK pregunta siempre por el usuario. Lo que también vale con Identity Platform lo prueba otra prueba: borrada la fila, el mismo token válido responde 401 (`ACCOUNT_NOT_FOUND`) en la petición siguiente.
- Fastify responde a `HEAD` con el _handler_ de `GET`, y el _guard_ también corre ahí.
- Node se queda con la primera de dos cabeceras `Authorization` (comprobado con un servidor de `node:http`).
- El modo `preview` de NestJS no crea ningún proveedor, pero sí busca los de cada constructor. Por eso el OpenAPI se genera con `AppModule.forRoot` y unos ajustes que nadie lee, y una prueba comprueba que no se crea ninguna app de Firebase.

**Comprobados el 30/11/2026,** tras `judgment-day` (T6), en el código de `firebase-admin` 14.5.1, `jsonwebtoken` 9.0.3 y `jws` 4.0.1, y con pruebas que pasan por el Admin SDK sin red:

- Sin el emulador, `verifyIdToken` pide las claves públicas a `https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com`, con el `httpAgent` de la app, y las guarda lo que dice el `max-age` de `Cache-Control`. Sin esa cabecera, las vuelve a pedir en cada verificación (`UrlKeyFetcher`, en `lib/utils/jwt.js`).
- Un fallo al pedirlas llega como `auth/argument-error`, sin causa y con el mensaje del fallo: `jsonwebtoken` lo envuelve, `verifyJwtSignature` lo clasifica como `key-fetch-error` y `mapJwtErrorToAuthError` no tiene un caso para él (`lib/utils/jwt.js` y `lib/auth/token-verifier.js`). Una respuesta con un estado de error, o que no es JSON, se lee «Error fetching public keys for Google certs: …», y una petición sin respuesta, «Error while making request: …».
- La petición de las claves no tiene plazo propio. El SDK repite hasta 4 veces un 503, una conexión reiniciada o un plazo agotado, con esperas de 0, 1, 2 y 4 s: un 503 tarda unos 7 s en fallar. Desde el 2/12/2026, el adaptador corta la verificación a los 10 s (D-VERIFYDEADLINE).
- Un token con `"typ": "JWT"` cuyo contenido no es JSON falla con un `SyntaxError` sin código (`jws`, `lib/verify-stream.js`), lanzado fuera de la promesa que lo captura. Uno cuyo contenido es `null`, o con la forma de un token personalizado antiguo y un `d` que no es un objeto, falla con un `TypeError` sin código (`verifyContent`). Ninguno llega a pedir las claves.

**Comprobados el 1/12/2026,** al construir el alta por HTTP (T7), con NestJS 12.6.3, Fastify 5.12.8, Kysely 0.29.9, Postgres y el emulador:

- El _pipe_ de NestJS para esquemas estándar (`StandardSchemaValidationPipe`) responde por defecto con los mensajes de cada problema, con su ruta delante, y acepta un rechazo propio (`exceptionFactory`), que recibe los problemas y puede no usarlos.
- Fastify rechaza un cuerpo que no es JSON con `FST_ERR_CTP_INVALID_JSON_BODY` y un texto fijo, sin el cuerpo, y NestJS lo responde como un 400 sin registrarlo.
- Kysely confirma la transacción después de que su función termina, así que una confirmación que falla rechaza cuando el usuario ya existe: una prueba lo provoca con una restricción diferida que solo tiene su base de datos de pruebas, y comprueba que el usuario se borra.
- Con un `uid` que ya existe, el emulador responde `auth/uid-already-exists`, que el adaptador traduce a `IDENTITY_UID_EXISTS` desde D-SIGNUPORPHAN.
- Dos `UPDATE` de la misma invitación a la vez esperan uno al otro: el segundo vuelve a evaluar sus condiciones después de que el primero confirma, y no cambia ninguna fila si ya está usada. Lo mismo con la clave de un alias, con `ON CONFLICT DO NOTHING`.
- `firebase-admin` 14.5.1 repite una petición hasta 4 veces tras `ECONNRESET` o `ETIMEDOUT` (`defaultRetryConfig`, en `lib/utils/api-request.js`), también `createUser`, y no tras `ECONNREFUSED`. Con un _proxy_ que pierde las respuestas de la creación, el emulador crea el usuario y el SDK termina con un error de red. Si solo pierde la primera, la repetición responde `auth/uid-already-exists`, y el usuario de la primera sigue existiendo.
- `createUser` falla con `auth/invalid-email` sin enviar nada si el correo no tiene la forma que exige el SDK, y con `auth/operation-not-allowed` si Identity Platform responde `OPERATION_NOT_ALLOWED`, como con el proveedor de correo desactivado. Los dos acaban en `IDENTITY_PROVIDER_FAILED`.
- La integración Dedupe de Sentry, que está entre las de por defecto, descarta un evento idéntico al anterior: dos `SIGNUP_USER_ORPHANED` seguidos, lanzados desde la misma línea, llegan como uno.

**Comprobados el 3/12/2026,** al construir el cargador de la web (T10.4), en el código de `firebase` 13.4.0, con `@firebase/auth` 1.13.11, `@firebase/app` 0.16.7 y `@firebase/util` 1.15.3:

- `authDomain` solo se exige al abrir una ventana emergente o una redirección (`getIframeUrl` y `_getRedirectUrl`). Sin resolvedor, `initializeAuth` no lo usa.
- Al crear el servicio de Auth, el SDK rechaza una clave vacía o con dos puntos (`auth/invalid-api-key`).
- Con las mismas dependencias, una segunda llamada a `initializeAuth` devuelve el mismo `Auth`, e `initializeApp` con las mismas opciones, la misma app. Con otras, las dos fallan.
- `getAuth` se conecta al emulador que diga `__FIREBASE_DEFAULTS__`, que `@firebase/util` lee de una variable global, del entorno o de una cookie con ese nombre. `initializeAuth` no lo mira.
- `connectAuthEmulator` exige `http://` o `https://`. Sin `disableWarnings`, escribe un aviso en la consola y añade un párrafo fijo al final de la página.
- En Node, el SDK sustituye `indexedDBLocalPersistence` por una persistencia en memoria, y esa es la versión que cargan las pruebas de Vitest.

**Comprobados en la documentación y en el código el 15/12/2026,** al preparar el despliegue (T14.2). Los tres primeros estaban en «Sin comprobar»:

- La política de contraseñas se aplica a los usuarios que crea el Admin SDK: la [incidencia 3265 de `firebase-admin-node`](https://github.com/firebase/firebase-admin-node/issues/3265) lo reproduce, y `firebase-admin` 14.6.0 tiene su código, `auth/password-does-not-meet-requirements` (`lib/auth/error.js`).
- En las plantillas de los correos se cambian quien envía, la dirección de respuesta, el asunto y la dirección del enlace, y el cuerpo solo en el de restablecer la contraseña ([ayuda de Firebase](https://support.google.com/firebase/answer/7000714)). El 16/12/2026, Google no dejó cambiar la dirección del enlace en nuestro proyecto. El idioma lo da `auth.languageCode` ([gestionar usuarios](https://firebase.google.com/docs/auth/web/manage-users)).
- El umbral gratuito de Identity Platform es de 50.000 usuarios activos al mes ([precios](https://cloud.google.com/identity-platform/pricing)).
- La configuración del proyecto tiene por REST todos los campos del archivo, `authorizedDomains` y `notification.sendEmail.callbackUri`, aunque este último no se puede cambiar (abajo) ([referencia](https://docs.cloud.google.com/identity-platform/docs/reference/rest/v2/Config)).
- `firebaseauth.users.create`, `.get` y `.delete` se admiten en un rol propio ([permisos en roles propios](https://docs.cloud.google.com/iam/docs/custom-roles-permissions-support)).
- El Admin SDK avisa de que Firebase Authentication no acepta las credenciales de usuario que crea `gcloud` con su propio cliente de OAuth ([configurar el Admin SDK](https://firebase.google.com/docs/admin/setup)).

**Comprobados el 16/12/2026,** en el proyecto real y en el código de `@firebase/auth` 1.13.12 (D-EMAILPAGE):

- Cambiar `notification.sendEmail.callbackUri` por REST responde `400 EMAIL_TEMPLATE_UPDATE_NOT_ALLOWED`.
- `https://<proyecto>.firebaseapp.com/__/auth/action` responde 200 sin añadir Firebase al proyecto, y su guion lee `continueUrl`, `lang` y `apiKey`.
- Aplicar el archivo de la configuración funciona, y al leerla de vuelta coinciden sus 14 valores, también la política de contraseñas con los nombres de la referencia REST.
- El dominio de la web está en `authorizedDomains`, añadido por REST.
- Activar Identity Platform crea la clave de API de la web, «Browser key (auto created by Firebase)», sin añadir Firebase al proyecto.
- Con la clave limitada, `accounts:resetPassword` con un código inventado responde `400 INVALID_OOB_CODE` desde `https://<proyecto>.firebaseapp.com/` y `403 Permission denied on the service.` desde `https://example.com/`.
- El alta directa, `accounts:signUp` con la clave pública y el `Referer` de Pages, responde `400 ADMIN_ONLY_OPERATION`.
- Existen los dos roles propios, con sus tres permisos cada uno, y el PO puede actuar como `cocotta-accounts` (ADR-0007).
- Al arrancar, el SDK vuelve a leer a la persona y conserva su token, aunque diga otra cosa del correo (`_reloadWithoutSaving` y `reloadAndSetCurrentUserOrClear`).
- Otra pestaña solo se entera cuando cambia el token: `_onStorageEvent` copia a la persona, y no avisa a los oyentes si el token es el mismo.
- `UNAUTHORIZED_DOMAIN` llega como `auth/unauthorized-continue-uri` (`SERVER_ERROR_MAP`).

**Comprobados el 16/12/2026,** por el PO en la demo publicada (T14.3):

- Los dos correos llegan, en español y con el enlace de la página de Google.
- Esa página aplica el enlace, y su botón vuelve a la web: a c7, que lleva a 17a, y a c1.
- Esa página rechaza una contraseña de 14 caracteres y dice que tiene que ser más larga. Con una de 15 o más, la contraseña nueva sirve para entrar.
- Un alta pasa con la política de contraseñas.
- La API crea y borra cuentas con los tres permisos, con el alta y el borrado del cliente desactivados. El alta directa sigue respondiendo `ADMIN_ONLY_OPERATION`.
- `pnpm db:demo-accounts` funciona suplantando a `cocotta-accounts`, con sus tres permisos.
- Un enlace de verificación anterior, sin usar, no sirve en una cuenta ya verificada con otro posterior: la página dice que ha caducado o que ya se ha usado. No se sabe si lo anula pedir el segundo o aplicarlo.
- El PO vio ese último mensaje en español. El guion de la página solo trae textos en inglés, también con `lang=es`, así que suponemos que lo tradujo su navegador.

**Sin comprobar, de la página de Google:**

- Qué responde Google a un correo con cuenta y a uno sin ella mientras el dominio de la vuelta falta en `authorizedDomains`. Si mirara la cuenta antes que el dominio, c8 los distinguiría durante ese fallo de configuración, en contra de AUTH-2.

**Sin comprobar:**

- Qué cuenta Identity Platform para frenar los intentos fallidos, con qué umbral y durante cuánto tiempo. Su documentación no lo dice.
- Si el emulador limita los intentos, como el servicio real.
- El plazo de «inicio de sesión reciente» de Firebase. Los 5 minutos de la API son una propuesta.
- Que las condiciones al alta de Identity Platform necesiten Cloud Functions.

## Fuentes

- Firebase, el emulador: [conectar con el emulador de Authentication](https://firebase.google.com/docs/emulator-suite/connect_auth) y [los proyectos `demo-`](https://firebase.google.com/docs/emulator-suite/connect_firestore).
- Firebase, el Admin SDK: [verificar tokens de ID](https://firebase.google.com/docs/auth/admin/verify-id-tokens), [gestionar sesiones y revocar](https://firebase.google.com/docs/auth/admin/manage-sessions), [gestionar usuarios](https://firebase.google.com/docs/auth/admin/manage-users) y [los enlaces de los correos](https://firebase.google.com/docs/auth/admin/email-action-links).
- El código de `firebase` 13.4.0 tal como lo publica npm, leído el 3/12/2026: `initializeAuth`, `connectAuthEmulator`, `getAuth` y el registro del servicio de Auth en `@firebase/auth` 1.13.11 (`dist/esm`), `initializeApp` en `@firebase/app` 0.16.7, y `getDefaults` en `@firebase/util` 1.15.3.
- Firebase, el SDK web: [la persistencia de la sesión](https://firebase.google.com/docs/auth/web/auth-state-persistence), [gestionar usuarios](https://firebase.google.com/docs/auth/web/manage-users), [la página propia de los enlaces](https://firebase.google.com/docs/auth/custom-email-handler), [la referencia de `firebase/auth`](https://firebase.google.com/docs/reference/js/auth.md) y [el código de `getAuth` en el navegador](https://github.com/firebase/firebase-js-sdk/blob/main/packages/auth/src/platform_browser/index.ts).
- Firebase, límites y claves: [los límites de Authentication](https://firebase.google.com/docs/auth/limits), [los errores de la API REST](https://firebase.google.com/docs/reference/rest/auth), [las claves de la API](https://firebase.google.com/docs/projects/api-keys), [privacidad y ubicación de los datos](https://firebase.google.com/support/privacy) y [precios](https://firebase.google.com/pricing).
- D-EMAILPAGE, leídas el 16/12/2026: [la petición sobre la dirección de los enlaces](https://firebase.uservoice.com/forums/948424-general/suggestions/51705265-unable-to-update-action-url-subject-for-email-te), [la incidencia 10188 de `firebase-tools`](https://github.com/firebase/firebase-tools/issues/10188) y el código de `@firebase/auth` 1.13.12 tal como lo publica npm (`dist/esm`).
- Identity Platform: [la protección contra la enumeración de correos](https://docs.cloud.google.com/identity-platform/docs/admin/email-enumeration-protection), [la política de contraseñas](https://docs.cloud.google.com/identity-platform/docs/password-policy), [gestionar usuarios y desactivar el alta](https://docs.cloud.google.com/identity-platform/docs/concepts-manage-users) y [precios](https://cloud.google.com/identity-platform/pricing). Leídas el 15/12/2026: [la referencia de la configuración](https://docs.cloud.google.com/identity-platform/docs/reference/rest/v2/Config), [los permisos](https://docs.cloud.google.com/identity-platform/docs/access-control), [las plantillas de los correos](https://support.google.com/firebase/answer/7000714), [las credenciales del Admin SDK](https://firebase.google.com/docs/admin/setup) y [la incidencia 3265 de `firebase-admin-node`](https://github.com/firebase/firebase-admin-node/issues/3265).
- Cloud Run: [el contrato del contenedor](https://docs.cloud.google.com/run/docs/container-contract) (`K_SERVICE`).
- Google Cloud: [`gcloud projects create`](https://docs.cloud.google.com/sdk/gcloud/reference/projects/create), con la forma de un ID de proyecto, leída el 29/11/2026.
- El código de `firebase-admin` 14.5.1, tal como lo publica npm (`lib/auth/base-auth.js` y `lib/auth/auth-api-request.js`), leído el 29/11/2026, y `lib/auth/token-verifier.js`, `lib/utils/jwt.js` y `lib/utils/api-request.js`, con `jsonwebtoken` 9.0.3 (`verify.js` y `decode.js`) y `jws` 4.0.1 (`lib/verify-stream.js`), leídos el 30/11/2026.
- La cabecera `Authorization`: [RFC 6750](https://www.rfc-editor.org/rfc/rfc6750#section-2.1), § 2.1 (`Bearer` y el b64token), y [RFC 7235](https://www.rfc-editor.org/rfc/rfc7235#section-2.1), § 2.1 (el esquema no distingue mayúsculas), citadas de memoria y no leídas de nuevo en T6. El código de NestJS 12.5.1 (`BaseExceptionFilter` e `Injector`), leído el 30/11/2026.
- NIST, citada como buena práctica y no como requisito: [SP 800-63B-4, los autenticadores](https://pages.nist.gov/800-63-4/sp800-63b/authenticators/), § 3.1.1.2 (las contraseñas: 15 caracteres para un solo factor, cada punto de código como un carácter, sin reglas de composición y la lista de contraseñas filtradas, que el PO no adopta) y § 3.1.2.2 (los secretos de 112 bits o más, con un _hash_ sin sal), leída el 26/11/2026.
- El RGPD: [el Reglamento (UE) 2016/679](https://eur-lex.europa.eu/eli/reg/2016/679/oj), art. 32 (la seguridad del tratamiento).
- La lista del NCSC (D-PASSWORDWORDS), leídas el 26/11/2026: [la nota del NCSC del 21/4/2019](https://www.ncsc.gov.uk/news/most-hacked-passwords-revealed-as-uk-cyber-survey-exposes-gaps-in-online-security), [las condiciones de su web](https://www.ncsc.gov.uk/section/about-this-website/terms-and-conditions), [la Open Government Licence v3.0, en SPDX](https://spdx.org/licenses/OGL-UK-3.0.html), porque la página de The National Archives no respondía, y [la API de Have I Been Pwned](https://haveibeenpwned.com/API/v3), con la licencia de Pwned Passwords.
- El peso del SDK: [bundlejs](https://bundlejs.com/), con `firebase@13.4.0/app` y `firebase@13.4.0/auth` y las funciones que usa G2 § 15, el 25/11/2026.
