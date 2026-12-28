# ADR-0014 · La política de seguridad de contenido (CSP)

**Estado:** aceptada el 2026-12-04, ampliada el 2026-12-19 con las fotos (M3, T8; ADR-0016) · **Fecha:** 2026-12-04 · **Decide:** Product Owner · **Registro:** M2 (T10.7), D-CSP, respuesta del PO del 3/12/2026; la dependencia directa de `zod` en la web, autorizada por el PO el 4/12/2026; y las elecciones técnicas de Claude de `odd/tasks/m2-cuentas.md` · **Completa:** [ADR-0011](0011-identidad-y-sesiones.md) (la sesión en IndexedDB y su riesgo ante un XSS), [ADR-0006](0006-observabilidad.md) (adónde envía Sentry), [ADR-0007](0007-despliegue.md) (las cabeceras de Pages) y [ADR-0002](0002-frontend-react-vite-pwa.md) (el origen de la API)

## Contexto

- **La sesión de la web está en IndexedDB,** y cualquier script que corra en su origen puede leerla: un XSS se llevaría la sesión (ADR-0011). React escapa lo que pinta y la web no carga código de terceros, pero nada impedía al navegador ejecutar un script inyectado.
- **Una CSP** (_Content Security Policy_) es la lista de orígenes desde los que el navegador puede cargar scripts, estilos, imágenes, fuentes o conexiones de una página. Rechaza todo lo demás, lanza un evento `securitypolicyviolation` y lo escribe en la consola.
- **La web es estática:** Pages sirve la compilación con las cabeceras de `public/_headers` (ADR-0007), y nginx la sirve en Compose con `docker/web/nginx.conf`. Los orígenes cambian con cada compilación: la API de Cloud Run o la de Compose, el emulador solo en local y en la CI, y Sentry solo con DSN.
- **Hasta T10.7** no había ninguna CSP ni cabeceras de seguridad.

## Decisión (D-CSP)

1. **La CSP va en una `<meta http-equiv="Content-Security-Policy">` de `index.html`, generada al compilar** con los orígenes de esa compilación. La demo pública, Compose y la CI llevan cada una solo los suyos.
2. **Se aplica desde el primer día,** sin un modo de «solo informar».
3. **Sin `report-uri` ni `report-to`:** una violación en producción no avisa a nadie, y no sale nada nuevo hacia Sentry ni a ningún otro sitio (ADR-0006).
4. **Lo que una `<meta>` no puede llevar va en cabeceras fijas,** iguales en todas las compilaciones, en `public/_headers` y en `docker/web/nginx.conf`.
5. **Una e2e falla si el navegador bloquea algo** en las pantallas que existen.

## La política, directiva a directiva

| Directiva | Fuentes | Por qué |
| --- | --- | --- |
| `default-src` | `'self'` | Lo que ninguna otra directiva nombra solo puede venir de la propia web |
| `script-src` | `'self'` | Los archivos de la compilación y `theme.js`. Ningún script en línea ni `eval`, que es lo que usaría un XSS, y nada de `unsafe-inline`, `unsafe-eval`, _nonces_ ni _hashes_ |
| `style-src` | `'self'` | Las hojas de la compilación, también las de las pantallas cargadas aparte. Un estilo que pone un guion, como la prop `style` de React o el tamaño de letra de `theme.js`, no es un estilo en línea, y la política lo deja; un atributo `style` escrito en el HTML o un `<style>`, no |
| `img-src` | `'self'`, `blob:` y el almacén de las fotos | El favicon y los iconos de la PWA, y las fotos de las recetas, que el navegador pide directamente al almacén con un enlace firmado (ADR-0016). Solo el origen de `VITE_PHOTO_STORAGE_URL`, y la compilación falla sin ella: sin el almacén en la política, la web se publicaría sin ninguna foto. `blob:` es la foto que la persona acaba de elegir, que se enseña antes de enviarla: solo puede salir de la propia página, y solo vale como imagen. La web no usa imágenes `data:`: sus iconos son SVG dentro de la página |
| `font-src` | `'self'` | Las fuentes de `/assets`. Todas pasan de los 4 kB a partir de los que Vite las metería en el CSS como `data:` |
| `connect-src` | `'self'`, la API, Identity Platform, Sentry con DSN y el emulador en local | En el apartado siguiente |
| `manifest-src` | `'self'` | `manifest.webmanifest` |
| `worker-src` | `'self'` | El _service worker_, `/sw.js` |
| `object-src` | `'none'` | Ningún complemento, como `<object>` o `<embed>` |
| `base-uri` | `'none'` | Ninguna `<base>`, que mandaría todas las direcciones relativas de la página a otro sitio |
| `frame-src` | `'none'` | La web no abre marcos: no inicia sesión con ventanas emergentes ni redirecciones |
| `form-action` | `'self'` | Un formulario solo se envía a la propia web. Las pantallas envían los suyos con JavaScript |

