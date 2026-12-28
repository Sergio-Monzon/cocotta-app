# ADR-0007 · Despliegue de la demo en Cloud Run, Neon y Cloudflare Pages

**Estado:** aceptada el 2026-11-13, tras el primer despliegue · **Fecha:** 2026-11-08 · **Decide:** Product Owner · **Registro:** D-P02, D-REG · **Enmienda:** 2026-12-15, Identity Platform (M2, T14), propuesta de Claude que el PO confirma al fusionar el PR · **Completa:** [ADR-0004](0004-capas-y-datos.md) (migraciones), [ADR-0005](0005-puertas-de-calidad.md) (la CI) y [ADR-0006](0006-observabilidad.md) (Sentry)

## Contexto

- M0 termina con la demo vacía en una URL pública (criterio de aceptación del hito). La API va en Cloud Run, la base de datos en Neon y la web en Cloudflare Pages, como dice el Plan del TFM.
- T10.1 y T10.2 dejaron lista cada pieza: la API lee `PORT`, se apaga con SIGTERM y limita su pool; la web lleva su política de caché en `apps/web/public/_headers`.
- El repositorio es privado en GitHub Free, y se hará público. GitHub Free no tiene _environments_ ni ramas protegidas en un repositorio privado.
- Todo va en planes gratuitos. Las cuentas y los secretos los crea el PO; Claude no introduce credenciales. La guía de alta es [`docs/despliegue.md`](../despliegue.md).

Vocabulario:

- **Revisión:** cada versión desplegada de un servicio de Cloud Run. El tráfico se reparte entre revisiones, y volver atrás es mover el tráfico a una anterior.
- **Job de Cloud Run:** un contenedor que se ejecuta hasta terminar y no atiende peticiones. Aquí aplica las migraciones.
- **Cuenta de servicio:** una identidad de Google para un programa, con sus propios permisos.
- **Workload Identity Federation (WIF):** Google acepta el token OIDC que GitHub firma para cada ejecución y, si cumple una condición, entrega a cambio un token de Google de corta duración. No hay ninguna clave guardada.
- **Subida directa:** Pages recibe los archivos ya compilados, sin conectarse al repositorio.

## Decisión

| Pieza | Decisión |
| --- | --- |
| Región | Cloud Run y Artifact Registry en `europe-west1` (Bélgica, tarifa 1 de Cloud Run); Neon en `aws-eu-central-1` (Fráncfort). Decidido en D-REG |
| Entornos | Uno solo, la demo cerrada, con variables y secretos del repositorio |
| Cuándo | En cada push a `main`, solo si pasan `Quality gates`, `Component catalog`, `End-to-end` y `Dependency vulnerabilities` |
| Identidad de la CI | WIF sin claves, limitado a la rama `main` de este repositorio por sus identificadores numéricos, y dos cuentas de servicio: la de la CI y la de la API |
| Imagen | La etapa `api` de `apps/api/Dockerfile`, con el commit como etiqueta, en Artifact Registry con una política de limpieza |
| Identidad de las personas | Identity Platform, en el mismo proyecto que la API (enmienda del 15/12/2026) |
| Migraciones | Un job de Cloud Run con la misma imagen y `npm run --silent migrate`, que lee `DATABASE_URL` de Secret Manager. Se ejecuta, y se espera, antes de desplegar el servicio |
| API | Servicio público de 0 a 3 instancias, con CPU extra al arrancar, CORS limitado al origen de Pages, la base de datos por la conexión agrupada, y Sentry solo con DSN |
| Web | Compilada en la CI contra la URL del servicio y subida a Pages con Wrangler |
| Comprobación | La revisión nueva recibe todo el tráfico, `/health` responde, `/me` sin sesión responde 401, Pages sirve la compilación nueva con su CSP y las cabeceras de `_headers`, y Lighthouse mide la página |

