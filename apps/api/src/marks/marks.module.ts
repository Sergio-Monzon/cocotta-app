import { Module } from '@nestjs/common';
import type { Kysely } from 'kysely';

import { AccountsModule } from '../accounts/accounts.module.js';
import { CLOCK, type Clock } from '../shared/clock/clock.js';
import type { Database } from '../shared/database/database.js';
import { DATABASE } from '../shared/database/database.module.js';
import { MarksController } from './adapters/http/marks.controller.js';
import { KyselyMarkStore } from './adapters/persistence/kysely-mark-store.js';
import { MARK_STORE, type MarkStore } from './application/ports/mark-store.js';
import { MarkRecipe } from './application/use-cases/mark-recipe.js';
import { ReadTodaysMark } from './application/use-cases/read-todays-mark.js';
import { WithdrawMark } from './application/use-cases/withdraw-mark.js';

/** The recipes that each account cooked (COM-3, ADR-0021). */
@Module({
  // For its clock.
  imports: [AccountsModule],
  controllers: [MarksController],
  providers: [
    {
      provide: MARK_STORE,
      useFactory: (db: Kysely<Database>) => new KyselyMarkStore(db),
      inject: [DATABASE],
    },
    {
      provide: MarkRecipe,
      useFactory: (marks: MarkStore, clock: Clock) => new MarkRecipe(marks, clock),
      inject: [MARK_STORE, CLOCK],
    },
    {
      provide: WithdrawMark,
      useFactory: (marks: MarkStore, clock: Clock) => new WithdrawMark(marks, clock),
      inject: [MARK_STORE, CLOCK],
    },
    {
      provide: ReadTodaysMark,
      useFactory: (marks: MarkStore, clock: Clock) => new ReadTodaysMark(marks, clock),
      inject: [MARK_STORE, CLOCK],
    },
  ],
})
export class MarksModule {}
