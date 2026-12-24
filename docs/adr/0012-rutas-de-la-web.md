# ADR-0012 · Las rutas de la web: wouter

**Estado:** aceptada el 2026-11-25, ampliada el 2026-12-03 (T10.1 y T10.6a), el 2026-12-04 (T10.6b y T10.6c), el 2026-12-06 (T10.8), el 2026-12-07 (T11.4) y el 2026-12-19 (M3, T8) · **Fecha:** 2026-11-25 · **Decide:** Product Owner · **Registro:** M2 (T2), D-ROUTER, decisión del PO del 25/11/2026; M2 (T10.1), D-ROUTES y D-HEADERLINK, del 3/12/2026; M2 (T10.6a), D-T10TEXTS, del 3/12/2026; M2 (T10.6b), D-SETTINGSMIN, del 3/12/2026 · **Completa:** [ADR-0002](0002-frontend-react-vite-pwa.md) (una SPA sin SSR) y [ADR-0004](0004-capas-y-datos.md) (la web por funcionalidad)

## Contexto

- **La web es hoy una sola página** (`apps/web/src/app/app.tsx`), sin rutas.
- **M2 necesita unas diez,** las pantallas de G2 § 15: iniciar sesión, el alta, verificar el correo, restablecer la contraseña, la página del enlace del correo, Perfil › Ajustes, cambiar el alias, los dos pasos de borrar la cuenta y la sesión caducada. Algunas solo con sesión, y Perfil se abre desde la cabecera, sin barra de pestañas (D-ROUTER).
- **El enlace de los correos de Identity Platform necesita una dirección propia** de la web (ADR-0011), así que una página con estados internos y sin direcciones no basta.
- **Pages ya sirve `index.html` en cualquier ruta de la aplicación,** con `no-cache`: la comprobación del despliegue lo mira en `/recetas` (ADR-0007).
- **El rendimiento de Lighthouse está en su umbral:** 90 de mediana en `v0.2.0`, con pasadas de 76, 97 y 90, y un JavaScript de 368,32 kB (113,85 kB con gzip) al cerrar M1. El SDK de Identity Platform ya va en un trozo aparte (ADR-0011).
- **La web usa React 19.3.1, Vite 8.3.8 y TypeScript 5.9.3.** Los datos los pide cada contenedor con el cliente generado (ADR-0004), así que las rutas no necesitan cargar datos.

## Qué se pide

1. **Que pese poco,** por Lighthouse.
2. **Rutas que se cargan cuando hacen falta.** `React.lazy` con `Suspense` vale con cualquiera de las opciones.
3. **React 19.**
4. **Tipos** para las rutas y sus parámetros.
5. **Que se aprenda rápido,** en un TFM de una persona que tiene que explicarlo en la defensa.
6. **Mantenida y con una licencia** compatible con la MIT del repositorio.

Ninguna de las opciones mueve el foco al cambiar de pantalla: lo hace nuestro código, que lo lleva al título `h1` (G2 § 15).

## Opciones

Medidas el 25/11/2026 con bundlejs (esbuild, minificado), con React fuera del cálculo y solo lo que usaría la web. Las versiones, sus licencias y sus dependencias son las del registro de npm ese día.

|  | React Router 8.5.3, modo declarativo | React Router 8.5.3, modo de datos | TanStack Router 1.170.46 | wouter 3.13.0 |
| --- | --- | --- | --- | --- |
| Lo que se midió | `BrowserRouter`, `Routes`, `Route`, `Link`, `NavLink`, `Navigate`, `useNavigate` y `useLocation` | `createBrowserRouter`, `RouterProvider`, `Outlet` y lo mismo | `createRouter`, `createRootRoute`, `createRoute`, `RouterProvider`, `Link`, `Outlet`, `useNavigate` y `lazyRouteComponent` | `Router`, `Route`, `Switch`, `Link`, `Redirect` y `useLocation` |
| Minificado | 41,8 kB | 100,5 kB | 78,8 kB | 6,2 kB |
| Con gzip | **15,0 kB** | **33,7 kB** | **28,5 kB** | **3,0 kB** |
| Frente a los 113,85 kB con gzip de la web | +13 % | +30 % | +25 % | +3 % |
| React | 19.2.7 o posterior | Igual | 18 o 19 | 16.8 o posterior |
| Tipos | Los parámetros, como texto | Igual | Inferidos de punta a punta, también en la navegación y en los parámetros de búsqueda | Los parámetros, como texto |
| Rutas bajo demanda | `React.lazy` | `lazy` en cada ruta | `lazyRouteComponent` | `React.lazy` |
| Lo que hay que aprender | La API más conocida, la misma de la versión 6 | Además, cargadores, acciones y _middleware_, activo por defecto en la 8 | Un árbol de rutas tipado, y su generador si se usan archivos | Cinco componentes y unos pocos _hooks_ |
| Mantenimiento | El equipo de Remix; una versión mayor al año desde la 8 (17/6/2026), y la 7 sigue con arreglos de seguridad | Igual | El equipo de TanStack; 949 versiones de la 1 desde el 23/12/2023 | Un equipo pequeño; la 3.13.0 es del 30/9/2026 |
| Licencia | MIT | MIT | MIT | Unlicense |

## Decisión

**wouter 3.13.0, con versión exacta,** como manda el repositorio.

