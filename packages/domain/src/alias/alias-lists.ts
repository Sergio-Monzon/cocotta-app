/**
 * The two lists of PO-21.2 that the alias rule and the generator of its confusables share.
 *
 * This file imports nothing and uses only types that Node can strip, so that
 * `scripts/generate-confusables.mjs` can read it as it is (ADR-0013 § 4).
 */

/** PO-21.2: the 39 characters of a stored alias, in NFC, so «ñ» is one character. */
export const ALIAS_CHARACTERS = 'abcdefghijklmnñopqrstuvwxyz0123456789_.';

/**
 * D-ALIASBRAND: the brand. No alias may hold its key anywhere, whatever else it holds, so that
 * nobody passes as Cocotta with «cocotta_oficial» or «soporte_c0cotta». It is a reserved alias too.
 */
export const BRAND_ALIAS = 'cocotta';

/**
 * PO-21.2 and T0-29: nobody can take these aliases, nor any other with the same key (ADR-0013 § 2).
 * «anónimo» cannot be written, because «ó» is not allowed, but its key is reserved all the same.
 */
export const RESERVED_ALIASES: readonly string[] = [
  'anonimo',
  'anónimo',
  'usuario_eliminado',
  'eliminado',
  'cocotta',
  'moderacion',
  'soporte',
  'ayuda',
  'admin',
  'oficial',
  'equipo',
];
