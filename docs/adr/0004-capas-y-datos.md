# ADR-0004 · Capas del código y ubicación de los datos

**Estado:** aceptada; actualizada el 2026-11-25 (el ejecutor de las semillas impide un `COMMIT`, M2, T1; la conexión y el esquema, M2, T3), el 2026-11-30 (el apagado con conexiones abiertas, M2, T6), el 2026-12-01 (la API depende del dominio, M2, T7) y el 2026-12-18 (Silo en lugar de `pgsty/minio`, M3) · **Fecha:** 2026-11-04 · **Decide:** Product Owner · **Registro:** TFM-10 · **Completa:** [ADR-0001](0001-backend-propio-nestjs-postgresql.md), que no fijaba dónde vive cada capa, y sustituye su punto sobre los datos de demo

## Decisión

| Qué | Dónde | Regla |
| --- | --- | --- |
| Reglas de negocio puras | `packages/domain` | No importa nada de fuera del paquete |
| Casos de uso y puertos | `apps/api/src/<módulo>/application/{use-cases,ports}` | No importa `@nestjs/*` ni Kysely |
| Adaptadores | `apps/api/src/<módulo>/adapters/{http,persistence,...}` | Implementan los puertos y hablan con el exterior |
| Código transversal | `apps/api/src/shared/` | Solo lo que es de verdad transversal, como `Clock` |
| Esquemas Zod | `packages/contracts` | Los comparten API y web. Ni el dominio ni los casos de uso los importan |
| Migraciones | `apps/api/migrations` | SQL plano |
| Semillas de demo | `apps/api/seeds/demo` | Nunca en una migración |
| Web | `apps/web` | Por funcionalidad, con diseño atómico y contenedor-presentación |

## Vocabulario

- **Dominio:** las reglas de Cocotta. Por ejemplo, cuándo se puede marcar una receta.
- **Caso de uso:** una acción completa de la aplicación. Por ejemplo, «publicar una receta». Coordina dominio y puertos.
- **Puerto:** una interfaz que dice qué necesita el caso de uso, sin decir cómo se hace.
- **Adaptador:** el código que implementa un puerto con una tecnología concreta, o que traduce una petición HTTP en un caso de uso.
- **Arquitectura que «grita»** (_screaming architecture_): las carpetas dicen qué hace el negocio (`recipes`), no qué técnica usa (`controllers`).

## Dirección de las dependencias

```text
packages/contracts <-- adapters/http --> application/use-cases --> packages/domain
                                                    |
                                                    v
                                            application/ports <-- adapters/persistence
```

Las flechas siempre apuntan hacia el negocio. Nada de `application` conoce a sus adaptadores.

**La API depende de `packages/domain` desde M2 (T7).** Hasta el alta, ningún caso de uso usaba una regla del dominio, y `apps/api/package.json` no lo declaraba: T3 lo dejó fuera para no añadir una dependencia sin uso. El alta comprueba las reglas del dominio antes de crear nada (ADR-0011), así que la API declara `@cocotta/domain` como paquete del espacio de trabajo, y su imagen lo copia y lo compila antes de `pnpm deploy`, como a `@cocotta/contracts`. Lo autoriza el PO el 1/12/2026. Solo los casos de uso y sus adaptadores lo importan; el contrato, no.

El dominio declara `sideEffects: false` porque sus módulos son puros; si alguno necesitara hacer algo al cargarse, esa promesa dejaría de valer.

## Motivos

- **Módulos por capacidad de negocio.** Todo lo de recetas está junto, y el árbol de carpetas explica la aplicación.
- **Dominio puro.** Se prueba sin base de datos ni framework, y el 100 % de cobertura es alcanzable.
- **Los casos de uso no son dominio.** Dependen de puertos y coordinan efectos. Por eso viven en `apps/api` y cuentan para el 80 %, no para el 100 %.
- **Esquemas en un paquete propio.** API y web validan lo mismo sin copiarlo. El dominio no depende de la forma del contrato ni de Zod.
- **Migraciones en SQL plano.** Se leen y se explican sin aprender otra capa de abstracción.
- **Semillas aparte.** Las migraciones pasan al producto, y los datos de demo no deben ir con ellas. Los cargan Compose y la restauración nocturna.

## El coste de aislar `application` de NestJS

Lo habitual en NestJS es decorar los casos de uso con `@Injectable()`. Aquí no se hace, y eso tiene un coste real: **un poco más de cableado** en cada módulo.

