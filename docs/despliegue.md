# Alta del despliegue de la demo

Esta guía crea, una sola vez y en orden, todo lo que necesita el despliegue automático de [ADR-0007](adr/0007-despliegue.md): el proyecto de Google Cloud, Neon, Cloudflare Pages, Sentry y las variables de GitHub. Después, cada push a `main` despliega la API en Cloud Run y la web en Pages sin intervención.

Mientras no exista ninguna variable de las del paso 11, la CI omite el despliegue con un aviso. Si existen solo algunas, falla y dice cuáles faltan. Así que se puede seguir la guía con calma: nada se despliega hasta el paso 12.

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
  billingbudgets.googleapis.com
```

| API | Para qué |
| --- | --- |
| `run` | El servicio de la API y el job de las migraciones |
| `artifactregistry` | Guardar las imágenes |
| `secretmanager` | Guardar `DATABASE_URL` |
| `iam`, `iamcredentials`, `sts` y `cloudresourcemanager` | Workload Identity Federation: cambiar el token de GitHub por uno de Google y actuar como la cuenta de despliegue |
| `billingbudgets` | El presupuesto del paso 3 |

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

`cocotta-runtime` recibe su único rol en el paso 8, cuando exista el secreto. El motivo de cada rol está en [ADR-0007](adr/0007-despliegue.md#identidad-wif-y-dos-cuentas-de-servicio).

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

Después, en **Connect**, deja la rama, la base de datos y el rol que propone, y **desactiva Connection pooling**. Copia esa cadena: es la conexión directa, y su servidor no lleva `-pooler`. Las migraciones necesitan la directa, porque la agrupada no conserva la sesión entre transacciones.

No la pegues en ningún archivo ni en ningún chat. El paso siguiente la lee del teclado.

## 8. El secreto `DATABASE_URL`

Un secreto en Bélgica, una sola copia:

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

Y el único rol de `cocotta-runtime`, leer este secreto y ningún otro:

```sh
gcloud secrets add-iam-policy-binding "$DATABASE_SECRET" \
  --member="serviceAccount:$RUNTIME_SA" --role=roles/secretmanager.secretAccessor
```

Para cambiar la cadena más adelante, repite el bloque de `read` con una versión nueva: el job lee siempre la última. El plan gratuito cubre 6 versiones activas, así que destruye la anterior cuando la nueva funcione (`gcloud secrets versions destroy <número> --secret="$DATABASE_SECRET"`, que no se puede deshacer).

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
| `CLOUDFLARE_ACCOUNT_ID` | Variable | El identificador de la cuenta de Cloudflare | `0123456789abcdef0123456789abcdef` |
| `CLOUDFLARE_PAGES_PROJECT` | Variable | El nombre del proyecto de Pages | `cocotta` |
| `PAGES_ORIGIN` | Variable | La dirección de Pages, sin ruta ni barra final. Es también el único origen que CORS deja leer la API | `https://cocotta.pages.dev` |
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

Las de Cloudflare, Pages y Sentry, con `gh variable set` y su valor, o en la página. La CI comprueba la forma de cada una antes de desplegar, y el primer despliegue dirá cuál falta o cuál no tiene su forma.

## 12. El primer despliegue

El despliegue sale de `main`, en cada push. El primero llega con el PR de la versión, de `develop` a `main`, que abre y fusiona el PO cuando decida, con la CI en verde.

En **Actions**, la ejecución de `main` pasa por estos trabajos:

| Trabajo | Qué hace |
| --- | --- |
| `Quality gates`, `End-to-end` y `Dependency vulnerabilities` | Las puertas de siempre ([ADR-0005](adr/0005-puertas-de-calidad.md)) |
| `Deploy settings` | Comprueba las variables del paso 11 |
| `Deploy the API` | Sube la imagen, migra, despliega el servicio y comprueba `/health` |
| `Deploy the web` | Compila la web, la sube a Pages, comprueba las cabeceras y pasa Lighthouse |

Si un trabajo falla, arregla lo que dice y, en la página de la ejecución, pulsa **Re-run failed jobs**. Hazlo solo en la última ejecución de `main`: volver a ejecutar una antigua desplegaría su commit.

| Si falla | Lo más probable |
| --- | --- |
| `Deploy settings` | Falta una variable o tiene otra forma: el mensaje la nombra |
| El inicio de sesión en Google | La condición del paso 6, o el valor de `GCP_WORKLOAD_IDENTITY_PROVIDER` |
| La subida de la imagen | El rol de Artifact Registry del paso 5 |
| Las migraciones | La cadena de Neon del paso 8, o el rol de `cocotta-runtime`. El paso enlaza los registros del job |
| `/health` con 403 | El servicio dejó de ser público: `gcloud run services update "$SERVICE" --region="$REGION" --no-invoker-iam-check` |
| La subida a Pages | El nombre del proyecto, el identificador de la cuenta o el permiso del _token_ |
| Lighthouse | Un umbral de [ADR-0007](adr/0007-despliegue.md#lighthouse). La versión nueva ya está publicada; los informes están en el artefacto `lighthouse-report` |

## 13. Comprobar que funciona

- [ ] Los seis trabajos de la ejecución están en verde, y su resumen enseña **API deployed** y **Web deployed**, con sus direcciones.
- [ ] La dirección de Pages abre la página, y la página enseña la respuesta de la API.
- [ ] `/health` responde: `curl -i "$(gcloud run services describe "$SERVICE" --region="$REGION" --format='value(status.url)')/health"` da `200` y `{"status":"ok"}`.
- [ ] La migración se aplicó: `gcloud run jobs executions list --job=cocotta-migrate --region="$REGION" --limit=1` da una ejecución completada, y en el editor SQL de Neon `select name from pgmigrations;` devuelve una fila.
- [ ] La revisión nueva tiene todo el tráfico: `gcloud run services describe "$SERVICE" --region="$REGION" --format='yaml(status.traffic)'`.
- [ ] El artefacto `lighthouse-report` de la ejecución contiene los informes.
- [ ] El presupuesto aparece en la consola, en **Facturación** y **Presupuestos y alertas**.

## 14. Volver atrás

**La API,** a una revisión anterior. Solo hay imagen para las 5 últimas:

```sh
gcloud run revisions list --service="$SERVICE" --region="$REGION"
gcloud run services update-traffic "$SERVICE" --region="$REGION" --to-revisions=<revisión>=100
```

**La web,** a un despliegue anterior: en Cloudflare, **Workers & Pages**, el proyecto `cocotta`, **Deployments** y, en el menú del despliegue que quieras, **Rollback to this deployment**.

**La base de datos:** las migraciones solo van hacia delante. Una migración rota se arregla con otra nueva, que llega con el siguiente push. Como último recurso, Neon guarda 6 horas de historia en el plan gratuito, y su consola puede restaurar la rama a un momento anterior.

Después, corrige el problema en `main`. El siguiente push vuelve a dar todo el tráfico a la revisión nueva y publica la web de ese commit.
