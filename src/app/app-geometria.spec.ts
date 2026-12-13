import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';

import { App } from './app';
import { AnaliseGeometricaService } from './core/api/analise-geometrica.service';
import { PerfisLocaisService } from './core/api/perfis-locais.service';
import {
  aberturaDentroDaParede,
  retangulosSeInterceptam,
} from './features/analise/geometria-aberturas/geometria-aberturas';
import {
  acessarAppParaTeste,
  aguardarAppPronta,
  prepararIntersectionObserverTeste,
} from './suporte-testes-app';

describe('App: geometria e visualização', () => {
  const seisPermutacoes = [
    ['ABC', [0, 1, 2]],
    ['ACB', [0, 2, 1]],
    ['BAC', [1, 0, 2]],
    ['BCA', [1, 2, 0]],
    ['CAB', [2, 0, 1]],
    ['CBA', [2, 1, 0]],
  ] as const;
  const analiseGeometricaServiceMock = {
    analisar: vi.fn(),
    listarMateriais: vi.fn().mockReturnValue(
      of([
        {
          codigo: 'BLOCO_CERAMICO',
          nome: 'Bloco cerâmico 9 x 19 x 19 cm',
          espessuraNominalMetros: 0.09,
        },
        {
          codigo: 'BLOCO_CONCRETO',
          nome: 'Bloco de concreto 9 x 19 x 39 cm',
          espessuraNominalMetros: 0.09,
        },
        {
          codigo: 'TABUA_E_MATA_JUNTA',
          nome: 'Vedação de tábuas de madeira com mata-juntas nas duas faces',
          espessuraNominalMetros: 0.1,
        },
      ]),
    ),
  };
  const perfisLocaisServiceMock = {
    perfilAtualId: signal<string | null>(null),
    listar: vi.fn().mockReturnValue(of([])),
    criar: vi.fn(),
    renomear: vi.fn(),
    selecionar: vi.fn(),
    obterVersaoAtual: vi.fn(),
    salvarVersao: vi.fn(),
  };

  beforeEach(async () => {
    prepararIntersectionObserverTeste();
    await TestBed.configureTestingModule({
      imports: [App],
      providers: [
        { provide: AnaliseGeometricaService, useValue: analiseGeometricaServiceMock },
        { provide: PerfisLocaisService, useValue: perfisLocaisServiceMock },
      ],
    }).compileComponents();
  });

  afterEach(() => vi.clearAllMocks());

  it('deve diferenciar bloco de concreto na visualização', async () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    await aguardarAppPronta(fixture);
    const app = acessarAppParaTeste(fixture);
    app.formularioDimensoes.patchValue({
      comprimento: 4,
      altura: 3,
      espessura: 13,
      codigoMaterial: 'BLOCO_CONCRETO',
    });
    fixture.detectChanges();

    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector('.parede-visual.parede-concreto')).toBeTruthy();
    expect(compiled.textContent).toContain('Bloco de concreto');
  });

  it('reflete uma abertura criada no desenho no formulário e no modelo visual', async () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    await aguardarAppPronta(fixture);
    const app = acessarAppParaTeste(fixture);
    app.formularioDimensoes.patchValue({ comprimento: 4, altura: 3, espessura: 9 });
    const revisaoAntes = app.revisaoAberturas();

    app.inserirAberturaNaPosicao({ tipo: 'JANELA', centroHorizontal: 2, centroVertical: 1.5 });
    fixture.detectChanges();

    expect(app.revisaoAberturas()).toBe(revisaoAntes + 1);
    expect(app.aberturas.length).toBe(1);
    expect(app.modeloFachadaPreview().aberturas[0]).toMatchObject({
      centroHorizontal: 2,
      distanciaPiso: 1.2,
    });
    expect((fixture.nativeElement as HTMLElement).querySelectorAll('.linha-abertura')).toHaveLength(
      1,
    );
  });

  it('deve preservar o valor digitado e apenas invalidar abertura maior que a parede', async () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    await aguardarAppPronta(fixture);
    const app = acessarAppParaTeste(fixture);
    app.formularioDimensoes.patchValue({ comprimento: 8, altura: 2.8 });
    app.adicionarAbertura('PORTA');
    fixture.detectChanges();
    const alturaAbertura = (
      fixture.nativeElement as HTMLElement
    ).querySelectorAll<HTMLInputElement>('.linha-abertura input')[1];

    alturaAbertura.value = '12';
    alturaAbertura.dispatchEvent(new Event('input'));
    alturaAbertura.dispatchEvent(new Event('blur'));
    fixture.detectChanges();

    expect(app.aberturas.at(0).get('altura')!.value).toBe(12);
    expect(app.aberturas.at(0).get('altura')!.hasError('max')).toBe(true);
    expect(alturaAbertura.value).toBe('12');
    expect(fixture.nativeElement.textContent).toContain('A altura não pode superar a parede');
  });

  it('deve manter aberturas automaticamente posicionadas sem sobreposição na prévia', async () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    await aguardarAppPronta(fixture);
    const app = acessarAppParaTeste(fixture);
    app.formularioDimensoes.patchValue({ comprimento: 4, altura: 3 });
    app.adicionarAbertura('PORTA');
    app.adicionarAbertura('JANELA');
    app.aberturas.at(0).patchValue({ largura: 1, altura: 3 });
    app.aberturas.at(1).patchValue({ largura: 1, altura: 3 });

    const aberturas = app.aberturasParaVisualizacao();

    const primeiraEsquerda = Number.parseFloat(aberturas[0].estilo['left']);
    const segundaEsquerda = Number.parseFloat(aberturas[1].estilo['left']);
    const primeiraDireita = primeiraEsquerda + Number.parseFloat(aberturas[0].estilo['width']);
    const segundaDireita = segundaEsquerda + Number.parseFloat(aberturas[1].estilo['width']);
    expect(primeiraEsquerda).toBeGreaterThanOrEqual(0);
    expect(segundaEsquerda).toBeGreaterThanOrEqual(0);
    expect(primeiraDireita <= segundaEsquerda || segundaDireita <= primeiraEsquerda).toBe(true);
    expect(Math.max(primeiraDireita, segundaDireita)).toBeLessThanOrEqual(100);
    expect(aberturas[0].estilo).toEqual(expect.objectContaining({ width: '25%', bottom: '0%' }));
    expect(aberturas[1].estilo).toEqual(expect.objectContaining({ width: '25%', bottom: '0%' }));
  });

  it('deve posicionar automaticamente uma nova abertura em uma região livre', async () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    await aguardarAppPronta(fixture);
    const app = acessarAppParaTeste(fixture);
    app.formularioDimensoes.patchValue({ comprimento: 4, altura: 3 });
    app.adicionarAbertura('PORTA');
    app.aberturas.at(0).patchValue({ largura: 1, altura: 2, centroHorizontal: 0.65 });
    app.adicionarAbertura('PORTA');
    app.aberturas.at(1).patchValue({ largura: 1, altura: 2 });

    expect(app.aberturas.at(1).get('centroHorizontal')!.value).toBeGreaterThan(1.75);
    expect(app.mensagemConflitoAberturas()).toBe('');
  });

  it('deve criar abertura visível com dimensões mínimas preenchidas', async () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    await aguardarAppPronta(fixture);
    const app = acessarAppParaTeste(fixture);
    app.formularioDimensoes.patchValue({ comprimento: 4, altura: 3 });
    app.adicionarAbertura('JANELA');
    fixture.detectChanges();

    const abertura = (fixture.nativeElement as HTMLElement).querySelector<HTMLElement>(
      '.janela-visual',
    );
    expect(abertura).toBeTruthy();
    expect(getComputedStyle(abertura!).width).not.toBe('0px');
    expect(fixture.nativeElement.textContent).not.toContain('Informe largura e altura');
    expect(app.aberturas.at(0).getRawValue()).toEqual(
      expect.objectContaining({ largura: 0.6, altura: 0.6 }),
    );
    expect(
      (fixture.nativeElement as HTMLElement).querySelectorAll(
        '.linha-abertura .mat-form-field-invalid',
      ),
    ).toHaveLength(0);
  });

  it('deve manter novas aberturas incompletas dentro da parede e sem sobreposição visual', async () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    await aguardarAppPronta(fixture);
    const app = acessarAppParaTeste(fixture);
    app.formularioDimensoes.patchValue({ comprimento: 2, altura: 2 });
    app.adicionarAbertura('PORTA');
    app.adicionarAbertura('PORTA');

    const aberturas = app.aberturasParaVisualizacao();
    const primeiraEsquerda = Number.parseFloat(aberturas[0].estilo['left']);
    const segundaEsquerda = Number.parseFloat(aberturas[1].estilo['left']);
    const primeiraLargura = Number.parseFloat(aberturas[0].estilo['width']);
    const segundaLargura = Number.parseFloat(aberturas[1].estilo['width']);

    expect(primeiraEsquerda).toBeGreaterThanOrEqual(0);
    expect(segundaEsquerda).toBeGreaterThanOrEqual(0);
    expect(primeiraEsquerda + primeiraLargura).toBeLessThanOrEqual(100);
    expect(segundaEsquerda + segundaLargura).toBeLessThanOrEqual(100);
    expect(
      primeiraEsquerda + primeiraLargura <= segundaEsquerda ||
        segundaEsquerda + segundaLargura <= primeiraEsquerda,
    ).toBe(true);
  });

  it('deve individualizar e separar tres aberturas proximas pela folga operacional', async () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    await aguardarAppPronta(fixture);
    const app = acessarAppParaTeste(fixture);
    app.formularioDimensoes.patchValue({ comprimento: 3, altura: 2.8 });

    app.adicionarAbertura('PORTA');
    app.adicionarAbertura('JANELA');
    app.adicionarAbertura('JANELA');

    const retangulos = app.editorAberturas.obterRetangulosAberturas();
    expect(retangulos).toHaveLength(3);
    for (let indice = 0; indice < retangulos.length; indice++) {
      expect(
        aberturaDentroDaParede(
          retangulos[indice],
          app.editorAberturas.contextoGeometriaAberturas(),
        ),
      ).toBe(true);
      for (let outro = indice + 1; outro < retangulos.length; outro++) {
        expect(retangulosSeInterceptam(retangulos[indice], retangulos[outro])).toBe(false);
      }
    }
  });

  it('deve rejeitar uma porta quando as reservas locais não couberem ao lado da janela', async () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    await aguardarAppPronta(fixture);
    const app = acessarAppParaTeste(fixture);
    app.formularioDimensoes.patchValue({ comprimento: 4, altura: 3 });
    app.adicionarAbertura('JANELA');
    app.aberturas
      .at(0)
      .patchValue({ largura: 1.2, altura: 1.2, centroHorizontal: 2, distanciaPiso: 0.8 });

    app.adicionarAbertura('PORTA');
    app.aberturas.at(1).patchValue({ largura: 0.8, altura: 2.1 });

    const janela = app.editorAberturas.obterRetangulosAberturas()[0];
    const porta = app.editorAberturas.obterRetangulosAberturas()[1];
    expect(retangulosSeInterceptam(janela, porta)).toBe(false);
    expect(app.mensagemConflitoAberturas()).toContain('zona técnica');
  });

  it('deve manter reserva acima da janela e normalizar a posição perto do teto', async () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    await aguardarAppPronta(fixture);
    const app = acessarAppParaTeste(fixture);
    app.formularioDimensoes.patchValue({ comprimento: 3.333, altura: 2.777 });
    app.adicionarAbertura('JANELA');
    app.aberturas.at(0).patchValue({ largura: 0.6, altura: 0.6 });

    app.definirPosicaoAbertura(0, 99, 99);

    const retangulo = app.editorAberturas.obterRetangulosAberturas()[0];
    expect(retangulo.direita).toBeLessThanOrEqual(3.333);
    expect(retangulo.topo).toBeLessThanOrEqual(2.577);
    expect(app.mensagemConflitoAberturas()).toBe('');
  });

  it('deve recusar uma nova abertura quando não houver região mínima livre', async () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    await aguardarAppPronta(fixture);
    const app = acessarAppParaTeste(fixture);
    app.formularioDimensoes.patchValue({ comprimento: 2, altura: 2 });
    app.adicionarAbertura('PORTA');
    app.aberturas.at(0).patchValue({ largura: 1.5, altura: 2, centroHorizontal: 0.75 });
    app.adicionarAbertura('PORTA');
    fixture.detectChanges();

    expect(app.mensagemAberturas()).toContain('Não há espaço livre');
    expect(app.aberturas).toHaveLength(1);
    expect((fixture.nativeElement as HTMLElement).querySelectorAll('.porta-visual')).toHaveLength(
      1,
    );
  });

  it('deve inserir uma janela na posição escolhida pelo menu da parede', async () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    await aguardarAppPronta(fixture);
    const app = acessarAppParaTeste(fixture);
    app.formularioDimensoes.patchValue({ comprimento: 4, altura: 3 });
    fixture.detectChanges();
    app.inserirAberturaNaPosicao({ tipo: 'JANELA', centroHorizontal: 2, centroVertical: 1.5 });

    expect(app.aberturas).toHaveLength(1);
    expect(app.aberturas.at(0).getRawValue()).toEqual(
      expect.objectContaining({
        tipo: 'JANELA',
        centroHorizontal: 2,
        distanciaPiso: 1.2,
      }),
    );
    expect(app.mensagemConflitoAberturas()).toBe('');
  });

  it('deve rejeitar inserção pelo menu quando a posição escolhida está ocupada', async () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    await aguardarAppPronta(fixture);
    const app = acessarAppParaTeste(fixture);
    app.formularioDimensoes.patchValue({ comprimento: 4, altura: 3 });
    app.adicionarAbertura('PORTA');
    app.aberturas.at(0).patchValue({ centroHorizontal: 2 });
    app.inserirAberturaNaPosicao({ tipo: 'PORTA', centroHorizontal: 2, centroVertical: 1.5 });

    expect(app.aberturas).toHaveLength(1);
    expect(app.mensagemAberturas()).toContain('posição escolhida');
  });

  it('deve excluir pelo menu somente a abertura selecionada e renumerar as restantes', async () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    await aguardarAppPronta(fixture);
    const app = acessarAppParaTeste(fixture);
    app.formularioDimensoes.patchValue({ comprimento: 4, altura: 3 });
    app.adicionarAbertura('PORTA');
    app.adicionarAbertura('JANELA');
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).querySelectorAll('.linha-abertura')).toHaveLength(
      2,
    );
    app.removerAbertura(0);

    expect(app.aberturas).toHaveLength(1);
    expect(app.aberturas.at(0).get('tipo')!.value).toBe('JANELA');
    expect(app.identificacaoAbertura(0)).toBe('Janela 1');
    await fixture.whenStable();
    expect((fixture.nativeElement as HTMLElement).querySelectorAll('.linha-abertura')).toHaveLength(
      1,
    );
  });

  it('deve redimensionar a parede pelo teclado e manter os campos numéricos sincronizados', async () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    await aguardarAppPronta(fixture);
    const app = acessarAppParaTeste(fixture);
    app.formularioDimensoes.patchValue({ comprimento: 4, altura: 3 });
    fixture.detectChanges();
    const alca = (fixture.nativeElement as HTMLElement).querySelector<HTMLButtonElement>(
      '.alca-parede',
    )!;

    alca.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    alca.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'ArrowUp', shiftKey: true, bubbles: true }),
    );
    fixture.detectChanges();

    expect(app.formularioDimensoes.controls.comprimento.value).toBe(4.01);
    expect(app.formularioDimensoes.controls.altura.value).toBe(3.1);
    expect(app.proporcaoVisualParede()).toBe('4.01 / 3.1');
  });

  it('deve redimensionar uma abertura individual pelo teclado sem alterar as demais', async () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    await aguardarAppPronta(fixture);
    const app = acessarAppParaTeste(fixture);
    app.formularioDimensoes.patchValue({ comprimento: 4, altura: 3 });
    app.adicionarAbertura('PORTA');
    app.adicionarAbertura('JANELA');
    app.aberturas.at(0).patchValue({ largura: 1, altura: 2 });
    app.aberturas.at(1).patchValue({ largura: 1.2, altura: 1.2 });
    fixture.detectChanges();
    const alcas = (fixture.nativeElement as HTMLElement).querySelectorAll<HTMLButtonElement>(
      '.alca-abertura',
    );

    alcas[1].dispatchEvent(
      new KeyboardEvent('keydown', { key: 'ArrowLeft', shiftKey: true, bubbles: true }),
    );
    alcas[1].dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowUp', bubbles: true }));

    expect(app.aberturas.at(0).get('largura')!.value).toBe(1);
    expect(app.aberturas.at(1).get('largura')!.value).toBe(1.1);
    expect(app.aberturas.at(1).get('altura')!.value).toBe(1.21);
  });

  it('deve invalidar a análise anterior ao redimensionar pelo desenho', async () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    await aguardarAppPronta(fixture);
    const app = acessarAppParaTeste(fixture);
    app.formularioDimensoes.patchValue({
      comprimento: 4,
      altura: 3,
      espessura: 9,
      codigoMaterial: 'BLOCO_CERAMICO',
    });
    fixture.detectChanges();
    app.resultadoAnalise.set({ area: 12 });
    app.configuracaoAnalisada.set({});
    expect(app.resultadoAnalise()).not.toBeNull();

    const alca = (fixture.nativeElement as HTMLElement).querySelector<HTMLButtonElement>(
      '.alca-parede',
    )!;
    alca.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));

    expect(app.resultadoAnalise()).toBeNull();
    expect(app.configuracaoAnalisada()).toBeNull();
    expect(app.mensagemAnalise()).toContain('Analise novamente');
  });

  it('deve mover uma janela da esquerda para a direita pelo desenho', async () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    await aguardarAppPronta(fixture);
    const app = acessarAppParaTeste(fixture);
    app.formularioDimensoes.patchValue({ comprimento: 8, altura: 3 });
    app.adicionarAbertura('JANELA');
    app.aberturas.at(0).patchValue({ largura: 1.2, altura: 1.2, centroHorizontal: 1 });
    fixture.detectChanges();
    const janela = (fixture.nativeElement as HTMLElement).querySelector<HTMLElement>(
      '.janela-visual',
    )!;

    janela.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'ArrowRight', shiftKey: true, bubbles: true }),
    );

    expect(app.aberturas.at(0).get('centroHorizontal')!.value).toBe(1.1);
    expect(Number.parseFloat(app.aberturasParaVisualizacao()[0].estilo['left'])).toBeCloseTo(
      6.25,
      5,
    );
  });

  it('deve mover uma janela verticalmente e manter a porta apoiada no piso', async () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    await aguardarAppPronta(fixture);
    const app = acessarAppParaTeste(fixture);
    app.formularioDimensoes.patchValue({ comprimento: 4, altura: 4 });
    app.adicionarAbertura('JANELA');
    app.adicionarAbertura('PORTA');
    app.aberturas.at(0).patchValue({ largura: 1, altura: 1, centroHorizontal: 1 });
    app.aberturas.at(1).patchValue({ largura: 1, altura: 2, centroHorizontal: 3 });
    fixture.detectChanges();

    const janela = (fixture.nativeElement as HTMLElement).querySelector<HTMLElement>(
      '.janela-visual',
    )!;
    const porta = (fixture.nativeElement as HTMLElement).querySelector<HTMLElement>(
      '.porta-visual',
    )!;
    const distanciaInicial = app.aberturas.at(0).get('distanciaPiso')!.value;
    janela.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'ArrowUp', shiftKey: true, bubbles: true }),
    );
    porta.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'ArrowUp', shiftKey: true, bubbles: true }),
    );

    expect(app.aberturas.at(0).get('distanciaPiso')!.value).toBeCloseTo(distanciaInicial + 0.1, 5);
    expect(app.aberturas.at(1).get('distanciaPiso')!.value).toBeNull();
    expect(app.aberturasParaVisualizacao()[1].estilo['bottom']).toBe('0%');
  });

  it('deve reservar a contraverga quando uma janela for posicionada acima da porta', async () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    await aguardarAppPronta(fixture);
    const app = acessarAppParaTeste(fixture);
    app.formularioDimensoes.patchValue({
      comprimento: 4,
      altura: 4,
      codigoMaterial: 'BLOCO_CERAMICO',
    });
    app.adicionarAbertura('PORTA');
    app.adicionarAbertura('JANELA');
    app.aberturas.at(0).patchValue({ largura: 1, altura: 2, centroHorizontal: 2 });
    app.aberturas
      .at(1)
      .patchValue({ largura: 1, altura: 1, centroHorizontal: 2, distanciaPiso: 2.05 });

    expect(app.mensagemConflitoAberturas()).toContain('zonas de verga e contraverga');

    app.aberturas.at(1).patchValue({ distanciaPiso: 2.25 });

    expect(app.mensagemConflitoAberturas()).toBe('');
  });

  it('deve desenhar o quadro da zona técnica maior que a janela', async () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    await aguardarAppPronta(fixture);
    const app = acessarAppParaTeste(fixture);
    app.formularioDimensoes.patchValue({
      comprimento: 4,
      altura: 3,
      codigoMaterial: 'BLOCO_CERAMICO',
    });
    app.adicionarAbertura('JANELA');
    app.aberturas
      .at(0)
      .patchValue({ largura: 1, altura: 1, centroHorizontal: 2, distanciaPiso: 1 });
    fixture.detectChanges();

    const visual = app.aberturasParaVisualizacao()[0];
    expect(Number.parseFloat(visual.estiloZonaReserva['width'])).toBeGreaterThan(
      Number.parseFloat(visual.estilo['width']),
    );
    expect(Number.parseFloat(visual.estiloZonaReserva['height'])).toBeGreaterThan(
      Number.parseFloat(visual.estilo['height']),
    );
    expect(
      (fixture.nativeElement as HTMLElement).querySelector('.zona-reserva-abertura'),
    ).toBeTruthy();
  });

  it('deve manter pilares extremos dentro do comprimento total da parede', async () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    await aguardarAppPronta(fixture);
    const app = acessarAppParaTeste(fixture);
    app.formularioDimensoes.patchValue({
      comprimento: 8,
      altura: 3,
      codigoMaterial: 'BLOCO_CERAMICO',
      pilar: { incluir: true, menorDimensao: 19, unidadeMenorDimensao: 'cm' },
    });

    const pilares = app.pilaresParaVisualizacao();
    expect(pilares).toHaveLength(3);
    expect(pilares[0].estilo).toEqual(expect.objectContaining({ left: '0%', width: '2.375%' }));
    expect(
      Number.parseFloat(pilares[2].estilo['left']) + Number.parseFloat(pilares[2].estilo['width']),
    ).toBeCloseTo(100, 8);
  });

  it('deve aplicar a faixa do pilar às aberturas somente quando o pilar for informado', async () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    await aguardarAppPronta(fixture);
    const app = acessarAppParaTeste(fixture);
    app.formularioDimensoes.patchValue({
      comprimento: 8,
      altura: 3,
      codigoMaterial: 'BLOCO_CERAMICO',
    });
    app.adicionarAbertura('JANELA');
    app.aberturas
      .at(0)
      .patchValue({ largura: 0.6, altura: 1, centroHorizontal: 0.8, distanciaPiso: 1 });
    expect(app.mensagemConflitoAberturas()).toBe('');

    app.formularioDimensoes.controls.pilar.patchValue({ incluir: true, menorDimensao: 19 });
    app.aberturas.at(0).patchValue({ centroHorizontal: 0.8 });

    expect(app.mensagemConflitoAberturas()).toContain('seção física do pilar');
  });

  it('deve preservar 5 cm entre a contraverga e um pilar intermediario', async () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    await aguardarAppPronta(fixture);
    const app = acessarAppParaTeste(fixture);
    app.formularioDimensoes.patchValue({
      comprimento: 8,
      altura: 3,
      codigoMaterial: 'BLOCO_CERAMICO',
    });
    app.formularioDimensoes.controls.viga.patchValue({ largura: 12, fck: 25 });
    app.formularioDimensoes.controls.pilar.patchValue({ incluir: true, menorDimensao: 19 });
    app.adicionarAbertura('JANELA');

    app.aberturas
      .at(0)
      .patchValue({ largura: 1, altura: 1, centroHorizontal: 3, distanciaPiso: 1 });
    expect(app.mensagemConflitoAberturas()).toContain('preservar 5 cm');

    app.aberturas.at(0).patchValue({ centroHorizontal: 2.955 });
    expect(app.mensagemConflitoAberturas()).toBe('');
  });

  it.each(seisPermutacoes)(
    'deve manter tres aberturas validas na permutacao %s',
    async (_ordem, indices) => {
      const fixture = TestBed.createComponent(App);
      fixture.detectChanges();
      await aguardarAppPronta(fixture);
      const app = acessarAppParaTeste(fixture);
      app.formularioDimensoes.patchValue({
        comprimento: 12,
        altura: 3,
        codigoMaterial: 'BLOCO_CERAMICO',
      });
      app.formularioDimensoes.controls.viga.patchValue({ largura: 12, fck: 25 });
      app.formularioDimensoes.controls.pilar.patchValue({ incluir: true, menorDimensao: 19 });
      const cenarios = [
        { tipo: 'PORTA', largura: 0.9, altura: 2.1, centroHorizontal: 1.2, distanciaPiso: 0 },
        { tipo: 'JANELA', largura: 1, altura: 1, centroHorizontal: 6, distanciaPiso: 1 },
        { tipo: 'JANELA', largura: 0.8, altura: 1.2, centroHorizontal: 10, distanciaPiso: 0.8 },
      ] as const;

      for (const indice of indices) {
        const cenario = cenarios[indice];
        app.adicionarAbertura(cenario.tipo);
        app.aberturas.at(app.aberturas.length - 1).patchValue(cenario, { emitEvent: false });
      }

      expect(app.aberturas).toHaveLength(3);
      expect(app.aberturasParaVisualizacao()).toHaveLength(3);
      expect(app.mensagemConflitoAberturas()).toBe('');
    },
  );

  it.each(seisPermutacoes)(
    'deve detectar contraverga junto ao pilar na permutacao %s',
    async (_ordem, indices) => {
      const fixture = TestBed.createComponent(App);
      fixture.detectChanges();
      await aguardarAppPronta(fixture);
      const app = acessarAppParaTeste(fixture);
      app.formularioDimensoes.patchValue({
        comprimento: 12,
        altura: 3,
        codigoMaterial: 'BLOCO_CERAMICO',
      });
      app.formularioDimensoes.controls.viga.patchValue({ largura: 12, fck: 25 });
      app.formularioDimensoes.controls.pilar.patchValue({ incluir: true, menorDimensao: 19 });
      const cenarios = [
        { tipo: 'JANELA', largura: 1, altura: 1, centroHorizontal: 3.35, distanciaPiso: 1 },
        { tipo: 'PORTA', largura: 0.9, altura: 2.1, centroHorizontal: 6, distanciaPiso: 0 },
        { tipo: 'JANELA', largura: 0.8, altura: 1.2, centroHorizontal: 10, distanciaPiso: 0.8 },
      ] as const;

      for (const indice of indices) {
        const cenario = cenarios[indice];
        app.adicionarAbertura(cenario.tipo);
        app.aberturas.at(app.aberturas.length - 1).patchValue(cenario, { emitEvent: false });
      }

      expect(app.mensagemConflitoAberturas()).toContain('preservar 5 cm');
    },
  );

  it('deve impedir janela lateral cuja contraverga atravesse uma porta', async () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    await aguardarAppPronta(fixture);
    const app = acessarAppParaTeste(fixture);
    app.formularioDimensoes.patchValue({
      comprimento: 8,
      altura: 3,
      codigoMaterial: 'BLOCO_CERAMICO',
    });
    app.adicionarAbertura('PORTA');
    app.adicionarAbertura('JANELA');
    app.aberturas.at(0).patchValue({ largura: 0.9, altura: 2.1, centroHorizontal: 3 });
    app.aberturas
      .at(1)
      .patchValue({ largura: 1.2, altura: 1, centroHorizontal: 4.1, distanciaPiso: 0.9 });

    expect(app.mensagemConflitoAberturas()).toContain('zonas de verga e contraverga');

    app.aberturas.at(1).patchValue({ centroHorizontal: 4.6 });

    expect(app.mensagemConflitoAberturas()).toBe('');
  });

  it('deve representar cada abertura adicionada como uma instancia independente', async () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    await aguardarAppPronta(fixture);
    const app = acessarAppParaTeste(fixture);
    app.formularioDimensoes.patchValue({ comprimento: 8, altura: 3 });
    app.adicionarAbertura('JANELA');
    app.adicionarAbertura('JANELA');
    app.aberturas.at(0).patchValue({ largura: 1, altura: 1 });
    app.aberturas.at(1).patchValue({ largura: 1, altura: 1 });
    fixture.detectChanges();

    expect(app.aberturas).toHaveLength(2);
    expect(app.aberturasParaVisualizacao()).toHaveLength(2);
    expect((fixture.nativeElement as HTMLElement).querySelectorAll('.janela-visual')).toHaveLength(
      2,
    );
    expect(app.aberturas.at(0).get('quantidade')).toBeNull();
  });

  it('deve desenhar a viga quando largura e concreto forem informados', async () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    await aguardarAppPronta(fixture);
    const app = acessarAppParaTeste(fixture);
    app.formularioDimensoes.patchValue({
      comprimento: 8,
      altura: 3,
      viga: { largura: 12, fck: 25 },
    });
    fixture.detectChanges();

    expect((fixture.nativeElement as HTMLElement).querySelector('.viga-visual')).toBeTruthy();
    expect(app.vigaConfigurada()).toBe(true);
  });

  it('deve desenhar e remover a laje dentro da altura total da parede', async () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    await aguardarAppPronta(fixture);
    const app = acessarAppParaTeste(fixture);
    app.formularioDimensoes.patchValue({
      comprimento: 8,
      altura: 3,
      viga: { larguraLaje: 3, espessuraLaje: 15, unidadeEspessuraLaje: 'cm' },
    });
    fixture.detectChanges();

    const laje = (fixture.nativeElement as HTMLElement).querySelector(
      '.laje-visual',
    ) as HTMLElement;
    expect(laje).toBeTruthy();
    expect(laje.style.height).toBe('5%');
    expect(app.lajeConfigurada()).toBe(true);

    app.removerDadosLaje();
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).querySelector('.laje-visual')).toBeNull();
  });

  it('deve reservar a espessura da laje antes de posicionar as aberturas', async () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    await aguardarAppPronta(fixture);
    const app = acessarAppParaTeste(fixture);
    app.formularioDimensoes.patchValue({
      comprimento: 8,
      altura: 3,
      viga: { larguraLaje: 3, espessuraLaje: 20, unidadeEspessuraLaje: 'cm' },
    });
    app.adicionarAbertura('JANELA');
    app.aberturas
      .at(0)
      .patchValue({ largura: 1, altura: 1, centroHorizontal: 2, distanciaPiso: 1.75 });

    expect(app.mensagemConflitoAberturas()).toContain('faixa ocupada pela laje');
  });

  it('deve apresentar as aberturas depois da laje no fluxo de preenchimento', async () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    await aguardarAppPronta(fixture);
    const elementos = [
      ...(fixture.nativeElement as HTMLElement).querySelectorAll('.secao-laje, .secao-aberturas'),
    ];

    expect(elementos.map((elemento) => elemento.classList.contains('secao-laje'))).toEqual([
      true,
      false,
    ]);
  });

  it('deve bloquear a análise e manter as aberturas visíveis quando ultrapassarem a parede', async () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    await aguardarAppPronta(fixture);
    const app = acessarAppParaTeste(fixture);
    app.formularioDimensoes.patchValue({ comprimento: 24, altura: 24, espessura: 13 });
    app.adicionarAbertura('PORTA');
    app.adicionarAbertura('JANELA');
    app.aberturas.at(0).patchValue({ largura: 1, altura: 24, quantidade: 1 });
    app.aberturas.at(1).patchValue({ largura: 24, altura: 1, quantidade: 1 });
    fixture.detectChanges();

    app.analisarParede();
    fixture.detectChanges();

    expect(app.mensagemConflitoAberturas()).toContain('ultrapassa os limites');
    expect(app.aberturasParaVisualizacao()).toHaveLength(2);
    expect(analiseGeometricaServiceMock.analisar).not.toHaveBeenCalled();
    expect(
      (fixture.nativeElement as HTMLElement).querySelector('[role="alert"]')?.textContent,
    ).toContain('ultrapassa os limites');
  });
});
