import { z } from 'zod';

/**
 * The sign-up with an invitation, `POST /accounts` (ADR-0011): what the web sends, as the person
 * wrote it. The contract only checks that each field is a text and that nothing else comes. The
 * rules of each field, such as the form of the code or the length of the password, are those of the
 * domain, which the API checks after this, so that each refusal names its own rule. A body that does
 * not fit this answers 400 `REQUEST_BODY_INVALID`, without repeating any of it.
 *
 * The password is in this body once, to reach Identity Platform, and the API never keeps it, logs
 * it or reports it (D-SIGNUPPASS).
 */
export const signUpRequestSchema = z.strictObject({
  /** The invitation code, as written: separators and lowercase are fine (D-INVITECODE). */
  invitationCode: z.string(),
  email: z.string(),
  password: z.string(),
  /** The alias, without its «@» (ADR-0013). */
  alias: z.string(),
  /** The IANA zone that the web detected with `Intl` (D-TZ). */
  timeZone: z.string(),
});

export type SignUpRequest = z.infer<typeof signUpRequestSchema>;

/**
 * The account that was created, as the API stored it: the alias in its stored form, lowercase and in
 * NFC, and the zone as `Intl` names it, which may differ from what was sent (Asia/Kolkata is stored
 * as Asia/Calcutta). Nothing else: the web signs in right after, with the email and the password the
 * person typed, and reads the rest of the account from `GET /me`.
 */
export const signUpResponseSchema = z.object({
  alias: z.string(),
  timeZone: z.string(),
});

export type SignUpResponse = z.infer<typeof signUpResponseSchema>;
