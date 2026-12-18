import { Module } from '@nestjs/common';
import type { Kysely } from 'kysely';

import type { Database } from '../shared/database/database.js';
import { DATABASE } from '../shared/database/database.module.js';
import { IngredientsController } from './adapters/http/ingredients.controller.js';
import { RecipesController } from './adapters/http/recipes.controller.js';
import { KyselyIngredientCatalog } from './adapters/persistence/kysely-ingredient-catalog.js';
import { KyselyRecipeRepository } from './adapters/persistence/kysely-recipe-repository.js';
import {
  INGREDIENT_CATALOG,
  type IngredientCatalog,
} from './application/ports/ingredient-catalog.js';
import { RECIPE_REPOSITORY, type RecipeRepository } from './application/ports/recipe-repository.js';
import { CreateRecipe } from './application/use-cases/create-recipe.js';
import { DeleteRecipe } from './application/use-cases/delete-recipe.js';
import { GetMyRecipe } from './application/use-cases/get-my-recipe.js';
import { ListMyRecipes } from './application/use-cases/list-my-recipes.js';
import { ReplaceRecipe } from './application/use-cases/replace-recipe.js';
import { SearchIngredients } from './application/use-cases/search-ingredients.js';

/** The recipes of Cocotta, and the curated list of ingredients that they are made of (ADR-0015). */
@Module({
  controllers: [IngredientsController, RecipesController],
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
    {
      provide: RECIPE_REPOSITORY,
      useFactory: (db: Kysely<Database>) => new KyselyRecipeRepository(db),
      inject: [DATABASE],
    },
    {
      provide: CreateRecipe,
      useFactory: (recipes: RecipeRepository) => new CreateRecipe(recipes),
      inject: [RECIPE_REPOSITORY],
    },
    {
      provide: ReplaceRecipe,
      useFactory: (recipes: RecipeRepository) => new ReplaceRecipe(recipes),
      inject: [RECIPE_REPOSITORY],
    },
    {
      provide: GetMyRecipe,
      useFactory: (recipes: RecipeRepository) => new GetMyRecipe(recipes),
      inject: [RECIPE_REPOSITORY],
    },
    {
      provide: ListMyRecipes,
      useFactory: (recipes: RecipeRepository) => new ListMyRecipes(recipes),
      inject: [RECIPE_REPOSITORY],
    },
    {
      provide: DeleteRecipe,
      useFactory: (recipes: RecipeRepository) => new DeleteRecipe(recipes),
      inject: [RECIPE_REPOSITORY],
    },
  ],
})
export class RecipesModule {}
