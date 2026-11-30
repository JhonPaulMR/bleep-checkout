import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { API_URL } from '../../../core/config/api-url';
import { Product, ProductsService, UpdateProductPayload } from './products.service';

describe('ProductsService', () => {
  let service: ProductsService;
  let controller: HttpTestingController;
  let apiUrl: string;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(ProductsService);
    controller = TestBed.inject(HttpTestingController);
    apiUrl = TestBed.inject(API_URL);
  });

  afterEach(() => {
    controller.verify();
  });

  it('list() faz GET /products e desembrulha { data }', () => {
    const products: Product[] = [
      {
        id: 'prod-1',
        name: 'Refrigerante Cola 350ml',
        barcode: '7891234567890',
        priceCents: 550,
        active: true,
        createdAt: '2026-11-25T10:00:00.000Z',
      },
    ];
    let result: Product[] | undefined;

    service.list().subscribe((data) => {
      result = data;
    });

    const req = controller.expectOne(`${apiUrl}/products`);
    expect(req.request.method).toBe('GET');
    req.flush({ data: products });

    expect(result).toEqual(products);
  });

  it('create(payload) faz POST /products com { name, barcode, priceCents } e desembrulha { data }', () => {
    const payload = {
      name: 'Biscoito Recheado 140g',
      barcode: '7899876543210',
      priceCents: 399,
    };
    const created: Product = {
      id: 'prod-2',
      name: payload.name,
      barcode: payload.barcode,
      priceCents: payload.priceCents,
      active: true,
      createdAt: '2026-11-25T10:05:00.000Z',
    };
    let result: Product | undefined;

    service.create(payload).subscribe((data) => {
      result = data;
    });

    const req = controller.expectOne(`${apiUrl}/products`);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual(payload);
    req.flush({ data: created });

    expect(result).toEqual(created);
  });

  it('update(id, payload) faz PATCH /products/:id com id codificado e desembrulha { data }', () => {
    const productId = 'prod/1 2';
    const payload: UpdateProductPayload = {
      name: 'Refrigerante Cola Zero 350ml',
      barcode: '7891234567891',
      priceCents: 600,
    };
    const updated: Product = {
      id: productId,
      name: payload.name,
      barcode: payload.barcode,
      priceCents: payload.priceCents,
      active: true,
      createdAt: '2026-11-25T10:00:00.000Z',
    };
    let result: Product | undefined;

    service.update(productId, payload).subscribe((data) => {
      result = data;
    });

    const req = controller.expectOne(`${apiUrl}/products/${encodeURIComponent(productId)}`);
    expect(req.request.method).toBe('PATCH');
    expect(req.request.body).toEqual(payload);
    req.flush({ data: updated });

    expect(result).toEqual(updated);
  });

  it('deactivate(id) faz PATCH /products/:id/deactivate com id codificado e desembrulha { data }', () => {
    const productId = 'prod/1 2';
    const deactivated: Product = {
      id: productId,
      name: 'Refrigerante Cola 350ml',
      barcode: '7891234567890',
      priceCents: 550,
      active: false,
      createdAt: '2026-11-25T10:00:00.000Z',
    };
    let result: Product | undefined;

    service.deactivate(productId).subscribe((data) => {
      result = data;
    });

    const req = controller.expectOne(
      `${apiUrl}/products/${encodeURIComponent(productId)}/deactivate`,
    );
    expect(req.request.method).toBe('PATCH');
    expect(req.request.body).toEqual({});
    req.flush({ data: deactivated });

    expect(result).toEqual(deactivated);
  });

  it('activate(id) faz PATCH /products/:id/activate com id codificado e desembrulha { data }', () => {
    const productId = 'prod/1 2';
    const activated: Product = {
      id: productId,
      name: 'Refrigerante Cola 350ml',
      barcode: '7891234567890',
      priceCents: 550,
      active: true,
      createdAt: '2026-11-25T10:00:00.000Z',
    };
    let result: Product | undefined;

    service.activate(productId).subscribe((data) => {
      result = data;
    });

    const req = controller.expectOne(
      `${apiUrl}/products/${encodeURIComponent(productId)}/activate`,
    );
    expect(req.request.method).toBe('PATCH');
    expect(req.request.body).toEqual({});
    req.flush({ data: activated });

    expect(result).toEqual(activated);
  });

  it('remove(id) faz DELETE /products/:id com id codificado e desembrulha { data }', () => {
    const productId = 'prod/1 2';
    let result: { id: string } | undefined;

    service.remove(productId).subscribe((data) => {
      result = data;
    });

    const req = controller.expectOne(`${apiUrl}/products/${encodeURIComponent(productId)}`);
    expect(req.request.method).toBe('DELETE');
    req.flush({ data: { id: productId } });

    expect(result).toEqual({ id: productId });
  });
});
