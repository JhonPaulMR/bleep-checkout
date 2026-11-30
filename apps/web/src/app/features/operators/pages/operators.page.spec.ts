import { HttpErrorResponse, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { Observable, of, Subject, throwError } from 'rxjs';
import { authInterceptor } from '../../../core/auth/auth.interceptor';
import { AuthService } from '../../../core/auth/auth.service';
import { IdleSessionService } from '../../../core/auth/idle-session.service';
import { API_URL } from '../../../core/config/api-url';
import { Operator, OperatorsService } from '../data/operators.service';
import { OperatorsPage } from './operators.page';

describe('OperatorsPage', () => {
  let listSpy: ReturnType<typeof vi.fn>;
  let createSpy: ReturnType<typeof vi.fn>;
  let updateSpy: ReturnType<typeof vi.fn>;
  let removeSpy: ReturnType<typeof vi.fn>;

  const existingOperator: Operator = {
    id: 'op-1',
    name: 'Maria Caixa',
    email: 'maria@bleep.com',
    role: 'OPERATOR',
    createdById: 'mgr-1',
    createdAt: '2026-11-21T10:00:00.000Z',
  };

  function setup(initialOperators: Operator[] | Observable<Operator[]> = []) {
    listSpy = vi.fn().mockReturnValue(
      Array.isArray(initialOperators) ? of(initialOperators) : initialOperators,
    );
    createSpy = vi.fn();
    updateSpy = vi.fn();
    removeSpy = vi.fn();

    TestBed.configureTestingModule({
      imports: [OperatorsPage],
      providers: [
        {
          provide: OperatorsService,
          useValue: { list: listSpy, create: createSpy, update: updateSpy, remove: removeSpy },
        },
      ],
    });

    return TestBed.createComponent(OperatorsPage);
  }

  function fillAndSubmit(
    el: HTMLElement,
    values: { name: string; email: string; password: string },
  ) {
    const nameInput = el.querySelector<HTMLInputElement>('input[name="name"]')!;
    const emailInput = el.querySelector<HTMLInputElement>('input[name="email"]')!;
    const passwordInput = el.querySelector<HTMLInputElement>('input[name="password"]')!;

    nameInput.value = values.name;
    nameInput.dispatchEvent(new Event('input'));
    emailInput.value = values.email;
    emailInput.dispatchEvent(new Event('input'));
    passwordInput.value = values.password;
    passwordInput.dispatchEvent(new Event('input'));

    el.querySelector<HTMLFormElement>('form')!.dispatchEvent(new Event('submit'));
  }

  it('exibe mensagem de estado vazio quando não há operadores cadastrados e mantém o formulário disponível', async () => {
    const fixture = setup([]);
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;

    expect(listSpy).toHaveBeenCalledTimes(1);
    expect(el.textContent).toContain('Nenhum operador cadastrado ainda.');
    expect(el.querySelector('form')).not.toBeNull();
    expect(el.querySelector('input[name="name"]')).not.toBeNull();
    expect(el.querySelector('input[name="email"]')).not.toBeNull();
    expect(el.querySelector('input[name="password"]')).not.toBeNull();
    expect(el.querySelector('button[type="submit"]')).not.toBeNull();
  });

  it('exibe estado de carregamento enquanto a lista não chega e lista os operadores quando carrega', async () => {
    const list$ = new Subject<Operator[]>();
    const fixture = setup(list$);
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;

    expect(el.textContent).not.toContain('Nenhum operador cadastrado ainda.');

    list$.next([existingOperator]);
    list$.complete();
    await fixture.whenStable();

    expect(el.textContent).toContain('Maria Caixa');
    expect(el.textContent).toContain('maria@bleep.com');
    expect(el.textContent).not.toContain('Nenhum operador cadastrado ainda.');
  });

  it('campos em branco bloqueiam envio, exibem mensagens por campo e não chamam create', async () => {
    const fixture = setup([]);
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;

    fillAndSubmit(el, { name: '', email: '', password: '' });
    await fixture.whenStable();

    expect(el.textContent).toContain('Informe o nome');
    expect(el.textContent).toContain('Informe o e-mail');
    expect(el.textContent).toContain('Informe a senha');
    expect(createSpy).not.toHaveBeenCalled();
  });

  it('nome apenas com espaços bloqueia envio e exibe "Informe o nome"', async () => {
    const fixture = setup([]);
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;

    fillAndSubmit(el, { name: '   ', email: 'joao@bleep.com', password: 'password123' });
    await fixture.whenStable();

    expect(el.textContent).toContain('Informe o nome');
    expect(el.textContent).not.toContain('Informe o e-mail');
    expect(el.textContent).not.toContain('E-mail inválido');
    expect(el.textContent).not.toContain('Informe a senha');
    expect(createSpy).not.toHaveBeenCalled();
  });

  it('e-mail inválido bloqueia envio e exibe "E-mail inválido"', async () => {
    const fixture = setup([]);
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;

    fillAndSubmit(el, { name: 'João Operador', email: 'email-invalido', password: 'password123' });
    await fixture.whenStable();

    expect(el.textContent).toContain('E-mail inválido');
    expect(el.textContent).not.toContain('Informe o nome');
    expect(el.textContent).not.toContain('Informe a senha');
    expect(createSpy).not.toHaveBeenCalled();
  });

  it('senha com menos de 8 caracteres bloqueia envio e exibe mensagem de tamanho mínimo', async () => {
    const fixture = setup([]);
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;

    fillAndSubmit(el, { name: 'João Operador', email: 'joao@bleep.com', password: '1234567' });
    await fixture.whenStable();

    expect(el.textContent).toContain('A senha deve ter pelo menos 8 caracteres');
    expect(el.textContent).not.toContain('Informe o nome');
    expect(el.textContent).not.toContain('E-mail inválido');
    expect(createSpy).not.toHaveBeenCalled();
  });

  it('envio válido chama OperatorsService.create, adiciona o operador na lista e limpa o formulário', async () => {
    const create$ = new Subject<Operator>();
    const fixture = setup([existingOperator]);
    createSpy.mockReturnValue(create$.asObservable());
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;

    fillAndSubmit(el, {
      name: '  João Operador  ',
      email: '  joao@bleep.com  ',
      password: 'password123',
    });
    await fixture.whenStable();

    expect(createSpy).toHaveBeenCalledWith({
      name: 'João Operador',
      email: 'joao@bleep.com',
      password: 'password123',
    });
    const submitButton = el.querySelector<HTMLButtonElement>('button[type="submit"]')!;
    expect(submitButton.disabled).toBe(true);

    const created: Operator = {
      id: 'op-2',
      name: 'João Operador',
      email: 'joao@bleep.com',
      role: 'OPERATOR',
      createdById: 'mgr-1',
      createdAt: '2026-11-21T11:00:00.000Z',
    };
    create$.next(created);
    create$.complete();
    await fixture.whenStable();

    expect(submitButton.disabled).toBe(false);
    expect(el.textContent).toContain('João Operador');
    expect(el.textContent).toContain('joao@bleep.com');
    expect(el.textContent).toContain('Maria Caixa');

    const items = Array.from(el.querySelectorAll('li'));
    expect(items[0]?.textContent).toContain('João Operador');
    expect(items[1]?.textContent).toContain('Maria Caixa');

    expect(el.querySelector<HTMLInputElement>('input[name="name"]')!.value).toBe('');
    expect(el.querySelector<HTMLInputElement>('input[name="email"]')!.value).toBe('');
    expect(el.querySelector<HTMLInputElement>('input[name="password"]')!.value).toBe('');
    expect(el.textContent).not.toContain('Informe o nome');
    expect(el.textContent).not.toContain('Informe o e-mail');
    expect(el.textContent).not.toContain('Informe a senha');
  });

  it('409 no cadastro exibe mensagem de e-mail duplicado, mantém campos preenchidos e retira botão do carregamento', async () => {
    const fixture = setup([existingOperator]);
    createSpy.mockReturnValue(
      throwError(
        () =>
          new HttpErrorResponse({
            status: 409,
            statusText: 'Conflict',
            error: { message: 'Já existe um usuário com este e-mail.' },
          }),
      ),
    );
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;

    fillAndSubmit(el, {
      name: 'Maria Duplicada',
      email: 'maria@bleep.com',
      password: 'password123',
    });
    await fixture.whenStable();

    const submitButton = el.querySelector<HTMLButtonElement>('button[type="submit"]')!;
    expect(submitButton.disabled).toBe(false);
    expect(el.textContent).toContain('Já existe um usuário com este e-mail.');
    expect(el.querySelector('[role="alert"]')?.textContent).toContain(
      'Já existe um usuário com este e-mail.',
    );
    expect(el.querySelector<HTMLInputElement>('input[name="name"]')!.value).toBe('Maria Duplicada');
    expect(el.querySelector<HTMLInputElement>('input[name="email"]')!.value).toBe(
      'maria@bleep.com',
    );
    expect(el.querySelector<HTMLInputElement>('input[name="password"]')!.value).toBe('password123');
    expect(el.querySelectorAll('li')).toHaveLength(1);
  });

  it('falha de rede no cadastro exibe mensagem de conexão, mantém campos preenchidos e retira botão do carregamento', async () => {
    const fixture = setup([]);
    createSpy.mockReturnValue(
      throwError(() => new HttpErrorResponse({ status: 0, statusText: 'Unknown Error' })),
    );
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;

    fillAndSubmit(el, {
      name: 'João Operador',
      email: 'joao@bleep.com',
      password: 'password123',
    });
    await fixture.whenStable();

    const submitButton = el.querySelector<HTMLButtonElement>('button[type="submit"]')!;
    expect(submitButton.disabled).toBe(false);
    expect(el.textContent).toContain('Não foi possível conectar. Tente novamente.');
    expect(el.querySelector('[role="alert"]')?.textContent).toContain(
      'Não foi possível conectar. Tente novamente.',
    );
    expect(el.querySelector<HTMLInputElement>('input[name="name"]')!.value).toBe('João Operador');
    expect(el.querySelector<HTMLInputElement>('input[name="email"]')!.value).toBe('joao@bleep.com');
    expect(el.querySelector<HTMLInputElement>('input[name="password"]')!.value).toBe('password123');
  });

  it('falha de rede ao carregar a lista exibe mensagem de conexão sem exibir estado vazio', async () => {
    const fixture = setup(
      throwError(() => new HttpErrorResponse({ status: 0, statusText: 'Unknown Error' })),
    );
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;

    expect(el.textContent).toContain('Não foi possível conectar. Tente novamente.');
    expect(el.querySelector('[role="alert"]')?.textContent).toContain(
      'Não foi possível conectar. Tente novamente.',
    );
    expect(el.textContent).not.toContain('Carregando operadores...');
    expect(el.textContent).not.toContain('Nenhum operador cadastrado ainda.');
  });

  it('401 no envio do cadastro dispara authInterceptor, limpa sessão, leva ao login com aviso e não adiciona operador', async () => {
    sessionStorage.clear();
    TestBed.configureTestingModule({
      imports: [OperatorsPage],
      providers: [
        provideRouter([]),
        provideHttpClient(withInterceptors([authInterceptor])),
        provideHttpClientTesting(),
      ],
    });

    const controller = TestBed.inject(HttpTestingController);
    const auth = TestBed.inject(AuthService);
    const idle = TestBed.inject(IdleSessionService);
    const apiUrl = TestBed.inject(API_URL);
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);

    auth.startSession('expired-token', { name: 'Gerente', role: 'MANAGER' });

    const fixture = TestBed.createComponent(OperatorsPage);
    fixture.detectChanges();

    const listReq = controller.expectOne(`${apiUrl}/users`);
    expect(listReq.request.method).toBe('GET');
    listReq.flush({ data: [existingOperator] });
    await fixture.whenStable();

    const el = fixture.nativeElement as HTMLElement;
    fillAndSubmit(el, {
      name: 'Novo Operador',
      email: 'novo@bleep.com',
      password: 'password123',
    });

    const createReq = controller.expectOne(`${apiUrl}/users`);
    expect(createReq.request.method).toBe('POST');
    createReq.flush(
      { statusCode: 401, message: 'Unauthorized' },
      { status: 401, statusText: 'Unauthorized' },
    );
    await fixture.whenStable();

    expect(auth.isAuthenticated()).toBe(false);
    expect(idle.expired()).toBe(true);
    expect(navigate).toHaveBeenCalledWith('/login');
    expect(el.querySelectorAll('li')).toHaveLength(1);
    expect(el.textContent).not.toContain('Novo Operador');
    expect(el.textContent).not.toContain('Não foi possível conectar. Tente novamente.');
    expect(el.querySelector<HTMLButtonElement>('button[type="submit"]')!.disabled).toBe(false);

    controller.verify();
    sessionStorage.clear();
  });

  it('exibe botões Editar e Remover ao lado do badge Operador de caixa e abre modal de edição pré-preenchido', async () => {
    const fixture = setup([existingOperator]);
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;

    const editBtn = el.querySelector<HTMLButtonElement>('[data-testid="edit-operator-btn"]');
    const deleteBtn = el.querySelector<HTMLButtonElement>('[data-testid="delete-operator-btn"]');
    expect(editBtn).not.toBeNull();
    expect(deleteBtn).not.toBeNull();
    expect(el.textContent).toContain('Operador de caixa');

    editBtn!.click();
    await fixture.whenStable();

    const modal = el.querySelector('[data-testid="edit-operator-modal"]');
    expect(modal).not.toBeNull();
    expect(
      el.querySelector<HTMLInputElement>('[data-testid="input-edit-operator-name"]')?.value,
    ).toBe('Maria Caixa');
    expect(
      el.querySelector<HTMLInputElement>('[data-testid="input-edit-operator-email"]')?.value,
    ).toBe('maria@bleep.com');
    expect(
      el.querySelector<HTMLInputElement>('[data-testid="input-edit-operator-password"]')?.value,
    ).toBe('');
    expect(modal?.textContent).toContain('Nova senha (opcional, mín. 8 caracteres)');

    el.querySelector<HTMLButtonElement>('[data-testid="cancel-edit-operator-modal"]')!.click();
    await fixture.whenStable();
    expect(el.querySelector('[data-testid="edit-operator-modal"]')).toBeNull();
    expect(updateSpy).not.toHaveBeenCalled();

    editBtn!.click();
    await fixture.whenStable();
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    await fixture.whenStable();
    expect(el.querySelector('[data-testid="edit-operator-modal"]')).toBeNull();
    expect(updateSpy).not.toHaveBeenCalled();
  });

  it('valida campos na edição (nome, email e senha opcional < 8 chars) sem chamar update', async () => {
    const fixture = setup([existingOperator]);
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;

    el.querySelector<HTMLButtonElement>('[data-testid="edit-operator-btn"]')!.click();
    await fixture.whenStable();

    const nameInput = el.querySelector<HTMLInputElement>(
      '[data-testid="input-edit-operator-name"]',
    )!;
    const emailInput = el.querySelector<HTMLInputElement>(
      '[data-testid="input-edit-operator-email"]',
    )!;
    const passwordInput = el.querySelector<HTMLInputElement>(
      '[data-testid="input-edit-operator-password"]',
    )!;
    const form = el.querySelector<HTMLFormElement>('[data-testid="edit-operator-form"]')!;

    nameInput.value = '   ';
    nameInput.dispatchEvent(new Event('input'));
    emailInput.value = 'invalido';
    emailInput.dispatchEvent(new Event('input'));
    passwordInput.value = '1234567';
    passwordInput.dispatchEvent(new Event('input'));
    await fixture.whenStable();

    form.dispatchEvent(new Event('submit'));
    await fixture.whenStable();

    expect(updateSpy).not.toHaveBeenCalled();
    expect(el.textContent).toContain('Informe o nome');
    expect(el.textContent).toContain('E-mail inválido');
    expect(el.textContent).toContain('A senha deve ter pelo menos 8 caracteres');
  });

  it('salva edição sem senha quando campo opcional está vazio, bloqueia duplo clique/Esc e atualiza lista', async () => {
    const update$ = new Subject<Operator>();
    const fixture = setup([existingOperator]);
    updateSpy.mockReturnValue(update$.asObservable());
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;

    el.querySelector<HTMLButtonElement>('[data-testid="edit-operator-btn"]')!.click();
    await fixture.whenStable();

    const nameInput = el.querySelector<HTMLInputElement>(
      '[data-testid="input-edit-operator-name"]',
    )!;
    const emailInput = el.querySelector<HTMLInputElement>(
      '[data-testid="input-edit-operator-email"]',
    )!;
    const submitBtn = el.querySelector<HTMLButtonElement>('[data-testid="submit-edit-operator"]')!;
    const form = el.querySelector<HTMLFormElement>('[data-testid="edit-operator-form"]')!;

    nameInput.value = '  Maria Atualizada  ';
    nameInput.dispatchEvent(new Event('input'));
    emailInput.value = '  maria.nova@bleep.com  ';
    emailInput.dispatchEvent(new Event('input'));
    await fixture.whenStable();

    form.dispatchEvent(new Event('submit'));
    await fixture.whenStable();

    expect(updateSpy).toHaveBeenCalledTimes(1);
    expect(updateSpy).toHaveBeenCalledWith('op-1', {
      name: 'Maria Atualizada',
      email: 'maria.nova@bleep.com',
    });
    expect(submitBtn.disabled).toBe(true);

    form.dispatchEvent(new Event('submit'));
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    await fixture.whenStable();
    expect(updateSpy).toHaveBeenCalledTimes(1);
    expect(el.querySelector('[data-testid="edit-operator-modal"]')).not.toBeNull();

    update$.next({
      ...existingOperator,
      name: 'Maria Atualizada',
      email: 'maria.nova@bleep.com',
    });
    update$.complete();
    await fixture.whenStable();

    expect(el.querySelector('[data-testid="edit-operator-modal"]')).toBeNull();
    expect(el.textContent).toContain('Maria Atualizada');
    expect(el.textContent).toContain('maria.nova@bleep.com');
  });

  it('409 e erro de rede na edição exibem mensagem clara e mantêm modal aberto', async () => {
    const fixture = setup([existingOperator]);
    updateSpy
      .mockReturnValueOnce(
        throwError(
          () =>
            new HttpErrorResponse({
              status: 409,
              statusText: 'Conflict',
              error: { message: 'Já existe um usuário com este e-mail.' },
            }),
        ),
      )
      .mockReturnValueOnce(
        throwError(() => new HttpErrorResponse({ status: 0, statusText: 'Unknown Error' })),
      );
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;

    el.querySelector<HTMLButtonElement>('[data-testid="edit-operator-btn"]')!.click();
    await fixture.whenStable();

    const form = el.querySelector<HTMLFormElement>('[data-testid="edit-operator-form"]')!;
    form.dispatchEvent(new Event('submit'));
    await fixture.whenStable();

    expect(el.querySelector('[data-testid="edit-operator-modal"]')).not.toBeNull();
    expect(el.querySelector('[data-testid="edit-operator-error"]')?.textContent).toContain(
      'Já existe um usuário com este e-mail.',
    );

    form.dispatchEvent(new Event('submit'));
    await fixture.whenStable();

    expect(el.querySelector('[data-testid="edit-operator-modal"]')).not.toBeNull();
    expect(el.querySelector('[data-testid="edit-operator-error"]')?.textContent).toContain(
      'Não foi possível conectar. Tente novamente.',
    );
  });

  it('abre confirmação de remoção e fecha por Voltar ou Escape sem chamar OperatorsService.remove', async () => {
    const fixture = setup([existingOperator]);
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;

    el.querySelector<HTMLButtonElement>('[data-testid="delete-operator-btn"]')!.click();
    await fixture.whenStable();

    const modal = el.querySelector('[data-testid="delete-operator-modal"]');
    expect(modal).not.toBeNull();
    expect(modal?.textContent).toContain('Maria Caixa');

    el.querySelector<HTMLButtonElement>('[data-testid="cancel-delete-operator-btn"]')!.click();
    await fixture.whenStable();
    expect(el.querySelector('[data-testid="delete-operator-modal"]')).toBeNull();
    expect(removeSpy).not.toHaveBeenCalled();

    el.querySelector<HTMLButtonElement>('[data-testid="delete-operator-btn"]')!.click();
    await fixture.whenStable();
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    await fixture.whenStable();
    expect(el.querySelector('[data-testid="delete-operator-modal"]')).toBeNull();
    expect(removeSpy).not.toHaveBeenCalled();
  });

  it('confirma remoção de operador, bloqueia duplo clique/Esc durante envio e remove da lista', async () => {
    const remove$ = new Subject<{ id: string }>();
    const fixture = setup([existingOperator]);
    removeSpy.mockReturnValue(remove$.asObservable());
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;

    el.querySelector<HTMLButtonElement>('[data-testid="delete-operator-btn"]')!.click();
    await fixture.whenStable();

    const confirmBtn = el.querySelector<HTMLButtonElement>(
      '[data-testid="confirm-delete-operator-btn"]',
    )!;
    confirmBtn.click();
    await fixture.whenStable();

    expect(removeSpy).toHaveBeenCalledTimes(1);
    expect(removeSpy).toHaveBeenCalledWith('op-1');
    expect(confirmBtn.disabled).toBe(true);

    confirmBtn.click();
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    await fixture.whenStable();
    expect(removeSpy).toHaveBeenCalledTimes(1);

    remove$.next({ id: 'op-1' });
    remove$.complete();
    await fixture.whenStable();

    expect(el.querySelector('[data-testid="delete-operator-modal"]')).toBeNull();
    expect(el.textContent).toContain('Nenhum operador cadastrado ainda.');
  });

  it('422 e erro de rede na remoção exibem mensagem clara no modal', async () => {
    const fixture = setup([existingOperator]);
    removeSpy
      .mockReturnValueOnce(
        throwError(
          () =>
            new HttpErrorResponse({
              status: 422,
              statusText: 'Unprocessable Entity',
              error: { message: 'Operador possui vendas registradas e não pode ser removido.' },
            }),
        ),
      )
      .mockReturnValueOnce(
        throwError(() => new HttpErrorResponse({ status: 0, statusText: 'Unknown Error' })),
      );
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;

    el.querySelector<HTMLButtonElement>('[data-testid="delete-operator-btn"]')!.click();
    await fixture.whenStable();

    const confirmBtn = el.querySelector<HTMLButtonElement>(
      '[data-testid="confirm-delete-operator-btn"]',
    )!;
    confirmBtn.click();
    await fixture.whenStable();

    expect(el.querySelector('[data-testid="delete-operator-modal"]')).not.toBeNull();
    expect(el.querySelector('[data-testid="delete-operator-error"]')?.textContent).toContain(
      'Operador possui vendas registradas e não pode ser removido.',
    );

    confirmBtn.click();
    await fixture.whenStable();

    expect(el.querySelector('[data-testid="delete-operator-error"]')?.textContent).toContain(
      'Não foi possível conectar. Tente novamente.',
    );
  });
});
