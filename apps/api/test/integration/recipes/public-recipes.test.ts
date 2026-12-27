import { randomUUID } from 'node:crypto';

import {
  ALLERGEN_IDS,
  type PublicRecipeListResponse,
  type RecipeSearchRequest,
  type RecipeSearchResponse,
} from '@cocotta/contracts';
import { ingredientKey } from '@cocotta/domain';
import { FastifyAdapter, type NestFastifyApplication } from '@nestjs/platform-fastify';
import type { StartedPostgreSqlContainer } from '@testcontainers/postgresql';
import { sql, type Kysely } from 'kysely';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';

import { KyselyPublicRecipes } from '../../../src/recipes/adapters/persistence/kysely-public-recipes.js';
import type { Database } from '../../../src/shared/database/database.js';
import { testingAppModule } from '../../support/testing-app.js';
import { insertAccount } from '../support/accounts.js';
import { createMigratedDatabase, startPostgres } from '../support/postgres.js';

// What anyone reads, on a real Postgres and with no session. The worst thing that can happen here is
// that a private recipe comes out, or anything of an account (ADR-0018 § 1).

const ANA = 'ana-uid';
const BEA = 'bea-uid';
const PHOTO = '3f2b8c1d-5e6f-4a7b-8c9d-0e1f2a3b4c5d';

type NewRecipe = Partial<{
  id: string;
  account_id: string | null;
  title: string;
  total_minutes: number | null;
  difficulty: 'easy' | 'medium' | 'hard';
  photo_key: string;
  added_allergens: ['gluten'];
  /** An instant for Postgres, with its microseconds, or null for a private one. */
  published: string | null;
  /** The names of its ingredients, instead of the usual ones, each one linked if the list has it. */
  of: string[];
}>;

