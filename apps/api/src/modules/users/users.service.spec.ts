import {
  ConflictException,
  ForbiddenException,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import * as argon2 from 'argon2';
import { Role } from '../../../generated/prisma/enums.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import { UsersService } from './users.service.js';

describe('UsersService', () => {
  let prisma: {
    user: {
      findUnique: ReturnType<typeof vi.fn>;
      findMany: ReturnType<typeof vi.fn>;
      create: ReturnType<typeof vi.fn>;
      update: ReturnType<typeof vi.fn>;
      delete: ReturnType<typeof vi.fn>;
    };
    sale: {
      count: ReturnType<typeof vi.fn>;
    };
  };
  let service: UsersService;

  beforeEach(() => {
    prisma = {
      user: {
        findUnique: vi.fn(),
        findMany: vi.fn(),
        create: vi.fn(),
        update: vi.fn(),
        delete: vi.fn(),
      },
      sale: {
        count: vi.fn(),
      },
    };
    service = new UsersService(prisma as unknown as PrismaService);
  });

  describe('createOperator', () => {
    it('cria operador com hash argon2, papel OPERATOR fixo, createdById e sem passwordHash', async () => {
      prisma.user.findUnique.mockResolvedValue(null);
      const createdAt = new Date('2026-11-21T12:00:00.000Z');
      prisma.user.create.mockResolvedValue({
        id: 'op-1',
        name: 'Maria Silva',
        email: 'maria@teste.local',
        role: Role.OPERATOR,
        createdById: 'manager-1',
        createdAt,
      });

      const result = await service.createOperator(
        {
          name: '  Maria Silva  ',
          email: '  Maria@Teste.Local  ',
          password: 'Senha@123',
        },
        'manager-1',
      );

      expect(prisma.user.findUnique).toHaveBeenCalledWith({
        where: { email: 'maria@teste.local' },
      });
      expect(prisma.user.create).toHaveBeenCalledTimes(1);

      const createArgs = prisma.user.create.mock.calls[0][0];
      expect(createArgs.data.name).toBe('Maria Silva');
      expect(createArgs.data.email).toBe('maria@teste.local');
      expect(createArgs.data.role).toBe(Role.OPERATOR);
      expect(createArgs.data.createdById).toBe('manager-1');
      expect(createArgs.data.passwordHash).not.toBe('Senha@123');
      expect(
        await argon2.verify(createArgs.data.passwordHash, 'Senha@123'),
      ).toBe(true);
      expect(createArgs.select).toEqual({
        id: true,
        name: true,
        email: true,
        role: true,
        createdById: true,
        createdAt: true,
      });

      expect(result).toEqual({
        id: 'op-1',
        name: 'Maria Silva',
        email: 'maria@teste.local',
        role: Role.OPERATOR,
        createdById: 'manager-1',
        createdAt,
      });
      expect(result).not.toHaveProperty('passwordHash');
    });

    it('rejeita com ConflictException quando o e-mail já está em uso', async () => {
      prisma.user.findUnique.mockResolvedValue({
        id: 'user-existente',
        email: 'existente@teste.local',
      });

      const erro = await service
        .createOperator(
          {
            name: 'Outro Operador',
            email: 'existente@teste.local',
            password: 'Senha@123',
          },
          'manager-1',
        )
        .catch((e) => e);

      expect(erro).toBeInstanceOf(ConflictException);
      expect(erro.message).toBe('Já existe um usuário com este e-mail.');
      expect(prisma.user.create).not.toHaveBeenCalled();
    });
  });

  describe('listOperators', () => {
    it('retorna apenas usuários com papel OPERATOR ordenados por createdAt desc e sem passwordHash', async () => {
      const createdAt = new Date('2026-11-21T12:00:00.000Z');
      const operators = [
        {
          id: 'op-2',
          name: 'Carlos Caixa',
          email: 'carlos@teste.local',
          role: Role.OPERATOR,
          createdById: 'manager-1',
          createdAt,
        },
        {
          id: 'op-1',
          name: 'Maria Silva',
          email: 'maria@teste.local',
          role: Role.OPERATOR,
          createdById: 'manager-1',
          createdAt,
        },
      ];
      prisma.user.findMany.mockResolvedValue(operators);

      const result = await service.listOperators();

      expect(prisma.user.findMany).toHaveBeenCalledWith({
        where: { role: Role.OPERATOR },
        orderBy: { createdAt: 'desc' },
        select: {
          id: true,
          name: true,
          email: true,
          role: true,
          createdById: true,
          createdAt: true,
        },
      });
      expect(result).toEqual(operators);
      for (const op of result) {
        expect(op).not.toHaveProperty('passwordHash');
      }
    });

    it('retorna lista vazia quando não existem operadores cadastrados', async () => {
      prisma.user.findMany.mockResolvedValue([]);

      const result = await service.listOperators();

      expect(result).toEqual([]);
    });
  });

  describe('findByIdForRequester', () => {
    const publicSelect = {
      id: true,
      name: true,
      email: true,
      role: true,
      createdById: true,
      createdAt: true,
    };

    it('permite consultar o próprio usuário sem passwordHash', async () => {
      const user = {
        id: 'op-1',
        name: 'Maria Silva',
        email: 'maria@teste.local',
        role: Role.OPERATOR,
        createdById: 'manager-1',
        createdAt: new Date('2026-11-21T12:00:00.000Z'),
      };
      prisma.user.findUnique.mockResolvedValue(user);

      const result = await service.findByIdForRequester('op-1', 'op-1');

      expect(prisma.user.findUnique).toHaveBeenCalledWith({
        where: { id: 'op-1' },
        select: publicSelect,
      });
      expect(result).toEqual(user);
      expect(result).not.toHaveProperty('passwordHash');
    });

    it('permite ao gerente criador consultar o operador cadastrado sem passwordHash', async () => {
      const user = {
        id: 'op-1',
        name: 'Maria Silva',
        email: 'maria@teste.local',
        role: Role.OPERATOR,
        createdById: 'manager-1',
        createdAt: new Date('2026-11-21T12:00:00.000Z'),
      };
      prisma.user.findUnique.mockResolvedValue(user);

      const result = await service.findByIdForRequester('op-1', 'manager-1');

      expect(result).toEqual(user);
      expect(result).not.toHaveProperty('passwordHash');
    });

    it('rejeita com ForbiddenException quando outro usuário autenticado tenta consultar', async () => {
      prisma.user.findUnique.mockResolvedValue({
        id: 'op-1',
        name: 'Maria Silva',
        email: 'maria@teste.local',
        role: Role.OPERATOR,
        createdById: 'manager-1',
        createdAt: new Date('2026-11-21T12:00:00.000Z'),
      });

      const erro = await service
        .findByIdForRequester('op-1', 'outro-usuario')
        .catch((e) => e);

      expect(erro).toBeInstanceOf(ForbiddenException);
      expect(erro.message).toBe(
        'Você não tem permissão para consultar este usuário.',
      );
    });

    it('rejeita com NotFoundException quando o usuário não existe', async () => {
      prisma.user.findUnique.mockResolvedValue(null);

      const erro = await service
        .findByIdForRequester('inexistente', 'manager-1')
        .catch((e) => e);

      expect(erro).toBeInstanceOf(NotFoundException);
      expect(erro.message).toBe('Usuário não encontrado.');
    });
  });

  describe('updateOperator', () => {
    const existingOperator = {
      id: 'op-1',
      name: 'Maria Silva',
      email: 'maria@teste.local',
      passwordHash: 'hash-antigo',
      role: Role.OPERATOR,
      createdById: 'manager-1',
      createdAt: new Date('2026-11-21T12:00:00.000Z'),
    };

    const publicSelect = {
      id: true,
      name: true,
      email: true,
      role: true,
      createdById: true,
      createdAt: true,
    };

    it('atualiza nome e e-mail do operador sem alterar senha quando password não é informada', async () => {
      prisma.user.findUnique
        .mockResolvedValueOnce(existingOperator)
        .mockResolvedValueOnce(null);
      const updated = {
        id: 'op-1',
        name: 'Maria Atualizada',
        email: 'maria.nova@teste.local',
        role: Role.OPERATOR,
        createdById: 'manager-1',
        createdAt: existingOperator.createdAt,
      };
      prisma.user.update.mockResolvedValue(updated);

      const result = await service.updateOperator('op-1', {
        name: '  Maria Atualizada  ',
        email: '  Maria.Nova@Teste.Local  ',
      });

      expect(prisma.user.findUnique).toHaveBeenNthCalledWith(1, {
        where: { id: 'op-1' },
      });
      expect(prisma.user.findUnique).toHaveBeenNthCalledWith(2, {
        where: { email: 'maria.nova@teste.local' },
      });
      expect(prisma.user.update).toHaveBeenCalledWith({
        where: { id: 'op-1' },
        data: {
          name: 'Maria Atualizada',
          email: 'maria.nova@teste.local',
        },
        select: publicSelect,
      });
      expect(result).toEqual(updated);
      expect(result).not.toHaveProperty('passwordHash');
    });

    it('mantém mesmo e-mail sem consultar duplicidade e atualiza senha com hash argon2 quando password é informada', async () => {
      prisma.user.findUnique.mockResolvedValueOnce(existingOperator);
      const updated = {
        id: 'op-1',
        name: 'Maria Silva',
        email: 'maria@teste.local',
        role: Role.OPERATOR,
        createdById: 'manager-1',
        createdAt: existingOperator.createdAt,
      };
      prisma.user.update.mockResolvedValue(updated);

      const result = await service.updateOperator('op-1', {
        name: 'Maria Silva',
        email: 'maria@teste.local',
        password: 'NovaSenha@123',
      });

      expect(prisma.user.findUnique).toHaveBeenCalledTimes(1);
      const updateArgs = prisma.user.update.mock.calls[0][0];
      expect(updateArgs.where).toEqual({ id: 'op-1' });
      expect(updateArgs.data.name).toBe('Maria Silva');
      expect(updateArgs.data.email).toBe('maria@teste.local');
      expect(updateArgs.data.passwordHash).not.toBe('NovaSenha@123');
      expect(
        await argon2.verify(updateArgs.data.passwordHash, 'NovaSenha@123'),
      ).toBe(true);
      expect(updateArgs.select).toEqual(publicSelect);
      expect(result).toEqual(updated);
    });

    it('rejeita com NotFoundException quando operador não existe', async () => {
      prisma.user.findUnique.mockResolvedValue(null);

      const erro = await service
        .updateOperator('inexistente', {
          name: 'Maria',
          email: 'maria@teste.local',
        })
        .catch((e) => e);

      expect(erro).toBeInstanceOf(NotFoundException);
      expect(erro.message).toBe('Operador não encontrado.');
      expect(prisma.user.update).not.toHaveBeenCalled();
    });

    it('rejeita com UnprocessableEntityException quando usuário não é OPERATOR', async () => {
      prisma.user.findUnique.mockResolvedValue({
        ...existingOperator,
        role: Role.MANAGER,
      });

      const erro = await service
        .updateOperator('manager-1', {
          name: 'Gerente',
          email: 'gerente@teste.local',
        })
        .catch((e) => e);

      expect(erro).toBeInstanceOf(UnprocessableEntityException);
      expect(erro.message).toBe(
        'Apenas operadores de caixa podem ser editados por esta rota.',
      );
      expect(prisma.user.update).not.toHaveBeenCalled();
    });

    it('rejeita com ConflictException quando novo e-mail já está em uso', async () => {
      prisma.user.findUnique
        .mockResolvedValueOnce(existingOperator)
        .mockResolvedValueOnce({ id: 'outro-id', email: 'ocupado@teste.local' });

      const erro = await service
        .updateOperator('op-1', {
          name: 'Maria Silva',
          email: 'ocupado@teste.local',
        })
        .catch((e) => e);

      expect(erro).toBeInstanceOf(ConflictException);
      expect(erro.message).toBe('Já existe um acesso com este e-mail.');
      expect(prisma.user.update).not.toHaveBeenCalled();
    });

    it('converte erro P2002 do Prisma em ConflictException sob concorrência', async () => {
      prisma.user.findUnique
        .mockResolvedValueOnce(existingOperator)
        .mockResolvedValueOnce(null);
      prisma.user.update.mockRejectedValue({ code: 'P2002' });

      const erro = await service
        .updateOperator('op-1', {
          name: 'Maria Silva',
          email: 'concorrente@teste.local',
        })
        .catch((e) => e);

      expect(erro).toBeInstanceOf(ConflictException);
      expect(erro.message).toBe('Já existe um acesso com este e-mail.');
    });
  });

  describe('deleteOperator', () => {
    const existingOperator = {
      id: 'op-1',
      name: 'Maria Silva',
      email: 'maria@teste.local',
      passwordHash: 'hash',
      role: Role.OPERATOR,
      createdById: 'manager-1',
      createdAt: new Date('2026-11-21T12:00:00.000Z'),
    };

    it('remove operador sem vendas registradas e retorna { id }', async () => {
      prisma.user.findUnique.mockResolvedValue(existingOperator);
      prisma.sale.count.mockResolvedValue(0);
      prisma.user.delete.mockResolvedValue(existingOperator);

      const result = await service.deleteOperator('op-1');

      expect(prisma.user.findUnique).toHaveBeenCalledWith({
        where: { id: 'op-1' },
      });
      expect(prisma.sale.count).toHaveBeenCalledWith({
        where: { operatorId: 'op-1' },
      });
      expect(prisma.user.delete).toHaveBeenCalledWith({
        where: { id: 'op-1' },
      });
      expect(result).toEqual({ id: 'op-1' });
    });

    it('rejeita com NotFoundException quando operador não existe', async () => {
      prisma.user.findUnique.mockResolvedValue(null);

      const erro = await service
        .deleteOperator('inexistente')
        .catch((e) => e);

      expect(erro).toBeInstanceOf(NotFoundException);
      expect(erro.message).toBe('Operador não encontrado.');
      expect(prisma.sale.count).not.toHaveBeenCalled();
      expect(prisma.user.delete).not.toHaveBeenCalled();
    });

    it('rejeita com UnprocessableEntityException quando usuário não é OPERATOR', async () => {
      prisma.user.findUnique.mockResolvedValue({
        ...existingOperator,
        role: Role.MANAGER,
      });

      const erro = await service.deleteOperator('manager-1').catch((e) => e);

      expect(erro).toBeInstanceOf(UnprocessableEntityException);
      expect(erro.message).toBe(
        'Apenas operadores de caixa podem ser removidos.',
      );
      expect(prisma.sale.count).not.toHaveBeenCalled();
      expect(prisma.user.delete).not.toHaveBeenCalled();
    });

    it('rejeita com UnprocessableEntityException quando operador possui vendas registradas', async () => {
      prisma.user.findUnique.mockResolvedValue(existingOperator);
      prisma.sale.count.mockResolvedValue(3);

      const erro = await service.deleteOperator('op-1').catch((e) => e);

      expect(erro).toBeInstanceOf(UnprocessableEntityException);
      expect(erro.message).toBe(
        'Não é possível remover um operador que já possui vendas registradas.',
      );
      expect(prisma.user.delete).not.toHaveBeenCalled();
    });
  });
});
