# ADR-0012 · Las rutas de la web: wouter

**Estado:** aceptada el 2026-11-25 · **Fecha:** 2026-11-25 · **Decide:** Product Owner · **Registro:** M2 (T2), D-ROUTER, decisión del PO del 25/11/2026 · **Completa:** [ADR-0002](0002-frontend-react-vite-pwa.md) (una SPA sin SSR) y [ADR-0004](0004-capas-y-datos.md) (la web por funcionalidad)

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
- **Los enlaces de `shared/ui`** (`Link` y, cuando llegue, `TabBar`) pintan un `<a href>`. T10 decide cómo navegan sin recargar la página.
- **Los parámetros llegan como texto.** Una ruta con un identificador lo valida antes de usarlo, como cualquier dato de fuera.
- **Si algún día hacen falta los tipos de TanStack o los cargadores de React Router,** cambiar de router es un ADR nuevo.

## Fuentes

- El registro de npm (`npm view`), el 25/11/2026: las versiones, las fechas, las licencias, las dependencias y lo que pide cada una de React, de `react-router`, `@tanstack/react-router` y `wouter`.
- Los pesos: [bundlejs](https://bundlejs.com/), con las importaciones de la tabla y `react` y `react-dom` fuera del cálculo, el 25/11/2026.
- React Router: [el anuncio de la versión 8](https://remix.run/blog/react-router-v8) (17/6/2026: React 19.2.7 o posterior, solo ESM, una versión mayor al año, arreglos de seguridad para la 7) y [su registro de cambios](https://reactrouter.com/changelog).
- TanStack Router: [su resumen](https://tanstack.com/router/latest/docs/framework/react/overview) (tipos inferidos, rutas por código o por archivos).
- wouter: [su README](https://github.com/molefrog/wouter) (componentes, _hooks_, `nest`, licencia Unlicense).
