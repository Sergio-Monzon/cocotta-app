import type { Kysely, Selectable, Transaction } from 'kysely';

import { storedAvatarOf } from '../../../shared/avatars/avatar.js';
import type {
  AccessibilityPreferences,
  AccountsTable,
  Database,
} from '../../../shared/database/database.js';
import { keepPhoto } from '../../../shared/database/keep-photo.js';
import type {
  AccessibilityChoices,
  AccountSettings,
  AccountSettingsChanges,
  AccountSettingsStore,
  AccountSettingsTransaction,
} from '../../application/ports/account-settings-store.js';
import { reserveAliasKey } from './alias-keys.js';

/**
 * The columns of `accounts` that `/me` reads: never the id or the key. The flag of the README account
 * is read too, for the change of alias, and never leaves the use cases.
 */
const COLUMNS = [
  'alias',
  'alias_changed_at',
  'time_zone',
  'pending_time_zone',
  'pending_time_zone_starts_on',
  'onboarding_answer',
  'accessibility_preferences',
  'avatar_drawing',
  'photo_key',
  'deletion_protected',
] as const;

type SettingsRow = Pick<Selectable<AccountsTable>, (typeof COLUMNS)[number]>;

/**
 * The choices of ACC-1 without the version of their shape, which only the column keeps: the check
 * `accounts_accessibility_preferences_v1` lets in nothing but v1 (ADR-0010).
 */
function choicesOf(stored: AccessibilityPreferences | null): AccessibilityChoices | null {
  if (stored === null) return null;
  const { theme, contrast, motion, textScale } = stored;
  return { theme, contrast, motion, textScale };
}

/** The four choices in the shape v1 of the column, and nothing else of the object. */
function storedOf({
  theme,
  contrast,
  motion,
  textScale,
}: AccessibilityChoices): AccessibilityPreferences {
  return { v: 1, theme, contrast, motion, textScale };
}

/**
 * The row as the use cases see it. The table keeps the pending zone and its day both set or both
 * empty (`accounts_pending_time_zone_complete`); the day is the text `YYYY-MM-DD` of `pg` (T3).
 */
function settingsOf(row: SettingsRow | undefined): AccountSettings | undefined {
  if (row === undefined) return undefined;
  const { pending_time_zone: pendingZone, pending_time_zone_starts_on: startsOn } = row;
  return {
    alias: row.alias,
    aliasChangedAt: row.alias_changed_at,
    timeZone: {
      timeZone: row.time_zone,
      pending:
        pendingZone === null || startsOn === null ? null : { timeZone: pendingZone, startsOn },
    },
    onboardingAnswer: row.onboarding_answer,
    accessibility: choicesOf(row.accessibility_preferences),
    avatar: storedAvatarOf(row),
    protected: row.deletion_protected,
  };
}

/**
 * The port of `/me` on the `accounts` table of Postgres (ADR-0004). Kysely sends every value as a
 * parameter, never inside the SQL, and every statement names the row of one account by its id.
 */
export class KyselyAccountSettingsStore implements AccountSettingsStore {
  constructor(private readonly db: Kysely<Database>) {}

  async read(id: string): Promise<AccountSettings | undefined> {
    return settingsOf(
      await this.db.selectFrom('accounts').select(COLUMNS).where('id', '=', id).executeTakeFirst(),
    );
  }

  /** Kysely commits when `work` resolves, and rolls back and rejects with its error otherwise. */
  inTransaction<T>(work: (transaction: AccountSettingsTransaction) => Promise<T>): Promise<T> {
    return this.db
      .transaction()
      .execute((transaction) => work(new KyselyAccountSettingsTransaction(transaction)));
  }
}

class KyselyAccountSettingsTransaction implements AccountSettingsTransaction {
  constructor(private readonly transaction: Transaction<Database>) {}

  async lock(id: string): Promise<AccountSettings | undefined> {
    // `FOR UPDATE` holds the row until the transaction ends: another change of the same account
    // waits here, and then reads what this one left (ADR-0013 § 7).
    return settingsOf(
      await this.transaction
        .selectFrom('accounts')
        .select(COLUMNS)
        .where('id', '=', id)
        .forUpdate()
        .executeTakeFirst(),
    );
  }

  reserveAliasKey(key: string): Promise<boolean> {
    return reserveAliasKey(this.transaction, key);
  }

  async update(
    id: string,
    { alias, timeZone, onboardingAnswer, accessibility, avatar }: AccountSettingsChanges,
  ): Promise<void> {
    // A new alias points the account to its new key, which `reserveAliasKey` has just inserted, and
    // leaves the old one in `alias_keys`, retired (ADR-0013 § 6). A new zone writes its three columns
    // together, so the checks of the table always see the zone and its pending change as the domain
    // left them. The choices of ACC-1 replace the whole value, in the shape v1 that the device keeps
    // (ADR-0010); `pg` sends the object as JSON. An image writes its two columns together, and the
    // trigger of the table discards the photo that was there. `updated_at` moves by itself (T3).
    await this.transaction
      .updateTable('accounts')
      .set({
        ...(alias === undefined
          ? {}
          : { alias: alias.alias, alias_key: alias.key, alias_changed_at: alias.at }),
        ...(timeZone === undefined
          ? {}
          : {
              time_zone: timeZone.timeZone,
              pending_time_zone: timeZone.pending?.timeZone ?? null,
              pending_time_zone_starts_on: timeZone.pending?.startsOn ?? null,
            }),
        ...(onboardingAnswer === undefined ? {} : { onboarding_answer: onboardingAnswer }),
        ...(accessibility === undefined
          ? {}
          : { accessibility_preferences: storedOf(accessibility) }),
        ...(avatar === undefined
          ? {}
          : {
              avatar_drawing: avatar.kind === 'drawing' ? avatar.drawing : null,
              photo_key: avatar.kind === 'photo' ? avatar.photoKey : null,
            }),
      })
      .where('id', '=', id)
      .execute();
    if (avatar?.kind === 'photo') await keepPhoto(this.transaction, avatar.photoKey);
  }

  async delete(id: string): Promise<void> {
    // `alias_keys` is never touched: the key of the alias stays there, retired (ADR-0013 § 6). The
    // trigger `accounts_protected_from_deletion` refuses the README account, which the use case
    // already refused with `ACCOUNT_PROTECTED` (D-DELETE).
    await this.transaction.deleteFrom('accounts').where('id', '=', id).execute();
  }
}
