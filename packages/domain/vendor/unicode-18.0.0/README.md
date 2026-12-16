# Datos de Unicode 18.0.0

Dos archivos de Unicode, copiados sin tocar, de los que sale la clave del alias ([ADR-0013](../../../../docs/adr/0013-alias-uts39.md) § 4). El dominio no los lee, porque no puede leer archivos: `scripts/generate-confusables.mjs` escribe con ellos `src/alias/confusables.generated.ts`.

| Archivo | Origen | Tamaño | SHA-256 |
| --- | --- | --- | --- |
| `confusables.txt` | <https://www.unicode.org/Public/18.0.0/security/confusables.txt> | 763.128 bytes | `6ed3ee967c9dfdf6677d563c9985182fbc50a2efb7d6059cd57b2e2ce18f5b92` |
| `LICENSE.txt` | <https://www.unicode.org/license.txt> | 1.995 bytes | `e7a93b009565cfce55919a381437ac4db883e9da2126fa28b91d12732bc53d96` |

- **La descarga:** el 26/11/2026, con el permiso del PO (M2, T4).
- **La versión:** `confusables.txt` es el de UTS #39 18.0.0. Su cabecera dice «Version: 18.0.0» y «Date: 2026-08-06, 01:05:35 GMT», y trae 6.712 entradas.
- **La licencia:** la Unicode License v3, en `LICENSE.txt`. Su aviso de copyright y de permiso acompaña a cada copia: está al lado del archivo y en la cabecera del módulo generado, que es una copia modificada (ADR-0013 § 5).
- **Sin tocar:** Prettier no los formatea (`.prettierignore`), el editor no les quita los espacios del final (`../.editorconfig`), y una prueba del dominio compara el SHA-256 de cada uno con esta tabla.

## Actualizarlos

Es un cambio deliberado, con el permiso del PO (ADR-0013 § 4):

1. Descargar la versión nueva en una carpeta nueva, `unicode-<versión>/`, con su licencia.
2. Escribir aquí su tamaño y su SHA-256, y apuntar el script a la carpeta nueva.
3. Regenerar el módulo con `pnpm --filter @cocotta/domain run confusables:generate`.
4. Pasar las pruebas. Si cambia algún prototipo fijado, las claves guardadas dejan de coincidir, y decide el PO (ADR-0013, «Consecuencias»).
