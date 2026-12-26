import { z } from 'zod';

/** Our drawings for the image of a person, in the order in which they are shown (D-AVATAR). */
export const AVATAR_DRAWINGS = [
  'tomato',
  'lemon',
  'avocado',
  'broccoli',
  'onion',
  'carrot',
  'pumpkin',
  'chef_hat',
] as const;

/** The image of a person. With `initial`, the web draws the one of the alias. */
export const avatarSchema = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('initial') }),
  z.object({ kind: z.literal('drawing'), drawing: z.enum(AVATAR_DRAWINGS) }),
  /** A link that works for an hour at most, and is another one in a later answer (D-PHOTOS). */
  z.object({ kind: z.literal('photo'), photo: z.string() }),
]);

/** What `PATCH /me` takes. A photo of their own is a file, and has its own route. */
export const avatarChoiceSchema = z.discriminatedUnion('kind', [
  z.strictObject({ kind: z.literal('initial') }),
  z.strictObject({ kind: z.literal('drawing'), drawing: z.enum(AVATAR_DRAWINGS) }),
]);

export type AvatarDrawing = (typeof AVATAR_DRAWINGS)[number];
export type Avatar = z.infer<typeof avatarSchema>;
export type AvatarChoice = z.infer<typeof avatarChoiceSchema>;
