import { HttpErrorResponse } from '@angular/common/http';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { NEVER, of, throwError } from 'rxjs';

import { App } from './app';
import { AnaliseGeometricaService } from './core/api/analise-geometrica.service';
import { PerfisLocaisService } from './core/api/perfis-locais.service';
import { validarSnapshotProjeto } from './features/analise/casa/validar-snapshot-projeto';
import { valoresFormularioLimpo } from './features/analise/formulario-analise/cenarios-formulario';
import {
  acessarAppParaTeste,
  aguardarAppPronta,
  criarSnapshotParedeTeste,
  exigirSnapshotParedesLivres,
  prepararIntersectionObserverTeste,
} from './suporte-testes-app';

describe('App: persistência de projetos', () => {
  const perfisLocaisServiceMock = {
    perfilAtualId: signal<string | null>(null),
    listar: vi.fn().mockReturnValue(of([])),
    criar: vi.fn(),
    renomear: vi.fn(),
    selecionar: vi.fn(),
    criarProjeto: vi.fn(),
    obterVersaoAtual: vi.fn(),
    listarVersoes: vi.fn().mockReturnValue(of([])),
    salvarVersao: vi.fn(),
  };
  const analiseGeometricaServiceMock = {
    listarMateriais: vi.fn(),
    analisar: vi.fn(),
  };

  beforeEach(async () => {
    prepararIntersectionObserverTeste();
    analiseGeometricaServiceMock.listarMateriais.mockReturnValue(of([]));
    await TestBed.configureTestingModule({
      imports: [App],
      providers: [
        { provide: AnaliseGeometricaService, useValue: analiseGeometricaServiceMock },
        { provide: PerfisLocaisService, useValue: perfisLocaisServiceMock },
      ],
    }).compileComponents();
  });

  afterEach(() => vi.clearAllMocks());

  it('ordena as versões de forma decrescente e preserva as referências aos pais', async () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    await aguardarAppPronta(fixture);
    const app = acessarAppParaTeste(fixture);
    const versao = (numeroVersao: number, versaoPaiId: string | null) => ({
      id: `v${numeroVersao}`,
      cenarioId: 'projeto-id',
      numeroVersao,
      versaoPaiId,
      autorId: 'perfil-id',
      formatoVersao: 1,
      snapshot: criarSnapshotParedeTeste(),
      criadoEm: '',
    });
    app.versoesProjeto.set([
      versao(1, null),
      versao(2, 'v1'),
      versao(3, 'v2'),
      versao(4, 'v3'),
      versao(5, 'v2'),
    ]);

    expect(
      app
        .historicoProjeto()
        .map((linha: { versao: { numeroVersao: number; versaoPaiId: string | null } }) => [
          linha.versao.numeroVersao,
          linha.versao.versaoPaiId,
        ]),
    ).toEqual([
      [5, 'v2'],
      [4, 'v3'],
      [3, 'v2'],
      [2, 'v1'],
      [1, null],
    ]);
  });

  it('deve salvar uma versao com os valores atuais do projeto', async () => {
    const projeto = {
      id: 'projeto-id',
      usuarioId: 'perfil-id',
      nome: 'Parede',
      arquivado: false,
      criadoEm: '',
      atualizadoEm: '',
    };
    perfisLocaisServiceMock.salvarVersao.mockReturnValue(of({ id: 'versao-1' }));
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    await aguardarAppPronta(fixture);
    const app = acessarAppParaTeste(fixture);
    app.formularioDimensoes.patchValue({ comprimento: 5 });
    expect(app.alteracoesNaoSalvas()).toBe(true);
    app.salvarProjeto({ projeto, recemCriado: false });
    expect(perfisLocaisServiceMock.salvarVersao).toHaveBeenCalledWith(
      projeto,
      expect.objectContaining({
        schemaVersion: 1,
        valores: expect.objectContaining({ comprimento: 5 }),
        aberturas: [],
      }),
      null,
    );
    expect(app.estadoSalvarProjeto()).toBe('sucesso');
    expect(app.alteracoesNaoSalvas()).toBe(false);
    app.selecionarProjeto(null);
  });

  it('salva e reabre paredes livres com posição e espessura', async () => {
    const projeto = {
      id: 'projeto-livre',
      usuarioId: 'perfil-id',
      nome: 'Paredes',
      arquivado: false,
      criadoEm: '',
      atualizadoEm: '',
    };
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    await aguardarAppPronta(fixture);
    const app = acessarAppParaTeste(fixture);
    app.formularioDimensoes.patchValue({
      comprimento: 8,
      altura: 2.8,
      espessura: 15,
      codigoMaterial: 'BLOCO_CERAMICO',
    });
    const paredeLivre = {
      id: 1,
      eixo: 'Z' as const,
      inicioX: 1,
      inicioZ: 0,
      fimX: 5,
      fimZ: 0,
      baseY: 0,
      altura: 2.8,
      espessura: 0.25,
      sentido: 1 as const,
    };
    app.atualizarParedesAdicionais([paredeLivre]);
    perfisLocaisServiceMock.salvarVersao.mockReturnValue(of({ id: 'versao-livre' }));
    app.salvarProjeto({ projeto, recemCriado: false });
    const snapshot = perfisLocaisServiceMock.salvarVersao.mock.calls.at(-1)![1];
    expect(snapshot).toMatchObject({ schemaVersion: 3, paredesAdicionais: [paredeLivre] });
    const analise = TestBed.inject(AnaliseGeometricaService);
    vi.mocked(analise.analisar).mockClear();
    app.restaurarSnapshotProjeto(snapshot, false);
    expect(analise.analisar).not.toHaveBeenCalled();
    expect(app.paredesAdicionais()).toMatchObject([paredeLivre]);
    app.selecionarParedeLivre(1);
    expect(app.formularioDimensoes.controls.comprimento.value).toBe(4);
    app.formularioDimensoes.patchValue({ comprimento: 5, codigoMaterial: 'BLOCO_CONCRETO' });
    const editado = app.criarSnapshotAtual();
    exigirSnapshotParedesLivres(editado);
    expect(editado.paredesAdicionais[0]).toMatchObject({
      fimX: 6,
      valores: { comprimento: 5, codigoMaterial: 'BLOCO_CONCRETO' },
    });
    expect(editado.valores['comprimento']).toBe(8);
    app.selecionarParedeLivre(null);
    expect(app.formularioDimensoes.controls.comprimento.value).toBe(8);
    app.atualizarParedesAdicionais([]);
    expect(app.criarSnapshotAtual().schemaVersion).toBe(1);
  });

  it('preserva o rascunho da parede livre ao alternar entre paredes', async () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    await aguardarAppPronta(fixture);
    const app = acessarAppParaTeste(fixture);
    app.formularioDimensoes.patchValue({
      comprimento: 8,
      altura: 2.8,
      codigoMaterial: 'BLOCO_CERAMICO',
    });
    app.atualizarParedesAdicionais([
      {
        id: 1,
        eixo: 'Z',
        inicioX: 1,
        inicioZ: 0,
        fimX: 5,
        fimZ: 0,
        baseY: 0,
        altura: 2.8,
        espessura: 0.15,
        sentido: 1,
      },
      {
        id: 2,
        eixo: 'X',
        inicioX: 0,
        inicioZ: 1,
        fimX: 0,
        fimZ: 4,
        baseY: 0,
        altura: 2.8,
        espessura: 0.15,
        sentido: 1,
      },
    ]);

    app.selecionarParedeLivre(1);
    app.formularioDimensoes.patchValue({ comprimento: 5, codigoMaterial: 'BLOCO_CONCRETO' });
    app.selecionarParedeLivre(2);
    expect(app.formularioDimensoes.controls.comprimento.value).toBe(3);
    app.selecionarParedeLivre(1);

    expect(app.formularioDimensoes.controls.comprimento.value).toBe(5);
    expect(app.formularioDimensoes.controls.codigoMaterial.value).toBe('BLOCO_CONCRETO');
    const snapshot = app.criarSnapshotAtual();
    exigirSnapshotParedesLivres(snapshot);
    expect(snapshot.paredesAdicionais[0]).toMatchObject({
      fimX: 6,
      valores: { comprimento: 5, codigoMaterial: 'BLOCO_CONCRETO' },
    });
    expect(snapshot.paredesAdicionais[1]).toMatchObject({
      fimZ: 4,
      valores: { comprimento: 3, codigoMaterial: 'BLOCO_CERAMICO' },
    });
  });
  it('persiste a nova posição de uma janela arrastada na parede secundária', async () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    await aguardarAppPronta(fixture);
    const app = acessarAppParaTeste(fixture);
    app.formularioDimensoes.patchValue({
      comprimento: 8,
      altura: 2.8,
      codigoMaterial: 'BLOCO_CERAMICO',
    });
    app.atualizarParedesAdicionais([
      {
        id: 1,
        eixo: 'Z',
        inicioX: 1,
        inicioZ: 0,
        fimX: 5,
        fimZ: 0,
        baseY: 0,
        altura: 2.8,
        espessura: 0.15,
        sentido: 1,
      },
    ]);
    app.selecionarParedeLivre(1);
    app.inserirAberturaNaPosicao({ tipo: 'JANELA', centroHorizontal: 2, centroVertical: 1.3 });
    expect(app.formularioDimensoes.controls.aberturas.length).toBe(1);
    app.definirPosicaoAbertura(0, 2.5, 0.8);
    const snapshot = app.criarSnapshotAtual();
    exigirSnapshotParedesLivres(snapshot);
    expect(snapshot.paredesAdicionais[0].aberturas?.[0]).toMatchObject({
      centroHorizontal: 2.5,
      distanciaPiso: 0.8,
    });
    app.restaurarSnapshotProjeto(snapshot, false);
    app.selecionarParedeLivre(1);
    expect(app.formularioDimensoes.controls.aberturas.at(0).value).toMatchObject({
      centroHorizontal: 2.5,
      distanciaPiso: 0.8,
    });
  });

  it('limpa o formulário ao excluir a única parede pelo editor', async () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    await aguardarAppPronta(fixture);
    const app = acessarAppParaTeste(fixture);
    app.formularioDimensoes.patchValue({ comprimento: 5, altura: 3, espessura: 15 });

    app.excluirParedePrincipal();

    expect(app.formularioDimensoes.controls.comprimento.value).toBeNull();
    expect(app.formularioDimensoes.controls.altura.value).toBeNull();
    expect(app.paredesAdicionais()).toEqual([]);
    expect(app.resultadoAnalise()).toBeNull();
  });

  it('promove a parede adicional mais antiga sem apagar as demais ao excluir a principal', async () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    await aguardarAppPronta(fixture);
    const app = acessarAppParaTeste(fixture);
    app.formularioDimensoes.patchValue({
      comprimento: 8,
      altura: 2.8,
      espessura: 15,
      codigoMaterial: 'BLOCO_CERAMICO',
    });
    app.atualizarParedesAdicionais([
      {
        id: 1,
        eixo: 'X',
        inicioX: 2,
        inicioZ: 0.1,
        fimX: 2,
        fimZ: 3.1,
        baseY: 0,
        altura: 2.8,
        espessura: 0.15,
        sentido: 1,
      },
      {
        id: 2,
        eixo: 'Z',
        inicioX: 2,
        inicioZ: 3.1,
        fimX: 6,
        fimZ: 3.1,
        baseY: 0,
        altura: 2.8,
        espessura: 0.15,
        sentido: 1,
      },
    ]);
    app.selecionarParedeLivre(1);
    app.formularioDimensoes.controls.codigoMaterial.setValue('BLOCO_CONCRETO');

    app.excluirParedePrincipal();

    expect(app.paredeLivreAtivaId()).toBeNull();
    expect(app.formularioDimensoes.controls.comprimento.value).toBe(3);
    expect(app.formularioDimensoes.controls.codigoMaterial.value).toBe('BLOCO_CONCRETO');
    expect(app.paredesAdicionais()).toMatchObject([
      {
        id: 2,
        eixo: 'X',
        inicioX: 3,
        inicioZ: 0,
        fimX: 3,
        fimZ: -4,
        sentido: -1,
      },
    ]);
    expect(app.criarSnapshotAtual()).toMatchObject({
      schemaVersion: 3,
      valores: { comprimento: 3, codigoMaterial: 'BLOCO_CONCRETO' },
    });
    expect(validarSnapshotProjeto(app.criarSnapshotAtual())).toBe(true);
    expect(app.alteracoesNaoSalvas()).toBe(true);
  });

  it('mantém a parede promovida como projeto de parede única quando não há outras', async () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    await aguardarAppPronta(fixture);
    const app = acessarAppParaTeste(fixture);
    app.formularioDimensoes.patchValue({
      comprimento: 8,
      altura: 2.8,
      espessura: 15,
      codigoMaterial: 'BLOCO_CERAMICO',
    });
    app.atualizarParedesAdicionais([
      {
        id: 1,
        eixo: 'Z',
        inicioX: 1,
        inicioZ: 0,
        fimX: 5,
        fimZ: 0,
        baseY: 0,
        altura: 2.8,
        espessura: 0.15,
        sentido: 1,
      },
    ]);

    app.excluirParedePrincipal();

    expect(app.paredesAdicionais()).toEqual([]);
    expect(app.formularioDimensoes.controls.comprimento.value).toBe(4);
    expect(app.criarSnapshotAtual().schemaVersion).toBe(1);
  });

  it('salva e reabre quatro paredes sem alterar o fluxo de projeto de parede única', async () => {
    const projeto = {
      id: 'projeto-casa',
      usuarioId: 'perfil-id',
      nome: 'Casa',
      arquivado: false,
      criadoEm: '',
      atualizadoEm: '',
    };
    TestBed.inject(AnaliseGeometricaService).analisar = vi.fn().mockReturnValue(NEVER);
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    await aguardarAppPronta(fixture);
    const app = acessarAppParaTeste(fixture);
    app.formularioDimensoes.patchValue({
      comprimento: 8,
      altura: 2.8,
      espessura: 9,
      codigoMaterial: 'BLOCO_CERAMICO',
    });
    app.profundidadeCasa = 6;
    app.criarCasa();
    expect(app.casa()!.paredes).toHaveLength(4);
    const contextoFrente = app.modeloFachadaPreview().contextoProjeto;
    app.alteracoesNaoSalvas.set(false);
    app.selecionarParedeCasa('direita');
    expect(app.formularioDimensoes.controls.comprimento.value).toBe(6);
    expect(app.alteracoesNaoSalvas()).toBe(true);
    expect(app.modeloFachadaPreview().contextoProjeto).not.toBe(contextoFrente);
    app.formularioDimensoes.controls.codigoMaterial.setValue('BLOCO_CONCRETO');
    perfisLocaisServiceMock.salvarVersao.mockReturnValue(of({ id: 'versao-casa' }));
    app.salvarProjeto({ projeto, recemCriado: false });

    const snapshot = perfisLocaisServiceMock.salvarVersao.mock.calls.at(-1)![1];
    expect(snapshot).toMatchObject({
      schemaVersion: 2,
      paredeAtivaId: 'direita',
      paredes: [
        { id: 'frente', origemX: 0, origemZ: 0, orientacao: 0 },
        {
          id: 'direita',
          origemX: 8,
          origemZ: 0,
          orientacao: 90,
          valores: { comprimento: 6, codigoMaterial: 'BLOCO_CONCRETO' },
        },
        { id: 'fundos', origemX: 8, origemZ: 6, orientacao: 180 },
        { id: 'esquerda', origemX: 0, origemZ: 6, orientacao: 270 },
      ],
    });
    app.selecionarProjeto(null);
    perfisLocaisServiceMock.obterVersaoAtual.mockReturnValue(of({ id: 'versao-casa', snapshot }));
    app.selecionarProjeto(projeto);
    expect(app.casa()!.paredeAtivaId).toBe('direita');
    expect(app.formularioDimensoes.controls.codigoMaterial.value).toBe('BLOCO_CONCRETO');
    expect(app.alteracoesNaoSalvas()).toBe(false);

    const versaoParede = {
      schemaVersion: 1 as const,
      valores: snapshot.paredes[0].valores,
      aberturas: snapshot.paredes[0].aberturas,
    };
    app.restaurarSnapshotProjeto(versaoParede, false);
    expect(app.casa()).toBeNull();
    expect(app.formularioDimensoes.controls.comprimento.value).toBe(8);
    app.salvarProjeto({ projeto, recemCriado: false });
    expect(perfisLocaisServiceMock.salvarVersao.mock.calls.at(-1)![1]).toMatchObject({
      schemaVersion: 1,
      valores: { comprimento: 8 },
      aberturas: [],
    });
    app.selecionarProjeto(null);
  });

  it('cancela ou confirma a limpeza da casa sem afetar o modo de parede única', async () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    await aguardarAppPronta(fixture);
    const app = acessarAppParaTeste(fixture);
    app.formularioDimensoes.patchValue({
      comprimento: 8,
      altura: 2.8,
      espessura: 9,
      codigoMaterial: 'BLOCO_CERAMICO',
    });
    app.profundidadeCasa = 6;
    app.criarCasa();
    app.limparPeloUsuario();
    expect(app.casa()?.paredes).toHaveLength(4);
    expect(app.formularioDimensoes.controls.comprimento.value).toBe(8);
    expect(app.confirmacaoPagina()?.confirmar).toBe('Descartar e limpar');
    app.cancelarConfirmacaoPagina();
    expect(app.casa()?.paredes).toHaveLength(4);
    app.limparPeloUsuario();
    app.executarConfirmacaoPagina();
    expect(app.casa()).toBeNull();
    expect(app.formularioDimensoes.controls.comprimento.value).toBeNull();
    expect(app.criarSnapshotAtual().schemaVersion).toBe(1);
  });

  it('cancelar troca de material ao importar preserva o formulário e não cria projeto', async () => {
    analiseGeometricaServiceMock.listarMateriais.mockReturnValue(
      of([
        {
          codigo: 'BLOCO_CERAMICO',
          nome: 'Bloco cerâmico',
          sistemaConstrutivo: 'ALVENARIA',
          unidadeEstimativa: 'un',
          percentualPerda: 10,
          espessuraNominalMetros: 0.09,
        },
      ]),
    );
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    await aguardarAppPronta(fixture);
    const app = acessarAppParaTeste(fixture);
    app.formularioDimensoes.controls.comprimento.setValue(5.5);
    const documento = {
      schemaVersion: 1,
      nomeProjeto: 'Casa de concreto',
      snapshot: {
        schemaVersion: 1,
        valores: valoresFormularioLimpo('BLOCO_CONCRETO'),
        aberturas: [],
      },
    };
    const arquivo = new File([JSON.stringify(documento)], 'casa.json', {
      type: 'application/json',
    });
    const entrada = { files: [arquivo], value: 'casa.json' } as unknown as HTMLInputElement;

    await app.importarArquivo({ target: entrada } as unknown as Event);
    fixture.detectChanges();

    expect(entrada.value).toBe('');
    expect(app.confirmacaoPagina()).toMatchObject({
      titulo: 'Material indisponível',
      confirmar: 'Usar material disponível',
    });
    app.cancelarConfirmacaoPagina();
    fixture.detectChanges();

    expect(app.confirmacaoPagina()).toBeNull();
    expect(app.formularioDimensoes.controls.comprimento.value).toBe(5.5);
    expect(perfisLocaisServiceMock.criarProjeto).not.toHaveBeenCalled();
    expect(fixture.nativeElement.querySelector('.modal-importacao')).toBeNull();
  });

  it('impede salvar casa enquanto uma parede deixa o retângulo inválido', async () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    await aguardarAppPronta(fixture);
    const app = acessarAppParaTeste(fixture);
    app.formularioDimensoes.patchValue({
      comprimento: 8,
      altura: 2.8,
      espessura: 9,
      codigoMaterial: 'BLOCO_CERAMICO',
    });
    app.profundidadeCasa = 6;
    app.criarCasa();
    app.formularioDimensoes.controls.comprimento.setValue(null);
    app.salvarProjeto({
      projeto: {
        id: 'casa-invalida',
        usuarioId: 'perfil-id',
        nome: 'Casa inválida',
        arquivado: false,
        criadoEm: '',
        atualizadoEm: '',
      },
      recemCriado: false,
    });
    expect(perfisLocaisServiceMock.salvarVersao).not.toHaveBeenCalled();
    expect(app.mensagemCasa()).toContain('dimensões positivas');
    expect(app.casa()?.paredes).toHaveLength(4);
  });

  it('deve restaurar a versao atual ao selecionar um projeto', async () => {
    const projeto = {
      id: 'projeto-id',
      usuarioId: 'perfil-id',
      nome: 'Parede',
      arquivado: false,
      criadoEm: '',
      atualizadoEm: '',
    };
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    await aguardarAppPronta(fixture);
    const app = acessarAppParaTeste(fixture);
    const valores = app.formularioDimensoes.getRawValue();
    const { aberturas: _aberturas, ...valoresSnapshot } = valores;
    perfisLocaisServiceMock.obterVersaoAtual.mockReturnValue(
      of({
        snapshot: {
          schemaVersion: 1,
          valores: { ...valoresSnapshot, comprimento: 5 },
          aberturas: [],
        },
      }),
    );
    app.selecionarProjeto(projeto);
    expect(perfisLocaisServiceMock.obterVersaoAtual).toHaveBeenCalledWith(projeto);
    expect(app.formularioDimensoes.controls.comprimento.value).toBe(5);
    expect(app.alteracoesNaoSalvas()).toBe(false);
    expect(app.mensagemAnalise()).toBe('');
    fixture.detectChanges();
    expect(
      (fixture.nativeElement as HTMLElement).querySelector('.avaliacao-inadequada'),
    ).toBeNull();
  });

  it('deve restaurar todos os campos salvos e solicitar nova analise ao abrir a versao', async () => {
    const projeto = {
      id: 'projeto-completo',
      usuarioId: 'perfil-id',
      nome: 'Parede',
      arquivado: false,
      criadoEm: '',
      atualizadoEm: '',
    };
    const analisar = vi.fn().mockReturnValue(NEVER);
    TestBed.inject(AnaliseGeometricaService).analisar = analisar;
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    await aguardarAppPronta(fixture);
    const app = acessarAppParaTeste(fixture);
    const { aberturas: _aberturas, ...valores } = app.formularioDimensoes.getRawValue();
    perfisLocaisServiceMock.obterVersaoAtual.mockReturnValue(
      of({
        id: 'versao-completa',
        snapshot: {
          schemaVersion: 1,
          valores: {
            ...valores,
            comprimento: 8,
            altura: 2.8,
            espessura: 9,
            codigoMaterial: 'BLOCO_CERAMICO',
            viga: {
              ...valores.viga,
              largura: 30,
              fck: 25,
              comprimentoLaje: 4,
              larguraLaje: 3,
              espessuraLaje: 10,
              tipoUsoLaje: 'RESIDENCIAL_GERAL',
            },
            pilar: { ...valores.pilar, incluir: true, alturaLivre: 2.8, menorDimensao: 19 },
          },
          aberturas: [
            {
              tipo: 'JANELA',
              largura: 1.2,
              unidadeLargura: 'm',
              altura: 1.1,
              unidadeAltura: 'm',
              centroHorizontal: 2,
              distanciaPiso: 0.9,
              unidadeDistanciaPiso: 'm',
            },
          ],
        },
      }),
    );

    app.selecionarProjeto(projeto);
    fixture.detectChanges();

    expect(app.formularioDimensoes.controls.viga.getRawValue()).toEqual(
      expect.objectContaining({
        largura: 30,
        fck: 25,
        comprimentoLaje: 8,
        larguraLaje: 3,
        espessuraLaje: 10,
      }),
    );
    expect(app.formularioDimensoes.controls.pilar.getRawValue()).toEqual(
      expect.objectContaining({
        incluir: true,
        alturaLivre: 2.8,
        menorDimensao: 19,
      }),
    );
    expect(app.aberturas.getRawValue()).toEqual([
      expect.objectContaining({ largura: 1.2, centroHorizontal: 2 }),
    ]);
    expect(app.secaoVigaAberta()).toBe(true);
    expect(app.secaoLajeAberta()).toBe(true);
    expect(app.secaoPilarAberta()).toBe(true);
    expect(app.secaoAberturasAberta()).toBe(true);
    const tela = fixture.nativeElement as HTMLElement;
    expect(tela.querySelector<HTMLDetailsElement>('.secao-viga')?.open).toBe(true);
    expect(tela.querySelector<HTMLDetailsElement>('.secao-laje')?.open).toBe(true);
    expect(tela.querySelector<HTMLDetailsElement>('.secao-pilar')?.open).toBe(true);
    expect(app.alteracoesNaoSalvas()).toBe(false);
    expect(analisar).toHaveBeenCalledOnce();
    expect(tela.querySelector('.avaliacao-inadequada')).toBeNull();
    perfisLocaisServiceMock.salvarVersao.mockReturnValue(of({ id: 'versao-seguinte' }));
    app.salvarProjeto({ projeto, recemCriado: false });
    expect(perfisLocaisServiceMock.salvarVersao).toHaveBeenCalledWith(
      projeto,
      expect.objectContaining({
        valores: expect.objectContaining({
          viga: expect.objectContaining({ largura: 30, comprimentoLaje: 8, espessuraLaje: 10 }),
          pilar: expect.objectContaining({ incluir: true, alturaLivre: 2.8 }),
        }),
        aberturas: [expect.objectContaining({ largura: 1.2, centroHorizontal: 2 })],
      }),
      'versao-completa',
    );
  });

  it('deve recusar uma versao salva com material desconhecido', async () => {
    const projeto = {
      id: 'projeto-invalido',
      usuarioId: 'perfil-id',
      nome: 'Parede',
      arquivado: false,
      criadoEm: '',
      atualizadoEm: '',
    };
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    await aguardarAppPronta(fixture);
    const app = acessarAppParaTeste(fixture);
    const { aberturas: _aberturas, ...valores } = app.formularioDimensoes.getRawValue();
    perfisLocaisServiceMock.obterVersaoAtual.mockReturnValue(
      of({
        id: 'versao-invalida',
        snapshot: {
          schemaVersion: 1,
          valores: { ...valores, codigoMaterial: 'MATERIAL_DESCONHECIDO' },
          aberturas: [],
        },
      }),
    );

    app.selecionarProjeto(projeto);

    expect(app.estadoSalvarProjeto()).toBe('erro');
    expect(app.mensagemAnalise()).toContain('dados incompatíveis');
    perfisLocaisServiceMock.salvarVersao.mockReturnValue(of({ id: 'versao-1' }));
    app.salvarProjeto({ projeto, recemCriado: false });
    expect(perfisLocaisServiceMock.salvarVersao).toHaveBeenCalledWith(
      projeto,
      expect.anything(),
      null,
    );
    app.selecionarProjeto(null);
  });

  it('deve informar falha de carregamento sem recuperar rascunho como se o projeto estivesse vazio', async () => {
    const projeto = {
      id: 'projeto-indisponivel',
      usuarioId: 'perfil-id',
      nome: 'Parede',
      arquivado: false,
      criadoEm: '',
      atualizadoEm: '',
    };
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    await aguardarAppPronta(fixture);
    const app = acessarAppParaTeste(fixture);
    const valores = app.formularioDimensoes.getRawValue();
    localStorage.setItem(
      'structify.rascunho.perfil-id.projeto-indisponivel',
      JSON.stringify({
        valores: { ...valores, comprimento: 5 },
        aberturas: [],
        versaoBaseId: 'versao-1',
      }),
    );
    perfisLocaisServiceMock.obterVersaoAtual.mockReturnValue(
      throwError(() => new HttpErrorResponse({ status: 500 })),
    );

    app.selecionarProjeto(projeto);

    expect(app.formularioDimensoes.controls.comprimento.value).toBeNull();
    expect(app.estadoSalvarProjeto()).toBe('erro');
    expect(app.alteracoesNaoSalvas()).toBe(false);
    expect(app.mensagemAnalise()).toContain('Não foi possível carregar');
    localStorage.removeItem('structify.rascunho.perfil-id.projeto-indisponivel');
  });

  it('deve recuperar rascunho quando o projeto ainda nao tem versao salva', async () => {
    const projeto = {
      id: 'projeto-sem-versao',
      usuarioId: 'perfil-id',
      nome: 'Parede',
      arquivado: false,
      criadoEm: '',
      atualizadoEm: '',
    };
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    await aguardarAppPronta(fixture);
    const app = acessarAppParaTeste(fixture);
    const valores = app.formularioDimensoes.getRawValue();
    localStorage.setItem(
      'structify.rascunho.perfil-id.projeto-sem-versao',
      JSON.stringify({
        valores: { ...valores, comprimento: 5 },
        aberturas: [],
        versaoBaseId: null,
      }),
    );
    perfisLocaisServiceMock.obterVersaoAtual.mockReturnValue(
      throwError(() => new HttpErrorResponse({ status: 404 })),
    );

    app.selecionarProjeto(projeto);

    expect(app.formularioDimensoes.controls.comprimento.value).toBe(5);
    expect(app.alteracoesNaoSalvas()).toBe(true);
    localStorage.removeItem('structify.rascunho.perfil-id.projeto-sem-versao');
  });

  it('deve restaurar abertura pequena sem depender do espaco para uma nova abertura padrao', async () => {
    const projeto = {
      id: 'projeto-abertura',
      usuarioId: 'perfil-id',
      nome: 'Parede',
      arquivado: false,
      criadoEm: '',
      atualizadoEm: '',
    };
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    await aguardarAppPronta(fixture);
    const app = acessarAppParaTeste(fixture);
    const valores = app.formularioDimensoes.getRawValue();
    const { aberturas: _aberturas, ...valoresSnapshot } = valores;
    perfisLocaisServiceMock.obterVersaoAtual.mockReturnValue(
      of({
        id: 'versao-abertura',
        snapshot: {
          schemaVersion: 1,
          valores: { ...valoresSnapshot, comprimento: 0.4, altura: 2, espessura: 9 },
          aberturas: [
            {
              tipo: 'JANELA',
              largura: 0.2,
              unidadeLargura: 'm',
              altura: 0.2,
              unidadeAltura: 'm',
              centroHorizontal: 0.2,
              distanciaPiso: 1,
              unidadeDistanciaPiso: 'm',
            },
          ],
        },
      }),
    );

    app.selecionarProjeto(projeto);

    expect(app.aberturas.length).toBe(1);
    expect(app.aberturas.at(0).get('largura')!.value).toBe(0.2);
  });

  it('deve recuperar rascunho divergente sem sobrescreve-lo com a versao salva', async () => {
    const projeto = {
      id: 'projeto-rascunho',
      usuarioId: 'perfil-id',
      nome: 'Parede',
      arquivado: false,
      criadoEm: '',
      atualizadoEm: '',
    };
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    await aguardarAppPronta(fixture);
    const app = acessarAppParaTeste(fixture);
    const valores = app.formularioDimensoes.getRawValue();
    localStorage.setItem(
      'structify.rascunho.perfil-id.projeto-rascunho',
      JSON.stringify({
        valores: { ...valores, comprimento: 5 },
        aberturas: [],
        versaoBaseId: 'versao-1',
      }),
    );
    const { aberturas: _aberturas, ...valoresSnapshot } = valores;
    perfisLocaisServiceMock.obterVersaoAtual.mockReturnValue(
      of({
        id: 'versao-1',
        snapshot: {
          schemaVersion: 1,
          valores: { ...valoresSnapshot, comprimento: 4 },
          aberturas: [],
        },
      }),
    );

    app.selecionarProjeto(projeto);

    expect(app.formularioDimensoes.controls.comprimento.value).toBe(5);
    expect(app.mensagemAnalise()).toContain('Rascunho antigo do navegador recuperado');
    expect(app.alteracoesNaoSalvas()).toBe(true);
    expect(
      JSON.parse(localStorage.getItem('structify.rascunho.perfil-id.projeto-rascunho')!).valores
        .comprimento,
    ).toBe(5);
    app.descartarRascunhoProjeto(projeto);
    expect(app.formularioDimensoes.controls.comprimento.value).toBe(4);
    expect(app.alteracoesNaoSalvas()).toBe(false);
    expect(localStorage.getItem('structify.rascunho.perfil-id.projeto-rascunho')).toBeNull();
  });

  it('deve reconhecer rascunho igual mesmo com chaves JSON em ordem diferente', async () => {
    const projeto = {
      id: 'projeto-igual',
      usuarioId: 'perfil-id',
      nome: 'Parede',
      arquivado: false,
      criadoEm: '',
      atualizadoEm: '',
    };
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    await aguardarAppPronta(fixture);
    const app = acessarAppParaTeste(fixture);
    const valores = app.formularioDimensoes.getRawValue();
    const valoresSnapshot = Object.fromEntries(
      Object.entries(valores)
        .filter(([chave]) => chave !== 'aberturas')
        .reverse(),
    );
    localStorage.setItem(
      'structify.rascunho.perfil-id.projeto-igual',
      JSON.stringify({
        valores,
        aberturas: [],
        versaoBaseId: 'versao-1',
      }),
    );
    perfisLocaisServiceMock.obterVersaoAtual.mockReturnValue(
      of({
        id: 'versao-1',
        snapshot: { schemaVersion: 1, valores: valoresSnapshot, aberturas: [] },
      }),
    );

    app.selecionarProjeto(projeto);

    expect(app.estadoSalvarProjeto()).toBe('ocioso');
    expect(localStorage.getItem('structify.rascunho.perfil-id.projeto-igual')).toBeNull();
  });

  it('deve manter a base antiga quando o projeto mudou antes da recuperacao do rascunho', async () => {
    const projeto = {
      id: 'projeto-conflito',
      usuarioId: 'perfil-id',
      nome: 'Parede',
      arquivado: false,
      criadoEm: '',
      atualizadoEm: '',
    };
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    await aguardarAppPronta(fixture);
    const app = acessarAppParaTeste(fixture);
    const valores = app.formularioDimensoes.getRawValue();
    localStorage.setItem(
      'structify.rascunho.perfil-id.projeto-conflito',
      JSON.stringify({
        valores: { ...valores, comprimento: 5 },
        aberturas: [],
        versaoBaseId: 'versao-1',
      }),
    );
    const { aberturas: _aberturas, ...valoresSnapshot } = valores;
    perfisLocaisServiceMock.obterVersaoAtual.mockReturnValue(
      of({
        id: 'versao-2',
        snapshot: {
          schemaVersion: 1,
          valores: { ...valoresSnapshot, comprimento: 6 },
          aberturas: [],
        },
      }),
    );
    perfisLocaisServiceMock.salvarVersao.mockReturnValue(
      throwError(() => new HttpErrorResponse({ status: 409 })),
    );

    app.selecionarProjeto(projeto);
    expect(app.estadoSalvarProjeto()).toBe('conflito');
    app.salvarProjeto({ projeto, recemCriado: false });
    expect(perfisLocaisServiceMock.salvarVersao).toHaveBeenCalledWith(
      projeto,
      expect.anything(),
      'versao-1',
    );
    expect(app.estadoSalvarProjeto()).toBe('conflito');
    localStorage.removeItem('structify.rascunho.perfil-id.projeto-conflito');
  });

  it('remove a abertura excluída da parede adicional e do formulário ativo', async () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    await aguardarAppPronta(fixture);
    const app = acessarAppParaTeste(fixture);
    app.formularioDimensoes.patchValue({
      comprimento: 8,
      altura: 2.8,
      codigoMaterial: 'BLOCO_CERAMICO',
    });
    const valoresParede = app.formularioDimensoes.getRawValue();
    app.atualizarParedesAdicionais([
      {
        id: 7,
        eixo: 'Z',
        inicioX: 1,
        inicioZ: 0,
        fimX: 5,
        fimZ: 0,
        baseY: 0,
        altura: 2.8,
        espessura: 0.15,
        sentido: 1,
        valores: { ...valoresParede, comprimento: 4, codigoMaterial: 'BLOCO_CERAMICO' },
        aberturas: [
          {
            tipo: 'JANELA',
            largura: 1,
            unidadeLargura: 'm',
            altura: 1,
            unidadeAltura: 'm',
            centroHorizontal: 1.5,
            distanciaPiso: 1,
            unidadeDistanciaPiso: 'm',
          },
          {
            tipo: 'PORTA',
            largura: 0.8,
            unidadeLargura: 'm',
            altura: 2.1,
            unidadeAltura: 'm',
            centroHorizontal: 3,
            distanciaPiso: 0,
            unidadeDistanciaPiso: 'm',
          },
        ],
      },
    ]);
    app.selecionarParedeLivre(7);

    app.removerAberturaParedeAdicional({ paredeId: 7, indice: 0 });

    expect(app.formularioDimensoes.controls.aberturas.length).toBe(1);
    expect(app.formularioDimensoes.controls.aberturas.at(0).get('tipo')?.value).toBe('PORTA');
    app.selecionarParedeLivre(null);
    app.selecionarParedeLivre(7);
    expect(app.formularioDimensoes.controls.aberturas.length).toBe(1);
    expect(app.formularioDimensoes.controls.aberturas.at(0).get('tipo')?.value).toBe('PORTA');
  });
});
