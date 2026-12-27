import { randomUUID } from 'node:crypto';

import { Logger, Module, type OnModuleInit } from '@nestjs/common';
import { HttpAdapterHost } from '@nestjs/core';
import type { FastifyAdapter } from '@nestjs/platform-fastify';
import type { Kysely } from 'kysely';

import type { Database } from '../shared/database/database.js';
import { DATABASE } from '../shared/database/database.module.js';
import { acceptPhotoBodies } from '../shared/http/photo-body.js';
import { IngredientsController } from './adapters/http/ingredients.controller.js';
import { PublicController } from './adapters/http/public.controller.js';
import { RecipesController } from './adapters/http/recipes.controller.js';
import { SharpImageProcessor } from './adapters/images/sharp-image-processor.js';
import { KyselyDiscardedPhotos } from './adapters/persistence/kysely-discarded-photos.js';
import { KyselyIngredientCatalog } from './adapters/persistence/kysely-ingredient-catalog.js';
import { KyselyPhotoUploads } from './adapters/persistence/kysely-photo-uploads.js';
import { KyselyPublicRecipes } from './adapters/persistence/kysely-public-recipes.js';
import { KyselyRecipeRepository } from './adapters/persistence/kysely-recipe-repository.js';
import { DISCARDED_PHOTOS, type DiscardedPhotos } from './application/ports/discarded-photos.js';
import { IMAGE_PROCESSOR, type ImageProcessor } from './application/ports/image-processor.js';
import {
  INGREDIENT_CATALOG,
  type IngredientCatalog,
} from './application/ports/ingredient-catalog.js';
import { OBJECT_STORAGE, type ObjectStorage } from './application/ports/object-storage.js';
import { PHOTO_UPLOADS, type PhotoUploads } from './application/ports/photo-uploads.js';
import { PUBLIC_RECIPES, type PublicRecipes } from './application/ports/public-recipes.js';
import { RECIPE_REPOSITORY, type RecipeRepository } from './application/ports/recipe-repository.js';
import { CreateRecipe } from './application/use-cases/create-recipe.js';
import { DeleteRecipe } from './application/use-cases/delete-recipe.js';
import { EmptyPhotoBin } from './application/use-cases/empty-photo-bin.js';
import { GetMyRecipe } from './application/use-cases/get-my-recipe.js';
import { GetPublicProfile } from './application/use-cases/get-public-profile.js';
import { GetPublicRecipe } from './application/use-cases/get-public-recipe.js';
import { ListMyRecipes } from './application/use-cases/list-my-recipes.js';
import { ListPublicRecipes } from './application/use-cases/list-public-recipes.js';
import { SearchPublicRecipes } from './application/use-cases/search-public-recipes.js';
import { PublishRecipe } from './application/use-cases/publish-recipe.js';
import { ReceivePhoto } from './application/use-cases/receive-photo.js';
import { RecipeViews } from './application/use-cases/recipe-view.js';
import { RemoveRecipePhoto } from './application/use-cases/remove-recipe-photo.js';
import { ReplaceRecipe } from './application/use-cases/replace-recipe.js';
import { SearchIngredients } from './application/use-cases/search-ingredients.js';
import { SetRecipePhoto } from './application/use-cases/set-recipe-photo.js';
import { UnpublishRecipe } from './application/use-cases/unpublish-recipe.js';

/**
 * The recipes of Cocotta, the curated list of ingredients that they are made of (ADR-0015) and their
 * photos (ADR-0016). The pool and the storage come from the global modules of `AppModule.forRoot`.
 */
