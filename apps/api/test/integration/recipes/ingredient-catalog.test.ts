import { ALLERGENS, ingredientKey } from '@cocotta/domain';
import type { StartedPostgreSqlContainer } from '@testcontainers/postgresql';
import type { Kysely } from 'kysely';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { KyselyIngredientCatalog } from '../../../src/recipes/adapters/persistence/kysely-ingredient-catalog.js';
import { SearchIngredients } from '../../../src/recipes/application/use-cases/search-ingredients.js';
import type { Database } from '../../../src/shared/database/database.js';
import { curatedIngredients, type CuratedIngredient } from '../../support/curated-ingredients.js';
import { createMigratedDatabase, startPostgres } from '../support/postgres.js';

describe('the curated list, on a real Postgres', () => {
  let container: StartedPostgreSqlContainer | undefined;
  let database: Kysely<Database> | undefined;
  let list: CuratedIngredient[] = [];

  function db(): Kysely<Database> {
    if (database === undefined) throw new Error('No database: beforeAll did not finish.');
    return database;
  }

  const search = (text: string) =>
    new SearchIngredients(new KyselyIngredientCatalog(db())).execute(text);
  const namesFor = async (text: string) => (await search(text)).map(({ name }) => name);

  beforeAll(async () => {
    container = await startPostgres();
    database = await createMigratedDatabase(container, 'ingredients');
    list = await curatedIngredients();
    await database
      .insertInto('ingredients')
      .values(
        list.map(({ id, name, contains, mayContain }) => ({
          id,
          name,
          contains,
          may_contain: mayContain,
        })),
      )
      .execute();
    await database
      .insertInto('ingredient_names')
      .values(
        list.flatMap(({ id, name, otherNames }) =>
          [name, ...otherNames].map((one) => ({
            key: ingredientKey(one),
            ingredient_id: id,
            name: one,
          })),
        ),
      )
      .execute();
  });

  afterAll(async () => {
    await database?.destroy();
    await container?.stop();
  });

  it('has from 150 to 300 ingredients (D-INGLIST)', () => {
    expect(list.length).toBeGreaterThanOrEqual(150);
    expect(list.length).toBeLessThanOrEqual(300);
  });

  describe('the search (TEC-1 and TEC-2)', () => {
    it('puts first the ingredient with that very name, with its allergens', async () => {
      expect((await search('harina de trigo'))[0]).toEqual({
        name: 'Harina de trigo',
        matchedName: null,
        contains: ['gluten'],
        mayContain: [],
      });
    });

    it('finds every ingredient first by each of its names', async () => {
      const lost: string[] = [];
      for (const { name, otherNames } of list) {
        for (const one of [name, ...otherNames]) {
          if ((await namesFor(one))[0] !== name) lost.push(one);
        }
      }
      expect(lost).toEqual([]);
    });

    it('does not mind accents, capitals or spaces', async () => {
      expect((await namesFor('  BROCOLI '))[0]).toBe('Brócoli');
    });

    it('says by which other name it found one', async () => {
      expect((await search('palta'))[0]).toMatchObject({ name: 'Aguacate', matchedName: 'palta' });
    });

    it('gives the own name of an ingredient when it fits as well as another one', async () => {
      const found = await search('jamon');
      expect(found.map(({ name }) => name)).toContain('Jamón cocido');
      expect(found.every(({ matchedName }) => matchedName === null)).toBe(true);
    });

    it('puts the names that start with the text before the ones with a later word', async () => {
      const names = await namesFor('trigo');
      expect(names.indexOf('Trigo sarraceno')).toBeGreaterThanOrEqual(0);
      expect(names.indexOf('Trigo sarraceno')).toBeLessThan(names.indexOf('Harina de trigo'));
    });

    it('finds one while the name is still being written, also by its second word', async () => {
      expect(await namesFor('garb')).toContain('Garbanzo');
      expect(await namesFor('trig')).toContain('Harina de trigo');
    });

    it('offers both lard and butter for «manteca», which means one or the other', async () => {
      const names = await namesFor('manteca');
      expect(names).toContain('Manteca de cerdo');
      expect(names).toContain('Mantequilla');
    });

    it('forgives a typing mistake', async () => {
      expect((await namesFor('choriso'))[0]).toBe('Chorizo');
    });

    it('names each ingredient once, and ten at most', async () => {
      const names = await namesFor('a');
      expect(names).toHaveLength(10);
      expect(new Set(names).size).toBe(10);
    });

    it('finds nothing for a text that is nothing like the list', async () => {
      expect(await search('xyzzy')).toEqual([]);
      expect(await search('   ')).toEqual([]);
    });

    it.each(['%', '_', "'", '\\', "'; drop table ingredients; --"])(
      'takes «%s» as a text, never as a pattern or as SQL',
      async (text) => {
        expect(await search(text)).toEqual([]);
        expect(await namesFor('sal')).toContain('Sal');
      },
    );
  });

  describe('the tables', () => {
    const row = { id: 'prueba', name: 'Prueba', contains: ['milk' as const], may_contain: [] };

    it('refuse an allergen that is not one of the 14', async () => {
      await expect(
        db()
          .insertInto('ingredients')
          .values({ ...row, contains: ['lactose' as never] })
          .execute(),
      ).rejects.toThrow(/ingredients_allergens_known/);
    });

    it('take the 14 of the domain', async () => {
      await db()
        .transaction()
        .execute(async (trx) => {
          await trx
            .insertInto('ingredients')
            .values({ ...row, contains: [...ALLERGENS] })
            .execute();
          await trx.deleteFrom('ingredients').where('id', '=', row.id).execute();
        });
    });

    it('refuse an allergen that is both always there and only in some brands', async () => {
      await expect(
        db()
          .insertInto('ingredients')
          .values({ ...row, may_contain: ['milk'] })
          .execute(),
      ).rejects.toThrow(/ingredients_allergens_apart/);
    });

    it('refuse the same name for two ingredients', async () => {
      await expect(
        db()
          .insertInto('ingredient_names')
          .values({ key: 'sal', ingredient_id: 'azucar', name: 'sal' })
          .execute(),
      ).rejects.toThrow(/ingredient_names_pkey/);
    });

    it('refuse to lose an ingredient that still has a name', async () => {
      await expect(
        db().deleteFrom('ingredients').where('id', '=', 'sal').execute(),
      ).rejects.toThrow(/ingredient_names_ingredient/);
    });
  });
});