```ts
// Illustrative: the NestJS module wires adapters to ports with factories.
@Module({
  controllers: [RecipesController],
  providers: [
    { provide: RECIPE_REPOSITORY, useClass: KyselyRecipeRepository },
    {
      provide: PublishRecipe,
      useFactory: (recipes: RecipeRepository, clock: Clock) => new PublishRecipe(recipes, clock),
      inject: [RECIPE_REPOSITORY, CLOCK],
    },
  ],
})
export class RecipesModule {}
```

A cambio, los casos de uso se prueban sin arrancar el framework, y la frontera es una regla de importación que ESLint puede comprobar. Los puertos son interfaces y no existen en ejecución, de ahí los _tokens_ (`RECIPE_REPOSITORY`), que identifican cada dependencia ante NestJS.

## Los casos de uso no conocen el contrato

Decidido en T3, con el primer endpoint real. **Un caso de uso no importa nada de `packages/contracts`, ni siquiera tipos.** Devuelve su propio tipo, y el adaptador HTTP lo entrega como contrato:

```ts
// Illustrative: the return type makes the compiler compare the use case with the contract.
check(): HealthResponse {
  return this.getHealth.execute();
}
```

- **La flecha sigue apuntando hacia el negocio.** El contrato es la forma de la API vista desde fuera. Si cambia el JSON, cambia el adaptador y no el caso de uso.
- **Una sola regla, sin excepciones, que ESLint comprueba.** Permitir solo tipos también se puede comprobar, pero deja el caso de uso escrito con las formas de HTTP.
- **El coste es pequeño.** TypeScript compara por forma: si el resultado y el contrato coinciden, basta con declarar el tipo, sin código de traducción. Si dejan de coincidir, no compila.

## Migraciones y semillas

Decidido en T4. La API todavía no usaba la base de datos: ese tramo dejó listas las herramientas, no la conexión, que llega en M2 (T3, apartado siguiente).

