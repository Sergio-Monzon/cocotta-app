# Semillas de demo

Datos de ejemplo de la demo. Nunca van en una migración, porque las migraciones pasan al producto ([ADR-0004](../../../../docs/adr/0004-capas-y-datos.md)). Todavía no hay archivos `.sql`.

## Las cuentas de demo

`accounts.json` tiene la cuenta del README y las dos privadas del PO, con su `uid` fijo, su alias, su correo de `example.com` y su contraseña ([ADR-0011](../../../../docs/adr/0011-identidad-y-sesiones.md#las-cuentas-de-demo-t9)):

- **`readme.password`** es la contraseña que publica el README. Es pública a propósito.
- **`emulatorPassword`** es una contraseña de usar y tirar, que solo vale en el emulador. Fuera de él, el script sortea una y la enseña una sola vez.

No las aplica el ejecutor de las semillas, que solo lee los `.sql`, sino `npm run demo:accounts`, porque cada cuenta necesita también su usuario en Identity Platform. Compose lo ejecuta después de las semillas, en cada `up`. Se puede repetir: añade lo que falta, restaura la cuenta del README y deja las privadas como están. Una cuenta borrada no vuelve, porque su alias queda retirado: el script la salta y lo dice.

## Los archivos `.sql`

Compose aplica esta carpeta en cada `up`, y `pnpm db:seed` hace lo mismo a mano. El ejecutor toma los archivos `.sql`, los ordena por nombre y los aplica dentro de una sola transacción: si uno falla, no queda nada aplicado y el proceso termina con error.

Cada archivo debe cumplir estas reglas:

- **Se puede repetir.** El ejecutor no guarda qué aplicó, así que cada archivo se ejecuta en cada `up` y debe dejar el mismo resultado: `INSERT ... ON CONFLICT DO NOTHING`, por ejemplo. Una prueba de integración aplica esta carpeta dos veces y falla si cambia el número de filas.
- **Nombre con prefijo de ceros:** `01-cuentas.sql`, `02-recetas.sql`. El orden es por código de carácter, así que `10` va antes que `9`.
- **Sin `BEGIN`, `COMMIT` ni `ROLLBACK`.** Un `COMMIT` dentro de un archivo cerraría la transacción del ejecutor, y lo anterior se quedaría aunque fallara un archivo posterior. **El ejecutor lo impide** desde M2 (T1): lee todos los archivos antes de conectar y, si uno empieza una sentencia con `BEGIN`, `START TRANSACTION`, `COMMIT`, `END`, `ROLLBACK`, `ABORT` o `PREPARE TRANSACTION`, no aplica nada y nombra el archivo. No cuentan las palabras de los comentarios, de los textos entre comillas ni del cuerpo de una función entre `$$`, como el `BEGIN` y el `END` de PL/pgSQL.
