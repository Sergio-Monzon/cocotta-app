import { Module } from '@nestjs/common';
import { Test, type TestingModule } from '@nestjs/testing';
import { Kysely } from 'kysely';
import { afterEach, describe, expect, it, vi } from 'vitest';

import type { Database } from '../../../src/shared/database/database.js';
import { DATABASE, DatabaseModule } from '../../../src/shared/database/database.module.js';

// Nothing listens on port 1, and the pool only connects on the first query, which these tests never
// send. The integration tests open real connections (`test/integration/database/`).
const UNUSED_DATABASE = 'postgres://user:password@127.0.0.1:1/unused';

const SHARED = Symbol('SHARED');

/** A module that needs the database and does not import `DatabaseModule`, as a feature will. */
@Module({
  providers: [{ provide: SHARED, useFactory: (db: Kysely<Database>) => db, inject: [DATABASE] }],
  exports: [SHARED],
})
class FeatureModule {}

describe('DatabaseModule', () => {
  let moduleRef: TestingModule | undefined;

  async function start(): Promise<TestingModule> {
    moduleRef = await Test.createTestingModule({
      imports: [DatabaseModule.forRoot(UNUSED_DATABASE), FeatureModule],
    }).compile();
    await moduleRef.init();
    return moduleRef;
  }

  afterEach(async () => {
    await moduleRef?.close();
    moduleRef = undefined;
  });

  it('gives every module the same Kysely, so the whole API shares one pool', async () => {
    const started = await start();

    const db = started.get<Kysely<Database>>(DATABASE);

    expect(db).toBeInstanceOf(Kysely);
    expect(started.get(SHARED)).toBe(db);
  });

  // M0 left this open (tramo 11): a pool that nobody closes keeps the process waiting on its
  // connections, and Cloud Run kills it 10 seconds after SIGTERM.
  it('closes the pool when the app shuts down', async () => {
    const started = await start();
    const destroy = vi.spyOn(started.get<Kysely<Database>>(DATABASE), 'destroy');

    await started.close();
    moduleRef = undefined;

    expect(destroy).toHaveBeenCalledOnce();
  });
});