- **Por el peso:** 3,0 kB con gzip, frente a 15 kB de React Router en su modo más pequeño, con el rendimiento de Lighthouse sin margen.
- **Cubre lo que M2 necesita:** `Route` y `Switch` para las pantallas, `Link` para los enlaces, `Redirect` para las rutas que piden sesión, el anidado con `nest` y los _hooks_ `useLocation`, `useParams` y `useSearch`, que servirán en M3 y M4 para la receta y la búsqueda. Las rutas bajo demanda, con `React.lazy`.
- **Se aprende en una tarde,** y lo que se aprende es lo mismo que en React Router: rutas, enlaces y redirecciones. Pasar a React Router, si algún día hace falta, es un cambio mecánico, con los mismos conceptos, no repensar la web.
- **La versión 3.13.0** es la última, publicada el 30/9/2026, con casi dos meses de uso. Admite React 16.8 o posterior. Tiene dos dependencias, `regexparam` y `use-sync-external-store`, con rangos que fija el _lockfile_.
- **La licencia Unlicense** cede la obra al dominio público y no pide conservar ningún aviso. Es compatible con la MIT del repositorio, y la compilación no necesita copiarla a `licenses/`, como sí hace con la OFL de las fuentes (ADR-0002).

## Alternativas

| Alternativa | Por qué no |
| --- | --- |
| **React Router 8, modo declarativo** | La más conocida, pero cinco veces más pesada, y lo que añade no lo usa M2. Es la salida si wouter se queda corto |
| **React Router 8, modo de datos** | Sus cargadores repetirían lo que ya hacen los contenedores (ADR-0004), y pesa once veces más |
| **TanStack Router** | Los mejores tipos, pero pesa nueve veces más, y su árbol de rutas tipado es lo que más cuesta aprender y explicar |
| **Un router propio sobre la API History** | Cero dependencias, pero habría que escribir y probar lo que wouter ya da en 3 kB |
| **Seguir con una sola página y estados internos** | El enlace del correo necesita una dirección (ADR-0011), y el botón «Atrás» del navegador no funcionaría |

## Consecuencias

- **Sin cargadores, ni restauración del desplazamiento, ni bloqueo de la navegación.** Al cambiar de pantalla, nuestro código lleva la página arriba y el foco al `h1` (G2 § 15). No hay aviso de cambios sin guardar al salir de un formulario.
- **Los enlaces de `shared/ui`** (`Link` y, cuando llegue, `TabBar`) pintan un `<a href>`. T10 decide cómo navegan sin recargar la página: lo decide T10.1, en «Cómo navega la web». `TabBar` todavía pinta `<a href>` sueltos, y navegará con wouter cuando la use la primera pantalla.
- **Los parámetros llegan como texto.** Una ruta con un identificador lo valida antes de usarlo, como cualquier dato de fuera.
- **Si algún día hacen falta los tipos de TanStack o los cargadores de React Router,** cambiar de router es un ADR nuevo.

## Ampliación del 3/12/2026: las direcciones de M2 (D-ROUTES)

**Decide:** el PO, el 3/12/2026, en la decisión D-ROUTES de `odd/tasks/m2-cuentas.md`. Las direcciones van en inglés, como el código; la interfaz sigue en español.