Queda fuera: R2 (M3), semillas (la demo arranca vacía), _source maps_ de la web, la restauración nocturna (M6; hasta entonces, el PO restaura a mano la cuenta del README con el script de las cuentas de demo, D-READMERESTORE, [ADR-0011](0011-identidad-y-sesiones.md#las-cuentas-de-demo-t9)) y un dominio propio (P-05). Las direcciones son las de `*.run.app` y `*.pages.dev`.

## Enmienda del 15/12/2026: Identity Platform (M2, T14)

M2 trae cuentas, así que la API necesita la base de datos e Identity Platform para arrancar ([ADR-0011](0011-identidad-y-sesiones.md)). Esta enmienda cambia lo siguiente, y los apartados de abajo ya lo recogen:

| Pieza | Antes | Desde M2 |
| --- | --- | --- |
| Identity Platform | No había | En el mismo proyecto que la API: `GCP_PROJECT_ID` sirve para las dos cosas, y los permisos quedan en un solo sitio |
| `cocotta-runtime` | Leer un secreto | Leer dos, y crear, leer y borrar usuarios, con un rol propio de tres permisos |
| `cocotta-accounts` | No había | Una cuenta que solo usa el PO desde su máquina, sin clave, para el script de las cuentas de demo |
| `DATABASE_URL` del servicio | No tenía | El secreto `cocotta-database-url-pooled`, la conexión agrupada. El job sigue con la directa |
| Variables de GitHub | Siete y el secreto | Una más, `FIREBASE_WEB_API_KEY`, la clave pública de la web. No es un secreto (ADR-0011) |
| Configuración de Identity Platform | — | En [`tools/deploy/identity-platform.json`](../../tools/deploy/identity-platform.json). La aplica el PO, que la lee de vuelta, y no la CI |
| Comprobaciones | Revisión, `/health` y caché | Además, los ajustes del servicio, el 401 de `/me`, las cabeceras de seguridad y la CSP |

**Todo se prepara antes de fusionar** `develop` en `main`, con la [parte 2 de la guía](../despliegue.md#parte-2-identity-platform-y-las-cuentas-m2). Si falta algo, la demo no se cae:

1. Sin `FIREBASE_WEB_API_KEY`, `Deploy settings` falla y no se despliega nada.
2. Si falta el secreto agrupado, su versión o su permiso, o Identity Platform, la revisión nueva no arranca y el tráfico se queda en la anterior. **El job ya ha migrado la base de datos,** porque va antes. `v0.2.0` no la usa, así que no le afecta.

**La API, siempre antes que la web.** Ya era así, porque la web se compila con la URL del servicio. Ahora es además obligatorio: la web de M2 exige campos de `GET /me` que solo envía la API de M2. Durante unos minutos, la web anterior habla con la API nueva, y funciona: `v0.2.0` solo pide `/health`.

**Lo que M2 cierra de este ADR:** el segundo secreto con la conexión agrupada y su permiso, que se esperaban en M1, e Identity Platform, que estaba fuera.

## El flujo

```text
push a main ─┬─ Quality gates ──────────────┐
             ├─ Component catalog ──────────┤
             ├─ End-to-end ─────────────────┤
             ├─ Dependency vulnerabilities ─┼─> Deploy the API ─> Deploy the web
             └─ Deploy settings ────────────┘    (Google, WIF)     (Cloudflare, Lighthouse)
```

| Trabajo | Qué hace | Credenciales |
| --- | --- | --- |
| `Deploy settings` | Comprueba que existen las variables y el secreto, y su forma (`tools/check-deploy-config.mjs`) | Ninguna. Del secreto solo sabe si existe |
| `Deploy the API` | Construye la imagen, inicia sesión, la sube, migra, despliega el servicio y comprueba la revisión, sus ajustes, `/health` y `/me` | Google, por WIF |
| `Deploy the web` | Compila la web, la sube a Pages, comprueba el sitio real y pasa Lighthouse | El _token_ de Cloudflare, solo en el paso que sube |

**Por qué la web va en otro trabajo.** `google-github-actions/auth` deja un archivo de credenciales en la carpeta del repositorio, y `id-token: write` permite a cualquier paso del trabajo pedir un token OIDC nuevo. Wrangler y Lighthouse se descargan con sus dependencias en cada ejecución (véase «La web»), así que van en un trabajo sin ninguna credencial de Google. El trabajo de la API no instala ningún paquete de npm: la imagen instala los suyos dentro de Docker, y se construye antes de iniciar sesión; la comprobación del final es Node sin dependencias.

**Concurrencia.** En `main`, un push nuevo ya no cancela la ejecución en curso, porque podría cortarla a mitad de una migración: espera, y sustituye a la que estuviera esperando. Cada trabajo de despliegue tiene además su propio grupo, sin cancelación. Volver a ejecutar una ejecución antigua despliega su commit antiguo, así que solo se vuelve a ejecutar la última.

## Identidad: WIF y las cuentas de servicio

**La condición del proveedor** solo acepta tokens de este repositorio y de `main`:

```text
assertion.repository_id == '<id del repositorio>' &&
assertion.repository_owner_id == '<id del propietario>' &&
assertion.ref == 'refs/heads/main'
```

Usa los identificadores numéricos y no los nombres, como recomienda Google: un nombre se puede volver a registrar tras borrar o renombrar una cuenta, y los `*_id` «son únicos y no se pueden reutilizar». Un PR (`refs/pull/…`), otra rama o un _fork_ no obtienen ningún token. La cuenta de despliegue se concede al conjunto de identidades con ese `repository_id`.

| Cuenta | Rol | Sobre | Para qué |
| --- | --- | --- | --- |
| `cocotta-deploy`, la de la CI | `roles/run.developer` | El proyecto | Crear y actualizar el servicio y el job, ejecutar el job y esperarlo, y leer el servicio. No incluye `run.services.setIamPolicy`, así que no puede hacer público nada ni dar acceso a nadie |
|  | `roles/artifactregistry.writer` | El repositorio `cocotta` | Subir imágenes. Incluye leerlas, que Cloud Run exige a quien despliega |
|  | `roles/iam.serviceAccountUser` | La cuenta `cocotta-runtime` | Desplegar con esa identidad. Equivale a poder usar sus permisos: leer los dos secretos y, desde M2, gestionar los usuarios |
| `cocotta-runtime`, la del servicio y el job | `roles/secretmanager.secretAccessor` | El secreto `cocotta-database-url` | Que el job lea `DATABASE_URL`, con la conexión directa |
|  | `roles/secretmanager.secretAccessor` | El secreto `cocotta-database-url-pooled` | Que el servicio lea `DATABASE_URL`, con la conexión agrupada (M2) |
|  | `roles/secretmanager.secretAccessor` | El secreto `cocotta-photo-storage-key` | Que el servicio guarde y borre las fotos en R2 (M3, ADR-0016) |
|  | `cocottaAuthUsers`, propio: `firebaseauth.users.create`, `firebaseauth.users.get` y `firebaseauth.users.delete` | El proyecto | Dar de alta, comprobar una sesión revocada, la pregunta del arranque y borrar la cuenta (M2, ADR-0011) |
| `cocotta-accounts`, la del script de las cuentas de demo (M2) | `cocottaDemoAccounts`, propio: `firebaseauth.users.create`, `firebaseauth.users.get` y `firebaseauth.users.update` | El proyecto | Crear y restaurar las cuentas de demo desde la máquina del PO (ADR-0011) |
| La cuenta de Google del PO | `roles/iam.serviceAccountTokenCreator` | La cuenta `cocotta-accounts` | Actuar como ella con credenciales temporales. Ser propietario del proyecto no lo incluye |
| El conjunto de WIF | `roles/iam.workloadIdentityUser` | La cuenta `cocotta-deploy` | Que la CI actúe como esa cuenta |

- **Sin cuenta propia,** Cloud Run usaría la cuenta por defecto de Compute Engine, que puede tener el rol de editor sobre todo el proyecto.
- **Un rol propio para los usuarios** (M2). `roles/firebaseauth.admin` permite además cambiar usuarios y la configuración, y leer los secretos de los proveedores y los parámetros de los _hashes_ de las contraseñas; `roles/firebaseauth.viewer` no deja crear ni borrar. Google admite los tres permisos en roles propios. Bastan: la API creó y borró una cuenta en la demo el 16/12/2026. La API no necesita cambiar usuarios, así que no puede.
- **Una cuenta aparte para las cuentas de demo** (M2). El script necesita `firebaseauth.users.update`, con el que se puede cambiar la contraseña de cualquiera, así que ese permiso no se da a la API publicada. Va en `cocotta-accounts`, que no usan ni la CI ni el servicio: solo el PO, suplantándola desde su máquina. No tiene clave: cada uso pide a Google un _token_ de una hora. Se prefiere a la sesión normal de `gcloud` porque la documentación del Admin SDK dice que Firebase Authentication no la acepta. Sin probar contra Google hasta T14.3.
- **El servicio y el job comparten cuenta,** así que el servicio también puede leer el secreto de la conexión directa. Las dos cadenas llevan el mismo usuario de Postgres, y separarlos no quitaría ningún acceso a los datos.
- **El servicio se hace público una sola vez, en la guía,** al crearlo con una imagen de ejemplo de Google y `--no-invoker-iam-check`. Las dos formas de hacerlo público exigen `run.services.setIamPolicy`, que solo está en `roles/run.admin`, y desactivar la comprobación del invocador es la que recomienda Google. La CI nunca lo cambia, y la comprobación del final falla si el servicio deja de ser público.
- **El _token_ de Cloudflare** solo tiene el permiso Account · Cloudflare Pages · Edit, en esta cuenta.

**El límite honesto.** La CI nunca ve `DATABASE_URL`, pero elige la imagen que el job ejecuta con ella. Quien puede hacer push a `main` puede ejecutar cualquier código con acceso a la base de datos. La protección de los datos es, por tanto, quién escribe en `main`: hoy, el PO, y Claude con su OK.

**Desde M2, ese límite pesa más.** La imagen corre con `cocotta-runtime`, así que quien escribe en `main` también puede leer, crear y borrar los usuarios de Identity Platform, y puede publicar una web que recoja contraseñas. Ese rol no le deja cambiar la configuración de Identity Platform ni leer los parámetros de los _hashes_.

## La imagen y Artifact Registry

**Medida en local** con `docker build -f apps/api/Dockerfile --target api .` y `docker save`:

| Capa | Comprimida |
| --- | --- |
| Debian (`trixie-slim`) | 29,9 MB |
| Node 24 y sus herramientas | 52,8 MB |
| La aplicación: `dist`, migraciones y dependencias de producción | 31,1 MB |
| **Total** | **113,8 MB** (572 MB sin comprimir, según `docker image ls`) |

Las capas iguales se guardan una vez por repositorio, así que cada versión nueva añade unos 31 MB mientras no cambie la imagen de Node.

**Limpieza** ([`tools/deploy/artifact-registry-cleanup.json`](../../tools/deploy/artifact-registry-cleanup.json)): se borra lo que tiene más de un día, salvo las 5 versiones más recientes, que siempre se quedan. Son unos 83 + 5 × 31 ≈ 240 MB, y unos 320 MB si la imagen de Node cambia dentro de esas 5 versiones: por debajo de los 0,5 GB gratuitos. La política se aplica una vez al día, así que un día de muchos despliegues puede pasar de 5 durante unas horas.

- **Ventana de vuelta atrás:** Cloud Run necesita la imagen para arrancar una instancia de una revisión antigua, que con 0 instancias mínimas arranca en la primera petición. Solo se puede volver a las revisiones de esas 5 imágenes.
- **Sin etiquetas inmutables:** volver a ejecutar el mismo commit sube otra vez su etiqueta, y con etiquetas inmutables la limpieza no podría borrar las imágenes etiquetadas.

## Las migraciones

- **Un job, `cocotta-migrate`,** con la misma imagen y el mismo comando que `migrate` en Compose: `--command=npm --args=run,--silent,migrate`. Una sola tarea, sin reintentos y con 10 minutos como máximo. Comprobado en local: el comando, en la imagen `api`, aplica la migración a una base vacía, la segunda vez no hace nada, y con una contraseña mal termina con 1 sin escribirla en la salida.
- **`DATABASE_URL` sale de Secret Manager** y la lee la cuenta `cocotta-runtime`. Nunca está en GitHub.
- **La versión `latest` del secreto.** Google recomienda fijar una versión en las variables de entorno, porque cada instancia la lee al arrancar y dos instancias podrían ver valores distintos. Un job de una sola tarea arranca una instancia por ejecución, así que toda una migración ve el mismo valor, y cambiar la URL solo exige añadir una versión.
- **La conexión directa de Neon, no la agrupada.** `node-pg-migrate` usa un bloqueo de sesión (_advisory lock_), y PgBouncer en modo transacción no conserva la sesión entre transacciones. Neon pide la conexión directa para las migraciones.
- **Se ejecuta y se espera antes de desplegar el servicio.** Si falla, el paso falla y el servicio sigue con su revisión. Las migraciones solo van hacia delante: el despliegue nunca ejecuta una bajada.
- **Consecuencia del orden:** durante unos segundos, la API anterior trabaja con el esquema nuevo. Cada migración tiene que ser compatible con la versión anterior de la API: primero se añade, y se quita en una versión posterior.

### `latest`, también en el servicio (M2)

El servicio lee `cocotta-database-url-pooled:latest`. Cloud Run resuelve la versión **al arrancar cada instancia**, no en cada petición ni al desplegar, y si no puede leerla, la instancia no arranca. Google recomienda fijar una versión en las variables de entorno. Se acepta `latest` sabiendo lo que cuesta:

- **Por qué:** cambiar la contraseña de Neon exige solo una versión nueva y un comando que crea otra revisión igual (`gcloud run services update … --update-secrets`), que el PO puede ejecutar en cualquier momento. No depende de GitHub, que solo deja repetir una ejecución durante 30 días. Con la versión fijada, habría que cambiar también el flujo, en un PR, con la demo caída mientras tanto, o el siguiente despliegue volvería a la versión antigua.
- **Dos instancias pueden tener cadenas distintas** durante un cambio. La antigua deja de valer en cuanto se cambia la contraseña en Neon, así que no hay un momento en el que sirvan las dos. La guía termina siempre con una revisión nueva, que sustituye las instancias. Con el tráfico fijo en una revisión anterior, tras una vuelta atrás, la nueva no lo recibe.
- **Una versión mala afecta a todas las revisiones:** la siguiente instancia que arranque la leerá, aunque nadie despliegue, y volver a una revisión anterior no vuelve a la cadena anterior. Se arregla con otra versión.

## El servicio

- **De 0 a 3 instancias** (`--min=0 --max=3`, para todo el servicio): ninguna mientras nadie usa la demo, y como mucho 3 × 5 = 15 conexiones cuando la API abra su pool, por debajo de las 85 de la regla 12 y de las 97 libres de un cómputo de 0,25 CU de Neon.
- **CPU extra al arrancar** (`--cpu-boost`) y segunda generación (`gen2`), la del proceso 1 de Linux con el que T10.1 midió el apagado.
- **Público y sin autenticación,** desde la guía.
- **`CORS_ALLOWED_ORIGINS`** es exactamente el origen de Pages.
- **Sentry solo con `SENTRY_API_DSN`:** entonces se definen `SENTRY_DSN`, `SENTRY_ENVIRONMENT=demo`, `SENTRY_RELEASE` con el commit y `SENTRY_SAMPLE_RATE=1`. `--set-env-vars` sustituye todas las variables, así que quitar el DSN apaga Sentry en el siguiente despliegue.
- **`DATABASE_URL`, del secreto `cocotta-database-url-pooled`** (desde M2, `--set-secrets`). Es la conexión agrupada de Neon: PgBouncer reparte las conexiones de las instancias, que aparecen y desaparecen. La API no abre bloqueos de sesión, que son lo que la agrupada no conserva. En M0 y M1 no había ninguno, porque la API no usaba la base de datos.
- **El almacén de las fotos** (desde M3, ADR-0016): `PHOTO_STORAGE_ENDPOINT`, que es la dirección europea de R2 y sale de `CLOUDFLARE_ACCOUNT_ID`; el cubo `cocotta-recipe-photos`; la región `auto`; `PHOTO_STORAGE_ACCESS_KEY_ID`, un secreto del repositorio solo para que los registros públicos lo oculten, y `PHOTO_STORAGE_SECRET_KEY`, del secreto `cocotta-photo-storage-key`. La web se compila con la misma dirección para su política de seguridad (ADR-0014).
- **`FIREBASE_PROJECT_ID`** (desde M2) es `GCP_PROJECT_ID`. La API no arranca sin él ni sin respuesta de Identity Platform (ADR-0011). **`FIREBASE_AUTH_EMULATOR_HOST` no está nunca:** con ella, la API se niega a arrancar en Cloud Run.
- **La base de datos no se prueba al arrancar** (ADR-0004), así que una cadena con buena forma pero equivocada pasa el despliegue y falla en el primer inicio de sesión. Por eso la guía empieza por ahí sus comprobaciones a mano.
- **El nombre de la revisión** lleva el commit, el número de la ejecución y el intento (`cocotta-api-1a2b3c4-57-1`), para que la comprobación busque exactamente esa.
- **El tráfico vuelve a la última revisión** (`update-traffic --to-latest`). Tras una vuelta atrás, el tráfico queda fijo en la revisión elegida, y un push a `main` significa que ese commit es la demo.

## La web

- **Se compila en la CI** con `VITE_API_BASE_URL` igual a la URL que Cloud Run devuelve, con `VITE_FIREBASE_API_KEY` y `VITE_FIREBASE_PROJECT_ID`, de `FIREBASE_WEB_API_KEY` y `GCP_PROJECT_ID` (desde M2), y con `VITE_SENTRY_*` solo si existe `SENTRY_WEB_DSN`. Nunca con el emulador.
- **Se sube con Wrangler 4.152.0** (`npx --yes wrangler@4.152.0 pages deploy`), desde una carpeta fuera del espacio de trabajo y sin `--branch`: fuera de Git, Wrangler despliega en la dirección de producción.
- **Sin `cloudflare/wrangler-action`.** Su versión 4.1.3 elige el gestor de paquetes por el lockfile de la carpeta de trabajo, y aquí ejecutaría `pnpm add wrangler@…` en este espacio de trabajo (`src/packageManagers.ts`). Evitarlo exige `packageManager: npm` y una carpeta de trabajo fuera del repositorio, y entonces la acción solo añade una capa entre el _token_ y Wrangler.
- **Sin Wrangler en el lockfile.** Arrastra `workerd`, un binario nativo, a la instalación de cada desarrollador y de cada trabajo de la CI.
- **Lo que se cede en integridad.** La versión de Wrangler es exacta, y npm comprueba cada paquete con la suma que publica el registro. Pero el árbol se resuelve en cada ejecución, sin lockfile: las dependencias directas de Wrangler 4.152.0 y de su Miniflare están fijadas, y las de más abajo pueden llevar rangos. npm, además, ejecuta los scripts de instalación de `esbuild` y `workerd`, que pnpm deniega en el espacio de trabajo. Por eso Wrangler se instala en un paso sin el _token_, y el paso que lo usa encuentra el paquete ya instalado; el código de Wrangler sí se ejecuta con el _token_, que solo puede editar Pages en esta cuenta. Lo mismo vale para `@lhci/cli` 0.15.1, que se ejecuta sin ningún secreto.

## Las comprobaciones después del despliegue

`tools/check-deployment.mjs`, con pruebas contra servidores HTTP locales en `tools/test/`. Solo hace peticiones GET, y repite lo que tarda en estar listo: una instancia que arranca desde cero y el cambio de despliegue en Pages. Hace 12 intentos separados por 5 s. Son cerca de un minuto si cada intento falla enseguida, y unos 5 minutos en el peor caso, con cada petición agotando sus 20 s.

| Qué | Dónde | Qué aviso de la revisión del tramo 11 cierra |
| --- | --- | --- |
| La revisión de esta ejecución es la última, está lista y recibe el 100 % del tráfico | `Deploy the API` | El del apagado, en parte: demuestra que la revisión nueva sustituyó a la anterior. No observa la señal que recibe la instancia antigua, que con 0 instancias mínimas puede estar ya parada |
| `/health` responde 200 con `{"status":"ok"}` sin autenticación, y CORS deja leerlo al origen de Pages | `Deploy the API` | — |
| El servicio no tiene `FIREBASE_AUTH_EMULATOR_HOST`, su `FIREBASE_PROJECT_ID` es el proyecto (`--project`) y su `DATABASE_URL` es una referencia al secreto `cocotta-database-url-pooled` (M2) | `Deploy the API` | — |
| El servicio guarda las fotos en la dirección europea de R2, con la clave del secreto `cocotta-photo-storage-key` (M3) | `Deploy the API` | — |
| `GET /me` sin token responde 401 con nuestro cuerpo, `AUTHORIZATION_MISSING`, y CORS deja leerlo al origen de Pages (M2). El cuerpo distingue nuestro _guard_ de un 401 de Cloud Run | `Deploy the API` | — |
| `/` carga los archivos con _hash_ de esta compilación | `Deploy the web` | — |
| `/`, `/index.html`, `/sw.js`, `/manifest.webmanifest` y una ruta de la aplicación (`/recetas`) llegan con `Cache-Control: no-cache`, y el _script_ de entrada de `/assets/` con `public, max-age=31536000, immutable` | `Deploy the web` | El de `_headers`: se comprueba el sitio real, no un modelo. `/index.html` redirige a `/`, y se comprueba la respuesta final |
| Esas mismas respuestas llevan las tres cabeceras de seguridad de ADR-0014, una sola vez cada una y con su valor (M2) | `Deploy the web` | — |
| `/` lleva en su `<meta>` la CSP de esta compilación, que no nombra `http:`, `localhost` ni `127.0.0.1`, es decir, el emulador. Si los nombra, falla antes de hacer ninguna petición (M2) | `Deploy the web` | — |

**Comprobado en M0, en local contra Compose,** con la API en 3000 y la web en 8080: pasaba; con una revisión que no era la esperada y un `index.html` de otra compilación, fallaba y nombraba las tres diferencias de la revisión y el archivo que faltaba. **Desde M2, la parte de la web ya no pasa contra Compose,** y es lo correcto: su CSP nombra la API y el emulador locales, que nunca deben llegar a la web pública. La cubren sus pruebas, contra servidores HTTP locales.

**Lo que estas comprobaciones no ven** está en la lista a mano de la [guía](../despliegue.md#m2-12-las-comprobaciones-a-mano): iniciar sesión, los correos y sus enlaces, y que el alta directa desde el cliente esté cerrada.

## Lighthouse

- **Tres ejecuciones y la mediana de cada categoría,** con `@lhci/cli` 0.15.1 (Lighthouse 12.6.1) contra la dirección pública, después de las comprobaciones. Usa la emulación de móvil y la red simulada por defecto. La configuración está en [`tools/lighthouse/lighthouserc.json`](../../tools/lighthouse/lighthouserc.json), y los informes se guardan 30 días como artefacto de la ejecución, sin subirlos a ningún servidor.
- **Un fallo hace fallar la ejecución, pero no deshace el despliegue:** Lighthouse mide lo que ya está publicado. Volver atrás es manual (véase abajo).
- **Umbrales:** subirlos es cambiar este ADR; bajarlos exige uno nuevo, como en ADR-0005.
  - **Al proponerlo,** se midieron con el mismo comando contra la web de Compose, porque todavía no había despliegue. Eran 70, 95, 90 y 75.
  - **El 2026-11-13, el PO los sube** con las medidas reales de Pages del primer despliegue (ejecución 43492976863, artefacto `lighthouse-report`). Los de entonces dejaban pasar una caída de 25 puntos en rendimiento.

| Categoría | En Pages (tres pasadas; mediana) | En local (mediana de 3) | Umbral | Margen en Pages |
| --- | --- | --- | --- | --- |
| Rendimiento | 71, 97 y 96; 96 | 77 | 90 | 6 |
| Accesibilidad | 100 en las tres | 100 | 100 | 0 |
| Buenas prácticas | 100 en las tres | 100 | 95 | 5 |
| SEO | 82 en las tres | 82 | 80 | 2 |

- **Por qué estos umbrales:**
  - **Rendimiento:** la primera pasada en Pages (71) es el arranque en frío del ejecutor, con 1,45 s de bloqueo del hilo principal. La mediana de tres lo absorbe.
  - **Accesibilidad:** se exige el 100, el mismo resultado que ya garantizan axe y las e2e. Cualquier aviso nuevo debe corregirse, no tolerarse.
  - **SEO:** sube cuando la web tenga `meta description` y un `robots.txt` propio (M1).
- **SEO no cuenta si un buscador puede enseñar la web,** decisión del PO del 23/12/2026, hasta que salga a producción. La demo pide que no la enseñen (D-NOINDEX, [ADR-0018](0018-recetas-publicas.md) § 6), y eso es justo lo que comprueba `is-crawlable`, que pesa más que ninguna otra: 4 de los 11 puntos que se aplican a esta web. Con ella, SEO bajaría de 82 a unos 45. Se salta solo esa, con `skipAudits`, y el umbral sigue en 80.
  - **El `robots.txt` propio** llega a la vez y deja entrar a todos: quien no puede entrar no lee la cabecera. Con él, y a falta de `meta description`, el cálculo es de 86. Los tres números salen de los pesos de Lighthouse 12.6.1; el primer despliegue dirá el de verdad.
  - **Al salir a producción** se quitan juntas la cabecera y `skipAudits`. Una prueba, `apps/web/test/hosting/pages-headers.test.ts`, falla si cambia una y recuerda la otra.
- **Por qué los márgenes de la primera versión.** El rendimiento varía entre máquinas, y nginx en local sirve el JavaScript sin comprimir (341 kB), mientras Pages lo comprime; en Pages debería medir más. El elemento más grande de la página es el estado de la API, que espera su respuesta: la comprobación de `/health` ya ha despertado una instancia antes de Lighthouse. SEO pierde por la falta de `meta description` y porque `/robots.txt` responde con `index.html`, igual en Pages. Accesibilidad y buenas prácticas no dependen del tiempo, y su margen cubre un aviso nuevo, no una regresión seria; axe sigue siendo la puerta de accesibilidad.
- **Control, en la primera versión:** contra Compose, con un umbral de rendimiento de 90, el mismo comando termina con 1 y dice qué categoría falla.
- **Solo se mide contra Pages.** Con los umbrales de ahora, la web de Compose (77 en rendimiento) no pasaría, porque nginx sirve el JavaScript sin comprimir. Lighthouse solo corre en la CI, después de desplegar.

### Lo que la portada pide primero

**El problema (28/12/2026).** El despliegue de `v0.5.0` salió bien, pero Lighthouse dio 72, 82 y 82 en rendimiento. La portada de M4 enseña las recetas y las colecciones, y no las pedía hasta tener todo su JavaScript; a la vez se descargaban el SDK de la sesión, Sentry y una fuente de 121 kB. Lighthouse exagera cada petición, porque simula HTTP/1 aunque Pages sirve HTTP/3, pero el orden era malo para cualquiera con una red lenta. El umbral no se toca.

**Lo que cambia,** sin tocar el diseño ni los textos:

1. **Las listas se piden al principio.** `public/theme.js`, que ya se ejecuta antes que nada, anuncia al navegador las dos peticiones de la portada con `<link rel="preload">`. La página las pide igual que siempre y recibe esa misma respuesta. Está ahí, y no en un archivo propio, porque un archivo más costaba casi lo que se ganaba.
2. **La sesión espera donde nadie la ha iniciado** ([ADR-0011](0011-identidad-y-sesiones.md#cuándo-llega-el-sdk-28122026)).
3. **Sentry espera siempre** ([ADR-0006](0006-observabilidad.md)). Los dos esperan a `pageLoaded()` (`src/shared/page/page-loaded.ts`): los archivos de la página y, en la portada, las listas y sus fotos; o a que la persona haga algo; o 3 s.
4. **La fuente de los títulos** pesa la cuarta parte ([ADR-0002](0002-frontend-react-vite-pwa.md)).
5. **El registro del _service worker_** va con `defer`, así que no retrasa el primer pintado.

**Las medidas,** con el mismo Lighthouse en local, HTTPS con HTTP/1.1 y la API simulada:

| Portada     | Antes | Después |
| ----------- | ----- | ------- |
| Sin recetas | 86    | 94      |
| Con fotos   | 85    | 93      |

En la CI, la versión anterior midió 82 donde este banco da 86.

**En la demo** (ejecución 52369623182, el despliegue de `v0.5.0`): 79, 92 y 92, con una mediana de **92**. La primera pasada tuvo 0,6 s de bloqueo, frente a menos de 0,04 en las otras; probablemente sea el ejecutor al arrancar, y no se ha comprobado. La demo no tenía todavía ninguna receta pública, así que falta el dato con fotos: en local son uno o dos puntos menos.

**Lo protege `e2e/tests/first-load.spec.ts`:** cada lista se pide una sola vez y antes de que se ejecute el JavaScript, otra página no las pide, y el SDK llega después de las listas. Si una dirección cambia en la página y no en `theme.js`, la prueba falla, porque el navegador pediría cada lista dos veces.

**Probado y descartado:** anunciar también las fuentes, que no mejora; cargar las dos partes del SDK a la vez, que lo deja en 136 kB en lugar de 80; y anunciar las listas con etiquetas en el HTML, que las pediría en todas las páginas.

## Sin configuración

`Deploy settings` comprueba las variables y el secreto antes de nada. Desde M2, también `FIREBASE_WEB_API_KEY`:

| Estado | Resultado |
| --- | --- |
| No existe ninguno | Los despliegues se omiten, con un aviso en la ejecución y en su resumen, como Snyk sin su _token_ |
| Existen solo algunos, o uno tiene otra forma | Falla y nombra cada uno. No repite un DSN ni la clave de la web |
| Existen todos | Despliega |

Los dos DSN de Sentry son opcionales y no cuentan.

## Volver atrás

| Qué | Cómo |
| --- | --- |
| La API | `gcloud run services update-traffic cocotta-api --region=europe-west1 --to-revisions=<revisión>=100`, con una de las revisiones de `gcloud run revisions list`. El siguiente push a `main` devuelve el tráfico a la última |
| La web | En Cloudflare, el proyecto de Pages, **Deployments**, y en el despliegue anterior, **Rollback to this deployment** |
| La base de datos | Las migraciones solo van hacia delante: una migración rota se corrige con otra nueva. Como último recurso, el plan gratuito de Neon guarda 6 horas de historia para restaurar la rama |

Los pasos exactos están en la guía.

**A `v0.2.0`, desde M2:** su API funciona sin la base de datos ni Identity Platform, pero solo con su web, porque no tiene `/me`. La web de `v0.2.0` sí funciona con la API de M2. Por eso se vuelve primero la web y después la API ([guía](../despliegue.md#m2-14-volver-a-v020)). Las migraciones y las cuentas se quedan.

## Lo que cuesta

| Servicio | Gratis cada mes | Uso previsto |
| --- | --- | --- |
| Cloud Run | 180.000 vCPU-segundos, 360.000 GiB-segundos y 2 millones de peticiones, por cuenta de facturación, a precio de tarifa 1 | Una demo con pocas visitas, y un job de segundos por despliegue |
| Salida de datos de Cloud Run | 1 GB, solo desde Norteamérica | Lo que salga de Bélgica, también hacia Neon, se paga desde el primer byte: céntimos con este tráfico |
| Artifact Registry | 0,5 GB | Unos 240 MB, y 320 como mucho |
| Secret Manager | 6 versiones activas y 10.000 accesos | 2 versiones, una por secreto, y un acceso por despliegue y otro por cada instancia que arranca |
| Identity Platform (M2) | 50.000 usuarios activos al mes con correo y contraseña | Unas pocas cuentas con invitación |
| Cloud Logging | 50 GiB por proyecto | Muy por debajo |
| Neon | 100 CU-horas y 1 GB por proyecto, 5 GB de salida; se suspende a los 5 minutos sin uso, y no se puede evitar | Una base vacía |
| Cloudflare Pages | 20.000 archivos, 25 MiB por archivo y 100 proyectos; los límites no fijan un máximo para el tráfico de archivos estáticos | Unos 30 archivos por despliegue |

**Alertas de presupuesto a 1, 5 y 10 €,** en un solo presupuesto de 10 € con avisos al 10, al 50 y al 100 %. Avisan por correo; no cortan el gasto.

## Alternativas

| Alternativa | Por qué no |
| --- | --- |
| Una clave JSON de una cuenta de servicio | Un secreto en GitHub que no caduca nunca |
| WIF directo, sin cuenta de servicio | Es lo que prefiere la acción de Google, pero no todos los recursos aceptan un `principalSet`, y con dos cuentas los permisos de la CI están en una identidad que se lee en IAM |
| `roles/run.admin` para la CI | Solo hace falta para hacer público el servicio, y permitiría cambiar el acceso a cualquier recurso de Cloud Run, como hacer público el job |
| `--allow-unauthenticated` | Exige el mismo permiso, y falla con la política de organización que restringe compartir por dominio |
| Migrar desde la CI | Rechazado en ADR-0004: la CI necesitaría acceso a la base de datos |
| Migrar al arrancar la API | Cada instancia migraría, varias a la vez, y un fallo dejaría el servicio a medias |
| _Environments_ de GitHub | No existen en GitHub Free para un repositorio privado |
| Pages conectado a Git | Compilaría y publicaría una vista previa de cada rama; y un proyecto de subida directa no se puede pasar a Git después |
| `cloudflare/wrangler-action` | Aquí ejecutaría `pnpm add wrangler` en el espacio de trabajo |
| Wrangler en el lockfile | `workerd` en cada instalación |
| Una acción de Lighthouse | Otra acción de terceros entre el flujo y `@lhci/cli` |
| Subir los informes a `temporary-public-storage` | Quedarían en un servidor público de terceros |
| Lighthouse contra Compose | Mediría nginx, no Pages |
| Fijar la versión del secreto | Cambiar la URL obligaría a cambiar el flujo («`latest`, también en el servicio») |
| Identity Platform en otro proyecto | Separaría los usuarios de la API, pero serían dos proyectos que configurar y un permiso entre los dos. En una demo con un solo equipo no protege de nadie más |
| `roles/firebaseauth.admin` para la API | Le dejaría cambiar la configuración, como volver a abrir el alta desde el cliente, y leer los parámetros de los _hashes_ |
| Dar `firebaseauth.users.update` a `cocotta-runtime` para el script | La API publicada podría cambiar la contraseña de cualquiera sin necesitarlo |
| La sesión normal de `gcloud` del PO para el script | La documentación del Admin SDK dice que Firebase Authentication no la acepta, y daría al script todos los permisos del propietario |
| Que la CI aplique la configuración de Identity Platform | Necesitaría `firebaseauth.configs.update`, y quien escribe en `main` podría abrir el alta |
| La conexión directa también en el servicio | Cada instancia gastaría conexiones de Postgres, que son pocas. La agrupada las reparte |
| Guardar todas las imágenes | Los 0,5 GB se acabarían en unos 13 despliegues |
| El `gcloud` instalado en el ejecutor | Su versión cambia con la imagen del ejecutor. `setup-gcloud` fija la 590.0.1 |

## Consecuencias

- Cada migración tiene que funcionar con la versión anterior de la API.
- Quien controla `main` controla los datos y, desde M2, los usuarios.
- Solo se puede volver a las revisiones de las 5 imágenes que guarda la limpieza.
- Solo se vuelve a ejecutar la última ejecución de `main`.
- Si Lighthouse falla, la versión nueva sigue publicada.
- La primera visita tras un rato sin uso espera unos segundos a que arranque una instancia, y Neon tarda otro poco en despertar. Desde M2, cada instancia pregunta además a Identity Platform antes de escuchar (ADR-0011).
- Sin `SNYK_TOKEN`, `Dependency vulnerabilities` pasa con un aviso y no frena el despliegue (ADR-0005).
- Cuando el repositorio sea público, sus registros también: mostrarán el proyecto, las cuentas de servicio, las URL y, desde M2, la clave pública de la web. Son identificadores, no credenciales.
- Cambiar la contraseña de Neon obliga a guardar dos secretos y a crear una revisión nueva (M2).
- La configuración de Identity Platform puede separarse de su archivo si alguien la cambia en la consola: nada lo vigila. La guía la vuelve a aplicar y la lee de vuelta.

## Supuestos

Solo se podían comprobar con las cuentas reales, en el primer despliegue: la ejecución 43492976863 de la CI, el 2026-11-13, sobre `9c6008a`, la fusión del PR #18 en `main`.

**Comprobados en el primer despliegue:**

- Google acepta la condición del proveedor tal como está escrita, y el _token_ de un push a `main` la cumple: el paso de autenticación pasó.
- `roles/run.developer` basta para desplegar el job con su secreto, ejecutarlo y esperarlo. El job `cocotta-migrate` se desplegó y terminó su ejecución.
- `gcloud run deploy` conserva desactivada la comprobación del invocador. `/health` responde 200 desde fuera, y la comprobación lo lee desde el origen de Pages.
- `gcloud` 590.0.1 acepta `--min`, `--max` y `--args=run,--silent,migrate`.
- `pg` lee la cadena de Neon tal como se copia, con `sslmode=require` y `channel_binding=require`: la migración terminó.
- Wrangler despliega en producción sin `--branch`, y Pages aplica `_headers` como lo modela T10.2. `/index.html` redirige a `/` con un 308 que lleva `no-cache`.
- El Chrome del ejecutor arranca Lighthouse sin `--no-sandbox`: tres pasadas, y se cumplen los cuatro umbrales.
- Lighthouse mide mejor en Pages que en local: 96 de mediana en rendimiento, frente a 77, porque Pages comprime el JavaScript. Las otras tres categorías dan lo mismo (T11.3).
- La CI no necesita `roles/serviceusage.serviceUsageConsumer`.

**Comprobado y no previsto:** justo después de subir la web, el borde de Cloudflare puede servir durante unos segundos una respuesta anterior. En el primer intento, `/index.html` respondió `public, s-maxage=604800`, y la comprobación falló. Minutos después respondía `no-cache`, y el segundo intento pasó entero. Las comprobaciones de cabeceras deben repetirse dentro de la misma ventana que la de «sirve esta compilación» (T11).

**Comprobados el 16/12/2026,** al preparar el despliegue de M2 en el proyecto real con la [guía](../despliegue.md#parte-2-identity-platform-y-las-cuentas-m2):

- `cocottaAuthUsers` existe con `create`, `delete` y `get`, y `cocottaDemoAccounts`, con `create`, `get` y `update`: Google admite esos permisos en roles propios.
- La cuenta del PO tiene `roles/iam.serviceAccountTokenCreator` sobre `cocotta-accounts`.
- El secreto `cocotta-database-url-pooled` tiene su versión 1 activa, y `cocotta-runtime` tiene permiso para leerlo.
- Activar Identity Platform crea la clave de API de la web, y la clave limitada rechaza otras webs (ADR-0011).

**Comprobados el 16/12/2026,** en el despliegue de M2 (T14.3, `c62eb5c`):

- `roles/run.developer` basta para desplegar el servicio con un secreto, y no solo el job.
- Los tres permisos de `cocottaAuthUsers` bastan para la pregunta del arranque, crear y borrar.
- El script de las cuentas de demo funciona suplantando a `cocotta-accounts`, con los tres permisos de `cocottaDemoAccounts`.
- La API trabaja con la conexión agrupada de Neon: inicio de sesión, alta, onboarding y borrado.
- Se cumplen los cuatro umbrales de Lighthouse, con 434 kB de JavaScript de entrada (134 kB con gzip).

**Comprobado y no previsto:** `End-to-end` falló dos veces en `main` al descargar imágenes de Docker Hub, con `unauthorized: incorrect username or password` y `toomanyrequests: too many failed login attempts`. Nuestra CI no inicia sesión allí, así que suponemos que fallan las credenciales o la dirección de las máquinas de GitHub. El tercer intento pasó sin cambios. Nada se desplegó mientras tanto, porque el despliegue espera a esa prueba. Si se repite, la opción es descargar las imágenes de una copia pública o reintentar la descarga.

**Sin comprobar todavía, de M2:**

- Que `gcloud run services update` con el mismo secreto cree una revisión nueva. Así lo hace el código de `gcloud` 593.0.0 (añade una etiqueta al azar), y Cloud Run documenta que todo cambio de configuración la crea.

**Sin comprobar todavía:**

- Que Neon use Postgres 18.
- Que Artifact Registry guarde una vez las capas comunes, y cuánto ocupa de verdad.
- Que el job escriba sus registros sin un rol de registro.
- El consumo real frente al plan gratuito, y el nombre y el formato de **Allowed Domains** en Sentry (ya anotado en ADR-0006).

## Fuentes

- Google Cloud, identidad: [WIF con GitHub Actions](https://docs.cloud.google.com/iam/docs/workload-identity-federation-with-deployment-pipelines) (condición obligatoria y campos `*_id`), [`google-github-actions/auth`](https://github.com/google-github-actions/auth) (v3.0.0) y [`setup-gcloud`](https://github.com/google-github-actions/setup-gcloud) (v3.0.1); GitHub: [token OIDC](https://docs.github.com/en/actions/reference/security/oidc) (`repository_id`, `repository_owner_id`, `ref`).
- Cloud Run: [roles de IAM](https://docs.cloud.google.com/run/docs/reference/iam/roles), [acceso público](https://docs.cloud.google.com/run/docs/authenticating/public), [secretos en jobs](https://docs.cloud.google.com/run/docs/configuring/jobs/secrets), [`gcloud run deploy`](https://docs.cloud.google.com/sdk/gcloud/reference/run/deploy), [`gcloud run jobs deploy`](https://docs.cloud.google.com/sdk/gcloud/reference/run/jobs/deploy), [precios](https://cloud.google.com/run/pricing) y [notas de versión de `gcloud`](https://docs.cloud.google.com/sdk/docs/release-notes).
- M2, leídas el 15/12/2026: [secretos en servicios de Cloud Run](https://docs.cloud.google.com/run/docs/configuring/services/secrets) (la versión se resuelve al arrancar la instancia, y se recomienda fijarla), [los permisos de Identity Platform](https://docs.cloud.google.com/identity-platform/docs/access-control), [sus roles](https://docs.cloud.google.com/iam/docs/roles-permissions/firebaseauth), [los permisos que admiten los roles propios](https://docs.cloud.google.com/iam/docs/custom-roles-permissions-support), [la configuración por REST](https://docs.cloud.google.com/identity-platform/docs/reference/rest/v2/Config), [los precios de Identity Platform](https://cloud.google.com/identity-platform/pricing), [suplantar una cuenta de servicio](https://docs.cloud.google.com/docs/authentication/use-service-account-impersonation) y [repetir una ejecución en GitHub](https://docs.github.com/en/actions/how-tos/manage-workflow-runs/re-run-workflows-and-jobs).
- Artifact Registry: [políticas de limpieza](https://docs.cloud.google.com/artifact-registry/docs/repositories/cleanup-policy). Plan gratuito de Google Cloud: [límites](https://docs.cloud.google.com/free/docs/free-cloud-features#free-tier-usage-limits). Presupuestos: [cómo funcionan](https://docs.cloud.google.com/billing/docs/how-to/budgets) y [`gcloud billing budgets create`](https://docs.cloud.google.com/sdk/gcloud/reference/billing/budgets/create).
- Neon: [planes](https://neon.com/docs/introduction/plans) (actualizada el 4/11/2026), [regiones](https://neon.com/docs/introduction/regions), [conexión agrupada](https://neon.com/docs/connect/connection-pooling) y [extensiones](https://neon.com/docs/extensions/pg-extensions).
- Cloudflare: [subida directa](https://developers.cloudflare.com/pages/get-started/direct-upload/), [subida directa desde una CI](https://developers.cloudflare.com/pages/how-to/use-direct-upload-with-continuous-integration/), [comandos de Wrangler para Pages](https://developers.cloudflare.com/workers/wrangler/commands/pages/), [límites de Pages](https://developers.cloudflare.com/pages/platform/limits/), [identificador de la cuenta](https://developers.cloudflare.com/fundamentals/account/find-account-and-zone-ids/) y el código de [`wrangler-action`](https://github.com/cloudflare/wrangler-action) v4.1.3 (`src/packageManagers.ts`).
- GitHub Actions: [concurrencia](https://docs.github.com/en/actions/how-tos/write-workflows/choose-when-workflows-run/control-workflow-concurrency) y [variables](https://docs.github.com/en/actions/how-tos/write-workflows/choose-what-workflows-do/use-variables).
- Lighthouse CI: [configuración](https://github.com/GoogleChrome/lighthouse-ci/blob/main/docs/configuration.md) (`aggregationMethod`, `minScore`, `filesystem`) y el código de `autorun` en la v0.15.1, que sube los informes antes de terminar con error.
- Sentry: [dominios permitidos](https://docs.sentry.io/concepts/data-management/filtering/).
