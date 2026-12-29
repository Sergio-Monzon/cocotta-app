import type { LocalDate, MarkFacts } from '@cocotta/domain';
import { sql, type Kysely } from 'kysely';

import type { Database } from '../../../shared/database/database.js';
import { canSee } from '../../../shared/database/visible-recipes.js';
import type {
  CookingAccount,
  MarkKey,
  MarkStore,
  MarkTransaction,
} from '../../application/ports/mark-store.js';

/** The port on the table `recipe_marks` (ADR-0021). */
export class KyselyMarkStore implements MarkStore {
  constructor(private readonly db: Kysely<Database>) {}

  inTransaction<T>(work: (transaction: MarkTransaction) => Promise<T>): Promise<T> {
    return this.db.transaction().execute((trx) => work(new KyselyMarkTransaction(trx)));
  }
}

class KyselyMarkTransaction implements MarkTransaction {
  constructor(private readonly db: Kysely<Database>) {}

  async lock(accountId: string): Promise<CookingAccount | undefined> {
    return cookOf(await accountRow(this.db, accountId).forUpdate().executeTakeFirst());
  }

  canSee(accountId: string, recipeId: string): Promise<boolean> {
    return canSee(this.db, accountId, recipeId);
  }

  async facts(
    { accountId, recipeId, day }: MarkKey,
    weekStart: LocalDate,
  ): Promise<Omit<MarkFacts, 'cooksDaily'>> {
    const today = sql<boolean>`day = ${day}`;
    const here = sql<boolean>`recipe_id = ${recipeId}`;
    const live = sql<boolean>`withdrawn_at is null`;
    const row = await this.db
      .selectFrom('recipe_marks')
      .select([
        sql<number>`(count(*) filter (where ${today}))::int`.as('marks_today'),
        sql<boolean>`coalesce(bool_or(${today} and ${here}), false)`.as('any_today'),
        sql<boolean>`coalesce(bool_or(${today} and ${here} and ${live}), false)`.as('live_today'),
        sql<boolean>`coalesce(bool_or(${here} and ${live}), false)`.as('cooked_before'),
        sql<boolean>`coalesce(bool_or(day >= ${weekStart}), false)`.as('this_week'),
        sql<number>`(count(distinct recipe_id) filter (where ${live}))::int`.as('cooked'),
      ])
      // The recipes that are public now: a private one stops counting until it is published again.
      .select((eb) =>
        eb
          .selectFrom('recipes')
          .select(sql<number>`count(*)::int`.as('count'))
          .where('account_id', '=', accountId)
          .where('published_at', 'is not', null)
          .as('published'),
      )
      .where('account_id', '=', accountId)
      .executeTakeFirstOrThrow();
    return {
      marksToday: row.marks_today,
      recipeToday: row.live_today ? 'marked' : row.any_today ? 'withdrawn' : 'none',
      cookedBefore: row.cooked_before,
      markedThisWeek: row.this_week,
      contributions: row.cooked + (row.published ?? 0),
    };
  }

  async add({ accountId, recipeId, day }: MarkKey, at: Date): Promise<void> {
    await this.db
      .insertInto('recipe_marks')
      .values({ account_id: accountId, recipe_id: recipeId, day, created_at: at })
      .execute();
  }
}

const accountRow = (db: Kysely<Database>, id: string) =>
  db
    .selectFrom('accounts')
    .select(['time_zone', 'pending_time_zone', 'pending_time_zone_starts_on', 'onboarding_answer'])
    .where('id', '=', id);

type AccountRow = Awaited<ReturnType<ReturnType<typeof accountRow>['executeTakeFirst']>>;

function cookOf(row: AccountRow): CookingAccount | undefined {
  if (row === undefined) return undefined;
  const { pending_time_zone: timeZone, pending_time_zone_starts_on: startsOn } = row;
  return {
    timeZone: {
      timeZone: row.time_zone,
      pending: timeZone === null || startsOn === null ? null : { timeZone, startsOn },
    },
    cooksDaily: row.onboarding_answer === 'diario',
  };
}