| Dirección | Pantalla | Llega con |
| --- | --- | --- |
| `/` | La portada, para cualquiera, con su `h1` «Cocotta» (D-HEADERLINK), que solo se oye porque la cabecera ya lo enseña. h1 a h3: los bloques «Novedades» y «Rápidas», con 4 recetas cada uno y ninguna repetida (D-HOMEBLOCKS) | T10.1; M4, T5 |
| `/explore/latest` y `/explore/quick` | «Novedades» y «Rápidas» enteras, de 20 en 20, sin sesión. Las abre «Ver más». «Volver», como en el perfil de un alias | M4, T5 |
| `/sign-in` | c1, iniciar sesión (G2 § 15) | T10.6a |
| `/verify-email` | c7, verificar el correo | T10.6b |
| `/settings` | c10 y c12, Perfil › Ajustes, con sus secciones en este orden: «Alias», «¿Cómo sueles cocinar?», «Zona horaria», «Accesibilidad» y «Cuenta», que acaba la página con «Borrar la cuenta», un enlace a c13. Desde M4 las abre la pestaña «Perfil», sin «Volver», y su título es el alias, con el enlace a su perfil público si hay alguna receta publicada (u3 y u4) | T10.6b, T12.3, T13.3 y M4, T5d |
| `/settings/alias` | c11, cambiar el alias: el aviso con el alias de ahora, el campo, «Guardar el alias» y «Cancelar», sin «Volver» en la cabecera, porque G2 dibuja «Cancelar» para volver. Con sesión y el correo verificado, como `/settings`. Al guardar, vuelve a Ajustes y Ajustes dice «Hecho:»; «Cancelar» vuelve igual, sin enviar nada. Si se abrió desde el enlace de Ajustes, vuelve con «Atrás» del navegador, así que el historial queda en la entrada de Ajustes que ya tenía; abierta de otro modo (la dirección escrita, una recarga, otro enlace), sustituye c11 por Ajustes en el historial. El alias nuevo pasa de c11 a Ajustes solo en memoria, y la marca «se abrió desde Ajustes», también: nunca en la dirección, el historial ni el almacenamiento. Se abre también en la cuenta del README, cuyo 403 se enseña al guardar (D-READMEALIASWEB) | T12.3 y T12.4 |
| `/settings/delete-account` | c13, borrar la cuenta, paso 1: los efectos con el alias de ahora, «Aviso: no se puede deshacer.», «Volver» y «Continuar», sin «Volver» en la cabecera. Con sesión y el correo verificado, como `/settings`. «Continuar» abre c14 en una entrada nueva del historial; «Volver» vuelve a Ajustes como c11, con la marca en el estado del historial (más abajo, «Borrar la cuenta en dos pantallas») | T13.3 |
| `/settings/delete-account/confirm` | c14, borrar la cuenta, paso 2: la contraseña, «Cancelar» y «Borrar la cuenta», con sus errores. Solo se abre desde «Continuar» de c13: abierta de otro modo, lleva a c13 en su lugar del historial. «Cancelar» vuelve a Ajustes sin enviar nada. Al borrar, c1 ocupa su lugar con «Info: hemos borrado tu cuenta.» (ADR-0011) | T13.3 |
| `/reset-password` | c8, restablecer la contraseña | T10.8 |
| `/auth/action` | c9, la página del enlace del correo. Construida y probada, pero en la demo de M2 ningún correo lleva a ella: los enlaces abren la página de Google, que vuelve a `/verify-email` o a `/sign-in` (D-EMAILPAGE, ADR-0011) | T10.8 y T10.9 |
| `/sign-up` | c4, crear la cuenta (D-SIGNUPROUTE). La confirma T11.2, que la añade a esta tabla | T11.2 |
| `/recipes` | rc1 a rc3, «Mis recetas» (G2 § 16). Con sesión y el correo verificado, como `/settings`. Las abre la pestaña «Recetario» | M3, T8 |
| `/recipes/:id` | rc4 a rc6, la ficha de una receta, con «Volver» a «Mis recetas» en la cabecera. Desde M4 no exige sesión ([ADR-0018](0018-recetas-publicas.md) § 7): su autor ve la suya y los demás, la pública, sin lo que solo puede hacer él y con «Volver» a la portada si no hay sesión. Hasta saber si la hay, no pinta nada, para que el autor no la vea cambiar. Una privada, una borrada y una que nunca existió dan la misma pantalla, «Receta no disponible», que sin sesión ofrece primero iniciarla y volver, porque puede ser la suya, sin obligar a nadie (L32 de `odd/tasks/m4-comunidad.md`). Al borrarla, «Mis recetas» ocupa su lugar en el historial y lo dice una vez; el título pasa en memoria, nunca en la dirección ni en el historial | M3, T8 |
| `/recipes/new` y `/recipes/:id/edit` | rc7 a rc11, el formulario, para una receta nueva o para cambiarla. «Volver» de la cabecera va a «Mis recetas» o a la ficha. Al guardar, la ficha ocupa su lugar en el historial o, si el formulario se abrió desde ella, se vuelve a la suya, así que «Atrás» nunca lleva a un formulario terminado. Esa marca va en el estado del historial y solo dice qué pantalla lo abrió | M3, T8 |
| `/recipes/new/review` y `/recipes/:id/review` | «Revisar la receta», antes de publicarla o de guardar los cambios de una pública (D-PUBLISHFLOW, [ADR-0018](0018-recetas-publicas.md)). Comparte ruta con su formulario, para que pasar de una pantalla a la otra, también con «Atrás», no pierda lo escrito. «Volver» es aquí un botón que retrocede en el historial, y sin pantalla anterior la ficha ocupa su lugar. Al terminar se quitan las dos del historial. Cargada de nuevo con algo sin guardar, vuelve al formulario | M4, T4b |
| `/@alias` | u1 y u2, el perfil público de un alias, sin sesión ([ADR-0018](0018-recetas-publicas.md) § 7): la inicial, el alias y lo que publicó, de 20 en 20. Un alias que nunca existió, uno retirado y el de quien no ha publicado nada dan la misma pantalla. «Volver», igual que en una receta que abre una tarjeta, retrocede en el historial si lo abrió la web, y si no, va a la portada | M4, T5 |
| `/search` | b1 a b8, buscar en las recetas públicas por texto, tiempo, dificultad y alérgenos, sin sesión ([ADR-0018](0018-recetas-publicas.md) § 8). Lo que se busca va en el estado del historial de su entrada y nunca en la dirección, porque los alérgenos que alguien excluye pueden decir algo de su salud: al volver de una receta o al recargar sigue ahí, y un enlace copiado abre la búsqueda vacía | M4, T6b |
| `/onboarding` | 17a, la pregunta del onboarding, con 17b como su estado con una opción elegida (D-ONBOARDINGROUTE) | T11.4 |

- **La barra de pestañas (M4, T5d)** sale con sesión y sin ella en las pantallas de sus cuatro pestañas: Explorar (`/`, `/explore/…`, `/@alias` y una receta), Buscar (`/search`), Recetario (`/recipes`) y Perfil (`/settings`). No sale donde la persona tiene algo que terminar: los formularios, cambiar el alias, borrar la cuenta, el onboarding y las pantallas de entrar. Una receta es de la pestaña a la que lleva su «Volver»: «Recetario» con sesión, y «Explorar» sin ella o si la abrió una tarjeta. Sustituye al icono «Perfil» de la cabecera y al botón «Mis recetas» de la portada.
- **Recetario y Perfil sin sesión** enseñan s1, con «Iniciar sesión», en lugar de ir a c1: quien acaba de tocar una pestaña no debe acabar en otra pantalla. Al entrar vuelve a la que tocó. Las demás pantallas con sesión siguen yendo a c1.
- **c15, la sesión caducada, no tiene dirección:** tapa el contenido de la pantalla en la que está, sin cambiar de dirección.
- **Las direcciones del onboarding (T11.4) y de Perfil › Ajustes** se fijan en su tarea. La de Perfil › Ajustes la fija D-SETTINGSMIN, con T10.6b. La del alta quedó fijada en `/sign-up` por D-SIGNUPROUTE, y T11.2 la añade a esta tabla. La del onboarding, en `/onboarding` por D-ONBOARDINGROUTE, y T11.4 la añade.
- **Ninguna dirección lleva datos de una persona.** Sentry recibe los cambios de página sin la consulta ni el fragmento (ADR-0006), así que el código que trae el enlace de un correo a `/auth/action` no sale de la web.

## Ampliación del 3/12/2026: cómo navega la web (T10.1)

