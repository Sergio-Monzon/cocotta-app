// What every photo that a person sends shares, of a recipe or of themselves: which ones the API takes,
// how the file goes and why it can be refused (ADR-0016).
import { apiErrorCode } from '../../shared/api/api-error-code';
import type { MessageId } from '../../shared/i18n/message-ids';

/** The formats that the API reads. Asked for by their names, so that an iPhone gives a JPEG. */
export const PHOTO_TYPES: readonly string[] = ['image/jpeg', 'image/png', 'image/webp'];

/** D-PHOTOS. The API checks it again, by its content. */
const MAX_PHOTO_BYTES = 10 * 1024 * 1024;

/** Why a photo cannot be used, before or after sending it. */
export type PhotoFaultId = Extract<
  MessageId,
  | 'receta.form.foto.error.formato'
  | 'receta.form.foto.error.tamano'
  | 'receta.form.foto.error.abrir'
  | 'receta.form.foto.error.cuota'
>;

/** Why the API would refuse this file, without sending it. */
export function photoFaultOf(file: File): PhotoFaultId | undefined {
  // Some devices do not know the type of a file, and then the API decides.
  if (file.type !== '' && !PHOTO_TYPES.includes(file.type)) {
    return 'receta.form.foto.error.formato';
  }
  return file.size > MAX_PHOTO_BYTES ? 'receta.form.foto.error.tamano' : undefined;
}

const REFUSALS: Partial<Record<string, PhotoFaultId>> = {
  PHOTO_FORMAT_UNSUPPORTED: 'receta.form.foto.error.formato',
  PHOTO_TOO_LARGE: 'receta.form.foto.error.tamano',
  PHOTO_UNREADABLE: 'receta.form.foto.error.abrir',
  // Not about the photo, but its field is where the person sees it (D-RATELIMIT).
  PHOTOS_DAILY_FULL: 'receta.form.foto.error.cuota',
};

/** The text of a refusal of the API that a retry of the same photo would not change. */
export function photoRefusalOf(error: unknown): PhotoFaultId | undefined {
  return REFUSALS[apiErrorCode(error)];
}

/**
 * The file as it is, as the whole body: the API makes its own copies of it, without what it hides
 * (D-PHOTOS). Of the answer only its status matters, so nobody reads the rest.
 */
export function photoBody(photo: File) {
  return {
    // The contract can only say that it is binary, which the types read as a text.
    body: photo as unknown as string,
    bodySerializer: (body: string) => body as unknown as File,
    headers: { 'content-type': 'application/octet-stream' },
    parseAs: 'stream',
  } as const;
}
