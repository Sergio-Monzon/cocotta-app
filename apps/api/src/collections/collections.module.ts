import { Module } from '@nestjs/common';
import type { Kysely } from 'kysely';

import { RecipeViews } from '../recipes/application/use-cases/recipe-view.js';
import { RecipesModule } from '../recipes/recipes.module.js';
import type { Database } from '../shared/database/database.js';
import { DATABASE } from '../shared/database/database.module.js';
import { CollectionsController } from './adapters/http/collections.controller.js';
import { PublicCollectionsController } from './adapters/http/public-collections.controller.js';
import { KyselyCollectionRepository } from './adapters/persistence/kysely-collection-repository.js';
import { KyselyPublicCollections } from './adapters/persistence/kysely-public-collections.js';
import {
  COLLECTION_REPOSITORY,
  type CollectionRepository,
} from './application/ports/collection-repository.js';
import {
  PUBLIC_COLLECTIONS,
  type PublicCollections,
} from './application/ports/public-collections.js';
import { CreateCollection } from './application/use-cases/create-collection.js';
import { DeleteCollection } from './application/use-cases/delete-collection.js';
import { GetMyCollection } from './application/use-cases/get-my-collection.js';
import { ListCollectionCovers } from './application/use-cases/list-collection-covers.js';
import { ListMyCollections } from './application/use-cases/list-my-collections.js';
import { ReadPublicCollections } from './application/use-cases/read-public-collections.js';
import { ReplaceCollection } from './application/use-cases/replace-collection.js';
import { SaveInCollections } from './application/use-cases/save-in-collections.js';

/** The collections of recipes (ADR-0019). Each recipe looks as `RecipesModule` shows it. */
@Module({
  imports: [RecipesModule],
  controllers: [CollectionsController, PublicCollectionsController],
  providers: [
    {
      provide: COLLECTION_REPOSITORY,
      useFactory: (db: Kysely<Database>) => new KyselyCollectionRepository(db),
      inject: [DATABASE],
    },
    {
      provide: PUBLIC_COLLECTIONS,
      useFactory: (db: Kysely<Database>) => new KyselyPublicCollections(db),
      inject: [DATABASE],
    },
    {
      provide: ReadPublicCollections,
      useFactory: (collections: PublicCollections, views: RecipeViews) =>
        new ReadPublicCollections(collections, views),
      inject: [PUBLIC_COLLECTIONS, RecipeViews],
    },
    {
      provide: ListMyCollections,
      useFactory: (collections: CollectionRepository) => new ListMyCollections(collections),
      inject: [COLLECTION_REPOSITORY],
    },
    {
      provide: GetMyCollection,
      useFactory: (collections: CollectionRepository, views: RecipeViews) =>
        new GetMyCollection(collections, views),
      inject: [COLLECTION_REPOSITORY, RecipeViews],
    },
    {
      provide: ListCollectionCovers,
      useFactory: (collections: CollectionRepository, views: RecipeViews) =>
        new ListCollectionCovers(collections, views),
      inject: [COLLECTION_REPOSITORY, RecipeViews],
    },
    {
      provide: CreateCollection,
      useFactory: (collections: CollectionRepository) => new CreateCollection(collections),
      inject: [COLLECTION_REPOSITORY],
    },
    {
      provide: ReplaceCollection,
      useFactory: (collections: CollectionRepository, getMyCollection: GetMyCollection) =>
        new ReplaceCollection(collections, getMyCollection),
      inject: [COLLECTION_REPOSITORY, GetMyCollection],
    },
    {
      provide: DeleteCollection,
      useFactory: (collections: CollectionRepository) => new DeleteCollection(collections),
      inject: [COLLECTION_REPOSITORY],
    },
    {
      provide: SaveInCollections,
      useFactory: (collections: CollectionRepository) => new SaveInCollections(collections),
      inject: [COLLECTION_REPOSITORY],
    },
  ],
})
export class CollectionsModule {}
