import {
  publicProfileResponseSchema,
  publicRecipeListResponseSchema,
  publicRecipeResponseSchema,
  publicRecipesQuerySchema,
  recipeSearchRequestSchema,
  recipeSearchResponseSchema,
  type PublicProfileResponse,
  type PublicRecipeListResponse,
  type PublicRecipeResponse,
  type PublicRecipesQuery,
  type RecipeSearchRequest,
  type RecipeSearchResponse,
} from '@cocotta/contracts';
import {
  Controller,
  Get,
  Header,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  SerializeOptions,
  StandardSchemaSerializerInterceptor,
  UseInterceptors,
} from '@nestjs/common';
import { ApiBadRequestResponse, ApiNotFoundResponse, ApiOkResponse } from '@nestjs/swagger';

import { Public } from '../../../shared/auth/access.js';
import { ContractBody } from '../../../shared/http/contract-body.js';
import { ContractQuery } from '../../../shared/http/contract-query.js';
import { API_ERROR } from '../../../shared/openapi/authorization.js';
import { GetPublicProfile } from '../../application/use-cases/get-public-profile.js';
import { GetPublicRecipe } from '../../application/use-cases/get-public-recipe.js';
import { ListPublicRecipes } from '../../application/use-cases/list-public-recipes.js';
import { SearchPublicRecipes } from '../../application/use-cases/search-public-recipes.js';

/**
 * What anyone reads, with a session or without it (D-PUBLICREAD, ADR-0018). No answer is stored on its
 * way: a recipe that its author makes private is gone in the next request.
 */
@Controller('public')
// Checks each response against the contract at run time, and answers 500 if it does not match.
@UseInterceptors(StandardSchemaSerializerInterceptor)
export class PublicController {
  constructor(
    private readonly listPublicRecipes: ListPublicRecipes,
    private readonly searchPublicRecipes: SearchPublicRecipes,
    private readonly getPublicRecipe: GetPublicRecipe,
    private readonly getPublicProfile: GetPublicProfile,
  ) {}

  @Public()
  @Get('recipes')
  @Header('Cache-Control', 'no-store')
  @SerializeOptions({ schema: publicRecipeListResponseSchema })
  @ApiOkResponse({
    description:
      'The published recipes, the last one first and twenty at most, with where the next page starts.',
    standardSchema: publicRecipeListResponseSchema,
  })
  @ApiBadRequestResponse({
    description: 'The query is not the one of the contract (REQUEST_QUERY_INVALID).',
    schema: API_ERROR,
  })
  list(
    @ContractQuery(publicRecipesQuerySchema) query: PublicRecipesQuery,
  ): Promise<PublicRecipeListResponse> {
    return this.listPublicRecipes.execute(query);
  }

  @Public()
  @Post('recipes/search')
  @HttpCode(HttpStatus.OK)
  @Header('Cache-Control', 'no-store')
  @SerializeOptions({ schema: recipeSearchResponseSchema })
  @ApiOkResponse({
    description:
      'The published recipes that have the text and pass every filter, as the list gives them, and how ' +
      'many there are in all.',
    standardSchema: recipeSearchResponseSchema,
  })
  @ApiBadRequestResponse({
    description: 'The body is not the one of the contract (REQUEST_BODY_INVALID).',
    schema: API_ERROR,
  })
  search(
    @ContractBody(recipeSearchRequestSchema) search: RecipeSearchRequest,
  ): Promise<RecipeSearchResponse> {
    return this.searchPublicRecipes.execute(search);
  }

  @Public()
  @Get('recipes/:id')
  @Header('Cache-Control', 'no-store')
  @SerializeOptions({ schema: publicRecipeResponseSchema })
  @ApiOkResponse({
    description:
      'A published recipe, with the alias of its author, or null if that account was deleted.',
    standardSchema: publicRecipeResponseSchema,
  })
  @ApiNotFoundResponse({
    description:
      'Nobody can see such a recipe (RECIPE_NOT_FOUND). A private one, a deleted one and one that ' +
      'never was answer the same.',
    schema: API_ERROR,
  })
  read(@Param('id') id: string): Promise<PublicRecipeResponse> {
    return this.getPublicRecipe.execute(id);
  }

  @Public()
  @Get('profiles/:alias')
  @Header('Cache-Control', 'no-store')
  @SerializeOptions({ schema: publicProfileResponseSchema })
  @ApiOkResponse({
    description:
      'The alias, and how many recipes it has published: none, if it only has a public collection.',
    standardSchema: publicProfileResponseSchema,
  })
  @ApiNotFoundResponse({
    description:
      'Nobody with that alias has published anything (PROFILE_NOT_FOUND). An alias that never was, a ' +
      'retired one and that of a deleted account answer the same.',
    schema: API_ERROR,
  })
  profile(@Param('alias') alias: string): Promise<PublicProfileResponse> {
    return this.getPublicProfile.execute(alias);
  }
}
