import {
  pageQuerySchema,
  publishRecipeRequestSchema,
  recipeListResponseSchema,
  recipeRequestSchema,
  recipeResponseSchema,
  replaceRecipeRequestSchema,
  type PublishRecipeRequest,
  type RecipeListResponse,
  type RecipeRequest,
  type RecipeResponse,
  type ReplaceRecipeRequest,
  type PageQuery,
} from '@cocotta/contracts';
import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Put,
  SerializeOptions,
  StandardSchemaSerializerInterceptor,
  UseInterceptors,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiTooManyRequestsResponse,
  ApiBody,
  ApiConflictResponse,
  ApiConsumes,
  ApiCreatedResponse,
  ApiNoContentResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiPayloadTooLargeResponse,
  ApiRequestTimeoutResponse,
  ApiServiceUnavailableResponse,
  ApiUnprocessableEntityResponse,
  ApiUnsupportedMediaTypeResponse,
} from '@nestjs/swagger';

import { CurrentAccount } from '../../../shared/auth/current-account.decorator.js';
import type { SignedInAccount } from '../../../shared/auth/signed-in-account.js';
import { ContractBody } from '../../../shared/http/contract-body.js';
import { ContractQuery } from '../../../shared/http/contract-query.js';
import { photoUpload } from '../../../shared/http/photo-body.js';
import { API_ERROR } from '../../../shared/openapi/authorization.js';
import { CreateRecipe } from '../../application/use-cases/create-recipe.js';
import { DeleteRecipe } from '../../application/use-cases/delete-recipe.js';
import { GetMyRecipe } from '../../application/use-cases/get-my-recipe.js';
import { ListMyRecipes } from '../../application/use-cases/list-my-recipes.js';
import { PublishRecipe } from '../../application/use-cases/publish-recipe.js';
import { RemoveRecipePhoto } from '../../application/use-cases/remove-recipe-photo.js';
import { ReplaceRecipe } from '../../application/use-cases/replace-recipe.js';
import { SetRecipePhoto } from '../../application/use-cases/set-recipe-photo.js';
import { UnpublishRecipe } from '../../application/use-cases/unpublish-recipe.js';

const INVALID = {
  description:
    'The body is not the one of the contract (REQUEST_BODY_INVALID), or the recipe breaks a rule ' +
    'of the domain (RECIPE_INVALID): the web checks the same rules first, each one in its field.',
  schema: API_ERROR,
};
const NOT_FOUND = {
  description:
    'The account has no such recipe (RECIPE_NOT_FOUND). One of someone else answers the same, so ' +
    'nobody learns that it exists.',
  schema: API_ERROR,
};

/** The recipes of the session, private or public (UXP-1, ADR-0015, ADR-0018). The account never comes in the request. */
@Controller('recipes')
// Checks each response against the contract at run time, and answers 500 if it does not match.
@UseInterceptors(StandardSchemaSerializerInterceptor)
@SerializeOptions({ schema: recipeResponseSchema })
export class RecipesController {
  constructor(
    private readonly createRecipe: CreateRecipe,
    private readonly replaceRecipe: ReplaceRecipe,
    private readonly getMyRecipe: GetMyRecipe,
    private readonly listMyRecipes: ListMyRecipes,
    private readonly deleteRecipe: DeleteRecipe,
    private readonly setRecipePhoto: SetRecipePhoto,
    private readonly removeRecipePhoto: RemoveRecipePhoto,
    private readonly publishRecipe: PublishRecipe,
    private readonly unpublishRecipe: UnpublishRecipe,
  ) {}

  @Get()
  @SerializeOptions({ schema: recipeListResponseSchema })
  @ApiOkResponse({
    description:
      'The recipes of the account, the last one saved first and twenty at most, with where the next ' +
      'page starts and how many there are in all.',
    standardSchema: recipeListResponseSchema,
  })
  @ApiBadRequestResponse({
    description: 'The query is not the one of the contract (REQUEST_QUERY_INVALID).',
    schema: API_ERROR,
  })
  list(
    @CurrentAccount() account: SignedInAccount,
    @ContractQuery(pageQuerySchema) { after }: PageQuery,
  ): Promise<RecipeListResponse> {
    return this.listMyRecipes.execute(account, after);
  }

  @Post()
  @ApiCreatedResponse({
    description:
      'The recipe as it was stored, private, with the allergens that its ingredients declare and ' +
      'those that the author adds. It only needs a title and an ingredient.',
    standardSchema: recipeResponseSchema,
  })
  @ApiBadRequestResponse(INVALID)
  @ApiTooManyRequestsResponse({
    description:
      'The account already created 50 recipes in the last 24 hours (RECIPES_DAILY_FULL, ' +
      'D-RATELIMIT). Deleting one gives its place back. `Retry-After` says in how many seconds the ' +
      'next place frees.',
    schema: API_ERROR,
  })
  create(
    @CurrentAccount() account: SignedInAccount,
    @ContractBody(recipeRequestSchema) recipe: RecipeRequest,
  ): Promise<RecipeResponse> {
    return this.createRecipe.execute(account, recipe);
  }

  @Get(':id')
  @ApiOkResponse({
    description: 'A recipe of the account, with the allergens that the list gives today.',
    standardSchema: recipeResponseSchema,
  })
  @ApiNotFoundResponse(NOT_FOUND)
  read(
    @CurrentAccount() account: SignedInAccount,
    @Param('id') id: string,
  ): Promise<RecipeResponse> {
    return this.getMyRecipe.execute(account, id);
  }

