import {
  collectionCoverPageResponseSchema,
  collectionListResponseSchema,
  collectionRequestSchema,
  collectionResponseSchema,
  pageQuerySchema,
  recipeCollectionsResponseSchema,
  replaceCollectionRequestSchema,
  saveInCollectionsRequestSchema,
  type CollectionCoverPageResponse,
  type CollectionListResponse,
  type CollectionRequest,
  type CollectionResponse,
  type PageQuery,
  type RecipeCollectionsResponse,
  type ReplaceCollectionRequest,
  type SaveInCollectionsRequest,
} from '@cocotta/contracts';
import {
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  Put,
  SerializeOptions,
  StandardSchemaSerializerInterceptor,
  UseInterceptors,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiCreatedResponse,
  ApiNoContentResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiTooManyRequestsResponse,
} from '@nestjs/swagger';

import { CurrentAccount } from '../../../shared/auth/current-account.decorator.js';
import type { SignedInAccount } from '../../../shared/auth/signed-in-account.js';
import { ContractBody } from '../../../shared/http/contract-body.js';
import { ContractQuery } from '../../../shared/http/contract-query.js';
import { API_ERROR } from '../../../shared/openapi/authorization.js';
import { CreateCollection } from '../../application/use-cases/create-collection.js';
import { DeleteCollection } from '../../application/use-cases/delete-collection.js';
import { GetMyCollection } from '../../application/use-cases/get-my-collection.js';
import { ListCollectionCovers } from '../../application/use-cases/list-collection-covers.js';
import { ListMyCollections } from '../../application/use-cases/list-my-collections.js';
import { ReplaceCollection } from '../../application/use-cases/replace-collection.js';
import { SaveInCollections } from '../../application/use-cases/save-in-collections.js';

const INVALID = {
  description:
    'The body is not the one of the contract (REQUEST_BODY_INVALID), or the collection breaks a ' +
    'rule of the domain (COLLECTION_INVALID): the web checks the same rules first.',
  schema: API_ERROR,
};
const NOT_FOUND = {
  description:
    'The account has no such collection (COLLECTION_NOT_FOUND). One of someone else answers the ' +
    'same, so nobody learns that it exists.',
  schema: API_ERROR,
};
const QUERY_INVALID = {
  description: 'The query is not the one of the contract (REQUEST_QUERY_INVALID).',
  schema: API_ERROR,
};
const DAILY_FULL = {
  description:
    'The account already created 50 collections in the last 24 hours (COLLECTIONS_DAILY_FULL, ' +
    'D-RATELIMIT). Deleting one gives its place back. `Retry-After` says in how many seconds the ' +
    'next place frees.',
  schema: API_ERROR,
};

/** The collections of the session (UXP-4 and UXP-5, ADR-0019). The account never comes in the request. */
@Controller()
// Checks each response against the contract at run time, and answers 500 if it does not match.
@UseInterceptors(StandardSchemaSerializerInterceptor)
@SerializeOptions({ schema: collectionResponseSchema })
export class CollectionsController {
  constructor(
    private readonly listMyCollections: ListMyCollections,
    private readonly getMyCollection: GetMyCollection,
    private readonly listCollectionCovers: ListCollectionCovers,
    private readonly createCollection: CreateCollection,
    private readonly replaceCollection: ReplaceCollection,
    private readonly deleteCollection: DeleteCollection,
    private readonly saveInCollections: SaveInCollections,
  ) {}

  @Get('collections')
  @SerializeOptions({ schema: collectionListResponseSchema })
  @ApiOkResponse({
    description: 'Every collection of the account, the last one created first.',
    standardSchema: collectionListResponseSchema,
  })
  async list(@CurrentAccount() account: SignedInAccount): Promise<CollectionListResponse> {
    return { collections: await this.listMyCollections.execute(account) };
  }

  @Post('collections')
  @ApiCreatedResponse({
    description: 'The collection as it was stored, with no recipes yet.',
    standardSchema: collectionResponseSchema,
  })
  @ApiBadRequestResponse(INVALID)
  @ApiTooManyRequestsResponse(DAILY_FULL)
  create(
    @CurrentAccount() account: SignedInAccount,
    @ContractBody(collectionRequestSchema) collection: CollectionRequest,
  ): Promise<CollectionResponse> {
    return this.createCollection.execute(account, collection);
  }

