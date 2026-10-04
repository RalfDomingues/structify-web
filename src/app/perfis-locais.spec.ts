import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { of, Subject } from 'rxjs';

import { PerfisLocaisService } from './core/api/perfis-locais.service';
import { PerfisLocaisComponent } from './perfis-locais';

describe('PerfisLocaisComponent', () => {
  const perfilAna = { id: 'ana-id', nome: 'Ana', criadoEm: '', atualizadoEm: '' };
  const perfilBia = { id: 'bia-id', nome: 'Bia', criadoEm: '', atualizadoEm: '' };
  const perfilAtualId = signal<string | null>(null);
  const service = {
    perfilAtualId,
    listar: vi.fn(),
    criar: vi.fn(),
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
});
