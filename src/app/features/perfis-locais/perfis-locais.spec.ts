import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { of, Subject, throwError } from 'rxjs';

import { PerfisLocaisService } from '../../core/api/perfis-locais.service';
import { SessaoService } from '../../core/api/sessao.service';
import { PerfisLocaisComponent } from './perfis-locais';

describe('PerfisLocaisComponent', () => {
  const perfilAna = { id: 'ana-id', nome: 'Ana', criadoEm: '', atualizadoEm: '' };
  const perfilBia = { id: 'bia-id', nome: 'Bia', criadoEm: '', atualizadoEm: '' };
  const perfilAtualId = signal<string | null>(null);
  const service = {
    perfilAtualId,
    listar: vi.fn(),
    criar: vi.fn(),
    criarProjeto: vi.fn(),
    renomear: vi.fn(),
    excluirPerfil: vi.fn(),
    excluirProjeto: vi.fn(),
    selecionar: vi.fn((id: string | null) => perfilAtualId.set(id)),
    listarProjetos: vi.fn(),
  };
  const conta = signal<{ id: string; nome: string; email: string } | null>(null);
  const logoutPendente = signal(false);
  const sessao = {
    conta,
    logoutPendente,
    sair: vi.fn().mockImplementation(() => {
      conta.set(null);
      return of(undefined);
    }),
    trocarSenha: vi.fn().mockReturnValue(of(undefined)),
  };

  beforeEach(async () => {
    perfilAtualId.set(null);
    conta.set(null);
    logoutPendente.set(false);
    sessao.sair.mockImplementation(() => {
      conta.set(null);
      logoutPendente.set(false);
      return of(undefined);
    });
    sessao.sair.mockClear();
    sessao.trocarSenha.mockClear();
    service.listar.mockReturnValue(of([perfilAna, perfilBia]));
    service.listarProjetos.mockReturnValue(of([]));
    await TestBed.configureTestingModule({
      imports: [PerfisLocaisComponent],
      providers: [
        { provide: PerfisLocaisService, useValue: service },
        { provide: SessaoService, useValue: sessao },
      ],
    }).compileComponents();
  });

  afterEach(() => vi.clearAllMocks());

  it('restaura o primeiro perfil e permite trocar para outro', () => {
    const fixture = TestBed.createComponent(PerfisLocaisComponent);
    fixture.detectChanges();
    expect(perfilAtualId()).toBe('ana-id');
    fixture.componentInstance.aberto.set(true);
    fixture.detectChanges();
    const seletor = fixture.nativeElement.querySelector('#seletor-perfil') as HTMLSelectElement;
    seletor.value = 'bia-id';
    seletor.dispatchEvent(new Event('change'));
    fixture.detectChanges();
    expect(service.selecionar).toHaveBeenCalledWith('bia-id');
    expect(fixture.nativeElement.querySelector('.botao-usuario')?.getAttribute('aria-label')).toBe(
      'Menu do usuário Bia',
    );
  });

  it('apresenta erro de carregamento sem selecionar um perfil inexistente', () => {
    service.listar.mockReturnValue(throwError(() => new Error('API indisponível')));
    const fixture = TestBed.createComponent(PerfisLocaisComponent);
    fixture.detectChanges();
    fixture.componentInstance.aberto.set(true);
    fixture.detectChanges();

    expect(fixture.componentInstance.perfis()).toEqual([]);
    expect(perfilAtualId()).toBeNull();
    expect(service.selecionar).not.toHaveBeenCalled();
    expect(
      (fixture.nativeElement as HTMLElement).querySelector('[role="status"]')?.textContent,
    ).toContain('Perfis locais indisponíveis. Ative LOCAL_PROFILES_ENABLED na API local.');
  });

  it('usa validacao da interface nos formularios de perfil e projeto', () => {
    const fixture = TestBed.createComponent(PerfisLocaisComponent);
    fixture.detectChanges();
    fixture.componentInstance.aberto.set(true);
    fixture.componentInstance.modalSalvarAberto.set(true);
    fixture.detectChanges();
    const formularios = Array.from((fixture.nativeElement as HTMLElement).querySelectorAll('form'));
    expect(formularios).toHaveLength(3);
    expect(formularios.every((formulario) => formulario.noValidate)).toBe(true);
    expect(
      (fixture.nativeElement as HTMLElement).querySelector<HTMLInputElement>('#novo-perfil')
        ?.maxLength,
    ).toBe(80);
    expect(
      (fixture.nativeElement as HTMLElement).querySelector<HTMLInputElement>('#renomear-perfil')
        ?.maxLength,
    ).toBe(80);
    expect(
      (fixture.nativeElement as HTMLElement).querySelector<HTMLInputElement>('#nome-do-projeto')
        ?.maxLength,
    ).toBe(100);
  });

  it('mostra os dados da conta, troca de senha e saída dentro do menu do ícone de perfil', () => {
    conta.set({ id: 'conta-1', nome: 'Ana Teste', email: 'ana@example.com' });
    const fixture = TestBed.createComponent(PerfisLocaisComponent);
    fixture.componentInstance.aberto.set(true);
    fixture.detectChanges();

    const elemento = fixture.nativeElement as HTMLElement;
    expect(elemento.querySelector('.dados-conta')?.textContent).toContain('Ana Teste');
    expect(elemento.querySelector('.dados-conta')?.textContent).toContain('ana@example.com');
    expect(elemento.textContent).toContain('Trocar senha');
    expect(elemento.textContent).toContain('Sair');

    elemento.querySelector<HTMLButtonElement>('.opcoes-conta button')!.click();
    fixture.detectChanges();
    expect(elemento.querySelector('#senha-atual-conta')).not.toBeNull();
    expect(elemento.querySelector('#nova-senha-conta')).not.toBeNull();

    elemento.querySelector<HTMLButtonElement>('.opcao-sair')!.click();
    fixture.detectChanges();
    expect(sessao.sair).toHaveBeenCalledOnce();
    fixture.destroy();
  });

  it('mantém a opção de repetir logout quando a resposta do servidor falha', () => {
    conta.set({ id: 'conta-1', nome: 'Ana Teste', email: 'ana@example.com' });
    sessao.sair.mockImplementationOnce(() => {
      conta.set(null);
      logoutPendente.set(true);
      return throwError(() => new Error('Falha de rede simulada'));
    });
    const fixture = TestBed.createComponent(PerfisLocaisComponent);
    fixture.componentInstance.aberto.set(true);
    fixture.detectChanges();

    (fixture.nativeElement as HTMLElement).querySelector<HTMLButtonElement>('.opcao-sair')!.click();
    fixture.detectChanges();
    const elemento = fixture.nativeElement as HTMLElement;
    expect(elemento.textContent).toContain('Não foi possível confirmar o encerramento da sessão');
    expect(
      Array.from(elemento.querySelectorAll<HTMLButtonElement>('button')).some((botao) =>
        botao.textContent?.includes('Tentar encerrar sessão'),
      ),
    ).toBe(true);

    Array.from(elemento.querySelectorAll<HTMLButtonElement>('button'))
      .find((botao) => botao.textContent?.includes('Tentar encerrar sessão'))!
      .click();
    fixture.detectChanges();
    expect(sessao.sair).toHaveBeenCalledTimes(2);
    fixture.destroy();
  });

  it('cria perfil e o seleciona', () => {
    service.criar.mockReturnValue(of(perfilBia));
    service.listar.mockReturnValue(of([perfilAna]));
    const fixture = TestBed.createComponent(PerfisLocaisComponent);
    fixture.detectChanges();
    fixture.componentInstance.nomeNovo = ' Bia ';
    fixture.componentInstance.criar();
    fixture.detectChanges();
    expect(service.criar).toHaveBeenCalledWith('Bia');
    expect(perfilAtualId()).toBe('bia-id');
    expect(fixture.componentInstance.perfis().length).toBe(2);
  });

  it('mantém a lista e libera o formulário quando a criação do perfil falha', () => {
    service.criar.mockReturnValue(throwError(() => new Error('nome duplicado')));
    const fixture = TestBed.createComponent(PerfisLocaisComponent);
    fixture.detectChanges();
    fixture.componentInstance.aberto.set(true);
    fixture.componentInstance.nomeNovo = 'Caio';
    fixture.detectChanges();

    fixture.componentInstance.criar();
    fixture.detectChanges();

    expect(fixture.componentInstance.perfis().map((perfil) => perfil.id)).toEqual([
      'ana-id',
      'bia-id',
    ]);
    expect(perfilAtualId()).toBe('ana-id');
    expect(fixture.componentInstance.salvando()).toBe(false);
    expect(
      (fixture.nativeElement as HTMLElement).querySelector('[role="status"]')?.textContent,
    ).toContain('Não foi possível criar o perfil. Confira se o nome já existe.');
  });

  it('mantém nome e perfis anteriores quando a renomeação falha', () => {
    service.renomear.mockReturnValue(throwError(() => new Error('nome duplicado')));
    const fixture = TestBed.createComponent(PerfisLocaisComponent);
    fixture.detectChanges();
    fixture.componentInstance.aberto.set(true);
    fixture.componentInstance.nomeEditado = 'Novo nome';
    fixture.detectChanges();

    fixture.componentInstance.renomear();
    fixture.detectChanges();

    expect(fixture.componentInstance.perfis().map((perfil) => perfil.nome)).toEqual(['Ana', 'Bia']);
    expect(fixture.componentInstance.nomeEditado).toBe('Novo nome');
    expect(fixture.componentInstance.salvando()).toBe(false);
    expect(
      (fixture.nativeElement as HTMLElement).querySelector('[role="status"]')?.textContent,
    ).toContain('Não foi possível renomear o perfil. Confira se o nome já existe.');
  });

  it('mantém perfil selecionado e confirmação aberta quando a exclusão falha', () => {
    service.excluirPerfil.mockReturnValue(throwError(() => new Error('indisponível')));
    const fixture = TestBed.createComponent(PerfisLocaisComponent);
    fixture.detectChanges();
    fixture.componentInstance.aberto.set(true);
    fixture.detectChanges();

    fixture.componentInstance.pedirExclusaoPerfil();
    fixture.componentInstance.confirmarExclusao();
    fixture.detectChanges();

    expect(fixture.componentInstance.perfis().map((perfil) => perfil.id)).toEqual([
      'ana-id',
      'bia-id',
    ]);
    expect(perfilAtualId()).toBe('ana-id');
    expect(fixture.componentInstance.confirmacaoExclusao()).toEqual({
      tipo: 'perfil',
      id: 'ana-id',
      nome: 'Ana',
    });
    expect(fixture.componentInstance.salvando()).toBe(false);
    expect(
      (fixture.nativeElement as HTMLElement).querySelector('[role="alert"]')?.textContent,
    ).toContain('Não foi possível excluir. Tente novamente.');
  });

  it('apresenta erro ao carregar projetos sem criar uma seleção inválida', () => {
    service.listarProjetos.mockReturnValue(throwError(() => new Error('API indisponível')));
    const fixture = TestBed.createComponent(PerfisLocaisComponent);
    fixture.detectChanges();
    fixture.componentInstance.aberto.set(true);
    fixture.detectChanges();

    expect(fixture.componentInstance.projetos()).toEqual([]);
    expect(fixture.componentInstance.projetoAtualId()).toBeNull();
    expect(
      (fixture.nativeElement as HTMLElement).querySelector('[role="status"]')?.textContent,
    ).toContain('Não foi possível carregar os projetos deste perfil.');
  });

  it('apresenta como status o erro de arquivo enviado pelo fluxo de importação', () => {
    const projeto = {
      id: 'projeto-id',
      usuarioId: 'ana-id',
      nome: 'Casa',
      arquivado: false,
      criadoEm: '',
      atualizadoEm: '',
    };
    const fixture = TestBed.createComponent(PerfisLocaisComponent);
    fixture.detectChanges();
    fixture.componentInstance.projetos.set([projeto]);
    fixture.componentInstance.projetoAtualId.set(projeto.id);
    fixture.componentInstance.menuProjetosAberto.set(true);
    fixture.componentRef.setInput(
      'mensagemHistorico',
      'O arquivo JSON é inválido ou incompatível.',
    );
    fixture.detectChanges();

    const status = (fixture.nativeElement as HTMLElement).querySelector(
      '.submenu-versoes [role="status"]',
    );
    expect(status?.textContent).toContain('O arquivo JSON é inválido ou incompatível.');
  });

  it('preserva o modal e os projetos anteriores quando a criação do projeto falha', () => {
    service.criarProjeto.mockReturnValue(throwError(() => new Error('nome duplicado')));
    const fixture = TestBed.createComponent(PerfisLocaisComponent);
    fixture.detectChanges();
    fixture.componentInstance.modalSalvarAberto.set(true);
    fixture.componentInstance.nomeProjeto = 'Novo projeto';
    fixture.detectChanges();
    const salvamentos: Array<{ projeto: { id: string }; recemCriado: boolean }> = [];
    fixture.componentInstance.salvarSolicitado.subscribe((solicitacao) =>
      salvamentos.push(solicitacao),
    );

    fixture.componentInstance.confirmarNovoProjeto();
    fixture.detectChanges();

    expect(fixture.componentInstance.projetos()).toEqual([]);
    expect(fixture.componentInstance.projetoAtualId()).toBeNull();
    expect(fixture.componentInstance.modalSalvarAberto()).toBe(true);
    expect(fixture.componentInstance.salvando()).toBe(false);
    expect(salvamentos).toEqual([]);
    expect(
      (fixture.nativeElement as HTMLElement).querySelector('[role="alert"]')?.textContent,
    ).toContain('Não foi possível criar o projeto. Confira se o nome já existe.');
  });

  it('mantém projeto selecionado e confirmação aberta quando a exclusão falha', () => {
    const projeto = {
      id: 'projeto-id',
      usuarioId: 'ana-id',
      nome: 'Parede',
      arquivado: false,
      criadoEm: '',
      atualizadoEm: '',
    };
    service.listarProjetos.mockReturnValue(of([projeto]));
    service.excluirProjeto.mockReturnValue(throwError(() => new Error('indisponível')));
    const fixture = TestBed.createComponent(PerfisLocaisComponent);
    fixture.detectChanges();
    const selecoes: Array<string | null> = [];
    fixture.componentInstance.projetoSelecionado.subscribe((selecionado) =>
      selecoes.push(selecionado?.id ?? null),
    );

    fixture.componentInstance.pedirExclusaoProjeto();
    fixture.componentInstance.confirmarExclusao();
    fixture.detectChanges();

    expect(fixture.componentInstance.projetos().map((item) => item.id)).toEqual(['projeto-id']);
    expect(fixture.componentInstance.projetoAtualId()).toBe('projeto-id');
    expect(fixture.componentInstance.confirmacaoExclusao()).toEqual({
      tipo: 'projeto',
      id: 'projeto-id',
      nome: 'Parede',
    });
    expect(fixture.componentInstance.salvando()).toBe(false);
    expect(selecoes).toEqual([]);
    expect(
      (fixture.nativeElement as HTMLElement).querySelector('[role="alert"]')?.textContent,
    ).toContain('Não foi possível excluir. Tente novamente.');
  });

  it.each(['\u00A0', '\u2003', '\uFEFF'])(
    'trata whitespace Unicode %s como nome vazio em perfil e projeto',
    (whitespace) => {
      const fixture = TestBed.createComponent(PerfisLocaisComponent);
      fixture.detectChanges();
      fixture.componentInstance.nomeNovo = whitespace;
      fixture.componentInstance.criar();
      fixture.componentInstance.nomeProjeto = whitespace;
      fixture.componentInstance.confirmarNovoProjeto();

      expect(service.criar).not.toHaveBeenCalled();
      expect(service.criarProjeto).not.toHaveBeenCalled();
    },
  );

  it('oferece salvar copia ou usar versao salva quando ha conflito', () => {
    const projeto = {
      id: 'projeto-id',
      usuarioId: 'ana-id',
      nome: 'Parede',
      arquivado: false,
      criadoEm: '',
      atualizadoEm: '',
    };
    service.listarProjetos.mockReturnValue(of([projeto]));
    const fixture = TestBed.createComponent(PerfisLocaisComponent);
    fixture.componentRef.setInput('estadoSalvar', 'conflito');
    fixture.detectChanges();
    const componente = fixture.componentInstance;
    const descartados: string[] = [];
    componente.descartarRascunhoSolicitado.subscribe((selecionado) =>
      descartados.push(selecionado.id),
    );
    const botoes = Array.from(
      (fixture.nativeElement as HTMLElement).querySelectorAll<HTMLButtonElement>(
        '.conflito-salvar button',
      ),
    );
    expect(botoes.map((botao) => botao.textContent?.trim())).toEqual([
      'Salvar cópia',
      'Usar versão salva',
    ]);

    botoes[0].click();
    expect(componente.modalSalvarAberto()).toBe(true);
    botoes[1].click();
    expect(descartados).toEqual(['projeto-id']);
  });

  it('apresenta a versão-pai correta em uma ramificação e indica a versão atual', () => {
    const fixture = TestBed.createComponent(PerfisLocaisComponent);
    fixture.detectChanges();
    fixture.componentInstance.perfis.set([perfilAna]);
    perfilAtualId.set('ana-id');
    fixture.componentInstance.projetos.set([
      {
        id: 'projeto-id',
        usuarioId: 'ana-id',
        nome: 'Parede',
        arquivado: false,
        criadoEm: '',
        atualizadoEm: '',
      },
    ]);
    fixture.componentInstance.projetoAtualId.set('projeto-id');
    fixture.componentRef.setInput('versaoAtualId', 'versao-3');
    fixture.componentRef.setInput('arvoreVersoes', [
      {
        nivel: 0,
        versao: {
          id: 'versao-3',
          cenarioId: 'projeto-id',
          numeroVersao: 3,
          versaoPaiId: 'versao-1',
          autorId: 'ana-id',
          formatoVersao: 2,
          snapshot: { schemaVersion: 1, valores: {}, aberturas: [] },
          criadoEm: '',
        },
      },
      {
        nivel: 1,
        versao: {
          id: 'versao-2',
          cenarioId: 'projeto-id',
          numeroVersao: 2,
          versaoPaiId: 'versao-1',
          autorId: 'ana-id',
          formatoVersao: 2,
          snapshot: { schemaVersion: 1, valores: {}, aberturas: [] },
          criadoEm: '',
        },
      },
      {
        nivel: 0,
        versao: {
          id: 'versao-1',
          cenarioId: 'projeto-id',
          numeroVersao: 1,
          versaoPaiId: null,
          autorId: 'ana-id',
          formatoVersao: 1,
          snapshot: { schemaVersion: 1, valores: {}, aberturas: [] },
          criadoEm: '',
        },
      },
    ]);
    fixture.componentInstance.menuProjetosAberto.set(true);
    fixture.detectChanges();

    const linhas = Array.from(
      (fixture.nativeElement as HTMLElement).querySelectorAll<HTMLButtonElement>('.item-versao'),
    );
    expect(linhas.map((linha) => linha.textContent?.replace(/\s+/g, ' ').trim())).toEqual([
      expect.stringContaining('V3'),
      expect.stringContaining('V2'),
      expect.stringContaining('V1'),
    ]);
    expect(linhas[0].textContent).toContain('derivada de V1');
    expect(linhas[0].textContent).toContain('versão atual');
    expect(linhas[1].textContent).toContain('derivada de V1');
    expect(linhas[2].textContent).not.toContain('derivada de V?');
  });

  it('ignora projetos recebidos depois de trocar para outro perfil', () => {
    const respostaAna = new Subject<any[]>();
    const respostaBia = new Subject<any[]>();
    service.listarProjetos.mockImplementation((id: string) =>
      id === 'ana-id' ? respostaAna.asObservable() : respostaBia.asObservable(),
    );
    const fixture = TestBed.createComponent(PerfisLocaisComponent);
    fixture.detectChanges();
    const componente = fixture.componentInstance;
    componente.selecionar('bia-id');
    respostaBia.next([
      {
        id: 'projeto-bia',
        usuarioId: 'bia-id',
        nome: 'Bia',
        arquivado: false,
        criadoEm: '',
        atualizadoEm: '',
      },
    ]);
    respostaAna.next([
      {
        id: 'projeto-ana',
        usuarioId: 'ana-id',
        nome: 'Ana',
        arquivado: false,
        criadoEm: '',
        atualizadoEm: '',
      },
    ]);

    expect(componente.projetos().map((projeto) => projeto.id)).toEqual(['projeto-bia']);
    expect(componente.projetoAtualId()).toBe('projeto-bia');
  });

  it('mantem o projeto atual quando a troca descartaria alteracoes nao salvas', () => {
    const projetos = [
      {
        id: 'projeto-1',
        usuarioId: 'ana-id',
        nome: 'Primeiro',
        arquivado: false,
        criadoEm: '',
        atualizadoEm: '',
      },
      {
        id: 'projeto-2',
        usuarioId: 'ana-id',
        nome: 'Segundo',
        arquivado: false,
        criadoEm: '',
        atualizadoEm: '',
      },
    ];
    service.listarProjetos.mockReturnValue(of(projetos));
    const fixture = TestBed.createComponent(PerfisLocaisComponent);
    fixture.detectChanges();
    fixture.componentRef.setInput('alteracoesNaoSalvas', true);
    fixture.detectChanges();
    fixture.componentInstance.selecionarProjeto('projeto-1');
    fixture.detectChanges();
    const selecoes: Array<string | null> = [];
    fixture.componentInstance.projetoSelecionado.subscribe((projeto) =>
      selecoes.push(projeto?.id ?? null),
    );
    (fixture.nativeElement as HTMLElement)
      .querySelector<HTMLButtonElement>('.botao-projeto-atual')
      ?.click();
    fixture.detectChanges();
    const projetosMenu = Array.from(
      (fixture.nativeElement as HTMLElement).querySelectorAll<HTMLButtonElement>(
        '.item-menu-projeto',
      ),
    );
    projetosMenu.find((botao) => botao.textContent?.includes('Segundo'))?.click();
    fixture.detectChanges();

    expect(fixture.componentInstance.trocaPendente()?.id).toBe('projeto-2');
    expect(
      (fixture.nativeElement as HTMLElement).querySelector('[role="dialog"]')?.textContent,
    ).toContain('Descartar alterações?');
    expect(fixture.componentInstance.projetoAtualId()).toBe('projeto-1');
    expect(selecoes).toEqual([]);

    fixture.componentInstance.cancelarTroca();
    fixture.detectChanges();
    expect(fixture.componentInstance.projetoAtualId()).toBe('projeto-1');
    expect(selecoes).toEqual([]);

    Array.from(
      (fixture.nativeElement as HTMLElement).querySelectorAll<HTMLButtonElement>(
        '.item-menu-projeto',
      ),
    )
      .find((botao) => botao.textContent?.includes('Segundo'))
      ?.click();
    fixture.detectChanges();
    fixture.componentInstance.confirmarTroca();
    fixture.detectChanges();
    expect(fixture.componentInstance.projetoAtualId()).toBe('projeto-2');
    expect(selecoes).toEqual(['projeto-2']);
  });

  it('mantem o perfil atual quando a troca é cancelada', () => {
    const fixture = TestBed.createComponent(PerfisLocaisComponent);
    fixture.detectChanges();
    fixture.componentRef.setInput('alteracoesNaoSalvas', true);
    fixture.componentInstance.aberto.set(true);
    fixture.detectChanges();
    const seletor = fixture.nativeElement.querySelector('#seletor-perfil') as HTMLSelectElement;
    seletor.value = 'bia-id';
    seletor.dispatchEvent(new Event('change', { bubbles: true }));
    fixture.detectChanges();

    expect(perfilAtualId()).toBe('ana-id');
    expect(fixture.componentInstance.perfilSelecionadoNoControle()).toBe('ana-id');
    expect(seletor.value).toBe('ana-id');
    expect(fixture.componentInstance.trocaPendente()?.tipo).toBe('perfil');
    fixture.componentInstance.cancelarTroca();
    fixture.detectChanges();
    expect(perfilAtualId()).toBe('ana-id');
    expect(service.selecionar).not.toHaveBeenCalledWith('bia-id');
  });
});
