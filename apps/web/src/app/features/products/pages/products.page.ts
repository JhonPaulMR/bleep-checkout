import { HttpErrorResponse } from '@angular/common/http';
import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Product, ProductsService } from '../data/products.service';

const NETWORK_ERROR_MESSAGE = 'Não foi possível conectar. Tente novamente.';

const BRL_FORMATTER = new Intl.NumberFormat('pt-BR', {
  style: 'currency',
  currency: 'BRL',
});

const EAN13_FORMAT = /^\d{13}$/;
const NUMERIC_PRICE_FORMAT = /^-?\d+(?:[.,]\d+)?$/;

function parsePriceToCents(raw: string): number | null {
  const trimmed = raw.trim();
  if (!NUMERIC_PRICE_FORMAT.test(trimmed)) return null;
  const numeric = Number(trimmed.replace(',', '.'));
  if (!Number.isFinite(numeric)) return null;
  return Math.round(numeric * 100);
}

function formatPriceInput(priceCents: number): string {
  return (priceCents / 100).toFixed(2).replace('.', ',');
}

function extractApiErrorMessage(err: unknown): string {
  if (err instanceof HttpErrorResponse && err.status !== 0) {
    const body = err.error as { message?: unknown } | null;
    if (typeof body?.message === 'string' && body.message.trim() !== '') {
      return body.message;
    }
    if (Array.isArray(body?.message) && body.message.length > 0) {
      return body.message.join(' ');
    }
  }
  return NETWORK_ERROR_MESSAGE;
}

@Component({
  selector: 'app-products-page',
  imports: [FormsModule],
  templateUrl: './products.page.html',
  host: {
    '(window:keydown)': 'onWindowKeydown($event)',
  },
})
export class ProductsPage implements OnInit {
  private readonly productsService = inject(ProductsService);

  protected readonly products = signal<Product[]>([]);
  protected readonly loading = signal(true);
  protected readonly listError = signal<string | null>(null);
  protected readonly searchTerm = signal('');

  protected readonly modalOpen = signal(false);
  protected readonly editingProduct = signal<Product | null>(null);
  protected readonly isEditing = computed(() => this.editingProduct() !== null);
  protected readonly name = signal('');
  protected readonly barcode = signal('');
  protected readonly price = signal('');
  protected readonly submitted = signal(false);
  protected readonly saving = signal(false);
  protected readonly submitError = signal<string | null>(null);
  protected readonly barcodeConflictError = signal<string | null>(null);

  protected readonly deactivateTarget = signal<Product | null>(null);
  protected readonly deactivating = signal(false);
  protected readonly deactivateError = signal<string | null>(null);

  protected readonly activatingIds = signal<ReadonlySet<string>>(new Set());
  protected readonly activateError = signal<string | null>(null);

  protected readonly deleteTarget = signal<Product | null>(null);
  protected readonly deleting = signal(false);
  protected readonly deleteError = signal<string | null>(null);

  protected readonly nameError = computed(() =>
    this.name().trim() === '' ? 'Informe o nome do produto.' : null,
  );

  protected readonly barcodeValid = computed(() => EAN13_FORMAT.test(this.barcode().trim()));

  protected readonly barcodeError = computed(() => {
    const trimmed = this.barcode().trim();
    if (trimmed === '') return 'Informe o código de barras.';
    return EAN13_FORMAT.test(trimmed)
      ? null
      : 'O código de barras deve conter exatamente 13 dígitos numéricos.';
  });

  protected readonly priceError = computed(() => {
    const trimmed = this.price().trim();
    if (trimmed === '') return 'Informe o preço unitário.';
    const cents = parsePriceToCents(trimmed);
    return cents !== null && cents > 0 ? null : 'Informe um preço unitário maior que zero.';
  });

  protected readonly activeProductsCount = computed(
    () => this.products().filter((product) => product.active).length,
  );

  protected readonly filteredProducts = computed(() => {
    const term = this.searchTerm().trim().toLowerCase();
    if (!term) return this.products();

    return this.products().filter(
      (product) =>
        product.name.toLowerCase().includes(term) || product.barcode.toLowerCase().includes(term),
    );
  });

  ngOnInit(): void {
    this.listError.set(null);
    this.productsService.list().subscribe({
      next: (products) => {
        this.products.set(products);
        this.listError.set(null);
        this.loading.set(false);
      },
      error: (err: unknown) => {
        this.loading.set(false);
        if (err instanceof HttpErrorResponse && err.status === 401) return;
        this.listError.set(NETWORK_ERROR_MESSAGE);
      },
    });
  }

  protected formatPrice(priceCents: number): string {
    return BRL_FORMATTER.format(priceCents / 100);
  }

  protected openModal(): void {
    this.editingProduct.set(null);
    this.resetForm();
    this.modalOpen.set(true);
  }

  protected openEditModal(product: Product): void {
    this.resetForm();
    this.editingProduct.set(product);
    this.name.set(product.name);
    this.barcode.set(product.barcode);
    this.price.set(formatPriceInput(product.priceCents));
    this.modalOpen.set(true);
  }

  protected closeModal(): void {
    if (this.saving()) return;
    this.resetForm();
    this.editingProduct.set(null);
    this.modalOpen.set(false);
  }

