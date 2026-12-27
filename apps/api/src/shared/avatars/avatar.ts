// The image of a person (D-AVATAR), for the account of the session and for what anyone reads of an
// author. Nothing here names a storage or SQL.

/** Our drawings, as the column and the contract name them. */
export type AvatarDrawing =
  'tomato' | 'lemon' | 'avocado' | 'broccoli' | 'onion' | 'carrot' | 'pumpkin' | 'chef_hat';

/** One that needs no file: the initial of the alias, which the web draws, or one of our drawings. */
export type DrawnAvatar = { kind: 'initial' } | { kind: 'drawing'; drawing: AvatarDrawing };

/** As it is stored. A photo is the random name of its file (ADR-0016). */
export type StoredAvatar = DrawnAvatar | { kind: 'photo'; photoKey: string };

/** As the web shows it. A photo is a link that expires, made again in each answer (D-PHOTOS). */
export type AvatarView = DrawnAvatar | { kind: 'photo'; photo: string };

/** The two columns that keep it, of which the table fills one at most. */
export function storedAvatarOf(row: {
  avatar_drawing: AvatarDrawing | null;
  photo_key: string | null;
}): StoredAvatar {
  if (row.photo_key !== null) return { kind: 'photo', photoKey: row.photo_key };
  if (row.avatar_drawing !== null) return { kind: 'drawing', drawing: row.avatar_drawing };
  return { kind: 'initial' };
}

export async function avatarViewOf(
  avatar: StoredAvatar,
  linkTo: (photoKey: string) => Promise<string>,
): Promise<AvatarView> {
  return avatar.kind === 'photo' ? { kind: 'photo', photo: await linkTo(avatar.photoKey) } : avatar;
}
