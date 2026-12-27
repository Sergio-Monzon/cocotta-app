import { z } from 'zod';

import { avatarChoiceSchema, avatarSchema } from './avatar.js';

// The account of whoever is signed in, `/me` (ADR-0011). Every route reads the account from the
// session, never from the path or the body, so no request can name another account.

/** The two answers of 17a, the values of `onboarding.opcion` of the catalogue (G2 § 4). */
export const ONBOARDING_ANSWERS = ['gusto', 'diario'] as const;

/** A day of the calendar, as `YYYY-MM-DD`, in the time zone of the account. */
const localDate = z.iso.date();

/**
 * The four choices of ACC-1, all of them, with the values that `public/theme.js` of the web keeps on
 * the device (ADR-0010): what the person chose, never what it resolves to, so `system` keeps
 * following the system. They travel whole, because the web saves them at once and the last save
 * wins (D-ACCSYNC, D-ACCSYNCAPI).
 */
export const accessibilityChoicesSchema = z.strictObject({
  /** D-ACCTHEME. */
  theme: z.enum(['system', 'light', 'dark']),
  /** D-ACCSYSTEM. */
  contrast: z.enum(['system', 'normal', 'more']),
  /** D-ACCSYSTEM. */
  motion: z.enum(['system', 'full', 'reduce']),
  /** The steps of the text size (D-ACCSIZE). 1 is the browser's own size. */
  textScale: z.literal([1, 1.25, 1.5, 1.75, 2]),
});

export type AccessibilityChoices = z.infer<typeof accessibilityChoicesSchema>;

/**
 * What the web needs of the account for its routes and for Perfil › Ajustes (G2 § 15, c7, c10, c11
 * and c12), and nothing else: neither its id nor its email, which lives in Identity Platform.
 */
export const meResponseSchema = z.object({
  /** The alias in its stored form, which the web shows after its «@» (ADR-0013). */
  alias: z.string(),
  /** What the token says: without `true`, the web only shows c7, «Revisa tu correo» (D-PASSWORD). */
  emailVerified: z.boolean(),
  /** The IANA zone in force now, as `Intl` names it (D-TZ). */
  timeZone: z.string(),
  /**
   * A change of zone that waits for its day, the next local day when it was asked for (D-TZ):
   * `ajustes.zona.pendiente`. `null` once it is in force, or with none.
   */
  pendingTimeZone: z.object({ timeZone: z.string(), startsOn: localDate }).nullable(),
  /** The answer of 17a, or `null` while there is none, and the web asks again (D-ONBOARDING). */
  onboardingAnswer: z.enum(ONBOARDING_ANSWERS).nullable(),
  /**
   * Whether the alias can change today, and from which local day it can (D-ALIASFREQ): Ajustes
   * shows «Cambiar el alias» or `ajustes.alias.proximo` with that day.
   */
  aliasChange: z.object({ allowed: z.boolean(), firstAllowedOn: localDate }),
  /**
   * The choices of ACC-1 that the account keeps, or `null` until the first sign-in gives it those of
   * the device (D-ACCSYNC). Here, so that the sign-in reads them in the request that it already makes
   * (D-ACCSYNCAPI).
   */
  accessibility: accessibilityChoicesSchema.nullable(),
  avatar: avatarSchema,
});

export type MeResponse = z.infer<typeof meResponseSchema>;

/**
 * `PATCH /me`: what Ajustes changes, each field on its own, and any that is missing stays as it was.
 * The zone is checked by the domain, so that its refusal has its own code; the answer of 17a is one
 * of its two options; the choices of ACC-1 come whole. The alias changes elsewhere, `PATCH /me/alias`,
 * because only that change asks Identity Platform whether the session was revoked (D-FRESHSESSION).
 */
export const updateMeRequestSchema = z.strictObject({
  /** The zone of the device, detected with `Intl` (D-TZPICK). It counts from the next day (D-TZ). */
  timeZone: z.string().optional(),
  onboardingAnswer: z.enum(ONBOARDING_ANSWERS).optional(),
  /** All four, which replace those that the account had (D-ACCSYNC, D-ACCSYNCAPI). */
  accessibility: accessibilityChoicesSchema.optional(),
  /** The initial or one of our drawings. It deletes the photo that the person had, if any (D-AVATAR). */
  avatar: avatarChoiceSchema.optional(),
});

export type UpdateMeRequest = z.infer<typeof updateMeRequestSchema>;

/**
 * `PATCH /me/alias`: the new alias, as written, without its «@». The rules are those of the domain
 * (ADR-0013 § 2), so that each refusal names its own; the answer is the account, as `GET /me` gives
 * it, with the new alias and the next day on which it can change again.
 */
export const changeAliasRequestSchema = z.strictObject({
  alias: z.string(),
});

export type ChangeAliasRequest = z.infer<typeof changeAliasRequestSchema>;
