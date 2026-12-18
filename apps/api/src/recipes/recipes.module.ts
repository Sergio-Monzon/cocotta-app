import { Module } from '@nestjs/common';
import type { Kysely } from 'kysely';

import type { Database } from '../shared/database/database.js';
import { DATABASE } from '../shared/database/database.module.js';
import { IngredientsController } from './adapters/http/ingredients.controller.js';
import { KyselyIngredientCatalog } from './adapters/persistence/kysely-ingredient-catalog.js';
import {
  INGREDIENT_CATALOG,
  type IngredientCatalog,
} from './application/ports/ingredient-catalog.js';
import { SearchIngredients } from './application/use-cases/search-ingredients.js';

/** The recipes of Cocotta, and the curated list of ingredients that they are made of (ADR-0015). */
@Module({
  controllers: [IngredientsController],
  providers: [
    {
      provide: INGREDIENT_CATALOG,
      useFactory: (db: Kysely<Database>) => new KyselyIngredientCatalog(db),
      inject: [DATABASE],
    },
    {
      provide: SearchIngredients,
      useFactory: (catalog: IngredientCatalog) => new SearchIngredients(catalog),
      inject: [INGREDIENT_CATALOG],
    },
  ],
})
export class RecipesModule {}