**Decide:** Claude, en T10.1, con lo que este ADR dejaba a T10; D-HEADERLINK es del PO, del 3/12/2026.

- **Los enlaces navegan sin recargar la página.** `Link` de `shared/ui` navega con el `Link` de wouter cuando su destino es una ruta de la app: una sola `/` al principio, sin una segunda `/` ni una `\` detrás, porque el navegador lee `//sitio` y `/\sitio` como otro sitio. Sigue siendo un `<a href>` de verdad: abrir en otra pestaña, copiar el enlace y la navegación sin JavaScript funcionan igual. Un clic con Ctrl, Cmd, Mayús o Alt, o con un botón que no es el principal, lo resuelve el navegador, igual que un ancla de la página, otro sitio o un enlace con `external`. Un archivo que sirve el servidor, como `/licenses/…`, no es una pantalla de la app, así que su enlace lleva `external`. Las props de `Link` no cambian.
- **Un enlace a la página abierta sustituye su entrada del historial** en vez de añadir otra, como hace el navegador, para que «Atrás» no se quede en la misma página. Lo hace el `Router` de la app para todos los enlaces, con la opción `aroundNav` de wouter.
- **«Cocotta», en la cabecera, es el `Link` de wouter** (D-HEADERLINK), con el aspecto del título que tenía la página, a su tamaño fijo, 44 px de alto y el anillo de foco de G1 § 3.5. No es el `Link` de `shared/ui`, que lleva el aspecto de los enlaces de G2.
- **El foco y el desplazamiento.** El título de cada pantalla es `ScreenTitle` (`shared/ui/screen/screen-focus.tsx`, en `app/` hasta T10.2), su único `h1`, con el tamaño fluido del rol `h1` y `tabIndex={-1}`: el código le puede dar el foco, y el tabulador lo salta. `ScreenFocus` cuenta los cambios de dirección. Cuando un título aparece tras un cambio, lleva la página arriba y el foco a sí mismo, antes de que se pinte la pantalla. La primera carga no mueve ni el foco ni el desplazamiento, aunque una redirección la lleve a otra dirección, tampoco con el doble efecto de `StrictMode`. Como cada título se encarga de sí mismo cuando aparece, sirve igual para una pantalla que se carga aparte. Con el teclado, el título enseña el anillo de foco de G1 § 3.5. Un `ScreenTitle` fuera de `ScreenFocus` lanza `SCREEN_FOCUS_MISSING`.
- **Una dirección desconocida lleva a la portada,** en el lugar de esa dirección en el historial (`Redirect` con `replace`), sin ningún texto. No hay texto del catálogo para una página que no existe, y G2 no tiene lámina para ella. Una pantalla propia necesitaría las dos cosas.
- **Las regiones de la página:** la cabecera (`banner`) queda fuera del contenido principal (`main`), y «Accesibilidad» sigue arriba a la derecha (D-ACCENTRY).
- **Las pantallas cargadas aparte:** la portada va en el JavaScript de entrada, porque es el primer pintado. Las siguientes se cargarán con `React.lazy` a medida que lleguen, desde T10.6; T10.1 no prepara nada para ellas.
- **El _service worker_** ya responde a cualquier dirección menos `/licenses/` con la estructura de la aplicación (`navigateFallback` y `navigateFallbackDenylist` de `vite.config.ts`), así que un enlace profundo abre la app también sin red. `e2e/tests/service-worker.spec.ts` lo comprueba, y `vite.config.ts` no cambia.
- **El peso:** T10.1 lleva el JavaScript de entrada de 119,94 kB a 122,51 kB con gzip, 2,57 kB más con wouter incluido, frente a los 3,0 kB que midió bundlejs solo para wouter.

## Ampliación del 3/12/2026: c1, las pantallas cargadas aparte y las rutas con sesión (T10.6a)

**Decide:** Claude, en T10.6a, con lo que este ADR y ADR-0011 dejaban a T10.6. El orquestador fija el reparto: la guarda, la vuelta tras iniciar sesión y el margen.

- **Las pantallas cargadas aparte.** Toda pantalla que no es la portada se carga con `React.lazy`, dentro de un único `Suspense` de `app.tsx` con `fallback={null}`: mientras llega su trozo, `main` queda vacío, y su título se lleva el foco al aparecer, como cualquier otro (ScreenTitle). Cada pantalla es una exportación con nombre, así que `app.tsx` la convierte en la exportación por defecto que lee `lazy`. c1 es la primera: su trozo pesa 6,54 kB (2,63 kB con gzip), con 6,65 kB de CSS (1,40 kB con gzip), el del campo de texto, la plantilla y el botón, que la portada no usaba. Si el trozo no llega, React lanza el fallo de la importación; con el _service worker_ instalado no pasa, porque precarga todos los `.js`.
- **La guarda de las rutas** (`app/route-guard.tsx`) decide con la sesión de la página, nunca con la API, que guarda sus propios _endpoints_. Cada redirección ocupa el lugar de la dirección en el historial (`replace`), para que «Atrás» no vuelva a una página que mandaría a otro sitio.
  - **`RequireSession`**, para una pantalla con sesión: mientras la sesión es `unknown` no pinta nada ni se mueve, porque la persona puede tener sesión y c1 no debe aparecer un instante; sin sesión, lleva a c1 con la vuelta; con el correo sin verificar, lleva a c7 (`/verify-email`), salvo en c7 (D-PASSWORD); con el correo verificado, pinta la pantalla. Desde T10.6b protege `/verify-email` y `/settings` (ampliación del 4/12/2026).
  - **`GuestRoute`**, para c1: mientras la sesión es `unknown` no pinta nada; quien llega con sesión va a la portada; sin sesión, pinta la pantalla. La pantalla **retiene la ruta** mientras inicia sesión: la sesión se abre antes de que c1 pregunte a la API por la cuenta (`GET /me`), y es c1 quien decide adónde va la persona o la vuelve a sacar. `GuestRoute` le da a su pantalla cómo hacerlo, como argumento de una función hija, así que `features/` no importa nada de `app/`.
