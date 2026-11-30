import {
  ConflictException,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { Role } from '../../../generated/prisma/enums.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import { ProductsService } from './products.service.js';

describe('ProductsService', () => {
  let prisma: {
    product: {
      findUnique: ReturnType<typeof vi.fn>;
      findUniqueOrThrow: ReturnType<typeof vi.fn>;
      findFirst: ReturnType<typeof vi.fn>;
      findMany: ReturnType<typeof vi.fn>;
      create: ReturnType<typeof vi.fn>;
      update: ReturnType<typeof vi.fn>;
      updateMany: ReturnType<typeof vi.fn>;
      delete: ReturnType<typeof vi.fn>;
    };
    saleItem: {
      count: ReturnType<typeof vi.fn>;
    };
  };
  let service: ProductsService;

  beforeEach(() => {
    prisma = {
      product: {
        findUnique: vi.fn(),
        findUniqueOrThrow: vi.fn(),
        findFirst: vi.fn(),
        findMany: vi.fn(),
        create: vi.fn(),
        update: vi.fn(),
        updateMany: vi.fn(),
        delete: vi.fn(),
      },
      saleItem: {
        count: vi.fn(),
      },
    };
    service = new ProductsService(prisma as unknown as PrismaService);
  });

  describe('create', () => {
    it('cria produto com active: true e aplica trim() no nome', async () => {
      prisma.product.findUnique.mockResolvedValue(null);
      const createdAt = new Date('2026-11-25T18:00:00.000Z');
      const createdProduct = {
        id: 'prod-1',
        name: 'Café Expresso 250g',
        barcode: '7891000100103',
        priceCents: 1490,
        active: true,
        createdAt,
      };
      prisma.product.create.mockResolvedValue(createdProduct);

      const result = await service.create({
        name: '  Café Expresso 250g  ',
        barcode: '7891000100103',
        priceCents: 1490,
      });

      expect(prisma.product.findUnique).toHaveBeenCalledWith({
        where: { barcode: '7891000100103' },
      });
      expect(prisma.product.create).toHaveBeenCalledWith({
        data: {
          name: 'Café Expresso 250g',
          barcode: '7891000100103',
          priceCents: 1490,
          active: true,
        },
      });
      expect(result).toEqual(createdProduct);
    });

    it('rejeita com ConflictException e mensagem exata quando código de barras já existe', async () => {
      prisma.product.findUnique.mockResolvedValue({
        id: 'prod-existente',
        barcode: '7891000100103',
      });

      const erro = await service
        .create({
          name: 'Outro Produto',
          barcode: '7891000100103',
          priceCents: 990,
        })
        .catch((e) => e);

      expect(erro).toBeInstanceOf(ConflictException);
      expect(erro.message).toBe(
        'Já existe um produto com este código de barras.',
      );
      expect(prisma.product.create).not.toHaveBeenCalled();
    });

    it('converte erro P2002 do Prisma em ConflictException com mensagem exata', async () => {
      prisma.product.findUnique.mockResolvedValue(null);
      prisma.product.create.mockRejectedValue({ code: 'P2002' });

      const erro = await service
        .create({
          name: 'Produto Concorrente',
          barcode: '7891000100103',
          priceCents: 990,
        })
        .catch((e) => e);

      expect(erro).toBeInstanceOf(ConflictException);
      expect(erro.message).toBe(
        'Já existe um produto com este código de barras.',
      );
    });
  });

  describe('listForRole', () => {
    it('lista apenas produtos ativos ordenados por nome para OPERATOR', async () => {
      const ativos = [
        {
          id: 'prod-1',
          name: 'Água Mineral 500ml',
          barcode: '7891000100101',
          priceCents: 350,
          active: true,
          createdAt: new Date('2026-11-25T18:00:00.000Z'),
        },
      ];
      prisma.product.findMany.mockResolvedValue(ativos);

      const result = await service.listForRole(Role.OPERATOR);

      expect(prisma.product.findMany).toHaveBeenCalledWith({
        where: { active: true },
        orderBy: { name: 'asc' },
      });
      expect(result).toEqual(ativos);
    });

    it('lista todo o catálogo ordenado por nome para MANAGER', async () => {
      const catalogo = [
        {
          id: 'prod-1',
          name: 'Água Mineral 500ml',
          barcode: '7891000100101',
          priceCents: 350,
          active: true,
          createdAt: new Date('2026-11-25T18:00:00.000Z'),
        },
        {
          id: 'prod-2',
          name: 'Biscoito Desativado',
          barcode: '7891000100102',
          priceCents: 450,
          active: false,
          createdAt: new Date('2026-11-25T18:00:00.000Z'),
        },
      ];
      prisma.product.findMany.mockResolvedValue(catalogo);

      const result = await service.listForRole(Role.MANAGER);

      expect(prisma.product.findMany).toHaveBeenCalledWith({
        orderBy: { name: 'asc' },
      });
      expect(result).toEqual(catalogo);
    });

    it('filtra por nome case-insensitive mantendo active: true para OPERATOR', async () => {
      prisma.product.findMany.mockResolvedValue([]);

      await service.listForRole(Role.OPERATOR, '  café  ');

      expect(prisma.product.findMany).toHaveBeenCalledWith({
        where: {
          active: true,
          name: { contains: 'café', mode: 'insensitive' },
        },
        orderBy: { name: 'asc' },
      });
    });

    it('filtra por nome case-insensitive sem restrição de active para MANAGER', async () => {
      prisma.product.findMany.mockResolvedValue([]);

      await service.listForRole(Role.MANAGER, 'Biscoito');

      expect(prisma.product.findMany).toHaveBeenCalledWith({
        where: {
          name: { contains: 'Biscoito', mode: 'insensitive' },
        },
        orderBy: { name: 'asc' },
      });
    });

    it('ignora search vazio ou apenas espaços', async () => {
      prisma.product.findMany.mockResolvedValue([]);

      await service.listForRole(Role.OPERATOR, '   ');

      expect(prisma.product.findMany).toHaveBeenCalledWith({
        where: { active: true },
        orderBy: { name: 'asc' },
      });

      await service.listForRole(Role.MANAGER, '   ');

      expect(prisma.product.findMany).toHaveBeenLastCalledWith({
        orderBy: { name: 'asc' },
      });
    });
  });

  describe('findActiveByBarcode', () => {
    it('retorna produto ativo correspondente ao código de barras com trim()', async () => {
      const produto = {
        id: 'prod-1',
        name: 'Café Expresso 250g',
        barcode: '7891000100103',
        priceCents: 1490,
        active: true,
        createdAt: new Date('2026-11-25T18:00:00.000Z'),
      };
      prisma.product.findFirst.mockResolvedValue(produto);

      const result = await service.findActiveByBarcode('  7891000100103  ');

      expect(prisma.product.findFirst).toHaveBeenCalledWith({
        where: { barcode: '7891000100103', active: true },
      });
      expect(result).toEqual(produto);
    });

    it('lança NotFoundException com mensagem exata quando produto não existe ou está inativo', async () => {
      prisma.product.findFirst.mockResolvedValue(null);

      const erro = await service
        .findActiveByBarcode('7891000999999')
        .catch((e) => e);

      expect(erro).toBeInstanceOf(NotFoundException);
      expect(erro.message).toBe('Produto não localizado.');
    });
  });

  describe('update', () => {
    const existingProduct = {
      id: 'prod-1',
      name: 'Café Expresso 250g',
      barcode: '7891000100103',
      priceCents: 1490,
      active: true,
      createdAt: new Date('2026-11-25T18:00:00.000Z'),
    };

    it('atualiza produto mantendo o próprio código de barras e aplica trim() no nome', async () => {
      prisma.product.findUnique.mockResolvedValue(existingProduct);
      const updatedProduct = {
        ...existingProduct,
        name: 'Café Especial 250g',
        priceCents: 1790,
      };
      prisma.product.update.mockResolvedValue(updatedProduct);

      const result = await service.update('prod-1', {
        name: '  Café Especial 250g  ',
        barcode: '7891000100103',
        priceCents: 1790,
      });

      expect(prisma.product.findUnique).toHaveBeenCalledTimes(1);
      expect(prisma.product.findUnique).toHaveBeenCalledWith({
        where: { id: 'prod-1' },
      });
      expect(prisma.product.update).toHaveBeenCalledWith({
        where: { id: 'prod-1' },
        data: {
          name: 'Café Especial 250g',
          barcode: '7891000100103',
          priceCents: 1790,
        },
      });
      expect(result).toEqual(updatedProduct);
    });

    it('atualiza produto alterando para um novo código de barras livre', async () => {
      prisma.product.findUnique
        .mockResolvedValueOnce(existingProduct)
        .mockResolvedValueOnce(null);
      const updatedProduct = {
        ...existingProduct,
        name: 'Café Gourmet 250g',
        barcode: '7891000100999',
        priceCents: 1990,
      };
      prisma.product.update.mockResolvedValue(updatedProduct);

      const result = await service.update('prod-1', {
        name: 'Café Gourmet 250g',
        barcode: '7891000100999',
        priceCents: 1990,
      });

      expect(prisma.product.findUnique).toHaveBeenNthCalledWith(1, {
        where: { id: 'prod-1' },
      });
      expect(prisma.product.findUnique).toHaveBeenNthCalledWith(2, {
        where: { barcode: '7891000100999' },
      });
      expect(prisma.product.update).toHaveBeenCalledWith({
        where: { id: 'prod-1' },
        data: {
          name: 'Café Gourmet 250g',
          barcode: '7891000100999',
          priceCents: 1990,
        },
      });
      expect(result).toEqual(updatedProduct);
    });

    it('rejeita com NotFoundException quando produto não existe', async () => {
      prisma.product.findUnique.mockResolvedValue(null);

      const erro = await service
        .update('prod-inexistente', {
          name: 'Café',
          barcode: '7891000100103',
          priceCents: 1490,
        })
        .catch((e) => e);

      expect(erro).toBeInstanceOf(NotFoundException);
      expect(erro.message).toBe('Produto não encontrado.');
      expect(prisma.product.update).not.toHaveBeenCalled();
    });

    it('rejeita com ConflictException quando novo código de barras pertence a outro produto', async () => {
      prisma.product.findUnique
        .mockResolvedValueOnce(existingProduct)
        .mockResolvedValueOnce({
          id: 'prod-outro',
          barcode: '7891000100999',
        });

      const erro = await service
        .update('prod-1', {
          name: 'Café Especial',
          barcode: '7891000100999',
          priceCents: 1590,
        })
        .catch((e) => e);

      expect(erro).toBeInstanceOf(ConflictException);
      expect(erro.message).toBe(
        'Já existe um produto com este código de barras.',
      );
      expect(prisma.product.update).not.toHaveBeenCalled();
    });

    it('converte erro P2002 do Prisma em ConflictException sob concorrência', async () => {
      prisma.product.findUnique
        .mockResolvedValueOnce(existingProduct)
        .mockResolvedValueOnce(null);
      prisma.product.update.mockRejectedValue({ code: 'P2002' });

      const erro = await service
        .update('prod-1', {
          name: 'Café Concorrente',
          barcode: '7891000100999',
          priceCents: 1590,
        })
        .catch((e) => e);

      expect(erro).toBeInstanceOf(ConflictException);
      expect(erro.message).toBe(
        'Já existe um produto com este código de barras.',
      );
    });
  });

  describe('deactivate', () => {
    const activeProduct = {
      id: 'prod-1',
      name: 'Café Expresso 250g',
      barcode: '7891000100103',
      priceCents: 1490,
      active: true,
      createdAt: new Date('2026-11-25T18:00:00.000Z'),
    };

    it('desativa produto ativo com updateMany condicional e retorna registro atualizado', async () => {
      prisma.product.findUnique.mockResolvedValue(activeProduct);
      prisma.product.updateMany.mockResolvedValue({ count: 1 });
      const deactivated = { ...activeProduct, active: false };
      prisma.product.findUniqueOrThrow.mockResolvedValue(deactivated);

      const result = await service.deactivate('prod-1');

      expect(prisma.product.findUnique).toHaveBeenCalledWith({
        where: { id: 'prod-1' },
      });
      expect(prisma.product.updateMany).toHaveBeenCalledWith({
        where: { id: 'prod-1', active: true },
        data: { active: false },
      });
      expect(prisma.product.findUniqueOrThrow).toHaveBeenCalledWith({
        where: { id: 'prod-1' },
      });
      expect(result).toEqual(deactivated);
    });

    it('rejeita com NotFoundException quando produto não existe', async () => {
      prisma.product.findUnique.mockResolvedValue(null);

      const erro = await service.deactivate('prod-inexistente').catch((e) => e);

      expect(erro).toBeInstanceOf(NotFoundException);
      expect(erro.message).toBe('Produto não encontrado.');
      expect(prisma.product.updateMany).not.toHaveBeenCalled();
    });

    it('rejeita com UnprocessableEntityException quando produto já está desativado', async () => {
      prisma.product.findUnique.mockResolvedValue({
        ...activeProduct,
        active: false,
      });

      const erro = await service.deactivate('prod-1').catch((e) => e);

      expect(erro).toBeInstanceOf(UnprocessableEntityException);
      expect(erro.message).toBe('O produto já está desativado.');
      expect(prisma.product.updateMany).not.toHaveBeenCalled();
    });

    it('rejeita com UnprocessableEntityException quando updateMany retorna count 0 (corrida)', async () => {
      prisma.product.findUnique.mockResolvedValue(activeProduct);
      prisma.product.updateMany.mockResolvedValue({ count: 0 });

      const erro = await service.deactivate('prod-1').catch((e) => e);

      expect(erro).toBeInstanceOf(UnprocessableEntityException);
      expect(erro.message).toBe('O produto já está desativado.');
      expect(prisma.product.findUniqueOrThrow).not.toHaveBeenCalled();
    });
  });

  describe('activate', () => {
    const inactiveProduct = {
      id: 'prod-1',
      name: 'Café Expresso 250g',
      barcode: '7891000100103',
      priceCents: 1490,
      active: false,
      createdAt: new Date('2026-11-25T18:00:00.000Z'),
    };

    it('reativa produto inativo com updateMany condicional e retorna registro atualizado', async () => {
      prisma.product.findUnique.mockResolvedValue(inactiveProduct);
      prisma.product.updateMany.mockResolvedValue({ count: 1 });
      const activated = { ...inactiveProduct, active: true };
      prisma.product.findUniqueOrThrow.mockResolvedValue(activated);

      const result = await service.activate('prod-1');

      expect(prisma.product.findUnique).toHaveBeenCalledWith({
        where: { id: 'prod-1' },
      });
      expect(prisma.product.updateMany).toHaveBeenCalledWith({
        where: { id: 'prod-1', active: false },
        data: { active: true },
      });
      expect(prisma.product.findUniqueOrThrow).toHaveBeenCalledWith({
        where: { id: 'prod-1' },
      });
      expect(result).toEqual(activated);
    });

    it('rejeita com NotFoundException quando produto não existe', async () => {
      prisma.product.findUnique.mockResolvedValue(null);

      const erro = await service.activate('prod-inexistente').catch((e) => e);

      expect(erro).toBeInstanceOf(NotFoundException);
      expect(erro.message).toBe('Produto não encontrado.');
      expect(prisma.product.updateMany).not.toHaveBeenCalled();
    });

    it('rejeita com UnprocessableEntityException quando produto já está ativo', async () => {
      prisma.product.findUnique.mockResolvedValue({
        ...inactiveProduct,
        active: true,
      });

      const erro = await service.activate('prod-1').catch((e) => e);

      expect(erro).toBeInstanceOf(UnprocessableEntityException);
      expect(erro.message).toBe('O produto já está ativo.');
      expect(prisma.product.updateMany).not.toHaveBeenCalled();
    });

    it('rejeita com UnprocessableEntityException quando updateMany retorna count 0 (corrida)', async () => {
      prisma.product.findUnique.mockResolvedValue(inactiveProduct);
      prisma.product.updateMany.mockResolvedValue({ count: 0 });

      const erro = await service.activate('prod-1').catch((e) => e);

      expect(erro).toBeInstanceOf(UnprocessableEntityException);
      expect(erro.message).toBe('O produto já está ativo.');
      expect(prisma.product.findUniqueOrThrow).not.toHaveBeenCalled();
    });
  });

  describe('remove', () => {
    const existingProduct = {
      id: 'prod-1',
      name: 'Café Expresso 250g',
      barcode: '7891000100103',
      priceCents: 1490,
      active: true,
      createdAt: new Date('2026-11-25T18:00:00.000Z'),
    };

    it('remove produto sem vendas registradas e retorna { id }', async () => {
      prisma.product.findUnique.mockResolvedValue(existingProduct);
      prisma.saleItem.count.mockResolvedValue(0);
      prisma.product.delete.mockResolvedValue(existingProduct);

      const result = await service.remove('prod-1');

      expect(prisma.product.findUnique).toHaveBeenCalledWith({
        where: { id: 'prod-1' },
      });
      expect(prisma.saleItem.count).toHaveBeenCalledWith({
        where: { productId: 'prod-1' },
      });
      expect(prisma.product.delete).toHaveBeenCalledWith({
        where: { id: 'prod-1' },
      });
      expect(result).toEqual({ id: 'prod-1' });
    });

    it('rejeita com NotFoundException quando produto não existe', async () => {
      prisma.product.findUnique.mockResolvedValue(null);

      const erro = await service.remove('prod-inexistente').catch((e) => e);

      expect(erro).toBeInstanceOf(NotFoundException);
      expect(erro.message).toBe('Produto não encontrado.');
      expect(prisma.saleItem.count).not.toHaveBeenCalled();
      expect(prisma.product.delete).not.toHaveBeenCalled();
    });

    it('rejeita com UnprocessableEntityException quando produto possui vendas registradas', async () => {
      prisma.product.findUnique.mockResolvedValue(existingProduct);
      prisma.saleItem.count.mockResolvedValue(2);

      const erro = await service.remove('prod-1').catch((e) => e);

      expect(erro).toBeInstanceOf(UnprocessableEntityException);
      expect(erro.message).toBe(
        'Não é possível remover um produto que já possui vendas registradas. Desative-o para preservá-lo no histórico.',
      );
      expect(prisma.product.delete).not.toHaveBeenCalled();
    });
  });
});
