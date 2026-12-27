// What «Tu imagen» asks of the API (ADR-0018 § 9). Neither function rejects: the screen says what failed
// with the texts of the catalog.
import type { AvatarChoice } from '@cocotta/contracts';

import type { ApiClient } from '../../shared/api/client';
import { photoBody, photoRefusalOf, type PhotoFaultId } from '../recipes/photo-file';
import { retryAfterOf } from '../recipes/wait-values';

/** Why an image was not saved, with the seconds of `Retry-After` if the API said them. */
export interface AvatarRefusal {
  readonly errorId: PhotoFaultId | 'imagen.error' | 'imagen.foto.error';
  readonly retryAfter?: number | undefined;
}

/** Changes it for the initial or for one of our drawings. */
export async function saveAvatar(
  client: ApiClient,
  avatar: AvatarChoice,
): Promise<AvatarRefusal | undefined> {
  const reply = await client
    // Only whether it was saved matters: «Perfil» asks for the account again.
    .PATCH('/me', { body: { avatar }, parseAs: 'stream' })
    .catch(() => undefined);
  return reply?.response.ok === true ? undefined : { errorId: 'imagen.error' };
}

/** Changes it for a photo of their own. */
export async function saveAvatarPhoto(
  client: ApiClient,
  photo: File,
  signal: AbortSignal,
): Promise<AvatarRefusal | undefined> {
  const reply = await client
    .PUT('/me/photo', { ...photoBody(photo), signal })
    .catch(() => undefined);
  if (reply?.response.ok === true) return undefined;
  return {
    errorId: photoRefusalOf(reply?.error) ?? 'imagen.foto.error',
    retryAfter: reply === undefined ? undefined : retryAfterOf(reply.response),
  };
}
