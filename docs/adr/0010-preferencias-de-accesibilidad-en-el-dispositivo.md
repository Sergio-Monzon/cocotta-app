# ADR-0010 · Preferencias de accesibilidad en el dispositivo

**Estado:** aceptada · **Fecha:** 2026-11-23 · **Decide:** Product Owner · **Registro:** M1 (T7), las siete decisiones del PO del 23/11/2026 sobre ACC-1: D-ACCTHEME, D-ACCSYSTEM, D-ACCSIZE, D-ACCSHEET, D-ACCENTRY, D-ACCSTORAGE y D-ACCFLASH · **Completa:** [ADR-0002](0002-frontend-react-vite-pwa.md) (la PWA sin SSR) y [ADR-0009](0009-storybook-iconos-y-componentes.md) (los cuatro temas en Storybook y la hoja)

## Contexto

- **ACC-1** pide un perfil de accesibilidad que exista sin cuenta y antes de cualquier formulario, guardado en el dispositivo. La sincronización con la cuenta necesita cuentas, que llegan en M2.
- **Hoy, `apps/web/public/theme.js`** pone `data-theme`, `data-contrast` y `data-motion` en `<html>` solo desde las preferencias del sistema, antes del primer pintado. Los tokens leen esos atributos. `<meta name="theme-color">` sigue a `prefers-color-scheme` con dos etiquetas con `media`.
- **G1 y el README de sus tokens leían ACC-1 como un «o»** con el sistema: el ajuste solo podía añadir más contraste o menos movimiento. El criterio de M1 dice que ACC-1 manda sobre la preferencia del sistema.
- **El modo compacto de G2** (§ 12) se marca con `data-text-scale="compact"` cuando la letra raíz calculada ÷ 16 es 1,5 o más. CSS no puede comparar esa escala, y el umbral, `cook.compact-from-scale`, solo sale a TypeScript.

## Decisión

1. **«Sistema» por defecto, y la elección explícita manda** (D-ACCSYSTEM). Hay cuatro ajustes:

   | Ajuste | Elecciones | Con «Sistema» |
   | --- | --- | --- |
   | Tema (D-ACCTHEME) | Sistema, Claro y Oscuro | `prefers-color-scheme: dark` |
   | Contraste | Sistema, Normal y Más contraste | `prefers-contrast: more` |
   | Movimiento | Sistema, Completo y Reducido | `prefers-reduced-motion: reduce` |
   | Tamaño del texto (D-ACCSIZE) | 100, 125, 150, 175 y 200 % | 100 % es el tamaño del navegador |

   Con «Sistema», el atributo sigue a su consulta de medios, también si cambia con la página abierta. Con una elección explícita, el atributo la refleja y la consulta no cuenta, también para quitar lo que el sistema pida: «Claro», «Normal» y «Completo».

2. **Se guarda la elección, no el valor resuelto.** Guardar «oscuro» porque el sistema estaba en oscuro congelaría el sistema de ese momento, y «Sistema» dejaría de seguirlo.
3. **En el almacenamiento local del navegador** (D-ACCSTORAGE), nunca en una cookie:
   - una cookie viajaría en cada petición sin que nadie la lea, porque la web no tiene SSR (ADR-0002);
   - PR-36 pide el tema sin `cookies()`;
   - la sincronización con la cuenta espera a M2. Entonces, la cuenta adopta lo que se eligió sin cuenta, sin perderlo (ACC-1). Se construye en M2 (T12.2): está en «Con la cuenta», más abajo.
