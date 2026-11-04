# ADR-0004 · Capas del código y ubicación de los datos

**Estado:** aceptada · **Fecha:** 2026-11-04 · **Decide:** Product Owner · **Registro:** TFM-10 · **Completa:** [ADR-0001](0001-backend-propio-nestjs-postgresql.md), que no fijaba dónde vive cada capa, y sustituye su punto sobre los datos de demo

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

## Web

- **Por funcionalidad:** cada funcionalidad agrupa sus pantallas, contenedores y lógica.
- **Diseño atómico** solo para la interfaz compartida: átomos, moléculas y organismos sin conocimiento de negocio.
- **Contenedor y presentación:** el contenedor obtiene los datos con el cliente generado, y el componente de presentación solo recibe props. Un átomo nunca pide datos.

## Qué impone cada regla

| Regla | Quién la impone | Desde |
| --- | --- | --- |
| `packages/domain` no importa nada de fuera | ESLint, con control negativo | T2 |
| Prohibidos `Date.now()`, `new Date()` sin argumentos y `Math.random()` en el dominio | ESLint, con control negativo | T2 |
| El dominio no tiene dependencias de ejecución ni tipos de DOM o Node | `package.json` y `tsconfig.json` del paquete, no ESLint | T2 |
| `application` no importa `@nestjs/*`, Kysely, sus adaptadores ni `packages/contracts` | ESLint, con control negativo. La regla se escribe en T2 y empieza a aplicarse sobre código real en T3 | T2-T3 |
| Un átomo no pide datos | ESLint | M1 |
| Las migraciones funcionan desde cero | CI, no ESLint | T8 |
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
- Las rutas exactas dentro de `apps/web` se fijan en T5.