### `connect-src`

- **La API:** solo el origen de `VITE_API_BASE_URL`, sin ruta.
- **Identity Platform:** `https://identitytoolkit.googleapis.com` y `https://securetoken.googleapis.com`. Comprobado en el código de `@firebase/auth` 1.13.11: iniciar sesión, el correo de verificación, volver a leer a la persona (también al abrir la página con sesión), la política de contraseñas y la configuración de reCAPTCHA van a `identitytoolkit`, y cada token nuevo, a `securetoken` (`/v1/token`). Con correo y contraseña no llama a ningún otro host, y `@firebase/app` no hace peticiones.
- **El emulador:** `http://<host>:<puerto>`, solo cuando la compilación nombra `VITE_FIREBASE_AUTH_EMULATOR_HOST`, que ya solo se admite con un proyecto `demo-` (ADR-0011). Con él, el SDK envía todo lo anterior a `http://<emulador>/identitytoolkit.googleapis.com/…` y `http://<emulador>/securetoken.googleapis.com/…`.
- **Sentry:** el origen del DSN, sin su clave ni su proyecto, y solo con DSN. Es adonde el SDK envía los eventos, `https://<organización>.ingest.de.sentry.io/api/<proyecto>/envelope/` (ADR-0006).

La política de una compilación para la demo pública, sin Sentry:

```text
default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' blob: https://<almacén>; font-src 'self';
connect-src 'self' https://<API> https://identitytoolkit.googleapis.com https://securetoken.googleapis.com;
manifest-src 'self'; worker-src 'self'; object-src 'none'; base-uri 'none'; frame-src 'none'; form-action 'self'
```

La de Compose cambia `img-src`, con `http://127.0.0.1:9000`, y `connect-src`: `'self' http://127.0.0.1:3000 https://identitytoolkit.googleapis.com https://securetoken.googleapis.com http://127.0.0.1:9099`.

## Las cabeceras fijas

| Cabecera | Valor | Por qué |
| --- | --- | --- |
| `Content-Security-Policy` | `frame-ancestors 'none'` | Ningún sitio puede mostrar la web dentro de un marco para engañar a quien pulsa (_clickjacking_). Una `<meta>` no admite `frame-ancestors`: el navegador la ignora y lo dice en la consola. Con dos políticas, el navegador cumple las dos, y esta solo añade `frame-ancestors` |
| `X-Content-Type-Options` | `nosniff` | El navegador usa el tipo que manda el servidor y nunca adivina otro, así que un archivo que no es un script no se ejecuta como tal |
| `Referrer-Policy` | `strict-origin-when-cross-origin` | Otro origen, como la API o Google, solo conoce el origen de la página, nunca su ruta |

- **En todas las rutas.** En `_headers`, en `/*`, que también cubre `/assets/*`, porque esa regla no las vuelve a poner. Según la documentación de Cloudflare, lo que dice `_headers` sustituye lo que Pages envía por su cuenta.
- **En nginx, cada `location` las repite,** porque una `location` con algún `add_header` propio no hereda los del bloque `server`.
- **`test/hosting/pages-headers.test.ts` lee los dos archivos** y comprueba las mismas cabeceras y la misma caché en cada ruta.

## Cómo se construye

Decidido en T10.7. Son elecciones técnicas que D-CSP dejaba abiertas, no decisiones del PO, salvo la dependencia de `zod`.

