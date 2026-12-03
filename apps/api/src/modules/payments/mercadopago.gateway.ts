import {
  BadGatewayException,
  Injectable,
  Logger,
  UnprocessableEntityException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { MercadoPagoConfig, Payment } from 'mercadopago';
import type {
  CreateCardPaymentInput,
  CreatePixPaymentInput,
  GatewayPaymentResult,
  PaymentGateway,
} from './payment-gateway.interface.js';

type MercadoPagoPaymentResponse = Awaited<ReturnType<Payment['get']>>;

interface MercadoPagoErrorLike {
  status?: unknown;
  message?: unknown;
  error?: unknown;
  causes?: unknown;
  cause?: unknown;
}

@Injectable()
export class MercadoPagoGateway implements PaymentGateway {
  private readonly logger = new Logger(MercadoPagoGateway.name);
  private readonly paymentClient: Payment;

  constructor(config: ConfigService) {
    const accessToken = config.getOrThrow<string>('MP_ACCESS_TOKEN');
    const client = new MercadoPagoConfig({ accessToken });
    this.paymentClient = new Payment(client);
  }

  async createCardPayment(
    input: CreateCardPaymentInput,
  ): Promise<GatewayPaymentResult> {
    const issuerId = this.parseNumericIssuerId(input.issuerId);

    try {
      const response = await this.paymentClient.create({
        body: {
          transaction_amount: Number(input.transactionAmount.toFixed(2)),
          token: input.token,
          payment_method_id: input.paymentMethodId,
          installments: input.installments,
          ...(issuerId !== undefined ? { issuer_id: issuerId } : {}),
          external_reference: input.externalReference,
          description: input.description,
          payer: {
            email: input.payerEmail,
            identification: {
              type: input.identification.type,
              number: input.identification.number,
            },
          },
        },
        requestOptions: { idempotencyKey: input.idempotencyKey },
      });

      return this.mapResponse(response);
    } catch (error) {
      this.handleGatewayError('createCardPayment', error);
    }
  }

  async createPixPayment(
    input: CreatePixPaymentInput,
  ): Promise<GatewayPaymentResult> {
    try {
      const response = await this.paymentClient.create({
        body: {
          transaction_amount: Number(input.transactionAmount.toFixed(2)),
          payment_method_id: 'pix',
          external_reference: input.externalReference,
          description: input.description,
          payer: {
            email: input.payerEmail,
          },
        },
        requestOptions: { idempotencyKey: input.idempotencyKey },
      });

      return this.mapResponse(response);
    } catch (error) {
      this.handleGatewayError('createPixPayment', error);
    }
  }

  async getPayment(gatewayPaymentId: string): Promise<GatewayPaymentResult> {
    try {
      const response = await this.paymentClient.get({ id: gatewayPaymentId });
      return this.mapResponse(response);
    } catch (error) {
      this.handleGatewayError('getPayment', error);
    }
  }

  private parseNumericIssuerId(issuerId?: string): number | undefined {
    const trimmed = issuerId?.trim();
    if (!trimmed) {
      return undefined;
    }

    const parsed = Number(trimmed);
    if (!Number.isFinite(parsed) || !Number.isInteger(parsed) || parsed <= 0) {
      return undefined;
    }

    return parsed;
  }

  private handleGatewayError(operation: string, error: unknown): never {
    const record =
      typeof error === 'object' && error !== null
        ? (error as MercadoPagoErrorLike)
        : undefined;

    const status =
      typeof record?.status === 'number' ? record.status : undefined;
    const message =
      typeof record?.message === 'string' && record.message.trim()
        ? record.message.trim()
        : undefined;
    const errorCode =
      typeof record?.error === 'string' && record.error.trim()
        ? record.error.trim()
        : undefined;
    const causes = this.extractCauses(record?.causes ?? record?.cause);
    const detail = causes || message || errorCode;

    if (status !== undefined && status >= 400 && status < 500) {
      this.logger.warn(
        `Mercado Pago retornou ${status} em ${operation}: ${detail ?? 'sem detalhes'}`,
      );
      throw new UnprocessableEntityException(
        detail
          ? `Pagamento recusado pelo gateway: ${detail}`
          : 'Pagamento recusado pelo gateway.',
      );
    }

    this.logger.error(
      `Falha ao comunicar com Mercado Pago em ${operation} (status=${status ?? 'unknown'}): ${detail ?? 'erro desconhecido'}`,
    );
    throw new BadGatewayException(
      'Não foi possível comunicar com o gateway de pagamento. Tente novamente.',
    );
  }

  private extractCauses(rawCauses: unknown): string {
    if (!Array.isArray(rawCauses)) {
      return '';
    }

    return rawCauses
      .map((item) => {
        if (typeof item === 'string') {
          return item.trim();
        }
        if (typeof item === 'object' && item !== null) {
          const obj = item as {
            description?: unknown;
            message?: unknown;
            code?: unknown;
          };
          if (typeof obj.description === 'string' && obj.description.trim()) {
            return obj.description.trim();
          }
          if (typeof obj.message === 'string' && obj.message.trim()) {
            return obj.message.trim();
          }
          if (typeof obj.code === 'string' || typeof obj.code === 'number') {
            return String(obj.code);
          }
        }
        return '';
      })
      .filter((part) => part.length > 0)
      .join('; ');
  }

  private mapResponse(
    response: MercadoPagoPaymentResponse,
  ): GatewayPaymentResult {
    const transactionData = response.point_of_interaction?.transaction_data;
    return {
      id: String(response.id ?? ''),
      status: response.status ?? 'pending',
      transactionAmount: response.transaction_amount ?? 0,
      externalReference: response.external_reference ?? null,
      qrCode: transactionData?.qr_code ?? null,
      qrCodeBase64: transactionData?.qr_code_base64 ?? null,
    };
  }
}