4. **Un solo guion previo a pintar,** `apps/web/public/theme.js`: un guion clásico en `<head>`, no un módulo, para que se ejecute antes del primer pintado. Hace cuatro cosas:
   - lee la elección guardada;
   - pone los atributos ya resueltos;
   - aplica el tamaño a la letra raíz una sola vez (G1 § 4);
   - mantiene `<meta name="theme-color">` con la superficie del tema que se ve.

   Desde el 28/12/2026, el mismo archivo pide además las listas de la portada, en una función aparte que no toca las preferencias ([ADR-0007](0007-despliegue.md#lo-que-la-portada-pide-primero)).

   La hoja de ajustes guarda la elección y vuelve a aplicar los atributos sin recargar ni volver a montar la página (E5 § 1.4).

5. **El contrato de los atributos** es el del README de los tokens de G1. Lo sigue el código de la web y sustituye al «`more` o ausente» y al «`reduce` o ausente» de E5 § 1.4:

   | Atributo          | Valores                              | Qué lo lee                  |
   | ----------------- | ------------------------------------ | --------------------------- |
   | `data-theme`      | `light` · `dark`                     | Los bloques de los temas    |
   | `data-contrast`   | `normal` · `more`                    | Los dos temas a 7:1         |
   | `data-motion`     | `full` · `reduce`                    | «Reducir movimiento»        |
   | `data-text-scale` | `compact` con la escala en 1,5 o más | El modo compacto de G2 § 12 |

6. **Sin aviso de consentimiento** (D-ACCSTORAGE). La guía de cookies de la AEPD trata como técnicas, exentas de consentimiento, las de personalización que elige la propia persona. El art. 22.2 de la LSSI habla de cualquier dispositivo de almacenamiento en el equipo, así que vale también para el almacenamiento local. **Pendiente de confirmar por Legal** (G2-N17).
7. **Sin destellos al cambiar de tema** (D-ACCFLASH, que cierra G2-N18). El tema y el contraste se aplican como mucho una vez cada `motion.limit.luminance-interval-min` (800 ms). El primer cambio se aplica al momento; si llegan más dentro del intervalo, el último elegido se aplica al acabarlo. El tamaño del texto y el movimiento se aplican siempre al momento, porque no cambian la luminancia. El motivo: en un grupo de radios nativo, una flecha mantenida da la vuelta al grupo y cambia el tema varias veces por segundo (Chromium 159), y G1 no deja que nada cambie de luminancia más de una vez cada 800 ms (WCAG 2.3.1). Lo construye la hoja, en T7.3.

## Alternativas

| Alternativa | Por qué no |
| --- | --- |
| **Una cookie** | Viaja en cada petición sin que nadie la lea, porque no hay SSR, y PR-36 la descarta para el tema |
| **El «o» de G1: ACC-1 solo añade** | No deja ver la app en claro a quien tiene el sistema en oscuro, ni quitar el contraste reforzado. No cumple el criterio de M1 |
| **Guardar el valor resuelto** | «Sistema» dejaría de seguir al sistema |
| **Solo consultas de medios en CSS, sin guion** | CSS no puede leer lo guardado ni comparar la escala del texto (G2 § 12) |
| **`sessionStorage`** | Se pierde al cerrar la pestaña, y ACC-1 pide que se recuerde |
| **Sincronizar ya con la cuenta** | No hay cuentas hasta M2 (AUTH-1) |

## Cómo se construye

Decidido en T7.2. Eran las elecciones técnicas que la decisión dejaba abiertas, y no son decisiones del PO.

- **El guardado:** una sola clave de `localStorage`, `cocotta.acc1`, con `{"v":1,"theme":…,"contrast":…,"motion":…,"textScale":…}`. Guarda solo las elecciones: `system`, `light` o `dark`; `system`, `normal` o `more`; `system`, `full` o `reduce`; y 1, 1,25, 1,5, 1,75 o 2.
  - Un campo que falta o no vale se lee como su valor por defecto, «Sistema» o 1, y una versión desconocida, como todos los valores por defecto.
  - Si el almacenamiento no está o lanza al leer, todo se comporta como «Sistema», sin error.
  - Si no deja guardar, la elección se aplica igual a esa página.
- **Una sola implementación de la regla:** `public/theme.js`, que ofrece `read()` y `save()` en `window.cocottaAccessibility`. Sus tipos están en `apps/web/src/shared/preferences/accessibility-preferences.d.ts`, para la hoja de T7.3, que nunca lee el almacenamiento ni pone los atributos por su cuenta.
  - **Por qué así,** y no un módulo de `src` compilado dentro del guion: el guion sigue siendo un archivo clásico que el navegador ejecuta tal cual, igual en desarrollo, en la compilación, en las pruebas y en el _service worker_. No hace falta un paso de compilación nuevo que mantener ni una dependencia para hacerlo.
  - **Lo que cuesta:** es JavaScript, sin tipos propios y fuera de la cobertura de v8. Lo compensan sus 51 casos en jsdom (`apps/web/test/shared/theme/theme-script.test.ts`), las e2e en Chromium (`e2e/tests/accessibility-preferences.spec.ts`) y los tipos de su API.
- **El umbral del modo compacto:** `vite.config.ts` lee `cook.compact-from-scale` de la fuente de los tokens en `packages/tokens`, porque ese paquete todavía no emite su salida de TypeScript. `index.html` se lo da al guion en `data-compact-from-scale`, como `%SURFACE_LIGHT%`. Una e2e compara el valor de la página compilada con el del token. Sin un umbral válido, el guion nunca marca el modo compacto.
- **`theme-color`:** las dos etiquetas conservan su `media`, para una página sin guion, y el guion da a las dos la superficie del tema que se ve, que lee de `data-surface-light` y `data-surface-dark`. En los temas a 7:1 es la del claro o la del oscuro, como hasta ahora, porque `surface-colors.json` solo trae esas dos.
- **El tamaño:** el guion pone en `<html>` el paso en porcentaje, de `125%` a `200%`, así que multiplica el tamaño propio del navegador, y a 1 no escribe nada. Ese tamaño no tiene tope: solo los pasos de ACC-1 se quedan en 200 %.
- **`data-text-scale`:** `compact` cuando la letra raíz calculada ÷ 16 llega al umbral, y ausente fuera del modo compacto, porque G2 y el código solo nombran `compact`.
- **Seguir al sistema:** el guion sigue escuchando las tres consultas de medios. Un cambio vuelve a resolverlo todo, y solo cambia lo que está en «Sistema».
- **D-ACCFLASH** lo construye la hoja, en T7.3 (`apps/web/src/features/accessibility-settings/choice-applier.ts`): el límite es de lo que elige la persona, no del guion, que solo aplica. El tema y el contraste comparten un solo intervalo, porque los dos cambian la luminancia, y la hoja lo lee de `motion.limit.luminance-interval-min` con `durationToken` cada vez que empieza uno. El tamaño y el movimiento se aplican al momento, con el tema y el contraste que ya están aplicados. Lo que queda esperando cuando la hoja sale de la página se aplica entonces, para no perder la última elección.
- **La hoja usa la API del guion,** `window.cocottaAccessibility`: lee las elecciones al montarse y al abrirse, y guarda cada cambio con `save()`. Sin la API, que solo falta si el guion no corrió antes, lanza `ACCESSIBILITY_PREFERENCES_MISSING`. Sus pruebas en jsdom ejecutan el guion de verdad, así que comprueban que la hoja y el guion comparten la regla.

## Con la cuenta

Añadido en M2 (T12.2), con D-ACCSYNC y D-ACCSYNCFAIL, del PO, y D-ACCSYNCAPI, de Claude. El dispositivo sigue guardando y aplicando las elecciones como arriba; la cuenta las guarda también, enteras, en `/me` ([ADR-0011](0011-identidad-y-sesiones.md)).

- **Al iniciar sesión** (c1, y c4 tras su 201), con lo que ya trae la lectura de `GET /me` del inicio de sesión, sin otra petición:
  - una cuenta sin elecciones (`null`) adopta las del dispositivo, con `PATCH /me`;
  - una cuenta con elecciones manda, y se aplican en el dispositivo con `save()`;
  - salvo si el dispositivo tiene un cambio pendiente para esa misma cuenta: es más reciente, así que se envía y gana.
- **Cada cambio que aplica la hoja,** después del intervalo de D-ACCFLASH, se envía entero con `PATCH /me` si hay sesión con el correo verificado: gana el último. Solo hay un envío a la vez, y lo que se elige mientras tanto sale cuando acaba, así que un envío antiguo nunca pisa uno nuevo.
- **Si el envío falla** (sin red, un estado de error o una respuesta fuera del contrato), no se dice nada en pantalla (D-ACCSYNCFAIL). El dispositivo se queda con la elección y la marca como pendiente para esa cuenta. Se vuelve a enviar con el siguiente cambio, al volver la conexión (el evento `online`), al abrir la web con esa sesión y al verificar el correo, que es cuando `PATCH /me` empieza a aceptarla. Nunca hay reintentos solos: un 401 o un 403 la dejan pendiente sin repetir la petición. Solo se informa a Sentry de una respuesta fuera del contrato, con `API_CONTRACT_MISMATCH`.
- **La marca de pendiente** va en su propia clave, `cocotta.acc1.pending`, con `{"v":1,"account":…}`, el uid de Identity Platform de la cuenta, para que `cocotta.acc1` siga en la versión 1. Las elecciones pendientes son las del dispositivo; la marca solo dice a qué cuenta tienen que llegar. Se pone antes de cada envío y se quita cuando la cuenta lo confirma, así que una pestaña que se cierra a mitad también lo reenvía. Una marca de otra cuenta nunca se envía: el inicio de sesión de otra persona la descarta, y su cuenta decide como arriba.
- **Al abrir la web con una sesión que ya existe** (recargar), no se aplica nada de la cuenta: el dispositivo se queda con lo que tiene, y solo se envía lo pendiente de esa cuenta.
- **Cerrar sesión** no toca las elecciones del dispositivo.
- **Entre pestañas:** `theme.js` escucha el evento `storage`. Cuando otra pestaña guarda `cocotta.acc1`, o borra el almacenamiento, lo vuelve a leer con sus mismas reglas, lo aplica y avisa a quien se suscribió con `subscribe()`: la hoja abierta enseña las elecciones nuevas sin recargar. La pestaña que hizo el cambio es la única que lo envía a la cuenta.
- **Dónde vive:** la regla está en `apps/web/src/features/accessibility-sync/accessibility-sync.ts`. `app.tsx` crea una sola sincronización, se la da a la hoja (`onApplied`), a c1 y a c4, y la deja escuchando la sesión y la conexión. Todo lo que se guarda en el dispositivo, también la marca, sigue pasando por `window.cocottaAccessibility` (`pendingAccount()`, `markPending()` y `clearPending()`): nadie más lee `localStorage`.

## Consecuencias

- Las e2e pueden llegar a los cuatro temas por la elección guardada, no solo emulando las preferencias del sistema.
- El guion crece. Tiene que seguir siendo pequeño, síncrono y sin dependencias, y un fallo suyo no puede dejar la página sin tema.
- Desde M2, la elección viaja con la cuenta («Con la cuenta»), y el dispositivo guarda el uid de la cuenta mientras un envío está pendiente.
- Mientras Legal no confirme G2-N17, el guardado sin aviso es una decisión pendiente de revisión.

## Fuentes

- G1 § 1, § 3.1, § 3.2, § 4 y § 6, y el README de sus tokens; G2 § 12 y § 14; E5 § 1.4; la historia de ACC-1.
- [Nota de prensa de la AEPD sobre su guía de cookies](https://www.aepd.es/es/prensa-y-comunicacion/notas-de-prensa/aepd-actualiza-guia-cookies-para-adaptarla-a-nuevas-directrices-cepd) (11/07/2023).
- [Artículo de Cuatrecasas sobre las cookies y sus nuevas obligaciones](https://www.cuatrecasas.com/es/spain/tecnologia-medios-digitales/art/cookies-repaso-actualidad-nuevas-obligaciones) (15/01/2024).
- Las dos fuentes confirman la exención de las cookies de personalización que elige la persona, como el idioma. Ninguna habla de su duración ni del almacenamiento local, y eso queda para Legal.