- **`src/app/content-security-policy.ts`:** `contentSecurityPolicy` es una función pura. Recibe la API, el emulador y el DSN, y devuelve la política, siempre con las directivas en el mismo orden. Una dirección que una política no puede nombrar para la compilación con un error que nombra la variable sin repetir su valor: sin `http` ni `https`, o con una dirección IPv6, que la gramática de CSP no admite.
- **`buildContentSecurityPolicy`** (`src/app/build-defines.ts`) la saca de los mismos valores que comprueba `buildDefines`, con las mismas negativas.
- **El plugin de Vite `cocotta:content-security-policy`,** con `apply: 'build'`, escribe la `<meta>` justo después de `<meta charset>`, antes de cualquier script o estilo, porque una `<meta>` solo vale para lo que viene detrás. Sin `<meta charset>`, la compilación se para.
- **La PWA registra su _worker_ desde un archivo,** `registerSW.js`: `injectRegister: 'script-defer'` lo fija, porque la opción `inline` pondría un script en línea. `defer` evita que retrase el primer pintado (ADR-0007). Con él, `vite-plugin-pwa` 2.0.0 ya no activa por su cuenta `clientsClaim` ni `skipWaiting`, que solo pone con `'auto'`, así que `vite.config.ts` los declara: sin ellos, el _worker_ no controla la página abierta, y la e2e del _service worker_ falla.
- **`pnpm dev:web` no tiene CSP.** Vite sirve la página con código en línea para recargar los cambios al momento (HMR), y la política lo rechazaría. Solo la lleva la compilación: Compose, la CI y la demo pública. Probar algo con `pnpm dev:web` no prueba la política.

### Zod, sin probar `eval`

- **Zod 4, el de `@cocotta/contracts`, prueba `new Function('')`** al definir un esquema de objeto, para saber si puede compilar un analizador más rápido. La política lo rechaza. Zod captura el error y sigue sin compilar, pero el navegador lo cuenta como una violación de `script-src`. Lo encontró T10.7 al abrir la compilación en Chromium.
- **`src/app/zod-config.ts` llama a `config({ jitless: true })`,** y con eso Zod ya no lo intenta. `main.tsx` lo importa antes que nada, porque Zod decide al definir cada esquema, y los contratos los definen al cargarse.
- **`zod` 4.6.7 pasa a ser una dependencia directa de la web,** la misma versión que ya traían los contratos, sin ninguna descarga nueva. La autorizó el PO el 4/12/2026.
- **No se pierde nada:** con esta política, Zod tampoco podría compilar.
- **`test/app/zod-config.test.ts`** comprueba que los contratos definen y leen sus esquemas sin llamar a `Function`, y que `main.tsx` importa la configuración antes que nada.

## Cómo se añade un origen

1. En `contentSecurityPolicy`, en la directiva que lo necesite y solo en las compilaciones que lo usen, como el emulador o Sentry, con su prueba en `test/app/content-security-policy.test.ts`.
2. Si es otro servicio, se comprueba en su código qué hosts llama su SDK, como aquí con Firebase y Sentry.
3. Se escribe en este ADR la directiva y el motivo.
4. Nunca `*`, `unsafe-inline`, `unsafe-eval`, `data:` ni `blob:` sin un ADR que lo justifique.
5. `e2e/tests/content-security-policy.spec.ts` falla si queda algo bloqueado en las pantallas que recorre. Una pantalla que use un origen nuevo entra en ella.

## Límites

- **Sin informes:** una violación en la demo pública solo se ve en la consola de quien la usa. La única alarma es la e2e, antes de desplegar.
- **`frame-ancestors`, solo como cabecera:** un host que sirviera la web sin `_headers` ni nginx la dejaría mostrar en un marco.
- **reCAPTCHA Enterprise:** si el PO activa en Identity Platform la protección de reCAPTCHA para correo y contraseña, el SDK carga `https://www.google.com/recaptcha/enterprise.js`, y `script-src` lo bloquea. Activarla exige ampliar la política, con un ADR.
- **Ventanas emergentes y redirecciones:** iniciar sesión con Google u otro proveedor abriría marcos de `authDomain`, que `frame-src 'none'` bloquea. La web solo usa correo y contraseña (ADR-0011).
- **El aviso del emulador:** `connectAuthEmulator` va con `disableWarnings: true`, así que el SDK no pinta su banda (ADR-0011).
- **nginx solo añade las cabeceras a las respuestas correctas,** como `Cache-Control`: un 404 de `/assets/` sale sin ellas, y no lleva ningún script.
- **La política no lo frena todo:** un script que lograra correr en la página aún podría enviar datos a los orígenes permitidos, o llevar la página a otro sitio. Escapar lo que se pinta, como hace React, sigue siendo la primera defensa.

## Lo que comprueba el PO en T14