@Module({
  controllers: [IngredientsController, PublicController, RecipesController],
  providers: [
    {
      provide: INGREDIENT_CATALOG,
      useFactory: (db: Kysely<Database>) => new KyselyIngredientCatalog(db),
      inject: [DATABASE],
    },
    {
      provide: RECIPE_REPOSITORY,
      useFactory: (db: Kysely<Database>) => new KyselyRecipeRepository(db),
      inject: [DATABASE],
    },
    {
      provide: PUBLIC_RECIPES,
      useFactory: (db: Kysely<Database>) => new KyselyPublicRecipes(db),
      inject: [DATABASE],
    },
    {
      provide: DISCARDED_PHOTOS,
      useFactory: (db: Kysely<Database>) => new KyselyDiscardedPhotos(db),
      inject: [DATABASE],
    },
    {
      provide: PHOTO_UPLOADS,
      useFactory: (db: Kysely<Database>) => new KyselyPhotoUploads(db),
      inject: [DATABASE],
    },
    { provide: IMAGE_PROCESSOR, useFactory: () => new SharpImageProcessor() },
    {
      provide: SearchIngredients,
      useFactory: (catalog: IngredientCatalog) => new SearchIngredients(catalog),
      inject: [INGREDIENT_CATALOG],
    },
    {
      provide: RecipeViews,
      useFactory: (storage: ObjectStorage) => new RecipeViews(storage),
      inject: [OBJECT_STORAGE],
    },
    {
      provide: EmptyPhotoBin,
      useFactory: (discarded: DiscardedPhotos, storage: ObjectStorage) => {
        const logger = new Logger(EmptyPhotoBin.name);
        return new EmptyPhotoBin(discarded, storage, () => {
          logger.error(
            'Could not delete every discarded photo. They stay noted for the next time.',
          );
        });
      },
      inject: [DISCARDED_PHOTOS, OBJECT_STORAGE],
    },
    {
      provide: CreateRecipe,
      useFactory: (recipes: RecipeRepository, views: RecipeViews) =>
        new CreateRecipe(recipes, views),
      inject: [RECIPE_REPOSITORY, RecipeViews],
    },
    {
      provide: ReplaceRecipe,
      useFactory: (recipes: RecipeRepository, views: RecipeViews) =>
        new ReplaceRecipe(recipes, views),
      inject: [RECIPE_REPOSITORY, RecipeViews],
    },
    {
      provide: GetMyRecipe,
      useFactory: (recipes: RecipeRepository, views: RecipeViews) =>
        new GetMyRecipe(recipes, views),
      inject: [RECIPE_REPOSITORY, RecipeViews],
    },
    {
      provide: ListMyRecipes,
      useFactory: (recipes: RecipeRepository, views: RecipeViews) =>
        new ListMyRecipes(recipes, views),
      inject: [RECIPE_REPOSITORY, RecipeViews],
    },
    {
      provide: SearchPublicRecipes,
      useFactory: (recipes: PublicRecipes, views: RecipeViews) =>
        new SearchPublicRecipes(recipes, views),
      inject: [PUBLIC_RECIPES, RecipeViews],
    },
    {
      provide: ListPublicRecipes,
      useFactory: (recipes: PublicRecipes, views: RecipeViews) =>
        new ListPublicRecipes(recipes, views),
      inject: [PUBLIC_RECIPES, RecipeViews],
    },
    {
      provide: GetPublicRecipe,
      useFactory: (recipes: PublicRecipes, views: RecipeViews) =>
        new GetPublicRecipe(recipes, views),
      inject: [PUBLIC_RECIPES, RecipeViews],
    },
    {
      provide: GetPublicProfile,
      useFactory: (recipes: PublicRecipes, views: RecipeViews) =>
        new GetPublicProfile(recipes, views),
      inject: [PUBLIC_RECIPES, RecipeViews],
    },
    {
      provide: DeleteRecipe,
      useFactory: (recipes: RecipeRepository, bin: EmptyPhotoBin) => new DeleteRecipe(recipes, bin),
      inject: [RECIPE_REPOSITORY, EmptyPhotoBin],
    },
    {
      provide: PublishRecipe,
      useFactory: (recipes: RecipeRepository, views: RecipeViews) =>
        new PublishRecipe(recipes, views),
      inject: [RECIPE_REPOSITORY, RecipeViews],
    },
    {
      provide: UnpublishRecipe,
      useFactory: (recipes: RecipeRepository) => new UnpublishRecipe(recipes),
      inject: [RECIPE_REPOSITORY],
    },
    {
      provide: ReceivePhoto,
      useFactory: (
        discarded: DiscardedPhotos,
        images: ImageProcessor,
        storage: ObjectStorage,
        bin: EmptyPhotoBin,
        uploads: PhotoUploads,
      ) => new ReceivePhoto(discarded, images, storage, bin, randomUUID, uploads),
      inject: [DISCARDED_PHOTOS, IMAGE_PROCESSOR, OBJECT_STORAGE, EmptyPhotoBin, PHOTO_UPLOADS],
    },
    {
      provide: SetRecipePhoto,
      useFactory: (recipes: RecipeRepository, receive: ReceivePhoto, views: RecipeViews) =>
        new SetRecipePhoto(recipes, receive, views),
      inject: [RECIPE_REPOSITORY, ReceivePhoto, RecipeViews],
    },
    {
      provide: RemoveRecipePhoto,
      useFactory: (recipes: RecipeRepository, bin: EmptyPhotoBin) =>
        new RemoveRecipePhoto(recipes, bin),
      inject: [RECIPE_REPOSITORY, EmptyPhotoBin],
    },
  ],
  // The first two, for the photo of a person and for deleting an account, which leaves the photos of its
  // recipes behind. The third, also for the collections, which show the same cards.
  exports: [EmptyPhotoBin, ReceivePhoto, RecipeViews],
})
export class RecipesModule implements OnModuleInit {
  constructor(private readonly host: HttpAdapterHost<FastifyAdapter>) {}

  onModuleInit(): void {
    acceptPhotoBodies(this.host.httpAdapter.getInstance());
  }
}
