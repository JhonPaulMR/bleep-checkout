import { Component, computed, inject } from '@angular/core';
import { Router, RouterLink, RouterLinkActive } from '@angular/router';
import { AuthService, Role } from '../auth/auth.service';

interface MenuItem {
  label: string;
  path: string;
}

const MENU_BY_ROLE: Record<Role, MenuItem[]> = {
  MANAGER: [
    { label: 'Produtos', path: '/produtos' },
    { label: 'Clientes', path: '/clientes' },
    { label: 'Operadores', path: '/operadores' },
  ],
  OPERATOR: [
    { label: 'Caixa', path: '/caixa' },
    { label: 'Vendas pendentes', path: '/pendentes' },
  ],
};

const ROLE_LABEL: Record<Role, string> = {
  MANAGER: 'Gerente',
  OPERATOR: 'Operador de caixa',
};

@Component({
  selector: 'app-header',
  imports: [RouterLink, RouterLinkActive],
  template: `
    @if (user(); as u) {
      <header class="glass-header sticky top-0 z-40">
        <div class="mx-auto flex min-h-20 max-w-7xl items-center justify-between gap-md px-lg py-sm">
          <div class="flex shrink-0 items-center gap-md">
            <div class="flex items-center gap-sm">
              <span class="text-titulo-secao font-bold tracking-tight text-primaria">Bleep</span>
              <span
                class="rounded-md border border-white/80 bg-white/70 px-xs py-0.5 text-legenda font-medium text-texto-suave shadow-xs"
                >Checkout</span
              >
            </div>
            <div
              class="hidden items-center gap-2 rounded-full bg-sucesso/10 px-3 py-1 text-xs font-semibold text-sucesso sm:inline-flex"
            >
              <span class="h-2 w-2 animate-pulse rounded-full bg-sucesso"></span>
              <span>{{ u.role === 'OPERATOR' ? 'Caixa 01 · Aberto' : 'PDV Ativo' }}</span>
            </div>
          </div>

          <nav class="flex items-center gap-1 rounded-xl bg-[#f1f3ff]/80 p-1 ring-1 ring-white/70">
            @for (item of menu(); track item.path) {
              <a
                [routerLink]="item.path"
                routerLinkActive
                #rla="routerLinkActive"
                class="rounded-lg px-md py-sm text-sm transition-all"
                [class.bg-primaria]="rla.isActive"
                [class.text-superficie]="rla.isActive"
                [class.font-semibold]="rla.isActive"
                [class.shadow-sm]="rla.isActive"
                [class.font-medium]="!rla.isActive"
                [class.text-texto-suave]="!rla.isActive"
                [class.hover:bg-white/60]="!rla.isActive"
                [class.hover:text-texto]="!rla.isActive"
              >
                {{ item.label }}
              </a>
            }
          </nav>

          <div class="flex shrink-0 items-center gap-md">
            <div class="flex items-center gap-sm">
              <div
                class="hidden h-9 w-9 items-center justify-center rounded-full bg-primaria/10 text-sm font-bold text-primaria ring-2 ring-white/80 sm:flex"
                aria-hidden="true"
              >
                {{ userInitials() }}
              </div>
              <div class="flex flex-col justify-center text-right sm:text-left">
                <span class="text-sm font-semibold leading-snug text-texto">{{ u.name }}</span>
                <span class="text-xs leading-snug text-texto-suave">{{ roleLabel() }}</span>
              </div>
            </div>
            <button
              type="button"
              (click)="logout()"
              class="cursor-pointer rounded-xl border border-desabilitado/80 bg-white/70 px-md py-xs text-legenda font-semibold text-texto-suave transition-colors hover:border-texto/30 hover:bg-white hover:text-texto"
            >
              Sair
            </button>
          </div>
        </div>
      </header>
    }
  `,
})
export class Header {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  protected readonly user = this.auth.user;

  protected readonly menu = computed(() => {
    const current = this.user();
    return current ? MENU_BY_ROLE[current.role] : [];
  });

  protected readonly roleLabel = computed(() => {
    const current = this.user();
    return current ? ROLE_LABEL[current.role] : '';
  });

  protected readonly userInitials = computed(() => {
    const current = this.user();
    if (!current?.name) return '';
    return current.name
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() ?? '')
      .join('');
  });

  protected logout(): void {
    this.auth.clearSession();
    void this.router.navigateByUrl('/login');
  }
}