  protected onBarcodeChange(value: string): void {
    this.barcode.set(value);
    if (this.barcodeConflictError()) {
      this.barcodeConflictError.set(null);
    }
  }

  protected submit(): void {
    if (this.saving()) return;
    this.submitted.set(true);

    if (this.nameError() || this.barcodeError() || this.priceError()) return;

    const priceCents = parsePriceToCents(this.price());
    if (priceCents === null || priceCents <= 0) return;

    this.submitError.set(null);
    this.barcodeConflictError.set(null);
    this.saving.set(true);

    const payload = {
      name: this.name().trim(),
      barcode: this.barcode().trim(),
      priceCents,
    };
    const editing = this.editingProduct();

    const request$ = editing
      ? this.productsService.update(editing.id, payload)
      : this.productsService.create(payload);

    request$.subscribe({
      next: (saved) => {
        this.products.update((current) => {
          const nextList = editing
            ? current.map((item) => (item.id === saved.id ? saved : item))
            : [...current, saved];
          return nextList.sort((a, b) => a.name.localeCompare(b.name));
        });
        this.saving.set(false);
        this.closeModal();
      },
      error: (err: unknown) => {
        this.saving.set(false);
        if (err instanceof HttpErrorResponse) {
          if (err.status === 401) {
            return;
          }
          if (err.status === 409) {
            const apiMessage = (err.error as { message?: unknown } | null)?.message;
            this.barcodeConflictError.set(
              typeof apiMessage === 'string'
                ? apiMessage
                : 'Já existe um produto com este código de barras.',
            );
            this.submitError.set(null);
            return;
          }
        }
        this.submitError.set(extractApiErrorMessage(err));
      },
    });
  }

  protected openDeactivateConfirm(product: Product): void {
    if (!product.active || this.deactivating()) return;
    this.deactivateError.set(null);
    this.deactivateTarget.set(product);
  }

  protected closeDeactivateConfirm(): void {
    if (this.deactivating()) return;
    this.deactivateTarget.set(null);
    this.deactivateError.set(null);
  }

  protected confirmDeactivate(): void {
    const target = this.deactivateTarget();
    if (!target || this.deactivating()) return;

    this.deactivating.set(true);
    this.deactivateError.set(null);

    this.productsService.deactivate(target.id).subscribe({
      next: (updated) => {
        this.products.update((current) =>
          current.map((item) => (item.id === updated.id ? updated : item)),
        );
        this.deactivating.set(false);
        this.deactivateTarget.set(null);
        this.deactivateError.set(null);
      },
      error: (err: unknown) => {
        this.deactivating.set(false);
        if (err instanceof HttpErrorResponse && err.status === 401) return;
        this.deactivateError.set(extractApiErrorMessage(err));
      },
    });
  }

  protected isActivating(id: string): boolean {
    return this.activatingIds().has(id);
  }

  protected activateProduct(product: Product): void {
    if (product.active || this.isActivating(product.id)) return;

    this.activateError.set(null);
    this.activatingIds.update((current) => {
      const next = new Set(current);
      next.add(product.id);
      return next;
    });

    this.productsService.activate(product.id).subscribe({
      next: (updated) => {
        this.products.update((current) =>
          current.map((item) => (item.id === updated.id ? updated : item)),
        );
        this.clearActivating(product.id);
      },
      error: (err: unknown) => {
        this.clearActivating(product.id);
        if (err instanceof HttpErrorResponse && err.status === 401) return;
        this.activateError.set(extractApiErrorMessage(err));
      },
    });
  }

  protected openDeleteConfirm(product: Product): void {
    if (this.deleting()) return;
    this.deleteError.set(null);
    this.deleteTarget.set(product);
  }

  protected closeDeleteConfirm(): void {
    if (this.deleting()) return;
    this.deleteTarget.set(null);
    this.deleteError.set(null);
  }

  protected confirmDelete(): void {
    const target = this.deleteTarget();
    if (!target || this.deleting()) return;

    this.deleting.set(true);
    this.deleteError.set(null);

    this.productsService.remove(target.id).subscribe({
      next: () => {
        this.products.update((current) => current.filter((item) => item.id !== target.id));
        this.deleting.set(false);
        this.deleteTarget.set(null);
        this.deleteError.set(null);
      },
      error: (err: unknown) => {
        this.deleting.set(false);
        if (err instanceof HttpErrorResponse && err.status === 401) return;
        this.deleteError.set(extractApiErrorMessage(err));
      },
    });
  }

  protected onWindowKeydown(event: KeyboardEvent): void {
    if (event.key !== 'Escape') return;
    if (this.deleteTarget() && !this.deleting()) {
      event.preventDefault();
      this.closeDeleteConfirm();
      return;
    }
    if (this.deactivateTarget() && !this.deactivating()) {
      event.preventDefault();
      this.closeDeactivateConfirm();
      return;
    }
    if (this.modalOpen() && !this.saving()) {
      event.preventDefault();
      this.closeModal();
    }
  }

  private clearActivating(id: string): void {
    this.activatingIds.update((current) => {
      const next = new Set(current);
      next.delete(id);
      return next;
    });
  }

  private resetForm(): void {
    this.name.set('');
    this.barcode.set('');
    this.price.set('');
    this.submitted.set(false);
    this.saving.set(false);
    this.submitError.set(null);
    this.barcodeConflictError.set(null);
  }
}
