import {
  BadGatewayException,
  Logger,
  UnprocessableEntityException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { MercadoPagoGateway } from './mercadopago.gateway.js';

const { paymentCreateMock, paymentGetMock } = vi.hoisted(() => ({
  paymentCreateMock: vi.fn(),
  paymentGetMock: vi.fn(),
}));

vi.mock('mercadopago', () => ({
  MercadoPagoConfig: vi.fn(function (this: unknown) {
    return this;
  }),
  Payment: vi.fn(function () {
    return {
      create: paymentCreateMock,
      get: paymentGetMock,
    };
  }),
}));

describe('MercadoPagoGateway', () => {
  let gateway: MercadoPagoGateway;

  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
    vi.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);

    const config = {
      getOrThrow: vi.fn().mockReturnValue('TEST-access-token'),
    } as unknown as ConfigService;

    gateway = new MercadoPagoGateway(config);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('createCardPayment', () => {
    const baseInput = {
      transactionAmount: 42.5,
      token: 'card-token-123',
      paymentMethodId: 'master',
      installments: 2,
      payerEmail: 'comprador@bleepcheckout.com.br',
      identification: { type: 'CPF', number: '19119119100' },
      externalReference: 'sale-1',
      idempotencyKey: 'pay-1',
      description: 'Venda #1',
    };

    it('envia issuer_id numérico quando issuerId válido é informado', async () => {
      paymentCreateMock.mockResolvedValue({
        id: 123456,
        status: 'approved',
        transaction_amount: 42.5,
        external_reference: 'sale-1',
      });

      const result = await gateway.createCardPayment({
        ...baseInput,
        issuerId: '24',
      });

      expect(paymentCreateMock).toHaveBeenCalledWith({
        body: expect.objectContaining({
          issuer_id: 24,
          payment_method_id: 'master',
          installments: 2,
        }),
        requestOptions: { idempotencyKey: 'pay-1' },
      });
      expect(result).toEqual({
        id: '123456',
        status: 'approved',
        transactionAmount: 42.5,
        externalReference: 'sale-1',
        qrCode: null,
        qrCodeBase64: null,
      });
    });

    it('omite issuer_id quando issuerId não é numérico válido', async () => {
      paymentCreateMock.mockResolvedValue({
        id: 123457,
        status: 'approved',
        transaction_amount: 42.5,
        external_reference: 'sale-1',
      });

      await gateway.createCardPayment({
        ...baseInput,
        issuerId: 'invalido',
      });

      const callArg = paymentCreateMock.mock.calls[0]?.[0] as {
        body: Record<string, unknown>;
      };
      expect(callArg.body).not.toHaveProperty('issuer_id');
    });

    it('traduz erro 4xx do Mercado Pago para UnprocessableEntityException com detalhe da causa', async () => {
      paymentCreateMock.mockRejectedValue({
        status: 400,
        message: 'Bad Request',
        causes: [{ code: 2067, description: 'Invalid payer email' }],
      });

      const error = await gateway
        .createCardPayment(baseInput)
        .catch((e) => e);

      expect(error).toBeInstanceOf(UnprocessableEntityException);
      expect((error as UnprocessableEntityException).message).toBe(
        'Pagamento recusado pelo gateway: Invalid payer email',
      );
    });

    it('traduz erro 5xx do Mercado Pago para BadGatewayException', async () => {
      paymentCreateMock.mockRejectedValue({
        status: 503,
        message: 'Service Unavailable',
      });

      const error = await gateway
        .createCardPayment(baseInput)
        .catch((e) => e);

      expect(error).toBeInstanceOf(BadGatewayException);
      expect((error as BadGatewayException).message).toBe(
        'Não foi possível comunicar com o gateway de pagamento. Tente novamente.',
      );
    });

    it('traduz erro de rede sem status para BadGatewayException', async () => {
      paymentCreateMock.mockRejectedValue(new Error('ECONNRESET'));

      const error = await gateway
        .createCardPayment(baseInput)
        .catch((e) => e);

      expect(error).toBeInstanceOf(BadGatewayException);
      expect((error as BadGatewayException).message).toBe(
        'Não foi possível comunicar com o gateway de pagamento. Tente novamente.',
      );
    });
  });

  describe('createPixPayment', () => {
    const pixInput = {
      transactionAmount: 35.8,
      payerEmail: 'comprador@bleepcheckout.com.br',
      externalReference: 'sale-2',
      idempotencyKey: 'pay-pix-1',
      description: 'Venda #2',
    };

    it('traduz erro 4xx da SDK para UnprocessableEntityException', async () => {
      paymentCreateMock.mockRejectedValue({
        status: 422,
        message: 'Unprocessable Entity',
        cause: [{ description: 'Collector user without key enabled for PIX' }],
      });

      const error = await gateway.createPixPayment(pixInput).catch((e) => e);

      expect(error).toBeInstanceOf(UnprocessableEntityException);
      expect((error as UnprocessableEntityException).message).toBe(
        'Pagamento recusado pelo gateway: Collector user without key enabled for PIX',
      );
    });

    it('traduz erro de rede para BadGatewayException', async () => {
      paymentCreateMock.mockRejectedValue(new Error('timeout'));

      const error = await gateway.createPixPayment(pixInput).catch((e) => e);

      expect(error).toBeInstanceOf(BadGatewayException);
    });
  });

  describe('getPayment', () => {
    it('traduz erro 404 da SDK para UnprocessableEntityException', async () => {
      paymentGetMock.mockRejectedValue({
        status: 404,
        message: 'Payment not found',
      });

      const error = await gateway.getPayment('999').catch((e) => e);

      expect(error).toBeInstanceOf(UnprocessableEntityException);
      expect((error as UnprocessableEntityException).message).toBe(
        'Pagamento recusado pelo gateway: Payment not found',
      );
    });

    it('traduz erro 500 da SDK para BadGatewayException', async () => {
      paymentGetMock.mockRejectedValue({
        status: 500,
        message: 'Internal error',
      });

      const error = await gateway.getPayment('999').catch((e) => e);

      expect(error).toBeInstanceOf(BadGatewayException);
    });
  });
});
