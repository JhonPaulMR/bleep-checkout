import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import * as argon2 from 'argon2';
import { Role } from '../../../generated/prisma/enums.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import { CreateOperatorDto } from './dto/create-operator.dto.js';
import { UpdateUserDto } from './dto/update-user.dto.js';

const OPERATOR_NOT_FOUND_MESSAGE = 'Operador não encontrado.';
const DUPLICATE_ACCESS_EMAIL_MESSAGE = 'Já existe um acesso com este e-mail.';

const PUBLIC_USER_SELECT = {
  id: true,
  name: true,
  email: true,
  role: true,
  createdById: true,
  createdAt: true,
} as const;

@Injectable()
export class UsersService {
  constructor(private readonly prisma: PrismaService) {}

  findById(id: string) {
    return this.prisma.user.findUnique({ where: { id } });
  }

  findByEmail(email: string) {
    return this.prisma.user.findUnique({ where: { email } });
  }

  async createOperator(dto: CreateOperatorDto, createdById: string) {
    const name = dto.name.trim();
    const email = dto.email.trim().toLowerCase();

    const existing = await this.findByEmail(email);
    if (existing) {
      throw new ConflictException('Já existe um usuário com este e-mail.');
    }

    const passwordHash = await argon2.hash(dto.password);

    return this.prisma.user.create({
      data: {
        name,
        email,
        passwordHash,
        role: Role.OPERATOR,
        createdById,
      },
      select: PUBLIC_USER_SELECT,
    });
  }

  listOperators() {
    return this.prisma.user.findMany({
      where: { role: Role.OPERATOR },
      orderBy: { createdAt: 'desc' },
      select: PUBLIC_USER_SELECT,
    });
  }

  async findByIdForRequester(id: string, requesterId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id },
      select: PUBLIC_USER_SELECT,
    });

    if (!user) {
      throw new NotFoundException('Usuário não encontrado.');
    }

    if (user.id !== requesterId && user.createdById !== requesterId) {
      throw new ForbiddenException(
        'Você não tem permissão para consultar este usuário.',
      );
    }

    return user;
  }

  async updateOperator(id: string, dto: UpdateUserDto) {
    const existing = await this.findOperatorOrThrow(
      id,
      'Apenas operadores de caixa podem ser editados por esta rota.',
    );

    const name = dto.name.trim();
    const email = dto.email.trim().toLowerCase();

    if (email !== existing.email) {
      const duplicate = await this.findByEmail(email);
      if (duplicate) {
        throw new ConflictException(DUPLICATE_ACCESS_EMAIL_MESSAGE);
      }
    }

    const passwordHash = dto.password
      ? await argon2.hash(dto.password)
      : undefined;

    try {
      return await this.prisma.user.update({
        where: { id },
        data: {
          name,
          email,
          ...(passwordHash ? { passwordHash } : {}),
        },
        select: PUBLIC_USER_SELECT,
      });
    } catch (error) {
      if (this.isUniqueConstraintError(error)) {
        throw new ConflictException(DUPLICATE_ACCESS_EMAIL_MESSAGE);
      }
      throw error;
    }
  }

  async deleteOperator(id: string) {
    await this.findOperatorOrThrow(
      id,
      'Apenas operadores de caixa podem ser removidos.',
    );

    const salesCount = await this.prisma.sale.count({
      where: { operatorId: id },
    });
    if (salesCount > 0) {
      throw new UnprocessableEntityException(
        'Não é possível remover um operador que já possui vendas registradas.',
      );
    }

    await this.prisma.user.delete({ where: { id } });

    return { id };
  }

  private async findOperatorOrThrow(id: string, nonOperatorMessage: string) {
    const existing = await this.prisma.user.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundException(OPERATOR_NOT_FOUND_MESSAGE);
    }
    if (existing.role !== Role.OPERATOR) {
      throw new UnprocessableEntityException(nonOperatorMessage);
    }
    return existing;
  }

  private isUniqueConstraintError(error: unknown): boolean {
    return (
      typeof error === 'object' &&
      error !== null &&
      (error as { code?: unknown }).code === 'P2002'
    );
  }
}