- **La vuelta tras iniciar sesión** va en el parámetro `next` de la dirección de c1, codificado: `/sign-in?next=%2Fsettings`. `RequireSession` lo escribe con la ruta y su consulta, y c1 va ahí al entrar, salvo con el correo sin verificar, que va a c7. Es lo que necesita «Iniciar sesión otra vez» de c15 (T10.6b). Cualquiera puede escribir ese parámetro en un enlace, así que c1 solo acepta **una ruta de esta app** (`features/sign-in/return-path.ts`): una `/` al principio, sin una segunda `/` ni una `\` detrás, como el `Link` de `shared/ui`, y sin caracteres de control (`\p{Cc}`), porque el analizador de URL quita los tabuladores y los saltos de línea antes de leerla, y `/`, un tabulador y `/evil.example` serían `//evil.example`. Lo demás, como `https://…`, `//…`, `/\…` o una ruta relativa, lleva a la portada. Así c1 nunca es una redirección abierta.
- **Los enlaces de c1:** «¿Olvidaste tu contraseña?» va a `/reset-password` (c8, T10.8) y «¿Tienes una invitación? Crea tu cuenta», a `/sign-up`, la dirección de c4 (D-SIGNUPROUTE, T11.2).
- **El título de la pestaña** (WCAG 2.4.2, D-T10TEXTS): `ScreenTitle` pone en `document.title` «{pantalla} · Cocotta» (`app.titulo_pestana`) con el texto de su propio `h1`, leído de la página, porque el título puede ser un componente del catálogo. Lo hace tras cada pintado, así que sigue al texto si cambia. La portada lleva `home` y se queda con «Cocotta» (`app.name`). Como todas las pantallas usan `ScreenTitle`, todas lo tienen.
- **Un solo margen a los lados** (G2 § 15, «Medidas de la página»): la página ya no pone `space.gutter` a los lados. Lo pone la cabecera, y cada pantalla: una de formulario, con `FormPage`, y cada una de las demás, como la portada, en sus estilos. En un teléfono, la columna de un formulario queda a un `gutter` del borde, y no a dos, y en una pantalla ancha sigue centrada en `form.max-width`. La portada y la cabecera quedan como estaban. El ancho máximo de la página, 40 rem, sigue escrito a mano: G1 no tiene un token para él.

## Ampliación del 4/12/2026: c7, Ajustes, c15 y cerrar sesión (T10.6b)

**Decide:** Claude, en T10.6b, con el reparto del orquestador; D-SETTINGSMIN y D-AUTHEXTRA son del PO.

- **c7, `/verify-email`,** va dentro de `RequireSession`, que deja pasar a la cuenta diga lo que diga su correo. Una cuenta ya verificada no tiene nada que hacer allí y sale, en el lugar de c7: desde la revisión del tramo 13, pregunta antes a la API (`GET /me`) y va a 17a si la pregunta del onboarding no tiene respuesta, y a la portada si la tiene o si la API no responde (ADR-0011). Al pulsar «Ya lo verifiqué», c7 **retiene la ruta** hasta que responde la API: el SDK puede decir que el correo está verificado antes que ella, y solo las dos juntas mandan a la persona a la portada (D-PASSWORD). Desde T11.4, a 17a si la pregunta del onboarding no tiene respuesta.
- **Ajustes (c10), `/settings`,** va dentro de `RequireSession`: solo con el correo verificado; sin él, a c7; sin sesión, a c1 con la vuelta. Desde T12.3 lee `GET /me` al abrirse: mientras llega, o si falla, solo enseña el título y «Cuenta», con el error de la API (`comun.sin_conexion` o `comun.error_servidor`) en el lugar de las demás secciones, para que «Cerrar sesión» esté siempre. Su botón «Abrir los ajustes de accesibilidad» no tiene hoja propia: pide a `AccessibilitySettingsContainer`, el de la cabecera, que abra la suya, y el foco vuelve al botón que la pidió.
- **«Perfil» y «Volver» son enlaces, no botones.** Los dos llevan a otra pantalla, así que son `IconLink`, la variante de enlace del botón de icono de la cabecera (punto abierto de G2 § 15), con sus mismas reglas. «Perfil» abre Ajustes desde el hueco de la sesión (c16). «Volver» aparece a la izquierda de «Cocotta» solo en Ajustes y lleva a la portada, la pantalla de encima mientras Perfil no tiene más (M4). **Elección técnica de Claude:** volver atrás en el historial no sirve, porque tras las redirecciones, que ocupan el lugar de su dirección, la entrada anterior puede ser otro sitio, y la web no tiene forma fiable de saberlo. La cabecera ya no reparte el espacio entre sus hijos: el grupo de la derecha se sujeta con su margen, así que nada se mueve cuando aparece «Volver». **Desde M4 (T5d), ninguno de los dos está:** Ajustes se abre con la pestaña «Perfil», y con sesión el hueco se queda vacío.
- **c15 no tiene dirección** (D-ROUTES). `ExpiredSessionGate` (`app/route-guard.tsx`) rodea las pantallas en `app.tsx` y, mientras la API rechaza la sesión de quien sigue dentro (`expired`), pinta c15 en su lugar, en cualquier dirección; la cabecera se queda. **Nunca en c1:** allí la sesión solo se rechaza mientras c1 retiene la ruta para iniciar sesión, como con el 401 `ACCOUNT_NOT_FOUND` de `GET /me`, y c1 la cierra enseguida.
- **El foco de c15:** su título no llega con un cambio de dirección, así que `ScreenFocus` no lo vería. `ScreenInPlace` (`shared/ui/screen/`) marca una pantalla que ocupa el lugar del contenido: su título se lleva el foco y la página sube en cuanto aparece, también en la primera carga, porque nada de lo que hizo la persona la trajo.
- **«Iniciar sesión otra vez»** cierra sesión primero y después abre c1 con la vuelta a la ruta y la consulta que había debajo de c15, en el lugar de esa entrada del historial. Cerrar antes evita que `GuestRoute` mande a la portada a quien sigue con sesión.
- **Cerrar sesión** (D-AUTHEXTRA), desde c7 y desde Ajustes, con `useSignOut` (`features/session/`): cierra sesión y después abre `/sign-in` en el lugar de la entrada, con `SIGNED_OUT_STATE` en el **estado del historial**, nunca en la dirección. c1 lo lee con `useHistoryState` de wouter y, tras su primer pintado, dice «Info: has cerrado la sesión en este dispositivo.» (`sesion.cerrada`) en el sitio de los mensajes de su formulario, para que el lector de pantalla lo anuncie. Si la guarda de la pantalla manda antes a `/sign-in?next=…`, la navegación de `useSignOut` la sustituye. Recargar c1 lo vuelve a decir, porque el estado sigue en la entrada.
- **Una pantalla que espera** (iniciar sesión, comprobar el correo o reenviarlo) no navega ni cambia su estado si la persona ya se fue: `useOnScreen` (`shared/ui/screen/`) lo dice tras la espera. Cerrar sesión sí sigue hasta c1, aunque su pantalla ya no esté, porque la guarda la quita en cuanto la página queda sin sesión.
- **Las pantallas cargadas aparte:** c7, Ajustes y c15, cada una en su trozo, con `React.lazy`, como c1.