- **`node-pg-migrate` es dependencia de producción de la API.** T10 tiene que migrar al desplegar, y así la misma imagen arranca la API o aplica las migraciones que lleva dentro, sin una segunda imagen que construir y publicar. Cuesta lo medido: 13 MB y 25 paquetes más sobre 102 MB de `node_modules`, que el servidor nunca importa. La alternativa, migrar desde la CI, obligaría a darle acceso a la base de datos de producción.
- **Las extensiones se crean sin `IF NOT EXISTS`,** porque la migración de bajada las elimina y solo debe eliminar lo que creó la de subida. `pg_trgm` y `unaccent` son de confianza (_trusted_), así que el dueño de la base de datos puede crearlas sin ser superusuario.
- **Las semillas se aplican enteras en cada `up`, y por eso cada archivo se puede repetir** (`ON CONFLICT DO NOTHING`). Lo garantiza una convención, no el ejecutor, y lo comprueba una prueba de integración que aplica `seeds/demo` dos veces y falla si cambia el número de filas. Una tabla que recordara lo aplicado evitaría la convención, pero habría que explicarla y decidir qué pasa cuando cambia un archivo.
- **Las cuentas de demo también viven en `seeds/demo`,** en `accounts.json`, que el ejecutor salta porque solo aplica los `.sql`. Las aplica su propio script, porque además de la fila necesitan un usuario en Identity Platform (M2, T9, [ADR-0011](0011-identidad-y-sesiones.md#las-cuentas-de-demo-t9)). Ese script también se puede repetir: solo añade lo que falta y restaura la cuenta del README.
- **Toda la carpeta va en una transacción.** Si un archivo falla, no queda nada aplicado y el proceso termina con error. Un `COMMIT` dentro de un archivo rompería esa garantía. Desde M2 (T1), el ejecutor lo impide: rechaza la carpeta antes de conectar si una sentencia de un archivo abre o cierra una transacción (`BEGIN`, `START TRANSACTION`, `COMMIT`, `END`, `ROLLBACK`, `ABORT` o `PREPARE TRANSACTION`), y nombra el archivo. No cuentan las palabras de los comentarios, de los textos entre comillas ni de los cuerpos entre `$$`.

## La conexión y el esquema

Decidido en M2 (T3), con las tablas de las cuentas, las claves de los alias y las invitaciones.

- **Un solo _pool_ para toda la API.** `DatabaseModule.forRoot` lo crea con `createDatabase` y lo ofrece a todos los módulos con el _token_ `DATABASE`. Se cierra con `destroy()` en `onApplicationShutdown`, que llega después de cerrar el servidor HTTP, así que ninguna petición en curso pierde su conexión. `AppModule` solo, sin `forRoot`, tiene las rutas y su _guard_, que necesita el _pool_ y la app de Firebase: el OpenAPI lo lee con `forRoot` en modo `preview`, que no crea ninguno, y las pruebas sin Docker le dan sustitutos (M2, T6).
- **Cerrar el servidor espera a que terminen las conexiones,** y Fastify solo cierra las que están libres cuando empieza a cerrar. Una conexión que se mantiene abierta (_keep-alive_) con una petición en curso seguía abierta después de responder, hasta los 72 s de Fastify, y los ganchos de apagado esperaban más de los 10 s que da Cloud Run. Desde M2 (T6), mientras la API se apaga, cada respuesta pide al cliente que cierre la conexión (`Connection: close`), como Fastify ya hace con una petición que llega entonces (`createApp`). Si borrar la app de Firebase falla, el apagado sigue y se registra un texto fijo.
- **`DATABASE_URL` se lee antes de crear la app,** como `PORT`. Si falta o no sirve, la API no arranca, con un `CodedError` que nunca repite la URL ni su contraseña. La API arranca sin conectarse: el _pool_ abre la primera conexión con la primera consulta, así que `/health` responde aunque Neon esté dormido.
- **El tipo `Database` y el esquema se comparan:** una prueba de integración lee las columnas de `information_schema` y las compara con una lista que el compilador obliga a ser la del tipo.
- **Las reglas que protegen a una persona también las impone la base de datos,** con un _trigger_ y su prueba: ninguna clave de alias se borra ni cambia (ADR-0013), y la cuenta del README no se borra (D-DELETE). El código ya lo evita; el _trigger_ para un error del código o una consulta a mano.
- **Las restricciones llevan nombre,** y un `date` llega como texto `AAAA-MM-DD` (`.claude/rules/api.md`).

## Entorno local

Decidido en T4. `docker compose up -d --build --wait` funciona en un clon recién hecho, sin `.env`.

| Pieza | Decisión | Motivo |
| --- | --- | --- |
| Migración en Compose | `migrate` usa la imagen de la API y solo cambia el comando (`npm run migrate`) | T10 puede hacer lo mismo, y los argumentos se escriben una sola vez, en `apps/api/package.json` |
| Semillas en Compose | `seed` usa una etapa propia del `Dockerfile`, que añade `seeds/demo` sobre los mismos archivos | La etapa por defecto, la que llegará a producción, no contiene datos de demo |
| Cuentas de demo en Compose | `demo-accounts` usa la etapa `seed` y ejecuta `npm run demo:accounts` contra el emulador, con `seeds/demo/accounts.json` (M2, T9) | Las cuentas tienen fila en Postgres y usuario en el emulador, y el ejecutor de las semillas solo aplica SQL. El archivo vive con las semillas, así que la etapa por defecto tampoco lo lleva ([ADR-0011](0011-identidad-y-sesiones.md#las-cuentas-de-demo-t9)) |
| Orden de arranque | `postgres` sano → `migrate` terminado → `seed` terminado → `demo-accounts` terminado, con el emulador sano → `api` sana → `web` | Si un paso falla, la API no arranca y `up --wait` termina con error |
| Datos de Postgres 18 | Volumen en `/var/lib/postgresql`, no en `.../data` | Desde la 18, `PGDATA` incluye la versión (`18/docker`), para poder actualizar con `pg_upgrade --link` |
| Parada | `init: true` en `api` | Node como proceso 1 ignora SIGTERM si no instala un manejador. Medido con `docker compose stop api`: con `init`, 0,8 s y código 143; sin él, 3,9 s y código 137, porque Docker lo mata. El emulador instala su propio manejador y no lo necesita (0,9 s y código 0). El apagado ordenado de la API es de T10 |
| Imagen de la API | Varias etapas, usuario `node`, y `pnpm deploy` con `injectWorkspacePackages` solo en ese comando | Con `--legacy`, como anotó T3, `@cocotta/contracts` queda como enlace a `/repo/packages/contracts`, que no existe en la imagen final, y la API no arranca. Activarlo para todo el repositorio también cambiaría cómo se enlazan los paquetes en desarrollo |
| Emulador | Imagen propia sobre `node`, con `firebase-tools` fijado y el proyecto `demo-cocotta` | No hay imagen oficial. Un proyecto `demo-` no tiene recursos reales. El emulador de Auth no necesita Java |
| Web | `docker/web`: compila con `node` y sirve los archivos con `nginxinc/nginx-unprivileged`, fijada por digest | Decidido en T5. Son archivos estáticos, como en Cloudflare Pages. La imagen ya corre sin ser root. `vite preview` no está pensado para servir, y una imagen de Node cargaría un servidor que no hace falta |

### MinIO ya no publica imágenes

Comprobado el 4/11/2026: `minio/minio` no existe en Docker Hub (`pull access denied`), `quay.io/minio/minio` responde 401 sin cuenta, `bitnami/minio` no tiene etiquetas, y el [repositorio oficial](https://github.com/minio/minio) está archivado desde el 25/4/2026 y dice que la edición comunitaria solo se distribuye como código fuente.

| Opción | Por qué sí o por qué no |
| --- | --- |
| **`pgsty/silo`, fijado por digest** | **Elegida el 18/12/2026** (P-40, lo decide el PO). Es el nombre nuevo de `pgsty/minio`, la elegida en M0: un fork comunitario, AGPL como el original, con las mismas variables y la misma API de S3. Son 62 MB comprimidos, y el digest impide que cambie sin querer |
| Compilar el código archivado | Funciona (comprobado: 78 s con `golang:1.24.13-trixie`) y no depende de terceros, así que es la salida si el fork desaparece. Pero nadie lo corrige, añade otro `Dockerfile` y esa espera se repite en cada clon y en cada CI sin caché |
| AIStor Free, de MinIO | Exige una licencia, así que un clon nuevo ya no arrancaría sin pasos extra |
| Otro almacenamiento S3 | Contradiría ADR-0001, que dice MinIO en local. Aun así, cambiarlo sería poco trabajo: está detrás del puerto `ObjectStorage` |

**Por qué se cambia:** con el nombre viejo, la imagen no se actualiza desde el 4/8/2026. Con el nuevo, la última es del 15/12/2026, y Dependabot propone las siguientes.

**Comprobado el 18/12/2026,** en un proyecto de Compose aparte: Silo lee el volumen que escribió `pgsty/minio`, así que nadie tiene que borrar sus datos; una URL firmada responde 200, 403 al caducar, y 403 sin firma. La imagen conserva `curl`, que usa la comprobación de salud. El servicio de Compose y sus variables siguen llamándose `minio` y `MINIO_*`, los nombres que lee el programa. El paso `photo-bucket` crea el cubo de las fotos con la misma imagen (ADR-0016).

**El riesgo:** es de terceros, y no consta ninguna auditoría externa. Se acepta porque solo se ejecuta en local y en la CI, en `127.0.0.1`, con contraseñas de usar y tirar y fotos de prueba, y nunca llega a producción, donde se usa R2.

## Web

- **Por funcionalidad:** cada funcionalidad agrupa sus pantallas, contenedores y lógica.
- **Diseño atómico** solo para la interfaz compartida: átomos, moléculas y organismos sin conocimiento de negocio.
- **Contenedor y presentación:** el contenedor obtiene los datos con el cliente generado, y el componente de presentación solo recibe props. Un átomo nunca pide datos.

Las rutas se fijan en T5, y las pruebas repiten esta estructura en `apps/web/test`:

```text
apps/web/src/
  main.tsx                    Solo arranca la aplicación
  app/                        La página y sus proveedores
  features/<funcionalidad>/   Contenedor, vista y lógica de cada funcionalidad
  shared/api/                 Cliente de la API y sus tipos generados
  shared/errors/              CodedError, el error de nuestro código, y sus códigos (ADR-0006)
  shared/i18n/                Catálogo ICU y proveedor de react-intl
  shared/observability/       Sentry, cargado solo con DSN, y su filtro (ADR-0006)
  shared/styles/              Fuentes y estilos de base
  shared/ui/atoms/<nombre>/      Átomos, como el icono y el botón (ADR-0009)
  shared/ui/molecules/<nombre>/  Moléculas, como el estado, que junta un icono y un texto
  shared/ui/templates/<nombre>/  Plantillas, la maqueta de una página sin datos, como FormPage (D-FORMPAGE)
  shared/ui/screen/              El título de cada pantalla, que recibe el foco al navegar (ADR-0012)
```

`shared/ui/` se crea en M1 (T4) con los tres primeros componentes. Cada uno tiene su carpeta, con el componente, sus estilos y sus historias de Storybook, y sus pruebas van en la misma ruta dentro de `apps/web/test`. `shared/ui/organisms/` llegará con el primer organismo. ESLint aplica a toda la carpeta la regla de que un átomo no pide datos ([ADR-0008](0008-puertas-de-la-web.md)).

## Qué impone cada regla

| Regla | Quién la impone | Desde |
| --- | --- | --- |
| `packages/domain` no importa nada de fuera | ESLint, con control negativo | T2 |
| Prohibidos `Date.now()`, `new Date()` sin argumentos y `Math.random()` en el dominio | ESLint, con control negativo | T2 |
| El dominio no tiene dependencias de ejecución ni tipos de DOM o Node | `package.json` y `tsconfig.json` del paquete, no ESLint | T2 |
| `application` no importa `@nestjs/*`, Kysely, `pg`, `shared/database`, sus adaptadores ni `packages/contracts` | ESLint, con control negativo. La regla se escribe en T2, empieza a aplicarse sobre código real en T3, y T4 añade `pg` y `shared/database`, que llegan con ese tramo | T2-T4 |
| Un átomo no pide datos | ESLint, con control negativo ([ADR-0008](0008-puertas-de-la-web.md)) | M1 (T2) |
| Las migraciones funcionan desde cero | Prueba de integración, y la CI desde T8 | T4 |
| Las semillas se pueden repetir | Prueba de integración, y la CI desde T8 | T4 |
| Ningún archivo de semillas abre ni cierra la transacción | El ejecutor, con pruebas unitarias y de integración | M2 (T1) |
| El tipo `Database` nombra las mismas tablas y columnas que el esquema migrado | Prueba de integración y comprobación de tipos | M2 (T3) |
| El _pool_ se cierra al apagarse la API, también con SIGTERM | Pruebas unitarias de `createApp` y `DatabaseModule`, y de integración | M2 (T3) |
| Al apagarse, una petición en curso termina antes de que se cierren el _pool_ y la app de Firebase, también con la conexión abierta, y un fallo al borrar la app no para el apagado | Pruebas unitarias de `createApp`, de `IdentityModule` y del orden de apagado | M2 (T6) |
| Ninguna clave de alias se borra ni cambia, y la cuenta del README no se borra | _Triggers_ de las migraciones, con pruebas de integración | M2 (T3) |
| Esquemas en `packages/contracts`, semillas fuera de las migraciones, organización de la web | Nadie: convención, revisión del PO y reglas de `.claude/rules/` | — |

**Límite conocido:** `@typescript-eslint/no-restricted-imports` solo cubre importaciones estáticas, no `import()` dinámico (documentación de ESLint, y comprobado en T3). Una violación por esa vía la tendría que ver la revisión. Si se cuela alguna, se reabre el uso de `eslint-plugin-boundaries`.

## Alternativas

| Alternativa | Por qué no |
| --- | --- |
| Carpetas por tipo técnico (`controllers/`, `services/`) | Lo de una misma capacidad queda repartido y la frontera entre capas no se puede comprobar por carpeta |
| `@Injectable()` en los casos de uso | Menos cableado, pero ata los casos de uso a NestJS y deja sin regla comprobable la frontera de `application` |
| Casos de uso en `packages/domain` | El dominio dejaría de ser puro, y el 100 % incluiría coordinación que se prueba mejor en integración |
| Datos de demo en migraciones (ADR-0001) | Llegarían al producto, que reutiliza las migraciones (TFM-10) |
| Casos de uso que importan tipos de `packages/contracts` | Ahorra declarar un tipo, pero ata el caso de uso a la forma del JSON |
| `eslint-plugin-boundaries` | Deniega por defecto, pero es otra dependencia. Se empieza con `@typescript-eslint/no-restricted-imports` y su control negativo |

## Consecuencias

- Añadir un endpoint exige tocar varias carpetas. La skill `new-endpoint` (M2) lo guiará, cuando haya dos endpoints reales que copiar.
- La lista curada de ingredientes sigue en migraciones. En M3 se revisa si debe pasar al producto, por la revisión nutricional.
