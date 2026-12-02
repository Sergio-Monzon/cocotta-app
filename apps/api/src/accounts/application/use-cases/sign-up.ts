import {
  checkInvitation,
  checkPassword,
  isInvitationSpent,
  parseAlias,
  parseEmail,
  parseInvitationCode,
  parseTimeZone,
  type AliasViolation,
  type InvitationCheck,
  type PasswordViolation,
} from '@cocotta/domain';

import type { Clock } from '../../../shared/clock/clock.js';
import { CodedError, codeOf } from '../../../shared/errors/coded-error.js';
import { CODES } from '../../../shared/errors/codes.js';
import type { AccountIds } from '../ports/account-ids.js';
import type { IdentityProvider } from '../ports/identity-provider.js';
import type { InvitationCodeHash } from '../ports/invitation-code-hash.js';
import type { SignUpStore } from '../ports/sign-up-store.js';

/** What a person sends to sign up, as written (D-REGISTRO, D-INVITE). */
export interface SignUpCommand {
  invitationCode: string;
  email: string;
  /** Passed on to Identity Platform, and never kept, logged or reported (D-SIGNUPPASS). */
  password: string;
  alias: string;
  timeZone: string;
}

/** The account as it was stored: the alias in its stored form, and the zone as `Intl` names it. */
export interface SignedUpAccount {
  alias: string;
  timeZone: string;
}

/**
 * How many sign-ups an instance of the API runs at once (the PO, 1/12/2026, ADR-0011). Each one holds
 * a connection of the pool while Identity Platform answers, which can take about two minutes with the
 * retries of the SDK, and the pool has 5 (`MAX_CONNECTIONS` in `shared/database/database.ts`). With
 * 2, at least 3 are always left for every other route.
 */
const MAX_SIGN_UPS_AT_ONCE = 2;

/** The request once the domain accepted every field (ADR-0011, step 1). */
interface CheckedSignUp {
  code: string;
  email: string;
  password: string;
  alias: string;
  aliasKey: string;
  timeZone: string;
}

/**
 * The sign-up with an invitation, in the order of ADR-0011, «El alta con invitación, por la API»:
 *
 * 1. the rules of the domain, each one refused with its own code, before anything is touched;
 * 2. one transaction that spends the code, reserves the key of the alias, inserts the account with a
 *    uid of the API, and creates the user in Identity Platform with that uid. Any failure rolls it
 *    all back: the code stays unspent and the alias free;
 * 3. if Identity Platform said that the email already has an account, the attempt is counted
 *    outside that transaction, which would undo it; the third one spends the code (D-CODEATTEMPTS);
 * 4. if the commit fails once the user exists, the user is deleted again; if that fails too, a coded
 *    error says so, for Sentry, and nothing more;
 * 5. if `createUser` got no answer, or its uid was already taken, Identity Platform may have created
 *    the user, so it is deleted by its uid after the rollback, with the same fallback
 *    (D-SIGNUPORPHAN).
 *
 * Every failure is a `CodedError` with no cause, so none can carry the password, the email or the
 * code to a log or to Sentry (D-SIGNUPPASS).
 */
export class SignUp {
  constructor(
    private readonly identity: IdentityProvider,
    private readonly store: SignUpStore,
    private readonly codeHash: InvitationCodeHash,
    private readonly ids: AccountIds,
    private readonly clock: Clock,
  ) {}

  /**
   * The sign-ups that are past the rules of the domain and not finished yet. The module builds a
   * single `SignUp`, so these are all those of the instance of the API.
   */
  private running = 0;

  /**
   * The rules of the domain need no connection, so they answer first. Then, with two sign-ups running
   * already, this one is refused before it touches the store: its invitation is not even read.
   */
  async execute(command: SignUpCommand): Promise<SignedUpAccount> {
    const request = checked(command);
    if (this.running >= MAX_SIGN_UPS_AT_ONCE) throw new CodedError(CODES.SIGNUP_BUSY);
    this.running += 1;
    try {
      return await this.signUp(request);
    } finally {
      this.running -= 1;
    }
  }

  private async signUp(request: CheckedSignUp): Promise<SignedUpAccount> {
    const codeHash = this.codeHash.of(request.code);
    const uid = this.ids.next();
    const now = this.clock.now();

    // How far the work below got with Identity Platform: whether it asked for the user, and whether
    // the user exists. If the transaction still fails once the user exists, only its commit can
    // have failed. Properties, because the work sets them from a callback, where the compiler does
    // not follow an assignment to a local variable.
    const progress = { userRequested: false, userCreated: false };
    try {
      await this.store.inTransaction(async (transaction) => {
        if (!(await transaction.spendInvitation(codeHash, now))) {
          throw invitationError(checkInvitation(await transaction.findInvitation(codeHash), now));
        }
        if (!(await transaction.reserveAliasKey(request.aliasKey))) {
          throw new CodedError(CODES.ALIAS_UNAVAILABLE);
        }
        await transaction.insertAccount({
          id: uid,
          alias: request.alias,
          aliasKey: request.aliasKey,
          timeZone: request.timeZone,
          aliasChangedAt: now,
        });
        progress.userRequested = true;
        await this.identity.createUser({ uid, email: request.email, password: request.password });
        progress.userCreated = true;
      });
    } catch (error) {
      if (progress.userCreated) return this.undoUser(uid);
      if (codeOf(error) === CODES.IDENTITY_EMAIL_EXISTS) return this.countTakenEmail(codeHash);
      if (progress.userRequested && USER_MAY_EXIST.has(codeOf(error))) {
        return this.deleteUnconfirmedUser(uid);
      }
      throw error;
    }

    return { alias: request.alias, timeZone: request.timeZone };
  }

