# ADR-0003 · Login con Google Identity Platform detrás de un puerto

**Estado:** aceptada · **Fecha:** 2026-11-01 · **Decide:** Product Owner · **Registro:** TFM-3 · **Fuente:** Plan del TFM § 3 («Autenticación: tres opciones») y § 6, decisión 3

> **Nota de traslado.** Este ADR se trasladó al repositorio el 4/11/2026 sin cambiar su decisión. Después, las cuentas de P-02 pasaron al final de M0, antes del despliegue (TFM-10).

## Contexto

- El TFM necesita cuentas (AUTH-1 a AUTH-3) con **registro cerrado**: solo cuentas de demo o con invitación (TFM-5). El máster pide un usuario y una contraseña de prueba en el README.
- El stack ratificado del producto usa **Google Identity Platform**, gestionado: los datos de identidad no son del art. 9 del RGPD y la transferencia se ampara en el Marco de Privacidad de Datos UE-EE. UU. (roadmap, «Decisiones de arquitectura ratificadas»).
- El backend es propio y hexagonal (ADR-0001): la identidad entra por el puerto `IdentityProvider`.

## Decisión

- **Opción (A): Google Identity Platform**, con el alta a través del backend (Firebase Admin SDK), como en el stack original.
- El inicio de sesión va con el SDK web y **el backend verifica el token**.
- Todo detrás del puerto `IdentityProvider`, para que el dominio y los casos de uso no dependan del proveedor.
- En local y en la CI, el **emulador de Firebase Auth**.

## Alternativas

|  | (A) Identity Platform (elegida) | (B) Autenticación propia | (C) Biblioteca de código abierto (por ejemplo, Better Auth) |
| --- | --- | --- | --- |
| Migrable | Total: es la del destino | En el código sí, pero el producto tendría que mantenerla o migrar a los usuarios | Alta, pero pasar a Identity Platform obliga a importar los usuarios |
| Esfuerzo | Bajo-medio | Medio: _hash_ de contraseñas, sesiones y límites de intentos | Bajo-medio |
| Coste | Gratis por debajo de un umbral que la demo no alcanza (a verificar); pide un proyecto de GCP con facturación | 0 € | 0 € |
| Riesgo | Dependencia de Google, aislada tras el puerto | La seguridad es responsabilidad propia | Se depende de la biblioteca y de su mantenimiento |

## Consecuencias

- No hay que reescribir la autenticación al pasar al producto.
- Hace falta un proyecto de GCP con cuenta de facturación y alertas de presupuesto antes de M0 (pendiente P-02).
- La dependencia de Google ya es un riesgo conocido y aceptado en el roadmap («Concentración de proveedor»), con su plan de salida de Identity Platform documentado y no ejecutado.
- Las pruebas de integración y e2e corren contra el emulador, sin tocar el servicio real.