  @Put(':id')
  @ApiOkResponse({
    description:
      'The recipe after replacing it whole: what the body leaves empty is empty now. If two ' +
      'versions arrive at once, the last one stays, never a mix of both.',
    standardSchema: recipeResponseSchema,
  })
  @ApiBadRequestResponse(INVALID)
  @ApiNotFoundResponse(NOT_FOUND)
  @ApiConflictResponse({
    description:
      'Only of a public recipe. The new version lacks the steps or the difficulty ' +
      '(RECIPE_NOT_PUBLISHABLE), or its ingredients or its added allergens change and nobody ' +
      'reviewed them (ALLERGENS_NOT_REVIEWED). The recipe stays as it was.',
    schema: API_ERROR,
  })
  replace(
    @CurrentAccount() account: SignedInAccount,
    @Param('id') id: string,
    @ContractBody(replaceRecipeRequestSchema) recipe: ReplaceRecipeRequest,
  ): Promise<RecipeResponse> {
    return this.replaceRecipe.execute(account, id, recipe);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiNoContentResponse({ description: 'The recipe is deleted for good, with its photo.' })
  @ApiNotFoundResponse(NOT_FOUND)
  async remove(@CurrentAccount() account: SignedInAccount, @Param('id') id: string): Promise<void> {
    await this.deleteRecipe.execute(account, id);
  }

  @Put(':id/publication')
  @ApiOkResponse({
    description:
      'The recipe, which anyone can see from now on, with the allergens that the body gives to its ' +
      'ingredients. It also works on one that was already public.',
    standardSchema: recipeResponseSchema,
  })
  @ApiBadRequestResponse({
    description: 'The body is not the one of the contract (REQUEST_BODY_INVALID).',
    schema: API_ERROR,
  })
  @ApiNotFoundResponse(NOT_FOUND)
  @ApiConflictResponse({
    description:
      'The recipe lacks the steps or the difficulty (RECIPE_NOT_PUBLISHABLE), nobody reviewed its ' +
      'allergens (ALLERGENS_NOT_REVIEWED), or its ingredients are no longer those of the body ' +
      '(RECIPE_CHANGED). The recipe stays as it was.',
    schema: API_ERROR,
  })
  publish(
    @CurrentAccount() account: SignedInAccount,
    @Param('id') id: string,
    @ContractBody(publishRecipeRequestSchema) review: PublishRecipeRequest,
  ): Promise<RecipeResponse> {
    return this.publishRecipe.execute(account, id, review);
  }

  @Delete(':id/publication')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiNoContentResponse({ description: 'Only its author sees the recipe, public before or not.' })
  @ApiNotFoundResponse(NOT_FOUND)
  async unpublish(
    @CurrentAccount() account: SignedInAccount,
    @Param('id') id: string,
  ): Promise<void> {
    await this.unpublishRecipe.execute(account, id);
  }

  // The image is the whole body, with no form around it (ADR-0016).
  @Put(':id/photo')
  @ApiConsumes('application/octet-stream')
  @ApiBody({ required: true, schema: { type: 'string', format: 'binary' } })
  @ApiOkResponse({
    description:
      'The recipe with its new photo, in place of the one it had. Only two copies are kept, with no ' +
      'metadata, and each link to them works for an hour at most (D-PHOTOS).',
    standardSchema: recipeResponseSchema,
  })
  @ApiNotFoundResponse(NOT_FOUND)
  @ApiPayloadTooLargeResponse({
    description: 'The photo has more than 10 MB (PHOTO_TOO_LARGE).',
    schema: API_ERROR,
  })
  @ApiRequestTimeoutResponse({
    description: 'The photo stopped arriving (PHOTO_UPLOAD_INCOMPLETE).',
    schema: API_ERROR,
  })
  @ApiTooManyRequestsResponse({
    description:
      'The account already stored 100 photos in the last 24 hours (PHOTOS_DAILY_FULL, D-RATELIMIT). ' +
      'Taking one out does not give its place back. `Retry-After` says in how many seconds the ' +
      'next place frees.',
    schema: API_ERROR,
  })
  @ApiUnsupportedMediaTypeResponse({
    description:
      'The content is not a JPEG, a PNG or a WebP, whatever its type says (PHOTO_FORMAT_UNSUPPORTED).',
    schema: API_ERROR,
  })
  @ApiUnprocessableEntityResponse({
    description:
      'The image is cut or broken, or too much to open: more than 50 megapixels, or some 33 if it is ' +
      'progressive (PHOTO_UNREADABLE).',
    schema: API_ERROR,
  })
  // The guard adds its own 503, when the token could not be verified.
  @ApiServiceUnavailableResponse({
    description:
      'The storage did not answer (PHOTO_STORAGE_UNAVAILABLE), or this instance was already ' +
      'receiving the eight photos it takes at once, or two of this account (PHOTO_BUSY). The recipe ' +
      'stays as it was, and ' +
      'trying again later can work.',
    schema: API_ERROR,
  })
  setPhoto(
    @CurrentAccount() account: SignedInAccount,
    @Param('id') id: string,
    @Body() body: unknown,
  ): Promise<RecipeResponse> {
    return this.setRecipePhoto.execute(account, id, photoUpload(body));
  }

  @Delete(':id/photo')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiNoContentResponse({ description: 'The recipe has no photo, whether it had one or not.' })
  @ApiNotFoundResponse(NOT_FOUND)
  async removePhoto(
    @CurrentAccount() account: SignedInAccount,
    @Param('id') id: string,
  ): Promise<void> {
    await this.removeRecipePhoto.execute(account, id);
  }
}
