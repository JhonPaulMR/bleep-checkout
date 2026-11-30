import {
  ConflictException,
  Injectable,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import type { Prisma } from '../../../generated/prisma/client.js';
import { Role } from '../../../generated/prisma/enums.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import { CreateProductDto } from './dto/create-product.dto.js';
import { UpdateProductDto } from './dto/update-product.dto.js';

const DUPLICATE_BARCODE_MESSAGE =
  'Já existe um produto com este código de barras.';
const PRODUCT_NOT_FOUND_MESSAGE = 'Produto não encontrado.';
const PRODUCT_ALREADY_DEACTIVATED_MESSAGE = 'O produto já está desativado.';

@Injectable()
export class ProductsService {
  constructor(private readonly prisma: PrismaService) {}

  async create(dto: CreateProductDto) {
    const name = dto.name.trim();

    const existing = await this.prisma.product.findUnique({
      where: { barcode: dto.barcode },
    });
    if (existing) {
      throw new ConflictException(DUPLICATE_BARCODE_MESSAGE);
    }

    try {
      return await this.prisma.product.create({
        data: {
          name,
          barcode: dto.barcode,
          priceCents: dto.priceCents,
          active: true,
        },
      });
    } catch (error) {
      if (this.isUniqueConstraintError(error)) {
        throw new ConflictException(DUPLICATE_BARCODE_MESSAGE);
      }
      throw error;
    }
  }

  async update(id: string, dto: UpdateProductDto) {
    const existing = await this.prisma.product.findUnique({
      where: { id },
    });
    if (!existing) {
      throw new NotFoundException(PRODUCT_NOT_FOUND_MESSAGE);
    }

    if (dto.barcode !== existing.barcode) {
      const duplicate = await this.prisma.product.findUnique({
        where: { barcode: dto.barcode },
      });
      if (duplicate) {
        throw new ConflictException(DUPLICATE_BARCODE_MESSAGE);
      }
    }

    try {
      return await this.prisma.product.update({
        where: { id },
        data: {
          name: dto.name.trim(),
          barcode: dto.barcode,
          priceCents: dto.priceCents,
        },
      });
    } catch (error) {
      if (this.isUniqueConstraintError(error)) {
        throw new ConflictException(DUPLICATE_BARCODE_MESSAGE);
      }
      throw error;
    }
  }

  async deactivate(id: string) {
    const existing = await this.prisma.product.findUnique({
      where: { id },
    });
    if (!existing) {
      throw new NotFoundException(PRODUCT_NOT_FOUND_MESSAGE);
    }
    if (!existing.active) {
      throw new UnprocessableEntityException(
        PRODUCT_ALREADY_DEACTIVATED_MESSAGE,
      );
    }

    const { count } = await this.prisma.product.updateMany({
      where: { id, active: true },
      data: { active: false },
    });
    if (count === 0) {
      throw new UnprocessableEntityException(
        PRODUCT_ALREADY_DEACTIVATED_MESSAGE,
      );
    }

    return this.prisma.product.findUniqueOrThrow({
      where: { id },
    });
  }

  private isUniqueConstraintError(error: unknown): boolean {
    return (
      typeof error === 'object' &&
      error !== null &&
      (error as { code?: unknown }).code === 'P2002'
    );
  }

  listForRole(role: string, search?: string) {
    const where: Prisma.ProductWhereInput = {};

    if (role !== Role.MANAGER) {
      where.active = true;
    }

    const term = search?.trim();
    if (term) {
      where.name = { contains: term, mode: 'insensitive' };
    }

    return this.prisma.product.findMany({
      ...(Object.keys(where).length > 0 ? { where } : {}),
      orderBy: { name: 'asc' },
    });
  }

  async findActiveByBarcode(barcode: string) {
    const product = await this.prisma.product.findFirst({
      where: { barcode: barcode.trim(), active: true },
    });
    if (!product) {
      throw new NotFoundException('Produto não localizado.');
    }
    return product;
  }

  findActive() {
    return this.prisma.product.findMany({
      where: { active: true },
      orderBy: { name: 'asc' },
    });
  }
}
