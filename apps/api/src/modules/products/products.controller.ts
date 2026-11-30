import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
  Req,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiParam,
  ApiQuery,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { Role } from '../../../generated/prisma/enums.js';
import { Roles } from '../../common/decorators/roles.decorator.js';
import type { JwtPayload } from '../../common/guards/jwt-auth.guard.js';
import { CreateProductDto } from './dto/create-product.dto.js';
import { UpdateProductDto } from './dto/update-product.dto.js';
import { ProductsService } from './products.service.js';

@ApiTags('products')
@ApiBearerAuth()
@Controller('products')
export class ProductsController {
  constructor(private readonly products: ProductsService) {}

  @Post()
  @Roles(Role.MANAGER)
  @ApiOperation({ summary: 'Cadastra um novo produto no catálogo' })
  @ApiResponse({ status: 201, description: 'Produto cadastrado com sucesso' })
  @ApiResponse({ status: 400, description: 'Corpo da requisição inválido' })
  @ApiResponse({
    status: 401,
    description: 'Sessão ausente, inválida ou expirada',
  })
  @ApiResponse({
    status: 403,
    description: 'Acesso permitido apenas para gerentes',
  })
  @ApiResponse({
    status: 409,
    description: 'Já existe um produto com este código de barras.',
  })
  create(@Body() body: CreateProductDto) {
    return this.products.create(body);
  }

  @Get()
  @Roles(Role.MANAGER, Role.OPERATOR)
  @ApiOperation({
    summary:
      'Lista produtos do catálogo (gerente) ou ativos disponíveis para venda no caixa (operador)',
  })
  @ApiQuery({
    name: 'search',
    required: false,
    description: 'Filtro parcial por nome do produto (case-insensitive)',
  })
  @ApiResponse({ status: 200, description: 'Lista de produtos' })
  @ApiResponse({
    status: 401,
    description: 'Sessão ausente, inválida ou expirada',
  })
  @ApiResponse({
    status: 403,
    description: 'Acesso permitido apenas para gerentes ou operadores de caixa',
  })
  list(@Req() request: { user: JwtPayload }, @Query('search') search?: string) {
    return this.products.listForRole(request.user.role, search);
  }

  @Get('barcode/:barcode')
  @Roles(Role.OPERATOR)
  @ApiOperation({
    summary: 'Busca produto ativo pelo código de barras para inclusão no caixa',
  })
  @ApiParam({
    name: 'barcode',
    description: 'Código de barras do produto',
  })
  @ApiResponse({ status: 200, description: 'Produto ativo encontrado' })
  @ApiResponse({
    status: 401,
    description: 'Sessão ausente, inválida ou expirada',
  })
  @ApiResponse({
    status: 403,
    description: 'Acesso permitido apenas para operadores de caixa',
  })
  @ApiResponse({
    status: 404,
    description: 'Produto não localizado.',
  })
  findByBarcode(@Param('barcode') barcode: string) {
    return this.products.findActiveByBarcode(barcode);
  }

  @Patch(':id')
  @Roles(Role.MANAGER)
  @ApiOperation({ summary: 'Atualiza os dados de um produto cadastrado' })
  @ApiParam({ name: 'id', description: 'Identificador do produto' })
  @ApiResponse({ status: 200, description: 'Produto atualizado com sucesso' })
  @ApiResponse({ status: 400, description: 'Corpo da requisição inválido' })
  @ApiResponse({
    status: 401,
    description: 'Sessão ausente, inválida ou expirada',
  })
  @ApiResponse({
    status: 403,
    description: 'Acesso permitido apenas para gerentes',
  })
  @ApiResponse({ status: 404, description: 'Produto não encontrado.' })
  @ApiResponse({
    status: 409,
    description: 'Já existe um produto com este código de barras.',
  })
  update(@Param('id') id: string, @Body() body: UpdateProductDto) {
    return this.products.update(id, body);
  }

  @Patch(':id/deactivate')
  @Roles(Role.MANAGER)
  @ApiOperation({ summary: 'Desativa um produto ativo do catálogo' })
  @ApiParam({ name: 'id', description: 'Identificador do produto' })
  @ApiResponse({ status: 200, description: 'Produto desativado com sucesso' })
  @ApiResponse({
    status: 401,
    description: 'Sessão ausente, inválida ou expirada',
  })
  @ApiResponse({
    status: 403,
    description: 'Acesso permitido apenas para gerentes',
  })
  @ApiResponse({ status: 404, description: 'Produto não encontrado.' })
  @ApiResponse({
    status: 422,
    description: 'O produto já está desativado.',
  })
  deactivate(@Param('id') id: string) {
    return this.products.deactivate(id);
  }

  @Patch(':id/activate')
  @Roles(Role.MANAGER)
  @ApiOperation({ summary: 'Reativa um produto desativado do catálogo' })
  @ApiParam({ name: 'id', description: 'Identificador do produto' })
  @ApiResponse({ status: 200, description: 'Produto reativado com sucesso' })
  @ApiResponse({
    status: 401,
    description: 'Sessão ausente, inválida ou expirada',
  })
  @ApiResponse({
    status: 403,
    description: 'Acesso permitido apenas para gerentes',
  })
  @ApiResponse({ status: 404, description: 'Produto não encontrado.' })
  @ApiResponse({
    status: 422,
    description: 'O produto já está ativo.',
  })
  activate(@Param('id') id: string) {
    return this.products.activate(id);
  }

  @Delete(':id')
  @Roles(Role.MANAGER)
  @ApiOperation({ summary: 'Remove um produto sem vendas registradas' })
  @ApiParam({ name: 'id', description: 'Identificador do produto' })
  @ApiResponse({ status: 200, description: 'Produto removido com sucesso' })
  @ApiResponse({
    status: 401,
    description: 'Sessão ausente, inválida ou expirada',
  })
  @ApiResponse({
    status: 403,
    description: 'Acesso permitido apenas para gerentes',
  })
  @ApiResponse({ status: 404, description: 'Produto não encontrado.' })
  @ApiResponse({
    status: 422,
    description:
      'Não é possível remover um produto que já possui vendas registradas. Desative-o para preservá-lo no histórico.',
  })
  remove(@Param('id') id: string) {
    return this.products.remove(id);
  }
}