## Ampliación del 4/12/2026: la puerta del correo sin verificar (T10.6c)

**Decide:** Claude, en T10.6c, con el reparto del orquestador; D-PASSWORD es del PO.

Una cuenta con el correo sin verificar solo ve c7 (D-PASSWORD), y desde T10.6c eso se decide una sola vez para todas las rutas, no en cada pantalla: `UnverifiedEmailGate` (`app/route-guard.tsx`) rodea las pantallas en `app.tsx`, dentro de `ExpiredSessionGate`, así que c15 sigue ganando. Desde cualquier dirección que no sea `/verify-email`, también la portada y una dirección desconocida, manda la cuenta a c7, en el lugar de esa entrada del historial, y lo decide al pintar, así que la pantalla que sustituye nunca llega a montarse. `RequireSession` ya no mira el correo: solo pide una sesión. c1 conserva su regla: retiene la ruta mientras inicia sesión y lleva ella misma a la persona a c7, y quien llega a `/sign-in` con sesión va a la portada, como antes, y de allí a c7, sin que ninguna de las dos se pinte. Mientras la sesión es `unknown`, la portada se pinta como hasta ahora, porque es pública y no espera al SDK (ADR-0011): una cuenta sin verificar que abre `/` la ve hasta que el SDK responde, y entonces pasa a c7.

**c7 hace una cosa cada vez.** Mientras «Ya lo verifiqué» comprueba, dice «Info: comprobando tu correo…», y mientras «Reenviar el correo» envía, «Info: enviando el correo…», como c1 con `sesion.iniciar.enviando` (D-C7TEXTS). Una segunda pulsación de cualquiera de los dos mientras corre la primera no hace nada, aunque llegue antes de que React pinte los botones inactivos. «Cerrar sesión» es lo último que pidió la persona: una comprobación o un envío que seguía en marcha termina sin mensaje y sin llevar a nadie a ninguna parte, así que el error de cerrar sesión se queda; y si cerrar sesión funcionó, la sesión ya no vuelve a abrirse con la persona que leyó la comprobación (`IDENTITY_SESSION_ENDED`). Tras una comprobación sin éxito, c7 solo sigue reteniendo la ruta si el SDK dice que el correo está verificado y la API no lo confirmó; si no, una verificación que llega por otro camino, como otra pestaña, lleva a la portada.

## Ampliación del 6/12/2026: c8, c9 y el correo de c1 (T10.8)

**Decide:** Claude, en T10.8, con el reparto del orquestador; D-ROUTES, D-AUTHEXTRA y D-PASSWORD son del PO.

