import {
  ingredientSearchQuerySchema,
  ingredientSearchResponseSchema,
  type IngredientSearchQuery,
  type IngredientSearchResponse,
} from '@cocotta/contracts';
import {
  Controller,
  Get,
  SerializeOptions,
  StandardSchemaSerializerInterceptor,
  UseInterceptors,
} from '@nestjs/common';
import { ApiBadRequestResponse, ApiOkResponse } from '@nestjs/swagger';

import { ContractQuery } from '../../../shared/http/contract-query.js';
import { API_ERROR } from '../../../shared/openapi/authorization.js';
import { SearchIngredients } from '../../application/use-cases/search-ingredients.js';

/** The curated list of ingredients, the same for every account (ADR-0015). */
@Controller('ingredients')
// Checks each response against the contract at run time, and answers 500 if it does not match.
@UseInterceptors(StandardSchemaSerializerInterceptor)
@SerializeOptions({ schema: ingredientSearchResponseSchema })
export class IngredientsController {
  constructor(private readonly searchIngredients: SearchIngredients) {}

  @Get()
  @ApiOkResponse({
    description:
      'The ingredients of the curated list whose names fit the text, the best first and ten at ' +
      'most. Accents and capitals do not matter, and a typing mistake still finds its ingredient.',
    standardSchema: ingredientSearchResponseSchema,
  })
  @ApiBadRequestResponse({
    description: 'The query is not the one of the contract (REQUEST_QUERY_INVALID).',
    schema: API_ERROR,
  })
  async search(
    @ContractQuery(ingredientSearchQuerySchema) { q }: IngredientSearchQuery,
  ): Promise<IngredientSearchResponse> {
    return { ingredients: await this.searchIngredients.execute(q) };
  }
}
