import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { of, Subject } from 'rxjs';

import { PerfisLocaisService } from '../../core/api/perfis-locais.service';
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
    selecionar: vi.fn((id: string | null) => perfilAtualId.set(id)),
    listarProjetos: vi.fn(),
  };

  beforeEach(async () => {
    perfilAtualId.set(null);
    service.listar.mockReturnValue(of([perfilAna, perfilBia]));
    service.listarProjetos.mockReturnValue(of([]));
    await TestBed.configureTestingModule({
      imports: [PerfisLocaisComponent],
      providers: [{ provide: PerfisLocaisService, useValue: service }],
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
    expect(fixture.nativeElement.querySelector('.botao-usuario')?.getAttribute('aria-label'))
      .toBe('Dados do perfil Bia');
  });

  it('usa validacao da interface nos formularios de perfil e projeto', () => {
    const fixture = TestBed.createComponent(PerfisLocaisComponent);
    fixture.detectChanges();
    fixture.componentInstance.aberto.set(true);
    fixture.componentInstance.modalSalvarAberto.set(true);
    fixture.detectChanges();
    const formularios = Array.from((fixture.nativeElement as HTMLElement).querySelectorAll('form'));
    expect(formularios).toHaveLength(3);
    expect(formularios.every(formulario => formulario.noValidate)).toBe(true);
    expect((fixture.nativeElement as HTMLElement).querySelector<HTMLInputElement>('#novo-perfil')?.maxLength).toBe(80);
    expect((fixture.nativeElement as HTMLElement).querySelector<HTMLInputElement>('#renomear-perfil')?.maxLength).toBe(80);
    expect((fixture.nativeElement as HTMLElement).querySelector<HTMLInputElement>('#nome-do-projeto')?.maxLength).toBe(100);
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

  it.each(['\u00A0', '\u2003', '\uFEFF'])(
    'trata whitespace Unicode %s como nome vazio em perfil e projeto', whitespace => {
      const fixture = TestBed.createComponent(PerfisLocaisComponent);
      fixture.detectChanges();
      fixture.componentInstance.nomeNovo = whitespace;
      fixture.componentInstance.criar();
      fixture.componentInstance.nomeProjeto = whitespace;
      fixture.componentInstance.confirmarNovoProjeto();

      expect(service.criar).not.toHaveBeenCalled();
      expect(service.criarProjeto).not.toHaveBeenCalled();
    });

  it('oferece salvar copia ou usar versao salva quando ha conflito', () => {
    const projeto = { id: 'projeto-id', usuarioId: 'ana-id', nome: 'Parede', arquivado: false, criadoEm: '', atualizadoEm: '' };
    service.listarProjetos.mockReturnValue(of([projeto]));
    const fixture = TestBed.createComponent(PerfisLocaisComponent);
    fixture.componentRef.setInput('estadoSalvar', 'conflito');
    fixture.detectChanges();
    const componente = fixture.componentInstance;
    const descartados: string[] = [];
    componente.descartarRascunhoSolicitado.subscribe(selecionado => descartados.push(selecionado.id));
    const botoes = Array.from((fixture.nativeElement as HTMLElement).querySelectorAll<HTMLButtonElement>('.conflito-salvar button'));
    expect(botoes.map(botao => botao.textContent?.trim())).toEqual(['Salvar cópia', 'Usar versão salva']);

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
      { id: 'projeto-id', usuarioId: 'ana-id', nome: 'Parede', arquivado: false, criadoEm: '', atualizadoEm: '' },
    ]);
    fixture.componentInstance.projetoAtualId.set('projeto-id');
    fixture.componentRef.setInput('versaoAtualId', 'versao-3');
    fixture.componentRef.setInput('arvoreVersoes', [
      { nivel: 0, versao: { id: 'versao-3', cenarioId: 'projeto-id', numeroVersao: 3,
        versaoPaiId: 'versao-1', autorId: 'ana-id', formatoVersao: 2, snapshot: { schemaVersion: 1, valores: {}, aberturas: [] }, criadoEm: '' } },
      { nivel: 1, versao: { id: 'versao-2', cenarioId: 'projeto-id', numeroVersao: 2,
        versaoPaiId: 'versao-1', autorId: 'ana-id', formatoVersao: 2, snapshot: { schemaVersion: 1, valores: {}, aberturas: [] }, criadoEm: '' } },
      { nivel: 0, versao: { id: 'versao-1', cenarioId: 'projeto-id', numeroVersao: 1,
        versaoPaiId: null, autorId: 'ana-id', formatoVersao: 1, snapshot: { schemaVersion: 1, valores: {}, aberturas: [] }, criadoEm: '' } },
    ]);
    fixture.componentInstance.menuProjetosAberto.set(true);
    fixture.detectChanges();

    const linhas = Array.from((fixture.nativeElement as HTMLElement).querySelectorAll<HTMLButtonElement>('.item-versao'));
    expect(linhas.map(linha => linha.textContent?.replace(/\s+/g, ' ').trim())).toEqual([
      expect.stringContaining('V3'), expect.stringContaining('V2'), expect.stringContaining('V1'),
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
      id === 'ana-id' ? respostaAna.asObservable() : respostaBia.asObservable());
    const fixture = TestBed.createComponent(PerfisLocaisComponent);
    fixture.detectChanges();
    const componente = fixture.componentInstance;
    componente.selecionar('bia-id');
    respostaBia.next([{ id: 'projeto-bia', usuarioId: 'bia-id', nome: 'Bia', arquivado: false, criadoEm: '', atualizadoEm: '' }]);
    respostaAna.next([{ id: 'projeto-ana', usuarioId: 'ana-id', nome: 'Ana', arquivado: false, criadoEm: '', atualizadoEm: '' }]);

    expect(componente.projetos().map(projeto => projeto.id)).toEqual(['projeto-bia']);
    expect(componente.projetoAtualId()).toBe('projeto-bia');
  });

  it('mantem o projeto atual quando a troca descartaria alteracoes nao salvas', () => {
    const projetos = [
      { id: 'projeto-1', usuarioId: 'ana-id', nome: 'Primeiro', arquivado: false, criadoEm: '', atualizadoEm: '' },
      { id: 'projeto-2', usuarioId: 'ana-id', nome: 'Segundo', arquivado: false, criadoEm: '', atualizadoEm: '' },
    ];
    service.listarProjetos.mockReturnValue(of(projetos));
    const fixture = TestBed.createComponent(PerfisLocaisComponent);
    fixture.detectChanges();
    fixture.componentRef.setInput('alteracoesNaoSalvas', true);
    fixture.detectChanges();
    fixture.componentInstance.selecionarProjeto('projeto-1');
    fixture.detectChanges();
    const selecoes: Array<string | null> = [];
    fixture.componentInstance.projetoSelecionado.subscribe(projeto => selecoes.push(projeto?.id ?? null));
    (fixture.nativeElement as HTMLElement).querySelector<HTMLButtonElement>('.botao-projeto-atual')?.click();
    fixture.detectChanges();
    const projetosMenu = Array.from((fixture.nativeElement as HTMLElement).querySelectorAll<HTMLButtonElement>('.item-menu-projeto'));
    projetosMenu.find(botao => botao.textContent?.includes('Segundo'))?.click();
    fixture.detectChanges();

    expect(fixture.componentInstance.trocaPendente()?.id).toBe('projeto-2');
    expect((fixture.nativeElement as HTMLElement).querySelector('[role="dialog"]')?.textContent).toContain('Descartar alterações?');
    expect(fixture.componentInstance.projetoAtualId()).toBe('projeto-1');
    expect(selecoes).toEqual([]);

    fixture.componentInstance.cancelarTroca();
    fixture.detectChanges();
    expect(fixture.componentInstance.projetoAtualId()).toBe('projeto-1');
    expect(selecoes).toEqual([]);

    Array.from((fixture.nativeElement as HTMLElement).querySelectorAll<HTMLButtonElement>('.item-menu-projeto'))
      .find(botao => botao.textContent?.includes('Segundo'))?.click();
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
