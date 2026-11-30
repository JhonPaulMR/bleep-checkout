import { HttpErrorResponse } from '@angular/common/http';
import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Operator, OperatorsService, UpdateOperatorPayload } from '../data/operators.service';

const EMAIL_FORMAT = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MIN_PASSWORD_LENGTH = 8;
const DUPLICATE_EMAIL_MESSAGE = 'Já existe um usuário com este e-mail.';
const NETWORK_ERROR_MESSAGE = 'Não foi possível conectar. Tente novamente.';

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
  selector: 'app-operators-page',
  imports: [FormsModule],
  templateUrl: './operators.page.html',
  host: {
    '(window:keydown)': 'onWindowKeydown($event)',
  },
})
export class OperatorsPage implements OnInit {
  private readonly operatorsService = inject(OperatorsService);

  protected readonly operators = signal<Operator[]>([]);
  protected readonly loadingList = signal(true);
  protected readonly listError = signal<string | null>(null);
  protected readonly submitting = signal(false);
  protected readonly submitError = signal<string | null>(null);

  protected readonly name = signal('');
  protected readonly email = signal('');
  protected readonly password = signal('');
  protected readonly submitted = signal(false);

  protected readonly nameError = computed(() =>
    this.name().trim() === '' ? 'Informe o nome' : null,
  );

  protected readonly emailError = computed(() => {
    const email = this.email().trim();
    if (email === '') return 'Informe o e-mail';
    return EMAIL_FORMAT.test(email) ? null : 'E-mail inválido';
  });

  protected readonly passwordError = computed(() => {
    const password = this.password();
    if (password === '') return 'Informe a senha';
    return password.length < MIN_PASSWORD_LENGTH
      ? 'A senha deve ter pelo menos 8 caracteres'
      : null;
  });

  protected readonly editingOperator = signal<Operator | null>(null);
  protected readonly editName = signal('');
  protected readonly editEmail = signal('');
  protected readonly editPassword = signal('');
  protected readonly editSubmitted = signal(false);
  protected readonly savingEdit = signal(false);
  protected readonly editError = signal<string | null>(null);

  protected readonly editNameError = computed(() =>
    this.editName().trim() === '' ? 'Informe o nome' : null,
  );

  protected readonly editEmailError = computed(() => {
    const email = this.editEmail().trim();
    if (email === '') return 'Informe o e-mail';
    return EMAIL_FORMAT.test(email) ? null : 'E-mail inválido';
  });

  protected readonly editPasswordError = computed(() => {
    const password = this.editPassword();
    if (password === '') return null;
    return password.length < MIN_PASSWORD_LENGTH
      ? 'A senha deve ter pelo menos 8 caracteres'
      : null;
  });

  protected readonly deleteTarget = signal<Operator | null>(null);
  protected readonly deleting = signal(false);
  protected readonly deleteError = signal<string | null>(null);

  ngOnInit(): void {
    this.operatorsService.list().subscribe({
      next: (operators) => {
        this.operators.set(operators);
        this.listError.set(null);
        this.loadingList.set(false);
      },
      error: (err: unknown) => {
        this.loadingList.set(false);
        if (err instanceof HttpErrorResponse && err.status === 401) return;
        this.listError.set(NETWORK_ERROR_MESSAGE);
      },
    });
  }

  protected submit(): void {
    if (this.submitting()) return;
    this.submitted.set(true);
    if (this.nameError() || this.emailError() || this.passwordError()) return;

    this.submitError.set(null);
    this.submitting.set(true);
    this.operatorsService
      .create({
        name: this.name().trim(),
        email: this.email().trim(),
        password: this.password(),
      })
      .subscribe({
        next: (created) => {
          this.operators.update((current) => [created, ...current]);
          this.name.set('');
          this.email.set('');
          this.password.set('');
          this.submitted.set(false);
          this.submitting.set(false);
        },
        error: (err: unknown) => {
          this.submitting.set(false);
          if (err instanceof HttpErrorResponse) {
            if (err.status === 401) return;
            if (err.status === 409) {
              const apiMessage = (err.error as { message?: unknown } | null)?.message;
              this.submitError.set(
                typeof apiMessage === 'string' ? apiMessage : DUPLICATE_EMAIL_MESSAGE,
              );
              return;
            }
          }
          this.submitError.set(NETWORK_ERROR_MESSAGE);
        },
      });
  }

  protected openEditModal(operator: Operator): void {
    this.editSubmitted.set(false);
    this.savingEdit.set(false);
    this.editError.set(null);
    this.editName.set(operator.name);
    this.editEmail.set(operator.email);
    this.editPassword.set('');
    this.editingOperator.set(operator);
  }

  protected closeEditModal(): void {
    if (this.savingEdit()) return;
    this.editingOperator.set(null);
    this.editName.set('');
    this.editEmail.set('');
    this.editPassword.set('');
    this.editSubmitted.set(false);
    this.editError.set(null);
  }

  protected submitEdit(): void {
    const target = this.editingOperator();
    if (!target || this.savingEdit()) return;
    this.editSubmitted.set(true);
    if (this.editNameError() || this.editEmailError() || this.editPasswordError()) return;

    this.editError.set(null);
    this.savingEdit.set(true);

    const payload: UpdateOperatorPayload = {
      name: this.editName().trim(),
      email: this.editEmail().trim(),
    };
    if (this.editPassword() !== '') {
      payload.password = this.editPassword();
    }

    this.operatorsService.update(target.id, payload).subscribe({
      next: (updated) => {
        this.operators.update((current) =>
          current.map((item) => (item.id === updated.id ? updated : item)),
        );
        this.savingEdit.set(false);
        this.closeEditModal();
      },
      error: (err: unknown) => {
        this.savingEdit.set(false);
        if (err instanceof HttpErrorResponse) {
          if (err.status === 401) return;
          if (err.status === 409) {
            const apiMessage = (err.error as { message?: unknown } | null)?.message;
            this.editError.set(
              typeof apiMessage === 'string' ? apiMessage : DUPLICATE_EMAIL_MESSAGE,
            );
            return;
          }
        }
        this.editError.set(extractApiErrorMessage(err));
      },
    });
  }

  protected openDeleteConfirm(operator: Operator): void {
    if (this.deleting()) return;
    this.deleteError.set(null);
    this.deleteTarget.set(operator);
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

    this.operatorsService.remove(target.id).subscribe({
      next: () => {
        this.operators.update((current) => current.filter((item) => item.id !== target.id));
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
    if (this.editingOperator() && !this.savingEdit()) {
      event.preventDefault();
      this.closeEditModal();
    }
  }
}