- **Las cabeceras de la demo publicada,** con las herramientas del navegador o `curl -I`: las tres, una sola vez cada una y con su valor, en `/`, en una ruta de la app, en `/sw.js` y en un archivo de `/assets/`.
- **La `<meta>` de la página publicada:** la API de Cloud Run, Identity Platform, el origen de Sentry si hay DSN, y nunca el emulador.
- **Iniciar sesión, verificar el correo y Ajustes con la consola abierta:** ningún mensaje de la CSP.
- **Las dos primeras las hace la CI desde T14** (15/12/2026): `pnpm check:deployment` (`tools/check-deployment.mjs`) exige las tres cabeceras, una sola vez cada una, y que `/` lleve la `<meta>` de esa compilación, sin el emulador. La tercera sigue siendo a mano, en el [paso M2-12 de la guía](../despliegue.md#m2-12-las-comprobaciones-a-mano).
- **Hechas el 16/12/2026,** en el despliegue de M2. La CI dio por buenas las dos primeras. El PO no vio ningún mensaje de la CSP al iniciar sesión ni en Ajustes, y verificó un correo sin errores, aunque en ese paso no se le pidió mirar la consola.

## Cómo se prueba

| Qué | Dónde |
| --- | --- |
| Cada directiva y su orden, el origen de la API sin ruta, Sentry con y sin DSN, el emulador solo con su host, ningún `unsafe-*`, y que el plugin actúa al compilar y no en `pnpm dev:web` | `apps/web/test/app/content-security-policy.test.ts` y `build-defines.test.ts` |
| Las tres cabeceras y la caché, en cada ruta, en Pages y en nginx | `apps/web/test/hosting/pages-headers.test.ts` |
| Zod sin `Function`, y su configuración antes que nada | `apps/web/test/app/zod-config.test.ts` |
| La `<meta>` antes de cualquier script, las cabeceras de nginx y ninguna violación en la portada con su _worker_, en c1, al iniciar sesión, en Ajustes y al volver a abrir la página | `e2e/tests/content-security-policy.spec.ts` |

## Alternativas

| Alternativa | Por qué no |
| --- | --- |
| **Toda la CSP en cabeceras generadas al compilar** | Habría que generar `_headers` y la configuración de nginx en cada compilación y comprobar que coinciden. La `<meta>` va dentro de la página que se compila y vale igual en Pages, en nginx y desde la caché del _service worker_ |
| **Empezar en modo «solo informar»** | Sin `report-to`, nadie leería los informes, y una `<meta>` no admite ese modo |
| **_Nonces_ o `unsafe-inline`** | No hacen falta: no hay scripts ni estilos en línea. Un _nonce_ necesita un servidor que lo genere en cada respuesta, y la web es estática |
| **`unsafe-eval` para Zod** | Abriría `eval` a cualquier script |
| **Dejar que Zod pruebe `eval`** | Cada carga daría una violación, y para que la e2e pasara habría que ignorar las de `eval`, que son justo las de un XSS |
| **`jitless` en `@cocotta/contracts`** | También quitaría el analizador compilado a la API, a la que la CSP no afecta |

## Consecuencias

- **Un script en línea inyectado, o uno de otro origen, no corre:** el riesgo de ADR-0011 baja, aunque no desaparece.
- **Cada origen nuevo,** como las fotos de M3, pasa por `contentSecurityPolicy`, su prueba y este ADR.
- **`pnpm dev:web` no avisa de una violación:** hay que compilar, o pasar la e2e.
- **`index.html` crece unos 0,5 kB,** y el JavaScript de entrada no cambia.
- **`zod` se sube a la vez en la web y en los contratos,** y `test/app/zod-config.test.ts` tiene que seguir pasando.

## Fuentes

- W3C, [Content Security Policy Level 3](https://www.w3.org/TR/CSP3/): las directivas, la `<meta>` y lo que no admite (`frame-ancestors`, `report-uri` y `sandbox`).
- MDN, [`Content-Security-Policy`](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Content-Security-Policy), [`X-Content-Type-Options`](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/X-Content-Type-Options) y [`Referrer-Policy`](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Referrer-Policy).
- Cloudflare, [las cabeceras de Pages](https://developers.cloudflare.com/pages/configuration/headers/): lo que dice `_headers` sustituye lo que Pages envía por su cuenta, y un valor puesto por dos reglas se une con una coma.
- nginx, [`add_header`](https://nginx.org/en/docs/http/ngx_http_headers_module.html#add_header): una `location` hereda los `add_header` de arriba solo si no tiene ninguno propio.
- El código, comprobado el 4/12/2026: `@firebase/auth` 1.13.11 (`registerAuth`, `_performApiRequest`, `requestStsToken`, `handleRecaptchaFlow` y `connectAuthEmulator`), `zod` 4.6.7 (`allowsEval`, en `v4/core/util.js`) y `@sentry/core` 11.20.0 (`api.js`).