- **c8, `/reset-password`,** va dentro de `GuestRoute`, como c1: es para quien no tiene sesión. En el recorrido de G2 § 15 solo se llega desde «¿Olvidaste tu contraseña?» de c1, así que quien llega con sesión va a la portada, y de allí a c7 si su correo no está verificado. Se carga aparte.
- **El correo escrito en c1 viaja a c8 en el estado del historial** (WCAG 3.3.7), nunca en la dirección, como `SIGNED_OUT_STATE`: `typedEmailState` y `typedEmailFrom` (`features/sign-in/return-path.ts`). El `Link` de `shared/ui` no lleva estado, así que el formulario de c1 recoge, en la fase de captura, el clic normal en ese enlace antes que el router, lee el campo en ese momento y abre c8 con el correo; un clic con una tecla modificadora o con otro botón sigue siendo del navegador, y abre c8 vacía en otra pestaña. Sin nada escrito, no viaja nada. c8 lo lee una sola vez, como el texto con el que empieza su campo, y enseguida sustituye su entrada del historial por otra sin estado, para que ir atrás y adelante en el dispositivo no lo vuelva a traer.
- **c9, `/auth/action`,** no tiene guarda: llega desde el correo con sesión o sin ella, con el correo verificado o no, y no la necesita, porque solo habla con Identity Platform. Es la **excepción de las dos puertas:** `UnverifiedEmailGate` deja en ella a una cuenta sin verificar, que si no iría a c7 antes de usar el enlace, y `ExpiredSessionGate` nunca la tapa con c15, porque el enlace funciona diga lo que diga la API de la sesión abierta.
- **La dirección de c9 pierde el código del enlace al llegar.** `EmailLinkRoute` (`features/email-action/`), que va en el JavaScript de entrada, lee `mode` y `oobCode` de la consulta una sola vez, los guarda en memoria y, antes del primer pintado, sustituye la entrada del historial por `/auth/action` sola; solo entonces pinta la pantalla, que se carga aparte, así que su trozo y lo que pida después ya no llevan el código en el `Referer`. El resto de los parámetros, como `continueUrl`, no se lee: seguirlo haría de c9 una redirección abierta. ADR-0011 explica qué hace c9 con el código.
- **Cada estado de c9 ocupa el lugar del anterior** sin cambiar de dirección, dentro de `ScreenInPlace`: su título se lleva el foco al aparecer, también en la primera carga. Mientras comprueba el código y hasta su respuesta, la misma vista conserva su título y sus regiones vivas, que anuncian la respuesta.

## Ampliación del 6/12/2026: c4, el alta (T11.2)

**Decide:** Claude, en T11.2, con el reparto del orquestador; D-SIGNUPROUTE, D-ROUTES y D-PASSWORD son del PO.

- **c4, `/sign-up`,** va dentro de `GuestRoute`, como c1 y c8, porque es para quien no tiene sesión, y se carga aparte. Se llega desde «¿Tienes una invitación? Crea tu cuenta» de c1, y su «¿Ya tienes cuenta? Inicia sesión» vuelve a c1. Quien llega con sesión va a la portada, y de allí a c7 si su correo no está verificado. La dirección vive en `features/sign-in/return-path.ts` con las demás (`SIGN_UP_PATH`).
- **c4 retiene la ruta mientras crea la cuenta,** como c1 mientras inicia sesión: el alta abre la sesión con lo escrito y pide después el primer correo de verificación, y es la pantalla la que lleva a la persona a c7, en su lugar del historial. T11.3 le da ese uso a `holdRoute`. **Corregido en T11.3:** esta nota decía que c4 pedía después la cuenta a la API (`GET /me`); no la pide, porque G2 § 15 va de c4 al inicio de sesión, al correo y a c7, y la cuenta recién creada siempre está sin verificar (ADR-0011, «Cómo da de alta la web»).
- **De c4 a c1 con el correo** (D-SIGNUPAFTER201, T11.3): si la cuenta se creó y no pudo iniciar sesión, c4 abre c1 en su lugar del historial, con el correo escrito en el estado del historial (`typedEmailState`, el mismo que lleva de c1 a c8), nunca en la dirección. c1 lo lee una sola vez como el texto con el que empieza su campo y enseguida sustituye su entrada por otra sin estado, conservando su consulta, como c8. c4 también sale del historial al ir a c7: su código ya está gastado, y «Atrás» solo llevaría a un formulario que responde que se usó.
- **La excepción de `UnverifiedEmailGate`:** `/sign-up` es una de las direcciones que una cuenta sin verificar puede ver. Sin ella, la sesión que abre el alta, todavía sin verificar, mandaría a c7 en medio del formulario, antes de que la pantalla termine de pedir el primer correo. Quien llega a c4 ya con sesión sigue yendo a la portada y de allí a c7, como en c1: la excepción no cambia esa regla, y quien se queda en c4 es el que la retiene.

## Ampliación del 7/12/2026: 17a, el onboarding (T11.4)

**Decide:** Claude, en T11.4, con el reparto del orquestador; D-ONBOARDING, D-ONBOARDINGROUTE y D-ONBOARDINGNEXT son del PO.

- **17a, `/onboarding`,** va dentro de `RequireSession` y se carga aparte. Sin sesión, a c1 con la vuelta; con el correo sin verificar, `UnverifiedEmailGate` la lleva a c7, como a cualquier otra dirección. Es una sola pantalla: 17b es su estado con una opción elegida y s2, la misma pantalla a 320 pt y al 200 % (D-ONBOARDINGROUTE). La dirección vive en `features/sign-in/return-path.ts` con las demás (`ONBOARDING_PATH`).
- **Por dónde se llega,** siempre en el lugar de la pantalla anterior en el historial, y solo si `onboardingAnswer` es `null`: desde c7, tras «Ya lo verifiqué»; desde «Continuar» de c9, con sesión; y desde c1, tras iniciar sesión. Con respuesta, las tres siguen llevando adonde llevaban. ADR-0011 explica de dónde sale la respuesta en cada una.
- **En c1, 17a va antes que la vuelta,** que 17a no conserva: «Continuar» lleva a la portada (D-ONBOARDINGNEXT). Es lo que dicen G2 § 15, «El recorrido», y la tarea; solo ocurre a una cuenta sin respuesta, que llegue a c1 con `next`, como desde c15.
- **c7 al abrirse** con el correo ya verificado, o cuando la sesión pasa a verificada desde otra pestaña, pregunta a la API como «Continuar» de c9 (`continuePath`): a 17a sin respuesta, y a la portada con ella o si la API no responde. **Corregido el 7/12/2026,** por el hallazgo 3 del `code-review` del tramo 13: antes iba a la portada sin preguntar, y la pregunta se saltaba hasta el siguiente inicio de sesión.
- **«Continuar» de 17a** guarda la respuesta y lleva a la portada, en el lugar de 17a, hasta que M5 traiga 17c (D-ONBOARDINGNEXT). La pregunta no se salta (G2 § 4): sin respuesta, «Continuar» está inactivo y enfocable, y al pulsarlo dice `onboarding.error` en el pie, sin avanzar. Salir por la cabecera no guarda nada, y la pregunta vuelve en el siguiente inicio de sesión (D-ONBOARDING). Lo que hace tras guardar no navega si la persona ya se fue (`useOnScreen`).
- **No usa `FormPage`.** Su título, la pregunta, nombra el grupo de opciones (G2 § 4, `aria-labelledby`), y el título de la plantilla no tiene un `id`; y G2 § 4 dibuja para 17a un pie fijo, que la plantilla no tiene. Su columna toma las medidas de una página de formulario, así que tampoco añade margen a los lados. El pie, con el error encima de «Continuar», es `position: sticky` al final de la página, con el fondo de la página, para que se vea sin desplazar a 320 pt y al 200 % (s2, E03-3). El borde que el tablero dibuja encima del pie de s2 no está: CSS no sabe si el contenido pasa por debajo.

