# Alta del despliegue de la demo

Esta guía crea, una sola vez y en orden, todo lo que necesita el despliegue automático de [ADR-0007](adr/0007-despliegue.md): el proyecto de Google Cloud, Neon, Cloudflare Pages, Sentry y las variables de GitHub. Después, cada push a `main` despliega la API en Cloud Run y la web en Pages sin intervención.

| Tu caso | Qué seguir |
| --- | --- |
| **La demo ya funciona con `v0.4.0` o posterior** | Nada: ya tiene las tres partes |
| **La demo ya funciona con `v0.3.0` o `v0.3.1`** | Solo la [parte 3](#parte-3-las-fotos-de-las-recetas-m3), antes de fusionar `develop` en `main` |
| **La demo ya funciona con `v0.2.0`** | La [parte 2](#parte-2-identity-platform-y-las-cuentas-m2) y la [parte 3](#parte-3-las-fotos-de-las-recetas-m3), las dos empiezan antes de fusionar `develop` en `main` |
| **Una demo nueva, desde cero** | Los pasos del 1 al 11; del M2-1 al M2-8; del M3-1 al M3-4; los pasos 12 y 13; y del M2-10 en adelante |

Mientras no exista ninguna variable de las del paso 11, la CI omite el despliegue con un aviso. Si existen solo algunas, falla y dice cuáles faltan. Así que, en una demo nueva, se puede seguir la guía con calma: nada se despliega hasta el paso 12.

# Parte 1. La demo

## Antes de empezar

| Necesitas | Para qué |
| --- | --- |
| Las cuentas de Google Cloud, con una cuenta de facturación, Neon y Cloudflare (D-P02), y la de Sentry si quieres errores (P-38) | Crear los recursos |
| [Google Cloud CLI](https://docs.cloud.google.com/sdk/docs/install) (`gcloud`) y la CLI de GitHub (`gh`), con sesión iniciada | Copiar los comandos de esta guía |
| Git Bash, en la raíz de este repositorio | Los comandos están escritos para un shell POSIX |

Usa una sola terminal de Git Bash para toda la guía. Las variables que se definen abajo solo existen en esa terminal: ni cmd ni otra ventana las ven.

**`gcloud` en Git Bash.** El instalador de Windows añade `gcloud` al PATH de cmd y PowerShell, pero no siempre al de Git Bash. Además, el lanzador de bash de `gcloud` busca un `python`, y en Windows puede encontrar el acceso directo de Microsoft Store. Si `gcloud --version` no responde, apunta Git Bash a la carpeta del SDK y a su propio Python. La ruta va en formato de Git Bash, con `/c/` y no con `C:\`, o el lanzador no encuentra sus archivos:

```sh
SDK="$(cygpath -u "$LOCALAPPDATA")/Google/Cloud SDK/google-cloud-sdk"   # Instalación por usuario
# SDK="/c/Program Files (x86)/Google/Cloud SDK/google-cloud-sdk"          # Instalación para todos
export PATH="$SDK/bin:$PATH"
export CLOUDSDK_PYTHON="$SDK/platform/bundledpython/python.exe"
gcloud --version
```

No definas `MSYS_NO_PATHCONV`: el lanzador de `gcloud` necesita que Git Bash convierta su propia ruta, y ningún argumento de esta guía empieza por `/`, así que Git Bash los pasa sin cambios.

Inicia sesión con tu cuenta en las dos CLI. Es lo único que se introduce a mano. Si ya iniciaste la sesión de `gcloud` desde cmd o PowerShell, Git Bash la comparte:

```sh
gcloud auth login
gh auth status
```

**Las variables de la guía.** Abre una terminal, define estas y deja la terminal abierta hasta el final. `PROJECT_ID` lo eliges tú: es único en todo Google Cloud, de 6 a 30 letras minúsculas, cifras o guiones. Los demás nombres los usa el flujo de la CI tal cual, así que no los cambies.

```sh
PROJECT_ID=cocotta-demo-123456               # El tuyo
GITHUB_REPOSITORY=propietario/cocotta        # El repositorio en GitHub, como en su URL
REGION=europe-west1
REPOSITORY=cocotta
SERVICE=cocotta-api
DATABASE_SECRET=cocotta-database-url
DEPLOY_SA="cocotta-deploy@$PROJECT_ID.iam.gserviceaccount.com"
RUNTIME_SA="cocotta-runtime@$PROJECT_ID.iam.gserviceaccount.com"
echo "$DEPLOY_SA" "$RUNTIME_SA"              # Las dos con tu PROJECT_ID
```

**Si cambias `PROJECT_ID`, vuelve a pegar el bloque entero.** `DEPLOY_SA` y `RUNTIME_SA` se calculan al pegarlo, con el `PROJECT_ID` de ese momento, y no cambian si después solo cambias `PROJECT_ID`. La última línea enseña las dos direcciones: comprueba que llevan tu proyecto y no el del ejemplo antes del paso 5, que les da sus permisos, y del paso 11, que las copia en GitHub.

## 1. El proyecto y su facturación

```sh
gcloud projects create "$PROJECT_ID" --name="Cocotta demo"
gcloud config set project "$PROJECT_ID"
gcloud billing accounts list
```

Copia el `ACCOUNT_ID` de tu cuenta de facturación de esa lista, con la forma `000000-AAAAAA-000000`, y enlázala:

```sh
BILLING_ACCOUNT=000000-AAAAAA-000000         # El tuyo
gcloud billing projects link "$PROJECT_ID" --billing-account="$BILLING_ACCOUNT"
PROJECT_NUMBER=$(gcloud projects describe "$PROJECT_ID" --format='value(projectNumber)')
echo "$PROJECT_NUMBER"
```

El plan gratuito de Cloud Run, Artifact Registry y Secret Manager se calcula por cuenta de facturación, y exige tenerla.

## 2. Las API

```sh
gcloud services enable \
  run.googleapis.com \
  artifactregistry.googleapis.com \
  secretmanager.googleapis.com \
  iam.googleapis.com \
  iamcredentials.googleapis.com \
  sts.googleapis.com \
  cloudresourcemanager.googleapis.com \
  billingbudgets.googleapis.com \
  identitytoolkit.googleapis.com \
  securetoken.googleapis.com \
  apikeys.googleapis.com
```

| API | Para qué |
| --- | --- |
| `run` | El servicio de la API y el job de las migraciones |
| `artifactregistry` | Guardar las imágenes |
| `secretmanager` | Guardar las dos cadenas de la base de datos |
| `iam`, `iamcredentials`, `sts` y `cloudresourcemanager` | Workload Identity Federation: cambiar el token de GitHub por uno de Google y actuar como la cuenta de despliegue |
| `billingbudgets` | El presupuesto del paso 3 |
| `identitytoolkit` y `securetoken` | Identity Platform: las cuentas, los inicios de sesión y sus correos (parte 2) |
| `apikeys` | Limitar la clave pública de la web (paso M2-4) |

## 3. El presupuesto y sus alertas

Un presupuesto mensual de 10 € para este proyecto, con avisos al llegar a 1, 5 y 10 €:

```sh
gcloud billing budgets create \
  --billing-account="$BILLING_ACCOUNT" \
  --display-name="Cocotta demo" \
  --budget-amount=10EUR \
  --calendar-period=month \
  --filter-projects="projects/$PROJECT_ID" \
  --threshold-rule=percent=0.1 \
  --threshold-rule=percent=0.5 \
  --threshold-rule=percent=1.0
```

- **Avisa, no corta:** los correos llegan a quien administra la cuenta de facturación, y el gasto sigue. Google tarda unas horas en contar el consumo.
- **Si tu cuenta de facturación no usa euros,** el comando lo rechaza: escribe la cantidad sin moneda (`--budget-amount=10`), que se lee en la de la cuenta.

## 4. Artifact Registry y su limpieza

```sh
gcloud artifacts repositories create "$REPOSITORY" \
  --repository-format=docker \
  --location="$REGION" \
  --description="Imágenes de la API de la demo"

gcloud artifacts repositories set-cleanup-policies "$REPOSITORY" \
  --location="$REGION" \
  --policy=tools/deploy/artifact-registry-cleanup.json \
  --no-dry-run
```

La política borra las imágenes de más de un día, salvo las 5 más recientes, para no pasar de los 0,5 GB gratuitos. Son también las únicas revisiones a las que se puede volver ([ADR-0007](adr/0007-despliegue.md#la-imagen-y-artifact-registry)). No actives las etiquetas inmutables: volver a ejecutar un despliegue sube otra vez la misma etiqueta.

## 5. Las dos cuentas de servicio y el servicio público

**Las cuentas.** `cocotta-deploy` es la de la CI y `cocotta-runtime` la del servicio y el job:

```sh
gcloud iam service-accounts create cocotta-deploy --display-name="Cocotta: despliegue desde GitHub"
gcloud iam service-accounts create cocotta-runtime --display-name="Cocotta: servicio y job"
```

**Los roles de la CI,** cada uno sobre lo mínimo:

```sh
# Desplegar el servicio y el job, y ejecutar el job. No puede cambiar quién accede a nada.
gcloud projects add-iam-policy-binding "$PROJECT_ID" \
  --member="serviceAccount:$DEPLOY_SA" --role=roles/run.developer --condition=None

# Subir imágenes, solo a este repositorio.
gcloud artifacts repositories add-iam-policy-binding "$REPOSITORY" --location="$REGION" \
  --member="serviceAccount:$DEPLOY_SA" --role=roles/artifactregistry.writer

# Desplegar con la identidad de cocotta-runtime, y con ninguna otra.
gcloud iam service-accounts add-iam-policy-binding "$RUNTIME_SA" \
  --member="serviceAccount:$DEPLOY_SA" --role=roles/iam.serviceAccountUser
```

`cocotta-runtime` recibe los suyos más adelante: leer el secreto de las migraciones en el paso 8, gestionar los usuarios en el M2-5 y leer el secreto del servicio en el M2-6. El motivo de cada rol está en [ADR-0007](adr/0007-despliegue.md#identidad-wif-y-las-cuentas-de-servicio). Hay una tercera cuenta, `cocotta-accounts`, para crear las cuentas de demo desde tu máquina: se crea en el M2-5.

**El servicio, público desde el principio.** Hacer público un servicio exige un permiso que la CI no tiene, así que se crea aquí, con la imagen de ejemplo de Google. El primer despliegue lo sustituye por la API:

```sh
gcloud run deploy "$SERVICE" \
  --region="$REGION" \
  --image=us-docker.pkg.dev/cloudrun/container/hello \
  --service-account="$RUNTIME_SA" \
  --no-invoker-iam-check \
  --min=0 \
  --max=3
```

El comando termina con la URL del servicio (`Service URL: https://cocotta-api-….run.app`). Ábrela: debe aparecer la página de ejemplo de Cloud Run.

## 6. Workload Identity Federation

La CI entra sin claves: Google acepta el token que GitHub firma para cada ejecución, solo si viene de la rama `main` de este repositorio. La condición usa los identificadores numéricos, que no se reutilizan, y no los nombres, que se pueden volver a registrar.

```sh
REPOSITORY_ID=$(gh api "repos/$GITHUB_REPOSITORY" --jq .id)
OWNER_ID=$(gh api "repos/$GITHUB_REPOSITORY" --jq .owner.id)
echo "repositorio $REPOSITORY_ID, propietario $OWNER_ID"

gcloud iam workload-identity-pools create github \
  --location=global \
  --display-name="GitHub Actions"

gcloud iam workload-identity-pools providers create-oidc cocotta \
  --location=global \
  --workload-identity-pool=github \
  --display-name="Cocotta, rama main" \
  --issuer-uri="https://token.actions.githubusercontent.com" \
  --attribute-mapping="google.subject=assertion.sub,attribute.repository_id=assertion.repository_id,attribute.repository_owner_id=assertion.repository_owner_id,attribute.ref=assertion.ref" \
  --attribute-condition="assertion.repository_id == '$REPOSITORY_ID' && assertion.repository_owner_id == '$OWNER_ID' && assertion.ref == 'refs/heads/main'"

gcloud iam service-accounts add-iam-policy-binding "$DEPLOY_SA" \
  --role=roles/iam.workloadIdentityUser \
  --member="principalSet://iam.googleapis.com/projects/$PROJECT_NUMBER/locations/global/workloadIdentityPools/github/attribute.repository_id/$REPOSITORY_ID"

echo "projects/$PROJECT_NUMBER/locations/global/workloadIdentityPools/github/providers/cocotta"
```

La última línea es el valor de `GCP_WORKLOAD_IDENTITY_PROVIDER` del paso 11. Comprueba antes que los dos identificadores no están vacíos: con uno vacío, la condición no deja entrar a nadie.

## 7. Neon, en Fráncfort

En la consola de Neon, crea un proyecto:

| Campo               | Valor                                           |
| ------------------- | ----------------------------------------------- |
| Nombre              | `cocotta-demo`                                  |
| Versión de Postgres | 18, la misma que Compose                        |
| Proveedor y región  | AWS, **Europe (Frankfurt)**, `aws-eu-central-1` |

**La región no se puede cambiar después.** Cambiarla exige crear otro proyecto y mover los datos.

Después, en **Connect**, deja la rama, la base de datos y el rol que propone, y **desactiva Connection pooling**. Copia esa cadena: es la conexión directa, y su servidor no lleva `-pooler`. Las migraciones necesitan la directa, porque la agrupada no conserva la sesión entre transacciones. La agrupada es la del servicio, y se guarda en el paso M2-6.

No la pegues en ningún archivo ni en ningún chat. El paso siguiente la lee del teclado.

## 8. El secreto de las migraciones

El job de las migraciones lee la cadena directa de un secreto en Bélgica, con una sola copia:

```sh
gcloud secrets create "$DATABASE_SECRET" --replication-policy=user-managed --locations="$REGION"
```

Ahora la cadena de Neon, en dos tiempos. **La cadena nunca se escribe dentro de un comando:** iría al historial del shell, y el `&` que lleva partiría el comando en dos.

1. Escribe esta línea tal cual y pulsa Intro. La terminal muestra la pregunta y se queda esperando:

   ```sh
   read -rsp 'Pega la cadena de Neon y pulsa Intro: ' DATABASE_URL_VALUE; echo
   ```

2. Pega la cadena y pulsa Intro. No se ve nada mientras la pegas: es lo esperado.
3. Guárdala en el secreto y bórrala de la terminal:

   ```sh
   printf '%s' "$DATABASE_URL_VALUE" | gcloud secrets versions add "$DATABASE_SECRET" --data-file=-
   unset DATABASE_URL_VALUE
   ```

**Si la cadena acaba en un comando, un chat o un archivo,** cambia la contraseña:

1. En Neon, en **Roles**, elige el rol y pulsa **Reset password**.
2. En la misma terminal, ejecuta `history -c`, para que el comando no llegue a `~/.bash_history` al cerrarla.
3. Repite este paso con la cadena nueva.
4. Si ya hiciste la parte 2, la misma contraseña está también en el secreto del servicio: sigue [«Si cambias la contraseña en Neon»](#si-cambias-la-contraseña-en-neon).

Y el permiso de `cocotta-runtime` para leer este secreto:

```sh
gcloud secrets add-iam-policy-binding "$DATABASE_SECRET" \
  --member="serviceAccount:$RUNTIME_SA" --role=roles/secretmanager.secretAccessor
```

Para cambiar la cadena más adelante, repite el bloque de `read` con una versión nueva: el job lee siempre la última. El plan gratuito cubre 6 versiones activas, contando los dos secretos, así que destruye la anterior cuando la nueva funcione (`gcloud secrets versions destroy <número> --secret="$DATABASE_SECRET"`, que no se puede deshacer).

## 9. Cloudflare Pages

**El proyecto, de subida directa.** En el panel de Cloudflare: **Workers & Pages**, **Create application**, **Pages** y **Drag and drop your files**. Llámalo `cocotta`. El panel pide una primera subida: arrastra una carpeta con un `index.html` cualquiera, que el primer despliegue sustituirá, y pulsa **Deploy site**. No lo conectes a Git: un proyecto de subida directa no se puede pasar a Git, y al revés publicaría cada rama.

Apunta la dirección que muestra al terminar, como `https://cocotta.pages.dev`. Si el nombre estaba ocupado, Cloudflare le añade unos caracteres, y vale la que muestre: es `PAGES_ORIGIN`.

**El identificador de la cuenta:** son 32 caracteres hexadecimales.

- Está en la propia dirección del panel, justo después de `dash.cloudflare.com/`.
- También aparece como **Account ID** en la columna derecha de **Workers & Pages**.

**El _token_ de la CI,** con el único permiso de publicar en Pages. Es un _token_ de la cuenta, no de tu perfil, como en la [guía de Cloudflare para subir desde la CI](https://developers.cloudflare.com/pages/how-to/use-direct-upload-with-continuous-integration/): así no depende de tu usuario.

1. En el menú de la cuenta, **Manage Account**, entra en **Account API Tokens**.
2. Pulsa **Create Token**, y en **Custom Token**, **Get started**. No hay plantilla para Pages.
3. **Token name:** `Cocotta Pages, GitHub Actions`.
4. **Permissions:** una sola fila, con los tres desplegables en **Account**, **Cloudflare Pages** y **Edit**. Ningún otro permiso.
5. Si aparece **Account Resources**, elige **Include** y tu cuenta.
6. **Client IP Address Filtering** y **Token expiration** se dejan vacíos: las IP de los ejecutores de GitHub cambian. Si le pones caducidad, apunta la fecha, porque ese día el despliegue de la web fallará hasta sustituirlo.
7. Pulsa **Continue to summary** y después **Create Token**.
8. Copia el _token_: Cloudflare lo enseña una sola vez. Va directamente al paso 11, a la página de secretos de GitHub o a `gh secret set`, que lo pide sin enseñarlo. No lo pegues en ningún otro sitio.

Esa pantalla final también propone un `curl` para probar el _token_. No hace falta, y el comando lleva el _token_ dentro, así que se quedaría en el historial del shell. El primer despliegue ya lo prueba.

## 10. Sentry

Si aún no existen, sigue los pasos de [ADR-0006](adr/0006-observabilidad.md#para-activarlo-p-38): la organización en la región de la UE, un proyecto de Node.js para la API y uno de React para la web, y no guardar las IP. Después, en el proyecto de la web, limita **Allowed Domains** a la dirección de Pages, como `https://cocotta.pages.dev`, porque su DSN es público.

Los dos DSN van en el paso 11 como variables, no como secretos: solo permiten enviar errores, y el de la web acaba en el JavaScript publicado. Sin ellos, la demo funciona con Sentry apagado.

## 11. Las variables y el secreto de GitHub

En el repositorio: **Settings**, **Secrets and variables**, **Actions**. Las variables van en la pestaña **Variables**, y el secreto en **Secrets**. Son del repositorio: GitHub Free no tiene _environments_ en un repositorio privado.

| Nombre | Tipo | Qué es | Forma |
| --- | --- | --- | --- |
| `GCP_PROJECT_ID` | Variable | El proyecto del paso 1 | `cocotta-demo-123456` |
| `GCP_WORKLOAD_IDENTITY_PROVIDER` | Variable | El proveedor del paso 6, con el número del proyecto | `projects/123456789012/locations/global/workloadIdentityPools/github/providers/cocotta` |
| `GCP_DEPLOY_SERVICE_ACCOUNT` | Variable | La cuenta de la CI | `cocotta-deploy@cocotta-demo-123456.iam.gserviceaccount.com` |
| `GCP_RUNTIME_SERVICE_ACCOUNT` | Variable | La cuenta del servicio y el job | `cocotta-runtime@cocotta-demo-123456.iam.gserviceaccount.com` |
| `FIREBASE_WEB_API_KEY` | Variable | La clave pública de la web, del paso M2-4. No es un secreto. El proyecto de Identity Platform es `GCP_PROJECT_ID`, sin otra variable | Letras, cifras, guiones y guiones bajos |
| `CLOUDFLARE_ACCOUNT_ID` | Variable | El identificador de la cuenta de Cloudflare | `0123456789abcdef0123456789abcdef` |
| `CLOUDFLARE_PAGES_PROJECT` | Variable | El nombre del proyecto de Pages | `cocotta` |
| `PAGES_ORIGIN` | Variable | La dirección de Pages, sin ruta ni barra final. Es también el único origen que CORS deja leer la API | `https://cocotta.pages.dev` |
| `PHOTO_STORAGE_ACCESS_KEY_ID` | Secreto | El identificador de la clave de las fotos, del paso M3-3. Se guarda como secreto para que GitHub lo oculte en los registros, que son públicos. La otra mitad va en Secret Manager | `0123456789abcdef0123456789abcdef` |
| `SENTRY_API_DSN` | Variable, opcional | El DSN del proyecto de la API | `https://<clave pública>@o<número>.ingest.de.sentry.io/<proyecto>` |
| `SENTRY_WEB_DSN` | Variable, opcional | El DSN del proyecto de la web, distinto del anterior | La misma forma |
| `CLOUDFLARE_API_TOKEN` | Secreto | El _token_ del paso 9 | Lo que copiaste |

También se pueden crear desde esta terminal. `gh secret set` pide el valor sin enseñarlo:

```sh
gh variable set GCP_PROJECT_ID --repo "$GITHUB_REPOSITORY" --body "$PROJECT_ID"
gh variable set GCP_WORKLOAD_IDENTITY_PROVIDER --repo "$GITHUB_REPOSITORY" \
  --body "projects/$PROJECT_NUMBER/locations/global/workloadIdentityPools/github/providers/cocotta"
gh variable set GCP_DEPLOY_SERVICE_ACCOUNT --repo "$GITHUB_REPOSITORY" --body "$DEPLOY_SA"
gh variable set GCP_RUNTIME_SERVICE_ACCOUNT --repo "$GITHUB_REPOSITORY" --body "$RUNTIME_SA"
gh secret set CLOUDFLARE_API_TOKEN --repo "$GITHUB_REPOSITORY"
```

Las de Cloudflare, Pages y Sentry, con `gh variable set` y su valor, o en la página. `FIREBASE_WEB_API_KEY` se crea en el paso M2-4. La CI comprueba la forma de cada una antes de desplegar, y el primer despliegue dirá cuál falta o cuál no tiene su forma.

## 12. El primer despliegue

El despliegue sale de `main`, en cada push. El primero llega con el PR de la versión, de `develop` a `main`, que abre y fusiona el PO cuando decida, con la CI en verde. **Antes tienen que estar hechos los pasos del M2-1 al M2-8:** sin ellos, la CI no despliega o la API no arranca.

En **Actions**, la ejecución de `main` pasa por estos trabajos:

| Trabajo | Qué hace |
| --- | --- |
| `Quality gates`, `Component catalog`, `End-to-end` y `Dependency vulnerabilities` | Las puertas de siempre ([ADR-0005](adr/0005-puertas-de-calidad.md)) |
| `Deploy settings` | Comprueba las variables del paso 11 |
| `Deploy the API` | Sube la imagen, migra, despliega el servicio y comprueba sus ajustes, `/health` y que `/me` sin sesión responde 401 |
| `Deploy the web` | Compila la web, la sube a Pages, comprueba la caché, las cabeceras de seguridad y la CSP, y pasa Lighthouse |

Si un trabajo falla, arregla lo que dice y, en la página de la ejecución, pulsa **Re-run failed jobs**. Hazlo solo en la última ejecución de `main`: volver a ejecutar una antigua desplegaría su commit.

| Si falla | Lo más probable |
| --- | --- |
| `Deploy settings` | Falta una variable o tiene otra forma: el mensaje la nombra |
| El inicio de sesión en Google | La condición del paso 6, o el valor de `GCP_WORKLOAD_IDENTITY_PROVIDER` |
| La subida de la imagen | El rol de Artifact Registry del paso 5 |
| Las migraciones | La cadena de Neon del paso 8, o el rol de `cocotta-runtime`. El paso enlaza los registros del job |
| El servicio, con un secreto que no existe o no se puede leer | El secreto `cocotta-database-url-pooled`, su versión o el permiso de `cocotta-runtime`, del paso M2-6. La base de datos ya está migrada, y la demo sigue con la revisión anterior |
| El servicio, porque el contenedor no arranca | La API se para si le falta algo, y la demo sigue con la revisión anterior. El motivo está en sus registros: `gcloud run services logs read "$SERVICE" --region="$REGION" --limit=50` |
| En esos registros, `IDENTITY_PROVIDER_FAILED` | Identity Platform sin activar (M2-1), o el rol `cocottaAuthUsers` (M2-5) |
| En esos registros, `IDENTITY_PROVIDER_UNAVAILABLE` | Google no respondió en tres intentos. Vuelve a ejecutar el trabajo |
| En esos registros, `DATABASE_URL_INVALID` | La cadena del paso M2-6 se guardó mal: guarda una versión nueva y vuelve a ejecutar el trabajo |
| Un ajuste del servicio: `FIREBASE_AUTH_EMULATOR_HOST`, `FIREBASE_PROJECT_ID` o `DATABASE_URL` | Alguien cambió el servicio a mano, o el flujo de la CI. Para y díselo a Claude |
| `/me` sin sesión no responde 401 | El servicio publicado no exige sesión, o no es esta API. Para y díselo a Claude |
| `/health` con 403 | El servicio dejó de ser público: `gcloud run services update "$SERVICE" --region="$REGION" --no-invoker-iam-check` |
| La compilación de la web | `FIREBASE_WEB_API_KEY`, del paso M2-4 |
| Las cabeceras de seguridad o la CSP de la web | El mensaje dice qué dirección y qué cabecera. Vuelve a ejecutar el trabajo una vez, por si Cloudflare servía todavía la versión anterior. Si se repite, díselo a Claude |
| La subida a Pages | El nombre del proyecto, el identificador de la cuenta o el permiso del _token_ |
| La CI pasa, pero nadie puede iniciar sesión y la API responde 500 | La cadena agrupada del paso M2-6. La API no prueba la base de datos al arrancar, así que el despliegue no lo detecta |
| Lighthouse | Un umbral de [ADR-0007](adr/0007-despliegue.md#lighthouse). La versión nueva ya está publicada; los informes están en el artefacto `lighthouse-report` |

## 13. Comprobar que funciona

- [ ] Los seis trabajos de la ejecución están en verde, y su resumen enseña **API deployed** y **Web deployed**, con sus direcciones.
- [ ] La dirección de Pages abre la página, y la página enseña la respuesta de la API.
- [ ] `/health` responde: `curl -i "$(gcloud run services describe "$SERVICE" --region="$REGION" --format='value(status.url)')/health"` da `200` y `{"status":"ok"}`.
- [ ] La migración se aplicó: `gcloud run jobs executions list --job=cocotta-migrate --region="$REGION" --limit=1` da una ejecución completada, y en el editor SQL de Neon `select name from pgmigrations;` devuelve una fila por cada archivo de `apps/api/migrations`.
- [ ] La revisión nueva tiene todo el tráfico: `gcloud run services describe "$SERVICE" --region="$REGION" --format='yaml(status.traffic)'`.
- [ ] El artefacto `lighthouse-report` de la ejecución contiene los informes.
- [ ] El presupuesto aparece en la consola, en **Facturación** y **Presupuestos y alertas**.

Las cuentas se comprueban aparte, en el [paso M2-12](#m2-12-las-comprobaciones-a-mano).

## 14. Volver atrás

**Para volver a `v0.2.0`,** de antes de las cuentas, lee primero el [paso M2-14](#m2-14-volver-a-v020): el orden importa.

**La API,** a una revisión anterior. Solo hay imagen para las 5 últimas:

```sh
gcloud run revisions list --service="$SERVICE" --region="$REGION"
gcloud run services update-traffic "$SERVICE" --region="$REGION" --to-revisions=<revisión>=100
```

**La web,** a un despliegue anterior: en Cloudflare, **Workers & Pages**, el proyecto `cocotta`, **Deployments** y, en el menú del despliegue que quieras, **Rollback to this deployment**.

**La base de datos:** las migraciones solo van hacia delante. Una migración rota se arregla con otra nueva, que llega con el siguiente push. Como último recurso, Neon guarda 6 horas de historia en el plan gratuito, y su consola puede restaurar la rama a un momento anterior.

Después, corrige el problema en `main`. El siguiente push vuelve a dar todo el tráfico a la revisión nueva y publica la web de ese commit.

# Parte 2. Identity Platform y las cuentas (M2)

M2 trae cuentas de personas. La API necesita la base de datos y **Identity Platform**, el servicio de Google que guarda los correos y las contraseñas, comprueba los inicios de sesión y envía los correos de las cuentas ([ADR-0011](adr/0011-identidad-y-sesiones.md)).

**Esta parte se sigue sola y en orden** si la demo de la parte 1 ya funciona.

| Cuándo | Pasos |
| --- | --- |
| **Antes de fusionar** `develop` en `main` | Del M2-1 al M2-8. Sin ellos, la CI no despliega o la API nueva no arranca, y la demo sigue con la versión anterior |
| La fusión | M2-9 |
| **Después** del despliegue | Del M2-10 al M2-12: las cuentas de demo, las invitaciones y las comprobaciones, en ese orden |
| Solo si hace falta | M2-13, los usuarios y las filas sueltos, y M2-14, volver a `v0.2.0` |

**Lo que no se puede deshacer:** activar Identity Platform (M2-1), destruir una versión de un secreto (M2-6) y borrar una cuenta (M2-12 y M2-13). Cada paso lo recuerda.

## M2-1. Las variables e Identity Platform

Abre Git Bash en la raíz del repositorio. Si la terminal es nueva y `gcloud --version` no responde, repite el bloque de `gcloud` de «Antes de empezar».

**Estos dos bloques son los de toda la parte 2:** las variables y las funciones. Solo existen en la terminal donde los pegas. **En una terminal nueva, pégalos otra vez antes de seguir en cualquier paso.**

**Las variables.** Solo escribes la primera: el proyecto, la cuenta y la dirección se leen de las variables de GitHub del paso 11, así que no hay que copiarlos a mano.

```sh
GITHUB_REPOSITORY=propietario/cocotta        # El tuyo
PROJECT_ID=$(gh variable get GCP_PROJECT_ID --repo "$GITHUB_REPOSITORY")
RUNTIME_SA=$(gh variable get GCP_RUNTIME_SERVICE_ACCOUNT --repo "$GITHUB_REPOSITORY")
PAGES_ORIGIN=$(gh variable get PAGES_ORIGIN --repo "$GITHUB_REPOSITORY")
ACCOUNTS_SA="cocotta-accounts@$PROJECT_ID.iam.gserviceaccount.com"
REGION=europe-west1
SERVICE=cocotta-api
DATABASE_SECRET=cocotta-database-url
POOLED_SECRET=cocotta-database-url-pooled
CONFIG_URL="https://identitytoolkit.googleapis.com/admin/v2/projects/$PROJECT_ID/config"
gcloud config set project "$PROJECT_ID"
printf '%s\n' "$PROJECT_ID" "$RUNTIME_SA" "$PAGES_ORIGIN"
```

**Debes ver** tres líneas con tu proyecto, tu cuenta `cocotta-runtime@…` y tu dirección de Pages, sin barra final. Si falta una, párate aquí.

**Las funciones:**

| Función | Qué hace |
| --- | --- |
| `identity_config` | Llama a Google con tu sesión de `gcloud`. Tu _token_, la contraseña temporal de esa sesión, vive solo dentro de la función: no se imprime, no aparece en los argumentos de ningún programa y se borra al terminar |
| `done_or_error` | Dice solo si ha ido bien. La respuesta entera de Google lleva también la clave y los parámetros con los que protege las contraseñas, que no hacen falta en la pantalla |
| `check_connection` | Dice si una cadena de Neon es la directa o la agrupada, sin enseñarla |

```sh
identity_config() {
  local token
  token=$(gcloud auth print-access-token) || return 1
  printf 'Authorization: Bearer %s\n' "$token" |
    curl --silent --show-error --header @- --header "X-Goog-User-Project: $PROJECT_ID" "$@"
}

done_or_error() {
  node -e '
    const text = require("node:fs").readFileSync(0, "utf8");
    try {
      const { error } = JSON.parse(text);
      console.log(error ? `ERROR ${error.code}: ${error.message}` : "Hecho");
    } catch {
      console.log("ERROR: Google no ha respondido, o la respuesta no se entiende. Repite");
    }
  '
}

check_connection() {
  local found=directa
  case "$1" in
    postgresql://* | postgres://*) ;;
    *) echo 'MAL: copia solo la cadena, desde postgresql://, sin psql ni comillas'; return 1 ;;
  esac
  case "$1" in *-pooler.*) found=agrupada ;; esac
  [ "$found" = "$2" ] || { echo "MAL: es la $found, y hace falta la $2"; return 1; }
  echo "Bien: es la $2"
}
```

Al pegarlas no sale nada: solo quedan definidas.

**Las API.** `identitytoolkit` es Identity Platform, `securetoken` renueva las sesiones y `apikeys` deja limitar la clave en el paso M2-4:

```sh
gcloud services enable \
  identitytoolkit.googleapis.com \
  securetoken.googleapis.com \
  apikeys.googleapis.com
```

**Debes ver** que termina sin error. Si ya estaban encendidas, no dice nada.

**Activar Identity Platform,** en la consola. Encender la API no basta: hay que activar el producto en el proyecto. **Trátalo como definitivo:** la documentación que hemos leído no explica cómo desactivarlo.

1. Abre [Identity Platform en Cloud Marketplace](https://console.cloud.google.com/marketplace/details/google-cloud-platform/customer-identity) y comprueba, en el selector de arriba, que estás en tu proyecto.
2. Pulsa **Enable Identity Platform** (**Habilitar Identity Platform**).

**Debes ver** la página de proveedores de identidad, vacía. No añadas ninguno: lo hace el paso siguiente. Si no puedes usar la consola, Google tiene el mismo paso por REST ([`initializeAuth`](https://docs.cloud.google.com/identity-platform/docs/reference/rest/v2/projects.identityPlatform/initializeAuth)).

**No añadas Firebase al proyecto,** aunque alguna página lo proponga. No hace falta y no se puede deshacer.

## M2-2. La configuración, desde un archivo

La configuración está en [`tools/deploy/identity-platform.json`](../tools/deploy/identity-platform.json), para que se pueda leer y volver a aplicar:

| Ajuste | Qué hace |
| --- | --- |
| `signIn.email` | Activa el inicio de sesión con correo y contraseña, siempre con contraseña |
| `client.permissions` | Nadie puede darse de alta ni borrarse llamando a Google directamente: las dos cosas pasan por nuestra API, que pide la invitación |
| `passwordPolicyConfig` | Contraseñas de 15 a 4.096 caracteres, sin exigir mayúsculas, cifras ni símbolos |
| `emailPrivacyConfig` | Los errores no dicen si un correo tiene cuenta |
| `notification.defaultLocale` | Los correos, en español |

**Aplica el archivo.** `updateMask` es la lista de lo que cambia: Google no toca nada que no esté en ella.

```sh
identity_config --request PATCH --header 'Content-Type: application/json' \
  --data @tools/deploy/identity-platform.json \
  "$CONFIG_URL?updateMask=signIn.email,client.permissions,passwordPolicyConfig,emailPrivacyConfig,notification.defaultLocale" |
  done_or_error
```

**Debes ver** `Hecho`. Con un `ERROR`, no sigas:

| Error | Qué hacer |
| --- | --- |
| 404 | Lo más probable es que Identity Platform no esté activado: vuelve al paso M2-1 |
| 403 | La sesión de `gcloud` no es la del propietario del proyecto, o la API lleva pocos minutos encendida. Comprueba la cuenta con `gcloud auth list` y repite |
| 400 | Google no acepta un campo. Para y díselo a Claude, con el mensaje |

**Léelo de vuelta.** Es obligatorio: la guía de Google sobre contraseñas usa otros nombres que su referencia, que es la que sigue el archivo, y no está comprobado que un nombre equivocado dé un error.

```sh
identity_config "$CONFIG_URL" | node -e '
  const { readFileSync } = require("node:fs");
  process.on("uncaughtException", ({ message }) => {
    console.log("ERROR al leer la configuración:", message);
    process.exit(1);
  });
  const live = JSON.parse(readFileSync(0, "utf8"));
  if (live.error) throw new Error(live.error.message);
  const compare = (wanted, found, path) => {
    if (typeof wanted === "object") {
      for (const key of Object.keys(wanted)) compare(wanted[key], found?.[key], [...path, key]);
      return;
    }
    // Google puede no enviar un valor que es false.
    const value = found ?? (wanted === false ? false : undefined);
    console.log(value === wanted ? "bien" : "MAL ", path.join("."), "=", value);
  };
  compare(JSON.parse(readFileSync("tools/deploy/identity-platform.json", "utf8")), live, []);
'
```

**Debes ver** 14 líneas, todas con `bien`. Solo enseña los ajustes del archivo. Si una dice `MAL`, para y díselo a Claude.

## M2-3. La vuelta desde los enlaces de los correos

Los correos de verificar y de restablecer la contraseña llevan un enlace, que abre **una página de Google, en inglés**, y no la nuestra. El plan era cambiarlo, pero Google lo rechaza con `EMAIL_TEMPLATE_UPDATE_NOT_ALLOWED` ([ADR-0011](adr/0011-identidad-y-sesiones.md#los-enlaces-del-correo-la-página-de-google-en-m2-d-emailpage)). No añadas Firebase al proyecto para arreglarlo: no se puede deshacer.

Esa página tiene un botón para volver a Cocotta. Google solo lo admite si nuestro dominio está en `authorizedDomains`, su lista de dominios permitidos. **Sin este paso, los correos no salen.**

**Prepara la lista,** con los dominios que ya hay y el nuestro:

```sh
PAGES_DOMAIN=${PAGES_ORIGIN#https://}
DOMAINS=$(identity_config "$CONFIG_URL" | node -e '
  const live = JSON.parse(require("node:fs").readFileSync(0, "utf8"));
  if (!Array.isArray(live.authorizedDomains)) process.exit(1);
  const all = new Set([...live.authorizedDomains, process.argv[1]]);
  console.log(JSON.stringify({ authorizedDomains: [...all] }));
' "$PAGES_DOMAIN") && echo "$DOMAINS" || echo 'MAL: no se pudo leer la lista. No sigas'
```

**Debes ver** una línea que empieza por `{"authorizedDomains":`, con tu dominio de Pages al final o entre los demás, sin `https://`. Con `MAL`, no sigas: repite el bloque, y si sale otra vez, díselo a Claude.

**Aplícala y léela de vuelta:**

```sh
identity_config --request PATCH --header 'Content-Type: application/json' \
  --data "${DOMAINS:?MAL: la lista está vacía. No se ha enviado nada. Repite el bloque anterior}" \
  "$CONFIG_URL?updateMask=authorizedDomains" |
  done_or_error

identity_config "$CONFIG_URL" | node -e '
  const live = JSON.parse(require("node:fs").readFileSync(0, "utf8"));
  const domains = live.authorizedDomains ?? [];
  console.log(domains.join("\n"));
  console.log(domains.includes(process.argv[1]) ? "Bien: está tu dominio" : "MAL: falta tu dominio");
' "$PAGES_DOMAIN"
```

**Debes ver** `Hecho`, la lista con un dominio por línea y `Bien: está tu dominio`. Si la lista del bloque anterior quedó vacía, el comando se niega y no cambia nada: repite ese bloque. Con cualquier otro `ERROR` o `MAL`, para y díselo a Claude.

## M2-4. La clave de la web

La web llama a Google con una **clave de API**, que dice de qué proyecto es. Es pública: va dentro del JavaScript de la web y no da permisos. Aun así, se limita a las dos API que usa la web y a dos direcciones: la nuestra y la de la página de Google que abren los correos, que llama con esta misma clave.

**Búscala:**

```sh
gcloud services api-keys list --format='table(uid,displayName,createTime)'
```

- **Si hay una,** es esa. Identity Platform la crea al activarse, con el nombre `Browser key (auto created by Firebase)`, aunque el proyecto no tenga Firebase (comprobado el 16/12/2026).
- **Si hay varias,** abre **Identity Platform**, **Providers** (**Proveedores**) y **Application setup details** (**Detalles de configuración de la aplicación**). Ahí está la `apiKey` que vale. Compárala con la que enseña `gcloud services api-keys get-key-string <UID>`.
- **Si no hay ninguna,** abre primero esa misma página y vuelve a listar. Si sigue sin haberla, créala y lista otra vez: `gcloud services api-keys create --display-name="Cocotta web"`.

**Limítala.** Este comando sustituye los límites que tuviera la clave. Si ya la limitaste solo a tu dirección de Pages, repítelo, porque los enlaces de los correos no funcionarían:

```sh
KEY_ID=00000000-0000-0000-0000-000000000000  # El UID de la lista
gcloud services api-keys update "$KEY_ID" \
  --allowed-referrers="$PAGES_ORIGIN,$PAGES_ORIGIN/*,https://$PROJECT_ID.firebaseapp.com,https://$PROJECT_ID.firebaseapp.com/*" \
  --api-target=service=identitytoolkit.googleapis.com \
  --api-target=service=securetoken.googleapis.com
```

**Espera un par de minutos antes de seguir.** Ese comando pregunta muchas veces a Google si ha terminado, y el siguiente puede responder `429`, `RATE_LIMIT_EXCEEDED`: demasiadas peticiones. No es un problema de la clave: espera y repite. Después, léela de vuelta:

```sh
gcloud services api-keys describe "$KEY_ID" --format='yaml(restrictions)'
```

**Debes ver** las dos API y cuatro direcciones: dos de Pages y dos de `firebaseapp.com`.

**Guárdala en GitHub,** como variable y no como secreto. La CI compila la web con ella:

```sh
FIREBASE_WEB_API_KEY=$(gcloud services api-keys get-key-string "$KEY_ID" --format='value(keyString)')
[ -n "$FIREBASE_WEB_API_KEY" ] &&
  gh variable set FIREBASE_WEB_API_KEY --repo "$GITHUB_REPOSITORY" --body "$FIREBASE_WEB_API_KEY" ||
  echo 'MAL: no se guardó. Espera un minuto y repite'
gh variable list --repo "$GITHUB_REPOSITORY" --json name --jq '.[].name'
```

**Debes ver** `FIREBASE_WEB_API_KEY` en la lista, que solo enseña los nombres, y ningún `MAL`.

## M2-5. Los permisos sobre los usuarios

**La API** corre como `cocotta-runtime` y tiene que crear, leer y borrar usuarios, y nada más. Los roles de Google dan de más, así que se crea uno propio con esos tres permisos:

```sh
gcloud iam roles create cocottaAuthUsers \
  --project="$PROJECT_ID" \
  --title="Cocotta: usuarios de Identity Platform" \
  --permissions=firebaseauth.users.create,firebaseauth.users.get,firebaseauth.users.delete \
  --stage=GA

gcloud projects add-iam-policy-binding "$PROJECT_ID" \
  --member="serviceAccount:$RUNTIME_SA" \
  --role="projects/$PROJECT_ID/roles/cocottaAuthUsers" \
  --condition=None
```

**Debes ver** primero el rol con sus tres permisos, y después la política del proyecto, con `cocottaAuthUsers` junto a `cocotta-runtime`.

**Las cuentas de demo** las crea un comando desde tu máquina, en el paso M2-10, y necesita también cambiar usuarios. Google avisa de que Identity Platform no acepta tu sesión normal de `gcloud` para eso. Por eso se crea `cocotta-accounts`, una cuenta de servicio que solo usarás tú, actuando como ella con tu propia cuenta de Google. A eso Google lo llama **suplantar** (_impersonate_): no hay ninguna clave que guardar ni que perder. Se prepara ya porque los permisos tardan en aplicarse:

```sh
gcloud iam service-accounts create cocotta-accounts --display-name="Cocotta: cuentas de demo"

gcloud iam roles create cocottaDemoAccounts \
  --project="$PROJECT_ID" \
  --title="Cocotta: cuentas de demo" \
  --permissions=firebaseauth.users.create,firebaseauth.users.get,firebaseauth.users.update \
  --stage=GA

gcloud projects add-iam-policy-binding "$PROJECT_ID" \
  --member="serviceAccount:$ACCOUNTS_SA" \
  --role="projects/$PROJECT_ID/roles/cocottaDemoAccounts" \
  --condition=None
```

Y tu permiso para actuar como ella, solo como ella. Ser propietario del proyecto no lo incluye:

```sh
gcloud iam service-accounts add-iam-policy-binding "$ACCOUNTS_SA" \
  --member="user:$(gcloud config get-value account)" \
  --role=roles/iam.serviceAccountTokenCreator
```

**Debes ver** el segundo rol con `create`, `get` y `update`, y al final tu correo junto a `roles/iam.serviceAccountTokenCreator`. Si un comando dice que la cuenta de servicio no existe, espera un minuto y repítelo: acaba de crearse. El motivo de cada permiso está en [ADR-0007](adr/0007-despliegue.md#identidad-wif-y-las-cuentas-de-servicio).

## M2-6. El segundo secreto, con la conexión agrupada

Neon da dos cadenas para la misma base de datos:

| Cadena | Servidor | Quién la usa | Secreto |
| --- | --- | --- | --- |
| Directa | Sin `-pooler` | El job de las migraciones, y tú desde tu máquina | `cocotta-database-url`, que ya existe |
| Agrupada | Con `-pooler` | El servicio, porque cada instancia abre sus propias conexiones y Neon las reparte | `cocotta-database-url-pooled`, el nuevo |

Crea el secreto, en la misma región:

```sh
gcloud secrets create "$POOLED_SECRET" --replication-policy=user-managed --locations="$REGION"
```

En Neon, pulsa **Connect**, deja la rama, la base de datos y el rol de siempre, y **activa Connection pooling**. Copia esa cadena. Como en el paso 8, **nunca la escribas dentro de un comando:**

1. Pega esta línea sola y pulsa Intro. La terminal se queda esperando:

   ```sh
   read -rsp 'Pega la cadena agrupada de Neon y pulsa Intro: ' DATABASE_URL_VALUE; echo
   ```

2. Pega la cadena y pulsa Intro. No se ve nada: es lo esperado.
3. Comprueba que es la agrupada, sin enseñarla:

   ```sh
   check_connection "$DATABASE_URL_VALUE" agrupada
   ```

   **Debes ver** `Bien: es la agrupada`. Con `MAL`, no la guardes: vuelve al punto 1.

4. Guárdala, bórrala de la terminal y deja que `cocotta-runtime` la lea:

   ```sh
   printf '%s' "$DATABASE_URL_VALUE" | gcloud secrets versions add "$POOLED_SECRET" --data-file=-
   unset DATABASE_URL_VALUE
   gcloud secrets add-iam-policy-binding "$POOLED_SECRET" \
     --member="serviceAccount:$RUNTIME_SA" --role=roles/secretmanager.secretAccessor
   ```

**Debes ver** que se crea la versión 1, y la política del secreto con `cocotta-runtime`.

### Si cambias la contraseña en Neon

Las dos cadenas llevan la misma contraseña. Desde M2, cambiarla en Neon deja la demo sin base de datos hasta terminar estos pasos. En una terminal nueva, pega antes los dos bloques del paso M2-1.

1. Guarda la cadena **directa** nueva en `cocotta-database-url` (los tres puntos del paso 8) y la **agrupada** nueva en `cocotta-database-url-pooled` (los cuatro puntos de arriba, sin crear el secreto otra vez).
2. Crea una revisión nueva, igual que la actual. Hace falta porque cada instancia lee el secreto al arrancar, y las que ya están en marcha siguen con la cadena antigua:

   ```sh
   gcloud run services update "$SERVICE" --region="$REGION" \
     --update-secrets="DATABASE_URL=$POOLED_SECRET:latest"
   ```

   **Debes ver** una revisión nueva con el 100 % del tráfico. Sirve en cualquier momento, con la misma imagen y los mismos ajustes. No cambia la web ni la base de datos. El job no necesita nada: lee su secreto en cada ejecución.

3. Inicia sesión en la web. Cuando funcione, destruye la versión antigua de cada secreto, como explica el paso 8. **No se puede deshacer.**

**Si antes habías vuelto atrás a una revisión concreta** (paso 14), el tráfico sigue en ella y la revisión nueva no recibe nada. Las instancias que la antigua arranque desde ahora ya leen la cadena nueva. Para no esperar a que se paren las que quedan, pide ayuda a Claude: mandar el tráfico a la última revisión desharía la vuelta atrás.

## M2-7. Un tope de peticiones (opcional)

Cualquiera puede usar la clave pública para probar contraseñas contra Google. Firebase recomienda bajar la cuota de esa API para frenarlo. En la consola:

1. Abre **IAM & Admin** (**IAM y administración**) y **Quotas & System Limits** (**Cuotas y límites del sistema**).
2. Filtra por el servicio **Identity Toolkit API**.
3. Elige la cuota que quieras limitar, pulsa **Edit** (**Editar**) y baja el valor.

**Esta guía no da ninguna cifra, porque no hemos encontrado una oficial.** La cuota es de todo el proyecto: si se agota, las personas no pueden iniciar sesión y la API puede no arrancar instancias nuevas, porque pregunta a Identity Platform al arrancar. Lo prudente es dejarla como está hasta ver el uso real en esa misma página, y bajarla después con margen.

## M2-8. Revisar antes de fusionar

Espera unos minutos desde el paso M2-4: los límites de la clave y los permisos tardan en aplicarse.

**Nadie puede darse de alta sin nuestra API.** Esta prueba intenta crear un usuario con la clave pública y un correo inventado, como haría un atacante. `Referer` es la cabecera con la que el navegador dice desde qué web llama. En una terminal nueva, pega antes los dos bloques del paso M2-1:

```sh
FIREBASE_WEB_API_KEY=$(gh variable get FIREBASE_WEB_API_KEY --repo "$GITHUB_REPOSITORY")
curl --silent --show-error \
  --header "Referer: $PAGES_ORIGIN/" \
  --header 'Content-Type: application/json' \
  --data '{"email":"nadie@example.com","password":"una frase larga de prueba"}' \
  "https://identitytoolkit.googleapis.com/v1/accounts:signUp?key=$FIREBASE_WEB_API_KEY" |
  done_or_error
```

| Sale | Qué significa |
| --- | --- |
| `ERROR 400: ADMIN_ONLY_OPERATION` | **Es lo correcto:** el alta directa está cerrada |
| `Hecho` | **El alta está abierta, y acaba de crear un usuario.** No fusiones. En **Identity Platform**, **Users** (**Usuarios**), borra `nadie@example.com`, repite el paso M2-2 y vuelve a probar |
| `ERROR 403: Permission denied on the service.` | Lo más probable es que la clave no tenga tu dirección de Pages. El mensaje no lo dice. Revisa el paso M2-4 |
| Otro error | Para y díselo a Claude, con el mensaje |

**La página de Google puede usar la clave, y otra web no.** Esta prueba envía un código inventado, que no cambia nada, primero como la página que abren los correos y después como una web cualquiera. Va en la misma terminal:

```sh
for FROM in "https://$PROJECT_ID.firebaseapp.com/" 'https://example.com/'; do
  printf '%s  ' "$FROM"
  curl --silent --show-error \
    --header "Referer: $FROM" \
    --header 'Content-Type: application/json' \
    --data '{"oobCode":"no-existe"}' \
    "https://identitytoolkit.googleapis.com/v1/accounts:resetPassword?key=$FIREBASE_WEB_API_KEY" |
    done_or_error
done
```

| Desde | Lo correcto | Si no sale |
| --- | --- | --- |
| `https://<proyecto>.firebaseapp.com/` | `ERROR 400: INVALID_OOB_CODE`: la clave vale, y el código inventado no | Con un 403, los enlaces de los correos no funcionarán: repite el paso M2-4 |
| `https://example.com/` | `ERROR 403: Permission denied on the service.` | Con `INVALID_OOB_CODE`, la clave no está limitada a tus direcciones: repite el paso M2-4 |

El 16/12/2026, en el proyecto real, las tres pruebas dieron lo correcto.

**El resto, de un vistazo:**

```sh
gcloud iam roles describe cocottaAuthUsers --project="$PROJECT_ID" --format='value(includedPermissions)'
gcloud iam roles describe cocottaDemoAccounts --project="$PROJECT_ID" --format='value(includedPermissions)'
gcloud iam service-accounts get-iam-policy "$ACCOUNTS_SA" --format='value(bindings.members)'
gcloud secrets versions list "$POOLED_SECRET" --format='table(name,state)'
gcloud secrets get-iam-policy "$POOLED_SECRET" --format='value(bindings.members)'
```

- [ ] El paso M2-2 dio 14 líneas con `bien`, y el M2-3, `Bien: está tu dominio`.
- [ ] La clave admite cuatro direcciones: dos de Pages y dos de `firebaseapp.com` (M2-4).
- [ ] El alta directa responde `ADMIN_ONLY_OPERATION`.
- [ ] La página de Google puede usar la clave (`INVALID_OOB_CODE`), y `example.com`, no (403).
- [ ] `cocottaAuthUsers` tiene tres permisos: `create`, `delete` y `get`.
- [ ] `cocottaDemoAccounts` tiene tres permisos: `create`, `get` y `update`.
- [ ] Tu correo puede actuar como `cocotta-accounts`, y nadie más.
- [ ] El secreto nuevo tiene una versión activa (`enabled`), y `cocotta-runtime` lo puede leer.
- [ ] `FIREBASE_WEB_API_KEY` está en las variables de GitHub.

## M2-9. Fusionar y desplegar

Fusiona el PR de `develop` en `main`, con la CI en verde. La CI hace esto, por orden, y se para en lo primero que falle:

1. Comprueba las variables. Sin `FIREBASE_WEB_API_KEY`, falla aquí y no toca nada.
2. Migra la base de datos.
3. Despliega la API y la comprueba.
4. Publica la web, que necesita la API nueva.

**Si algo de esta parte falta, la demo no se cae.** Sin el secreto nuevo, su versión o su permiso, o sin Identity Platform, la revisión nueva no arranca: el tráfico se queda en la anterior y la web no se publica. La base de datos sí queda migrada, y no pasa nada: `v0.2.0` no la usa, y el siguiente intento no repite lo que ya está hecho. Arregla lo que falte y pulsa **Re-run failed jobs**. La tabla del [paso 12](#12-el-primer-despliegue) dice qué mirar.

**Si falla `End-to-end` o `Deploy the API` al descargar una imagen de Docker Hub,** con `unauthorized: incorrect username or password` o `toomanyrequests`, no es tu configuración: la CI no inicia sesión en Docker Hub. Pasó dos veces seguidas el 16/12/2026. Espera una hora y pulsa **Re-run failed jobs**.

**Todavía no crees ninguna invitación.** Primero van las cuentas de demo.

## M2-10. Las cuentas de demo

**Van antes que cualquier invitación.** Si alguien se diera de alta antes con el alias `demo`, ese alias no volvería a estar libre, y la cuenta del README no se podría crear. Sin invitaciones, nadie puede adelantarse.

El comando crea la cuenta del README y dos privadas tuyas, en la base de datos y en Identity Platform. Se ejecuta **desde tu máquina y nunca como job de Cloud Run:** enseña contraseñas, y Google guardaría esa salida en sus registros.

En una terminal nueva, pega antes los dos bloques del paso M2-1.

1. Ponte en el código que acabas de desplegar:

   ```sh
   git switch main
   git pull
   pnpm install
   ```

2. Abre la sesión para el comando. Se llama **ADC** (_Application Default Credentials_), es aparte de la de `gcloud`, y aquí actúa como `cocotta-accounts`. El navegador te pide tu cuenta de Google de siempre:

   ```sh
   unset FIREBASE_AUTH_EMULATOR_HOST GOOGLE_APPLICATION_CREDENTIALS GOOGLE_CLOUD_QUOTA_PROJECT
   gcloud auth application-default login --impersonate-service-account="$ACCOUNTS_SA"
   gcloud auth application-default print-access-token > /dev/null && echo 'Bien: puedes actuar como cocotta-accounts'
   ```

   **Debes ver** la línea que empieza por `Bien`. Con un error de permisos, el del paso M2-5 falta o todavía no se aplica: espera unos minutos y repite la última línea. No uses `set-quota-project`, aunque otra guía lo pida: con esta sesión no hace falta, y `gcloud` lo rechaza.

   **No pulses Ctrl+C mientras el navegador está abierto:** en Git Bash no copia, sino que corta el comando, y sale `Command killed by keyboard interrupt`. Si te pasa, repite las dos últimas líneas.

3. Dale a la terminal la cadena de Neon, que lleva la dirección y la contraseña de la base de datos. Pega primero esta línea sola y pulsa Intro. Después, en Neon, pulsa **Connect**, desactiva **Connection pooling** y copia la cadena **directa**. Pégala en la terminal, donde **no se ve nada**, y pulsa Intro otra vez:

   ```sh
   read -rsp 'Pega la cadena directa de Neon y pulsa Intro: ' DATABASE_URL; echo
   ```

4. Ejecuta el comando, que solo arranca si la cadena es la directa. Compila la API antes, así que tarda un poco:

   ```sh
   export DATABASE_URL FIREBASE_PROJECT_ID="$PROJECT_ID"
   check_connection "$DATABASE_URL" directa && pnpm db:demo-accounts
   ```

5. **Guarda las dos contraseñas en tu gestor ahora:** salen una sola vez.
6. Borra la cadena de la terminal y cierra la sesión del punto 2:

   ```sh
   unset DATABASE_URL FIREBASE_PROJECT_ID
   gcloud auth application-default revoke
   ```

7. Si no vas a crear ahora una invitación (M2-11), vuelve a tu rama: `git switch -` y `pnpm install`.

**Debes ver** una línea por cuenta:

| Cuenta | La línea dice |
| --- | --- |
| `demo` | `created, verified, with the password that the README publishes.` |
| `pruebas_uno` y `pruebas_dos` | `created, verified. Its password, shown only this once, for a password manager: …` |

Puede salir también un aviso, `SECURITY WARNING: The SSL modes…`. Es de la biblioteca de Postgres, sobre una versión futura, y no impide nada.

| Si sale | Qué hacer |
| --- | --- |
| `failed with IDENTITY_PROVIDER_FAILED` | Google rechazó la petición. El comando no dice el motivo, para no enseñar datos. Repite la línea `print-access-token` del punto 2. Si falla, es tu permiso para actuar como `cocotta-accounts`. Si va bien, comprueba en el paso M2-8 que `cocottaDemoAccounts` tiene sus tres permisos, espera unos minutos y repite el punto 4. Si sigue igual, **para y díselo a Claude** |
| `failed with IDENTITY_PROVIDER_UNAVAILABLE` | Google no respondió. Repite el punto 4 |
| `failed with IDENTITY_EMAIL_EXISTS` | Ya hay un usuario con ese correo y otro identificador. Para y díselo a Claude |
| `skipped. Its alias is taken or retired` | Alguien tiene o tuvo ese alias. Para y díselo a Claude |
| `DATABASE_URL_MISSING` o `DATABASE_URL_INVALID` | La cadena no se leyó bien. Repite los puntos 3 y 4 |

- **Funcionó en el proyecto real** el 16/12/2026. Si un día Google rechaza esta sesión, la opción siguiente es un cliente de OAuth propio ([documentación del Admin SDK](https://firebase.google.com/docs/admin/setup)), que se elige y se prepara con Claude.
- **Repetir el comando es seguro:** completa lo que falte, deja la cuenta del README como dice el README y no cambia las contraseñas privadas.
- **No crees una clave de cuenta de servicio para salir del paso,** ni des más permisos a `cocotta-runtime`: la usa la API publicada.
- **Si pierdes una contraseña privada,** repite los puntos del 1 al 6, y en el 4 usa `pnpm db:demo-accounts --reset-password pruebas_uno`.
- **Si un visitante estropea la cuenta del README,** el mismo comando la restaura.

## M2-11. Las invitaciones

Cada código da de alta una sola cuenta y caduca a los 14 días. Este comando solo necesita la cadena **directa**, sin sesión de Google.

1. Si vienes del paso M2-10, sigue en la misma terminal. **Si es otro día,** pega los dos bloques del paso M2-1 y repite el punto 1 del M2-10.
2. Como antes, pega esta línea sola, pulsa Intro, pega la cadena y pulsa Intro otra vez:

   ```sh
   read -rsp 'Pega la cadena directa de Neon y pulsa Intro: ' DATABASE_URL; echo
   ```

3. Crea el código y borra la cadena de la terminal:

   ```sh
   export DATABASE_URL
   check_connection "$DATABASE_URL" directa && pnpm db:invitation
   unset DATABASE_URL
   ```

4. Vuelve a tu rama: `git switch -` y `pnpm install`.

**Debes ver** `New invitation code`, el código y la fecha en la que caduca. **El código sale una sola vez:** la base de datos solo guarda su huella. Si lo pierdes, crea otro. Para el paso siguiente te hace falta uno, para ti.

## M2-12. Las comprobaciones a mano

Lo que la CI no puede ver. Usa un correo tuyo de verdad y un **alias que no te importe perder:** un alias usado no vuelve nunca.

**La sesión y la consola**

- [ ] La ejecución de `main` está en verde, con sus comprobaciones automáticas.
- [ ] Abre la web con la consola del navegador a la vista (F12). Inicia sesión con la [cuenta del README](../README.md#cuenta-de-prueba). Es también la primera prueba de la conexión agrupada.
- [ ] Al iniciar sesión, al verificar el correo y al abrir Ajustes, la consola no tiene ningún mensaje de `Content Security Policy` ([ADR-0014](adr/0014-politica-de-seguridad-de-contenido.md)).

**El alta y los correos**

- [ ] En el alta, una contraseña de 14 caracteres se rechaza en su campo. La web la rechaza antes de enviar nada, y la API también lo haría. De la política de Google responde la lectura del paso M2-2.
- [ ] El alta con tu invitación funciona, y llega el correo de verificación, **en español**. Mira también en el correo no deseado.
- [ ] **Antes de abrir el enlace,** pide otro correo con «Reenviar el correo». Abre el enlace del **último** en el mismo navegador: lleva a una página de Google, en inglés, en `https://<proyecto>.firebaseapp.com/__/auth/action`, que dice que el correo está verificado. Puede que tu navegador la traduzca.
- [ ] Pulsa su botón: vuelve a Cocotta y sale la pregunta «¿Cómo sueles cocinar?». Respóndela y pulsa «Continuar»: llegas a la portada, sin ningún error. Desde otro navegador, sin sesión, saldría antes «Iniciar sesión».
- [ ] Abre después el enlace del **primer** correo. Debe decir que ha caducado o que ya se ha usado.
- [ ] Al restablecer la contraseña llega un correo en español, y su enlace abre la página de Google. Prueba primero una contraseña de 14 caracteres: no debe aceptarla, y dice que tiene que ser más larga. Con una de 15 o más, su botón vuelve a «Iniciar sesión», y la contraseña nueva sirve para entrar.

**La puerta cerrada y el borrado**

- [ ] La prueba del alta directa del paso M2-8 sigue respondiendo `ADMIN_ONLY_OPERATION`. En una terminal nueva, necesita los dos bloques del paso M2-1.
- [ ] Borra tu cuenta de prueba desde Ajustes. **No se puede deshacer.** Su correo ya no está en **Identity Platform**, **Users**. En Neon, abre **SQL Editor** y ejecuta esta consulta, que solo lee. Tu alias no debe salir, y `demo`, `pruebas_uno` y `pruebas_dos` sí:

  ```sql
  select alias from accounts order by alias;
  ```

El tiempo de las preguntas previas de CORS ya está medido ([ADR-0002](adr/0002-frontend-react-vite-pwa.md#medida-del-15122026-sin-access-control-max-age)), así que aquí no hay que medir nada.

El 16/12/2026, en la demo real, todas estas comprobaciones salieron bien.

**Si algo de los correos falla,** no repartas invitaciones:

| Qué pasa | Qué mirar |
| --- | --- |
| La web da un error al pedir el correo, y Sentry tiene `IDENTITY_VERIFICATION_FAILED` o `IDENTITY_RESET_EMAIL_FAILED` | Lo más probable es que falte tu dominio: repite el paso M2-3 |
| La página de Google se abre, pero da un error también con un enlace nuevo | Lo más probable es que la clave no la admita: revisa el paso M2-4 |
| El enlace abre otra página, o el botón no vuelve a Cocotta | Para y díselo a Claude |

## M2-13. Los usuarios y las filas sueltos

Cada cuenta está en dos sitios: un usuario en Identity Platform y una fila en la tabla `accounts`, con el mismo identificador. Si una operación se corta a la mitad, puede quedar solo una de las dos partes.

**Cuándo mirarlo:** si llega a Sentry uno de los dos primeros errores, o el tercero en un borrado. También si alguien dice que no pudo terminar de borrar su cuenta. Sentry junta los repetidos y no dice de qué cuenta son, así que hay que comparar las dos listas.

| Error en Sentry | Qué puede haber quedado suelto |
| --- | --- |
| `SIGNUP_USER_ORPHANED` | Un **usuario sin fila:** nadie puede usar la aplicación con él, y su correo no sirve para otra alta |
| `ACCOUNT_DELETION_NOT_COMMITTED` | Una **fila sin usuario:** la persona ya no puede entrar ni terminar de borrar su cuenta |
| `IDENTITY_PROVIDER_UNAVAILABLE`, al borrar una cuenta | Puede que nada, o una **fila sin usuario:** Google no respondió, y no se sabe si llegó a borrar al usuario. La fila se queda siempre |

**`IDENTITY_PROVIDER_UNAVAILABLE` casi siempre es inocente:** Google no respondió a tiempo al comprobar una sesión o en un alta. Solo interesa si la traza del error, en Sentry, nombra `deleteUser`.

**Comparar:**

1. Espera al menos 15 minutos desde el error. Un alta o un borrado en marcha puede tener, por un momento, solo una de las partes, y Cloud Run corta cada petición a los 5 minutos.
2. En **Identity Platform**, **Users**, mira la columna **User UID**.
3. En el editor SQL de Neon, que no necesita la terminal:

   ```sql
   select id, alias, created_at from accounts order by created_at;
   ```

4. Busca cada UID en la columna `id`, y cada `id` entre los UID.

**Si sobra un usuario,** sin fila con su UID: comprueba que se creó hace más de 15 minutos, y bórralo en **Users**, en el menú de su línea. **No se puede deshacer.** La persona podrá darse de alta otra vez con ese correo.

**Si sobra una fila,** sin usuario con su `id`:

- **Si su alias es `demo`, `pruebas_uno` o `pruebas_dos`, no la borres.** Repite el paso M2-10, que le crea el usuario. Al borrar una de ellas, su alias quedaría retirado y la cuenta no se podría volver a crear.
- **Si es de otra persona,** bórrala con su `id` exacto. **No se puede deshacer:**

  ```sql
  delete from accounts
  where id = 'el-id-de-la-fila' and not deletion_protected
  returning id, alias;
  ```

  Debe devolver una sola fila. La condición `not deletion_protected` deja fuera la cuenta del README: no la quites, ni cambies nunca esa columna.

**El alias de una fila borrada no vuelve.** Su clave se queda en `alias_keys`, la tabla que impide que otra persona lo use ([ADR-0013](adr/0013-alias-uts39.md)). Es lo correcto: no toques esa tabla, que además rechaza los borrados.

**Si aparecen varios usuarios sin fila y Sentry no avisó,** puede que el alta directa esté abierta. Repite la prueba del paso M2-8.

## M2-14. Volver a `v0.2.0`

Los comandos son los del [paso 14](#14-volver-atrás). En una terminal nueva, pega antes el bloque de las variables del paso M2-1. `v0.2.0` no tiene cuentas ni usa la base de datos, así que su API funciona sin nada de esta parte, pero **solo con su web:**

| API      | Web      | Resultado                                               |
| -------- | -------- | ------------------------------------------------------- |
| La de M2 | `v0.2.0` | Funciona, sin cuentas                                   |
| `v0.2.0` | `v0.2.0` | Funciona, sin cuentas                                   |
| `v0.2.0` | La de M2 | **No:** la página abre, pero nadie puede iniciar sesión |

Por eso, **primero la web y después la API.** Muchas veces basta con la web.

- **La revisión antigua solo arranca mientras exista su imagen,** una de las 5 más recientes.
- **No borres nada de Identity Platform ni de Neon.** Las cuentas se quedan donde están y vuelven con el siguiente despliegue.
- **Volver atrás no cambia los secretos:** si el problema es una cadena de Neon, sigue [«Si cambias la contraseña en Neon»](#si-cambias-la-contraseña-en-neon).

# Parte 3. Las fotos de las recetas (M3)

**Va antes de fusionar `develop` en `main`.** Desde M3, la API no arranca sin el almacén de las fotos. Si falta algo, la demo no se cae: el despliegue se detiene y la versión anterior sigue atendiendo. Los motivos están en [ADR-0016](adr/0016-fotos-de-las-recetas.md).

| Paso | Dónde | Cuánto |
| --- | --- | --- |
| [M3-1. Activar R2](#m3-1-activar-r2) | Cloudflare | 5 min |
| [M3-2. El cubo](#m3-2-el-cubo-en-la-unión-europea) | Cloudflare | 2 min |
| [M3-3. La clave](#m3-3-la-clave-de-ese-cubo) | Cloudflare y la terminal | 10 min |
| [M3-4. Revisar antes de fusionar](#m3-4-revisar-antes-de-fusionar) | La terminal | 2 min |
| [M3-5. Comprobar que funciona](#m3-5-comprobar-que-funciona) | La web | 5 min |

Un **cubo** (_bucket_) es una carpeta en la nube donde una aplicación guarda archivos. **R2** es el servicio de cubos de Cloudflare.

## M3-1. Activar R2

En el [panel de Cloudflare](https://dash.cloudflare.com), con la misma cuenta de Pages: **Storage & databases**, **R2** y **Overview**. Completa la suscripción de R2.

**Es una suscripción de pago por uso, con una parte gratis.** Comprobado el 19/12/2026 en la [página de precios](https://developers.cloudflare.com/r2/pricing/): cada mes son gratis 10 GB guardados, 1 millón de escrituras y 10 millones de lecturas. No encontramos ningún tope de gasto que se pueda fijar. Una receta con foto ocupa menos de 1 MB, así que 10 GB son más de 10.000 recetas.

**Crea un aviso de gasto antes de seguir.** R2 no tiene tope de gasto, y la cuenta del README es pública, así que el aviso es lo único que te dirá a tiempo que algo crece (D-NORECIPECAP). Comprobado el 20/12/2026 en la [guía de avisos de Cloudflare](https://developers.cloudflare.com/billing/manage/budget-alerts/):

1. En **Manage Account**, **Billing**, **Billable Usage**, pulsa **Create budget alert**.
2. **Nombre:** `cocotta-r2`. **Cantidad:** 1 USD. **Destinatarios:** tu correo.
3. Pulsa **Save**. Crea otro igual de 5 USD, para saber si sigue creciendo.

**Debes ver** los dos avisos en la lista. Llegan por correo cuando el gasto del mes pasa de esa cantidad, y se reinician cada mes. **No cortan el gasto:** si llega uno, borra lo que sobre, o dímelo. Solo las cuentas de pago por uso tienen estos avisos, que es lo que activa R2.

## M3-2. El cubo, en la Unión Europea

En R2, pulsa **Create bucket**:

1. **Nombre:** `cocotta-recipe-photos`, exactamente así. Es el que usa el despliegue.
2. **Location:** elige **Specify jurisdiction** y **European Union**. **No se puede cambiar después:** con otra opción, hay que borrar el cubo y crearlo otra vez.
3. Deja el resto como está y pulsa **Create bucket**.

**Debes ver** el cubo vacío, con la Unión Europea como ubicación. **No actives** el acceso público ni un dominio propio: las fotos solo se ven con enlaces que caducan en una hora.

## M3-3. La clave de ese cubo

En la página de R2, dentro de **Account Details**, pulsa **Manage** junto a **API Tokens** y después **Create Account API token**:

1. **Nombre:** `cocotta-api`.
2. **Permisos:** **Object Read & Write**. No los de «Admin», que también pueden borrar cubos.
3. **Cubos:** solo `cocotta-recipe-photos`.
4. Créala y **deja la página abierta:** enseña dos valores, y el secreto no se vuelve a ver nunca.

| Valor | Qué es | Dónde va |
| --- | --- | --- |
| **Access Key ID**, 32 caracteres | El nombre de la clave | Un secreto de GitHub, para que sus registros públicos no lo enseñen |
| **Secret Access Key**, 64 caracteres | **El secreto** | Secret Manager, sin pasar por ningún chat, archivo ni comando |

En Git Bash, en la raíz del repositorio, pega antes los dos bloques del [paso M2-1](#m2-1-las-variables-e-identity-platform). Después, el identificador. El comando lo pide sin enseñarlo: pégalo y pulsa Intro.

```sh
gh secret set PHOTO_STORAGE_ACCESS_KEY_ID --repo "$GITHUB_REPOSITORY"
```

Y el secreto, que **nunca se escribe dentro de un comando:**

1. Crea el sitio donde se guarda:

   ```sh
   PHOTO_SECRET=cocotta-photo-storage-key
   gcloud secrets create "$PHOTO_SECRET" --replication-policy=user-managed --locations="$REGION"
   ```

2. Pega esta línea sola y pulsa Intro. La terminal se queda esperando:

   ```sh
   read -rsp 'Pega el Secret Access Key y pulsa Intro: ' PHOTO_KEY_VALUE; echo
   ```

3. Pega el valor y pulsa Intro. No se ve nada: es lo esperado. Comprueba su forma, sin enseñarlo:

   ```sh
   [[ "$PHOTO_KEY_VALUE" =~ ^[0-9a-f]{64}$ ]] && echo 'Bien' || echo 'MAL: vuelve al punto 2'
   ```

4. Con `Bien`, guárdalo, bórralo de la terminal y deja que la API lo lea:

   ```sh
   printf '%s' "$PHOTO_KEY_VALUE" | gcloud secrets versions add "$PHOTO_SECRET" --data-file=-
   unset PHOTO_KEY_VALUE
   gcloud secrets add-iam-policy-binding "$PHOTO_SECRET" \
     --member="serviceAccount:$RUNTIME_SA" --role=roles/secretmanager.secretAccessor
   ```

**Debes ver** que se crea la versión 1, y la política con `cocotta-runtime`. Ya puedes cerrar la página de Cloudflare.

**Si el secreto acaba en un chat, un archivo o un comando,** borra esa clave en la página de **API Tokens**, crea otra y repite este paso. El secreto se guarda como una versión nueva, sin crear el sitio otra vez.

## M3-4. Revisar antes de fusionar

En la misma terminal:

```sh
gh secret list --repo "$GITHUB_REPOSITORY" | grep -c PHOTO_STORAGE_ACCESS_KEY_ID
gcloud secrets versions list "$PHOTO_SECRET" --filter='state=ENABLED' --format='value(name)'
gcloud secrets get-iam-policy "$PHOTO_SECRET" --format='value(bindings.members)'
```

**Debes ver** un `1`, una versión y tu cuenta `cocotta-runtime`. Con eso, `develop` ya se puede llevar a `main` como en el [paso M2-9](#m2-9-fusionar-y-desplegar).

## M3-5. Comprobar que funciona

1. En la web, crea una receta con una foto y guárdala.
2. **Debes ver** la foto en la ficha. Si sale el texto en su lugar, mira la tabla.
3. En Cloudflare, el cubo tiene **dos** archivos: la foto grande y la pequeña. La original no está.
4. Borra la receta. El cubo vuelve a quedar vacío.

| Qué ves | Qué pasa |
| --- | --- |
| El despliegue falla con `PHOTO_STORAGE_SECRET_KEY_INVALID` en los registros | El secreto se guardó vacío o con un espacio: repite el paso M3-3 con una versión nueva y pulsa **Re-run failed jobs** |
| «la receta está guardada, pero la foto no se ha podido subir», y en los registros `The photo storage answered 403` | La clave no es de ese cubo, o se guardó otra: repite el paso M3-3 |
| Lo mismo, con `answered 404` | El cubo tiene otro nombre, o no es de la Unión Europea: repite el paso M3-2 |
| La receta se guarda y en el sitio de la foto sale un texto | El navegador no puede verla. Díselo a Claude, con lo que diga la consola |
