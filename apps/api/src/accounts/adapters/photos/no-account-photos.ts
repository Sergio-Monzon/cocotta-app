import type { AccountPhotos } from '../../application/ports/account-photos.js';

/**
 * The photos of an account in M2, where there are none yet: deleting them does nothing. M3 connects
 * the port to the photos that it stores (ADR-0011, «Borrar la cuenta»), and then decides what runs
 * inside the transaction, such as their rows, and what after its commit, such as their files.
 */
export const noAccountPhotos: AccountPhotos = {
  deleteAllOf: () => Promise.resolve(),
};