## Ampliación del 9/12/2026: borrar la cuenta en dos pantallas (T13.3)

**Decide:** Claude, en T13.3, con D-DELETE y D-DELETESCREENS. Las direcciones están en la tabla de D-ROUTES.

- **Dos pantallas bajo Ajustes,** `/settings/delete-account` (c13) y `/settings/delete-account/confirm` (c14), dentro de `RequireSession`, cargadas aparte y sin «Volver» en la cabecera. Las dos se abren también en la cuenta del README: la API se niega al borrar (D-DELETE).
- **La marca va en el estado del historial, no en memoria como la de c11.** c11 es una sola pantalla; aquí hay dos, y «Atrás» del navegador desde c14 vuelve a c13, que tiene que saber todavía dónde está Ajustes. La marca de memoria de c11 se borra al abrirse c11, así que no lo sabría. El estado de cada entrada sobrevive a «Atrás», «Adelante» y a una recarga, y solo dice qué pantalla abrió cuál: nada de una persona (`features/delete-account/delete-account-route.ts`).
  - «Borrar la cuenta» de Ajustes es un `Link` de `shared/ui`, que no lleva estado: Ajustes recoge el clic normal antes que el _router_ y abre c13 con `DELETION_FROM_SETTINGS_STATE`. Un clic con una tecla de modificación o con otro botón sigue siendo del navegador.
  - «Continuar» de c13 abre c14 en una entrada nueva, con la marca de si c13 se abrió desde Ajustes.
  - «Volver» de c13: si su entrada dice que la abrió Ajustes, «Atrás» del navegador; si no, sustituye c13 por Ajustes en el historial.
  - «Cancelar» de c14: si c13 se abrió desde Ajustes, dos entradas atrás (`history.go(-2)`), hasta la de Ajustes; si no, sustituye c14 por Ajustes. Desde el enlace de Ajustes nunca quedan dos entradas de Ajustes seguidas.
  - **Un límite conocido, con la dirección escrita a mano:** c14 y c13 ocupan entonces una sola entrada, la de esa dirección, y «Volver» o «Cancelar» la sustituyen por Ajustes. Si la entrada anterior ya era Ajustes, quedan dos seguidas, y «Atrás» tarda dos pulsaciones en salir de Ajustes. Una página no puede saber qué entrada tiene detrás, así que no se corrige; c11 tiene el mismo límite. Lo encontró la revisión nativa de T13.3, porque este texto prometía «en ningún caso».
- **c14 solo se abre desde c13,** para que nadie llegue a la contraseña sin haber visto los efectos (AUTH-3): sin la marca de c13 en su entrada, como con la dirección escrita, lleva a c13 en su lugar del historial (`Redirect` con `replace`).
- **Al borrar,** la sesión se cierra y c1 ocupa el lugar de c14 con «Info: hemos borrado tu cuenta.» (ADR-0011, «Cómo lo hace la web»). «Atrás» llega entonces a c13 sin sesión, y `RequireSession` lleva a c1: ninguna pantalla de la cuenta borrada se vuelve a abrir.

## Fuentes

- El registro de npm (`npm view`), el 25/11/2026: las versiones, las fechas, las licencias, las dependencias y lo que pide cada una de React, de `react-router`, `@tanstack/react-router` y `wouter`.
- Los pesos: [bundlejs](https://bundlejs.com/), con las importaciones de la tabla y `react` y `react-dom` fuera del cálculo, el 25/11/2026.
- React Router: [el anuncio de la versión 8](https://remix.run/blog/react-router-v8) (17/6/2026: React 19.2.7 o posterior, solo ESM, una versión mayor al año, arreglos de seguridad para la 7) y [su registro de cambios](https://reactrouter.com/changelog).
- TanStack Router: [su resumen](https://tanstack.com/router/latest/docs/framework/react/overview) (tipos inferidos, rutas por código o por archivos).
- wouter: [su README](https://github.com/molefrog/wouter) (componentes, _hooks_, `nest`, licencia Unlicense).
- Para T10.6b, el código de wouter 3.13.0, leído el 4/12/2026: `src/use-browser-location.js` (`navigate` guarda `state` con `pushState` o `replaceState`, y `useHistoryState` lee `history.state` y lo sigue) y `src/memory-location.js` (la dirección en memoria guarda `state`, que las pruebas leen).
- Para T10.1, el código de wouter 3.13.0, leído en `node_modules` el 3/12/2026: `src/index.js` (`Link` deja al navegador los clics con una tecla de modificación o con otro botón, y `Redirect` navega con sus opciones, también `replace`), `src/use-browser-location.js` (la navegación con `pushState` y `replaceState`) y `src/memory-location.js` (la dirección en memoria de las pruebas).