describe('/public, on a real Postgres', () => {
  let container: StartedPostgreSqlContainer | undefined;
  let database: Kysely<Database> | undefined;
  let app: NestFastifyApplication | undefined;

  function started() {
    if (database === undefined || app === undefined) {
      throw new Error('beforeAll did not finish.');
    }
    return { db: database, app };
  }

  beforeAll(async () => {
    container = await startPostgres();
    database = await createMigratedDatabase(container, 'public_recipes');
    const moduleRef = await testingAppModule({
      publicRecipes: new KyselyPublicRecipes(database),
    }).compile();
    app = moduleRef.createNestApplication<NestFastifyApplication>(new FastifyAdapter(), {
      logger: false,
    });
    await app.init();
    await app.getHttpAdapter().getInstance().ready();
  });

  afterAll(async () => {
    await app?.close();
    await database?.destroy();
    await container?.stop();
  });

  afterEach(async () => {
    await database?.deleteFrom('recipes').execute();
    await database?.deleteFrom('accounts').execute();
    await sql`truncate alias_keys cascade`.execute(started().db);
  });

  const people = async () => {
    await insertAccount(started().db, { id: ANA, alias: 'ana' });
    await insertAccount(started().db, { id: BEA, alias: 'bea' });
  };
  /** A recipe of Ana with milk, water and a bread that the list does not know. */
  async function insert({
    published = '2026-12-23 10:00:00.000001+00',
    of,
    ...given
  }: NewRecipe = {}): Promise<string> {
    const { db } = started();
    const { id } = await db
      .insertInto('recipes')
      .values({
        account_id: ANA,
        title: 'Croquetas',
        steps: ['Remueve.'],
        difficulty: 'hard',
        published_at: published === null ? null : sql<Date>`${published}::timestamptz`,
        ...given,
      })
      .returning('id')
      .executeTakeFirstOrThrow();
    const line = { recipe_id: id, quantity: null, unit: null };
    if (of !== undefined) {
      const known = await db
        .selectFrom('ingredient_names')
        .select(['key', 'ingredient_id'])
        .where('key', 'in', of.map(ingredientKey))
        .execute();
      const idOf = new Map(known.map((row) => [row.key, row.ingredient_id]));
      await db
        .insertInto('recipe_ingredients')
        .values(
          of.map((name, position) => ({
            ...line,
            position,
            name,
            name_key: ingredientKey(name),
            ingredient_id: idOf.get(ingredientKey(name)) ?? null,
          })),
        )
        .execute();
      return id;
    }
    await db
      .insertInto('recipe_ingredients')
      .values([
        { ...line, position: 1, name: 'pan', name_key: 'pan de mi pueblo', note: 'duro' },
        {
          ...line,
          position: 0,
          name: 'Leche',
          name_key: 'leche',
          ingredient_id: 'leche',
          quantity: 0.29,
          unit: 'l',
        },
      ])
      .execute();
    return id;
  }
  const get = (url: string) => started().app.inject({ method: 'GET', url });
  const list = async (query = '') =>
    (await get(`/public/recipes${query}`)).json<PublicRecipeListResponse>();
  const titles = async (query = '') => (await list(query)).recipes.map(({ title }) => title);

  it('shows a published recipe whole, and nothing of its account', async () => {
    await people();
    const id = await insert({ total_minutes: 40 });

    const response = await get(`/public/recipes/${id}`);

    expect(response.json()).toEqual({
      id,
      alias: 'ana',
      avatar: { kind: 'initial' },
      title: 'Croquetas',
      steps: ['Remueve.'],
      servings: null,
      activeMinutes: null,
      totalMinutes: 40,
      difficulty: 'hard',
      photoAlt: '',
      photo: null,
      ingredients: [
        {
          name: 'Leche',
          quantity: 0.29,
          unit: 'l',
          note: '',
          addedAllergens: [],
          linked: true,
          contains: ['milk'],
          mayContain: [],
        },
        {
          name: 'pan',
          quantity: null,
          unit: null,
          note: 'duro',
          addedAllergens: [],
          linked: false,
          contains: [],
          mayContain: [],
        },
      ],
      allergens: { status: 'declared', allergens: ['milk'] },
    });
    expect(response.body).not.toContain(ANA);
  });

  it('never shows a private recipe, in any route', async () => {
    await people();
    const id = await insert({ published: null, title: 'Secreta' });

    const answers = await Promise.all([
      get(`/public/recipes/${id}`),
      get(`/public/recipes/${randomUUID()}`),
      get('/public/recipes'),
      get('/public/recipes?alias=ana'),
      get('/public/profiles/ana'),
      get('/public/profiles/nadie'),
    ]);

    expect(answers.map(({ statusCode }) => statusCode)).toEqual([404, 404, 200, 200, 404, 404]);
    // One that is private and one that never was answer the same, byte by byte. So do the profiles.
    expect(answers[0].body).toBe(answers[1].body);
    expect(answers[4].body).toBe(answers[5].body);
    expect(answers[2].json()).toEqual({ recipes: [], next: null });
    expect(answers[3].json()).toEqual({ recipes: [], next: null });
    // Not even its ingredients, for a later query that asks only for them.
    expect(
      await started().db.selectFrom('public_recipe_ingredients').select('name').execute(),
    ).toEqual([]);
  });

  it('hides a recipe in the next request once it is private again', async () => {
    await people();
    const id = await insert();
    expect((await get(`/public/recipes/${id}`)).statusCode).toBe(200);

    await started().db.updateTable('recipes').set({ published_at: null }).execute();

    expect((await get(`/public/recipes/${id}`)).statusCode).toBe(404);
    expect(await titles()).toEqual([]);
    expect((await get('/public/profiles/ana')).statusCode).toBe(404);
  });

  it('keeps the recipe of a deleted account, with its photo and with no alias', async () => {
    await people();
    const id = await insert({ photo_key: PHOTO });

    await started().db.deleteFrom('accounts').where('id', '=', ANA).execute();

    expect((await get(`/public/recipes/${id}`)).json()).toMatchObject({
      alias: null,
      avatar: null,
      photo: { small: expect.stringContaining(PHOTO) as string },
    });
    expect((await list()).recipes).toMatchObject([{ id, alias: null }]);
    expect(await titles('?alias=ana')).toEqual([]);
    expect((await get('/public/profiles/ana')).statusCode).toBe(404);
  });

  it('finds the recipes of an alias only by the one that it has now', async () => {
    await people();
    await insert({ title: 'De Ana' });
    await insert({ title: 'De Bea', account_id: BEA });
    await started().db.insertInto('alias_keys').values({ key: 'anita' }).execute();
    await started()
      .db.updateTable('accounts')
      .set({ alias: 'anita', alias_key: 'anita' })
      .where('id', '=', ANA)
      .execute();

    expect(await titles('?alias=Anita')).toEqual(['De Ana']);
    expect((await get('/public/profiles/anita')).json()).toEqual({
      alias: 'anita',
      avatar: { kind: 'initial' },
      recipeCount: 1,
    });
    expect(await titles('?alias=ana')).toEqual([]);
    expect((await get('/public/profiles/ana')).statusCode).toBe(404);
  });

  it('counts only what is public in a profile', async () => {
    await people();
    await insert();
    await insert();
    await insert({ published: null });

    expect((await get('/public/profiles/ana')).json()).toEqual({
      alias: 'ana',
      avatar: { kind: 'initial' },
      recipeCount: 2,
    });
  });

  it('shows the image that a person has now, in their recipes and in their profile', async () => {
    await people();
    const id = await insert();
    const change = (row: { avatar_drawing: 'carrot' | null; photo_key: string | null }) =>
      started().db.updateTable('accounts').set(row).where('id', '=', ANA).execute();
    const shown = async () => [
      (await get(`/public/recipes/${id}`)).json<{ avatar: unknown }>().avatar,
      (await get('/public/profiles/ana')).json<{ avatar: unknown }>().avatar,
    ];

    await change({ avatar_drawing: 'carrot', photo_key: null });
    expect(await shown()).toEqual(Array(2).fill({ kind: 'drawing', drawing: 'carrot' }));

    await change({ avatar_drawing: null, photo_key: PHOTO });
    const photo = expect.stringContaining(`${PHOTO}/small.webp`) as string;
    expect(await shown()).toEqual(Array(2).fill({ kind: 'photo', photo }));
  });

  // Their photo is only for who they show their cooking to (ADR-0018 § 1).
  it('shows nothing of a person who has published nothing', async () => {
    await people();
    await insert({ published: null });
    const { db } = started();
    await db.updateTable('accounts').set({ photo_key: PHOTO }).where('id', '=', ANA).execute();

    expect((await get('/public/profiles/ana')).statusCode).toBe(404);
    expect(await db.selectFrom('public_profiles').selectAll().execute()).toEqual([]);
  });

  it('says in each card its allergens, and how many ingredients it does not know', async () => {
    await people();
    await insert();
    // Of the whole recipe, as v0.4.1 left it: they are of the ingredient that nobody knows.
    await insert({ added_allergens: ['gluten'], published: '2026-12-22 10:00+00' });

    expect((await list()).recipes).toMatchObject([
      { allergens: { status: 'declared', allergens: ['milk'] }, unknownIngredients: 1 },
      { allergens: { status: 'declared', allergens: ['gluten', 'milk'] }, unknownIngredients: 1 },
    ]);
  });

  it('gives the quick ones, without those that do not say their time', async () => {
    await people();
    await insert({ title: 'Media hora', total_minutes: 30 });
    await insert({ title: 'Un minuto más', total_minutes: 31 });
    await insert({ title: 'Sin tiempo', total_minutes: null });

    expect(await titles('?maxMinutes=30')).toEqual(['Media hora']);
  });

  it('goes through every page once, although someone publishes and hides meanwhile', async () => {
    await people();
    // Many at the same instant and others a microsecond apart: a cursor in milliseconds, or with no
    // id, would skip some of them or say them twice.
    const all: string[] = [];
    for (let index = 0; index < 45; index += 1) {
      const micros = String(Math.floor(index / 3)).padStart(6, '0');
      all.push(await insert({ published: `2026-12-23 10:00:00.${micros}+00` }));
    }

    const first = await list();
    expect(first.recipes).toHaveLength(20);
    await insert({ title: 'Recién publicada', published: '2026-12-23 11:00+00' });
    // The one where the next page starts can also go.
    await started()
      .db.updateTable('recipes')
      .set({ published_at: null })
      .where('id', '=', first.recipes.at(-1)?.id ?? '')
      .execute();
    const second = await list(`?after=${first.next ?? ''}`);
    const third = await list(`?after=${second.next ?? ''}`);

    expect(third.recipes).toHaveLength(5);
    expect(third.next).toBeNull();
    const seen = [first, second, third].flatMap(({ recipes }) => recipes.map(({ id }) => id));
    expect(seen).toHaveLength(45);
    expect(new Set(seen)).toEqual(new Set(all));
  });

  it('has no next page when the last one is exactly full', async () => {
    await people();
    for (let index = 0; index < 20; index += 1) await insert();

    expect(await list()).toMatchObject({ next: null });
  });

  // The largest instant that the contract lets through.
  it('answers a made-up cursor with a page, never with a failure', async () => {
    await people();
    await insert();

    expect(await titles(`?after=9999999999999999_${randomUUID()}`)).toEqual(['Croquetas']);
    expect(await titles(`?after=0_${randomUUID()}`)).toEqual([]);
  });

  it('answers 404 to an id that is not one, instead of failing', async () => {
    expect((await get('/public/recipes/croquetas')).statusCode).toBe(404);
  });

  describe('the search', () => {
    const search = async (payload: RecipeSearchRequest) => {
      const response = await started().app.inject({
        method: 'POST',
        url: '/public/recipes/search',
        payload,
      });
      expect(response.statusCode).toBe(200);
      return response.json<RecipeSearchResponse>();
    };
    const found = async (payload: RecipeSearchRequest) => {
      const { recipes, total } = await search(payload);
      expect(total).toBe(recipes.length);
      return recipes.map(({ title }) => title).sort();
    };

    it.each([
      ['calabaza', ['Crema de calabaza asada', 'Sopa de otoño']],
      ['CALABAZAS', ['Crema de calabaza asada', 'Sopa de otoño']],
      ['otono', ['Sopa de otoño']],
      ['huevo', ['Tortilla/revuelto']],
      ['revuelto', ['Tortilla/revuelto']],
      // One in the title and the other in the ingredients.
      ['sopa con calabaza', ['Sopa de otoño']],
      ['calabaza huevos', []],
      // A word, and not some letters of it: «sal» is not «salmón».
      ['cala', []],
      ['té', ['Bizcocho de té']],
      // Together and in this order: the biscuits have sugar, and flour «sin gluten».
      ['sin azúcar', ['Bizcocho de té']],
      ['sin gluten', ['Galletas']],
      ["o'x & | ! :* <-> (", []],
    ])('finds %j in the title and in the ingredients', async (text, titlesFound) => {
      await people();
      await insert({ title: 'Crema de calabaza asada', of: ['Cebolla'] });
      await insert({ title: 'Sopa de otoño', of: ['Calabazas', 'Agua'] });
      await insert({ title: 'Tortilla/revuelto', of: ['Huevos'] });
      await insert({ title: 'Bizcocho de té', of: ['cacao sin azúcar'] });
      await insert({ title: 'Galletas', of: ['Harina sin gluten', 'Azúcar'] });
      await insert({ title: 'Calabaza secreta', of: ['Calabaza'], published: null });

      expect(await found({ text })).toEqual(titlesFound);
    });

    it('asks for the text and every filter at once', async () => {
      await people();
      const fits = { title: 'Crema', total_minutes: 30, difficulty: 'easy', of: ['Agua'] } as const;
      await insert({ ...fits, of: ['Agua'] });
      await insert({ ...fits, title: 'Sopa', of: ['Agua'] });
      await insert({ ...fits, total_minutes: 31, of: ['Agua'] });
      await insert({ ...fits, total_minutes: null, of: ['Agua'] });
      await insert({ ...fits, difficulty: 'hard', of: ['Agua'] });
      await insert({ ...fits, of: ['Leche'] });

      const filters = { maxMinutes: 30, difficulties: ['easy'], excludedAllergens: ['milk'] };

      expect(await found({ text: 'crema', ...filters } as RecipeSearchRequest)).toEqual(['Crema']);
      expect(await found({ difficulties: ['easy', 'hard'], maxMinutes: 30 })).toHaveLength(4);
    });

    // S5 and ADR-0015: the worst thing that can happen here is that it shows one that has it.
    it('leaves out what has the allergen, and what nobody knows whether it has it', async () => {
      await people();
      await insert({ title: 'Con leche', of: ['Agua', 'Leche'] });
      await insert({ title: 'Con algo desconocido', of: ['Agua', 'pan de mi pueblo'] });
      await insert({ title: 'Sin nada', of: ['Agua'] });
      // Of the whole recipe, as v0.4.1 left it.
      await insert({ title: 'Lo dice la receta', of: ['Agua'], added_allergens: ['gluten'] });
      await insert({ title: 'Lo dice un ingrediente', of: ['Agua'] });
      await started()
        .db.updateTable('recipe_ingredients')
        .set({ added_allergens: ['gluten'] })
        .where('recipe_id', 'in', (eb) =>
          eb.selectFrom('recipes').select('id').where('title', '=', 'Lo dice un ingrediente'),
        )
        .execute();

      expect(await found({ excludedAllergens: ['gluten'] })).toEqual(['Con leche', 'Sin nada']);
      expect(await found({ excludedAllergens: ['milk', 'gluten'] })).toEqual(['Sin nada']);
      expect(await found({ excludedAllergens: ['molluscs'] })).toHaveLength(4);
      expect(await found({ excludedAllergens: [] })).toHaveLength(5);
    });

    // Each ingredient of the list in a recipe of its own, against what its card declares. What only may
    // have the allergen, by its brand, hides nothing (D-BRANDNOTE): the count would be another.
    it('never shows a recipe whose card declares an allergen that is left out', async () => {
      await people();
      const { db } = started();
      const ids = await db.selectFrom('ingredients').select(['id', 'name', 'contains']).execute();
      const recipes = await db
        .insertInto('recipes')
        .values(
          ids.map(({ id }) => ({
            account_id: ANA,
            title: id,
            steps: ['Remueve.'],
            difficulty: 'easy' as const,
            published_at: sql<Date>`now()`,
          })),
        )
        .returning(['id', 'title'])
        .execute();
      await db
        .insertInto('recipe_ingredients')
        .values(
          recipes.map(({ id, title }) => ({
            recipe_id: id,
            position: 0,
            name: title,
            name_key: title,
            ingredient_id: title,
          })),
        )
        .execute();

      for (const allergen of ALLERGEN_IDS) {
        const without = ids.filter(({ contains }) => !contains.includes(allergen));
        const seen: string[] = [];
        let after: string | undefined;
        do {
          const page = await search({ excludedAllergens: [allergen], after });
          expect(page.total, allergen).toBe(without.length);
          for (const { title, allergens } of page.recipes) {
            seen.push(title);
            if (allergens.status === 'declared') {
              expect(allergens.allergens, title).not.toContain(allergen);
            }
          }
          after = page.next ?? undefined;
        } while (after !== undefined && seen.length < 60);
        expect(seen.length).toBeGreaterThan(40);
      }
    });

    it('goes on in the next page with the same filters and the same count', async () => {
      await people();
      for (let index = 0; index < 22; index += 1) await insert({ title: 'Crema', of: ['Agua'] });
      await insert({ title: 'Sopa', of: ['Agua'] });

      const first = await search({ text: 'crema' });
      const second = await search({ text: 'crema', after: first.next ?? '' });

      expect([first.recipes.length, first.total]).toEqual([20, 22]);
      expect([second.recipes.length, second.total, second.next]).toEqual([2, 22, null]);
    });
  });
});