  /**
   * D-CODEATTEMPTS, after the rollback: the count would be undone inside the transaction. The third
   * attempt spends the code, and the answer then carries both errors.
   */
  private async countTakenEmail(codeHash: Uint8Array): Promise<never> {
    const attempts = await this.store.countTakenEmailAttempt(codeHash);
    if (attempts !== undefined && isInvitationSpent(attempts)) {
      throw new CodedError(CODES.IDENTITY_EMAIL_EXISTS_INVITATION_SPENT);
    }
    throw new CodedError(CODES.IDENTITY_EMAIL_EXISTS);
  }

  /**
   * The commit failed with the user already created: without its row, the guard would refuse it, but
   * it would hold the email for good. So it is deleted. If that fails too, the error says so, and the
   * filter sends it to Sentry: nothing more can be done here (ADR-0011).
   */
  private async undoUser(uid: string): Promise<never> {
    try {
      await this.identity.deleteUser(uid);
    } catch {
      throw new CodedError(CODES.SIGNUP_USER_ORPHANED);
    }
    throw new CodedError(CODES.SIGNUP_NOT_COMMITTED);
  }

  /**
   * D-SIGNUPORPHAN: the sign-up was rolled back, but Identity Platform may have created the user
   * (`USER_MAY_EXIST`). Its uid is the one this sign-up generated, so deleting it can only delete
   * this sign-up's user. Deleted, or never created, the answer is the one of a provider that did not
   * answer: trying again later can work. If the deletion fails too, the error says so, for Sentry,
   * as when the commit fails. Sentry's Dedupe keeps one of a run of identical events, so the log
   * line of each answer is what counts them, and no event names the uid: the orphans are found by
   * comparing the users of Identity Platform with the accounts table (ADR-0011, T14).
   */
  private async deleteUnconfirmedUser(uid: string): Promise<never> {
    try {
      await this.identity.deleteUser(uid);
    } catch (failure) {
      if (codeOf(failure) !== CODES.IDENTITY_USER_NOT_FOUND) {
        throw new CodedError(CODES.SIGNUP_USER_ORPHANED);
      }
    }
    throw new CodedError(CODES.IDENTITY_PROVIDER_UNAVAILABLE);
  }
}

/**
 * The failures of `createUser` after which the user may exist all the same (D-SIGNUPORPHAN): no
 * answer at all, or a uid already taken, which only a resend of the SDK can meet, because the first
 * request created that user and its answer was lost.
 */
const USER_MAY_EXIST: ReadonlySet<string | undefined> = new Set([
  CODES.IDENTITY_PROVIDER_UNAVAILABLE,
  CODES.IDENTITY_UID_EXISTS,
]);

/**
 * Step 1 of ADR-0011: the code, the email, the password, the alias and the zone, in that order. The
 * first rule that fails is the answer. The password is checked with the alias and the email of the
 * same request (D-PASSWORDWORDS): the domain compares them without case and in NFC, so the alias as
 * written is the same word as its stored form.
 */
function checked(command: SignUpCommand): CheckedSignUp {
  const code = parseInvitationCode(command.invitationCode);
  if (!code.ok) throw new CodedError(CODES.INVITATION_CODE_INVALID);

  const email = parseEmail(command.email);
  if (!email.ok) throw new CodedError(CODES.EMAIL_INVALID);

  const password = checkPassword(command.password, { alias: command.alias, email: email.email });
  if (!password.ok) throw passwordError(password.violation);

  const alias = parseAlias(command.alias);
  if (!alias.ok) throw aliasError(alias.violation);

  const timeZone = parseTimeZone(command.timeZone);
  if (!timeZone.ok) throw new CodedError(CODES.TIME_ZONE_INVALID);

  return {
    code: code.code,
    email: email.email,
    password: command.password,
    alias: alias.alias,
    aliasKey: alias.key,
    timeZone: timeZone.timeZone,
  };
}

function passwordError(violation: PasswordViolation): CodedError {
  switch (violation) {
    case 'too_short':
      return new CodedError(CODES.PASSWORD_TOO_SHORT);
    case 'too_long':
      return new CodedError(CODES.PASSWORD_TOO_LONG);
    case 'contains_context':
      return new CodedError(CODES.PASSWORD_CONTAINS_CONTEXT);
  }
}

function aliasError(violation: AliasViolation): CodedError {
  switch (violation) {
    case 'invalid_characters':
      return new CodedError(CODES.ALIAS_INVALID_CHARACTERS);
    case 'too_short':
      return new CodedError(CODES.ALIAS_TOO_SHORT);
    case 'too_long':
      return new CodedError(CODES.ALIAS_TOO_LONG);
    case 'misplaced_dot':
      return new CodedError(CODES.ALIAS_MISPLACED_DOT);
    case 'reserved':
      return new CodedError(CODES.ALIAS_RESERVED);
  }
}

/**
 * Why a code that has its form could not be spent, in the order of the domain: used, spent, expired,
 * and not valid when no invitation has it. An invitation that the domain still accepts can only have
 * been created after `now`, by the script of T9 with a clock ahead of the API's: it is not valid yet.
 */
function invitationError(check: InvitationCheck): CodedError {
  switch (check.ok ? 'not_yet' : check.refusal) {
    case 'used':
      return new CodedError(CODES.INVITATION_USED);
    case 'spent':
      return new CodedError(CODES.INVITATION_SPENT);
    case 'expired':
      return new CodedError(CODES.INVITATION_EXPIRED);
    case 'not_found':
    case 'not_yet':
      return new CodedError(CODES.INVITATION_CODE_INVALID);
  }
}