  @Get('collections/:id')
  @ApiOkResponse({
    description:
      'A collection of the account with its recipes, the last one saved first and twenty at most, and ' +
      'where the next page starts. One that was deleted, or that its author made private, comes with ' +
      'nothing but its id, so that it can be taken out.',
    standardSchema: collectionResponseSchema,
  })
  @ApiBadRequestResponse(QUERY_INVALID)
  @ApiNotFoundResponse(NOT_FOUND)
  read(
    @CurrentAccount() account: SignedInAccount,
    @Param('id') id: string,
    @ContractQuery(pageQuerySchema) { after }: PageQuery,
  ): Promise<CollectionResponse> {
    return this.getMyCollection.execute(account, id, after);
  }

  @Get('collections/:id/covers')
  @SerializeOptions({ schema: collectionCoverPageResponseSchema })
  @ApiOkResponse({
    description:
      'The recipes of a collection of the account that can represent it, twenty at most: the public ' +
      'ones with a photo. The one that does it now comes first, chosen or not, and then the last one ' +
      'saved first.',
    standardSchema: collectionCoverPageResponseSchema,
  })
  @ApiBadRequestResponse(QUERY_INVALID)
  @ApiNotFoundResponse(NOT_FOUND)
  covers(
    @CurrentAccount() account: SignedInAccount,
    @Param('id') id: string,
    @ContractQuery(pageQuerySchema) { after }: PageQuery,
  ): Promise<CollectionCoverPageResponse> {
    return this.listCollectionCovers.execute(account, id, after);
  }

  @Put('collections/:id')
  @ApiOkResponse({
    description:
      'The collection with its new name, description and visibility. A `cover` is the recipe whose ' +
      'photo represents it while it is in the collection, is public and has a photo. Without it, the ' +
      'one that there was stays.',
    standardSchema: collectionResponseSchema,
  })
  @ApiBadRequestResponse(INVALID)
  @ApiNotFoundResponse(NOT_FOUND)
  replace(
    @CurrentAccount() account: SignedInAccount,
    @Param('id') id: string,
    @ContractBody(replaceCollectionRequestSchema) collection: ReplaceCollectionRequest,
  ): Promise<CollectionResponse> {
    return this.replaceCollection.execute(account, id, collection);
  }

  @Delete('collections/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiNoContentResponse({ description: 'The collection is gone, and its recipes stay.' })
  @ApiNotFoundResponse(NOT_FOUND)
  async delete(@CurrentAccount() account: SignedInAccount, @Param('id') id: string): Promise<void> {
    await this.deleteCollection.execute(account, id);
  }

  @Get('recipes/:id/collections')
  @SerializeOptions({ schema: recipeCollectionsResponseSchema })
  @ApiOkResponse({
    description:
      'Every collection of the account, and whether each one has the recipe. A recipe that the ' +
      'account cannot see answers the same as one that it never saved.',
    standardSchema: recipeCollectionsResponseSchema,
  })
  async listFor(
    @CurrentAccount() account: SignedInAccount,
    @Param('id') id: string,
  ): Promise<RecipeCollectionsResponse> {
    return { collections: await this.listMyCollections.executeFor(account, id) };
  }

  @Patch('recipes/:id/collections')
  @SerializeOptions({ schema: recipeCollectionsResponseSchema })
  @ApiOkResponse({
    description:
      'Every collection of the account after putting the recipe in some and taking it out of others, ' +
      'all at once.',
    standardSchema: recipeCollectionsResponseSchema,
  })
  @ApiBadRequestResponse(INVALID)
  @ApiNotFoundResponse({
    description:
      'Nothing changed: the account has no such collection (COLLECTION_NOT_FOUND), or it cannot see ' +
      'the recipe that it wants to add (RECIPE_NOT_FOUND).',
    schema: API_ERROR,
  })
  @ApiTooManyRequestsResponse(DAILY_FULL)
  async save(
    @CurrentAccount() account: SignedInAccount,
    @Param('id') id: string,
    @ContractBody(saveInCollectionsRequestSchema) changes: SaveInCollectionsRequest,
  ): Promise<RecipeCollectionsResponse> {
    return { collections: await this.saveInCollections.execute(account, id, changes) };
  }
}
