import { TestBed } from '@angular/core/testing';

import { App } from './app';
import {
  acessarAppParaTeste,
  aguardarAppPronta,
  analiseGeometricaServiceMock,
  prepararAppTeste,
} from './suporte-testes-app';

describe('App: configuração da estrutura', () => {
  beforeEach(prepararAppTeste);
  afterEach(() => vi.clearAllMocks());

  it('deve usar o comprimento da parede como comprimento automático da laje', async () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    await aguardarAppPronta(fixture);
    const app = acessarAppParaTeste(fixture);

    app.formularioDimensoes.patchValue({
      comprimento: 4,
      altura: 3,
      espessura: 9,
      unidadeEspessura: 'cm',
      codigoMaterial: 'BLOCO_CERAMICO',
      viga: {
        largura: 120,
        unidadeLargura: 'mm',
        fck: 25,
        comprimentoLaje: 500,
        unidadeComprimentoLaje: 'cm',
        larguraLaje: 3000,
        unidadeLarguraLaje: 'mm',
        cargaLajePorArea: 4,
        cargaAdicionalLinear: null,
      },
    });
    app.analisarParede();

    expect(analiseGeometricaServiceMock.analisar).toHaveBeenCalledWith(
      expect.objectContaining({
        viga: {
          largura: null,
          fck: 25,
          cargaLajePorArea: 4,
          areaInfluenciaLaje: 12,
          vaoLaje: 3,
          espessuraLaje: null,
          tipoUsoLaje: null,
          sobrecargaPersonalizadaLaje: null,
          cargaAdicionalLinear: null,
          naturezaCargaAdicional: null,
        },
      }),
    );
  });

  it('deve sincronizar a laje quando o comprimento ou a unidade da parede mudar', async () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    await aguardarAppPronta(fixture);
    const app = acessarAppParaTeste(fixture);
    const formulario = app.formularioDimensoes;

    formulario.patchValue({
      comprimento: 800,
      unidadeComprimento: 'cm',
      codigoMaterial: 'BLOCO_CERAMICO',
      viga: { larguraLaje: 3, unidadeLarguraLaje: 'm' },
    });
    expect(formulario.controls.viga.controls.comprimentoLaje.value).toBe(8);
    expect(formulario.controls.viga.controls.unidadeComprimentoLaje.value).toBe('m');

    formulario.controls.comprimento.setValue(600);
    expect(formulario.controls.viga.controls.comprimentoLaje.value).toBe(6);
    formulario.controls.viga.controls.larguraLaje.setValue(null);
    expect(formulario.controls.viga.controls.comprimentoLaje.value).toBeNull();
  });

  it('deve enviar estrutura e piso de madeira sem campos de concreto', async () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    await aguardarAppPronta(fixture);
    const app = acessarAppParaTeste(fixture);
    app.formularioDimensoes.patchValue({
      comprimento: 8,
      altura: 3,
      espessura: 10,
      codigoMaterial: 'TABUA_E_MATA_JUNTA',
      pilar: { incluir: true, menorDimensao: 19, unidadeMenorDimensao: 'cm' },
      viga: {
        larguraLaje: 3,
        unidadeLarguraLaje: 'm',
        espessuraLaje: 2.5,
        unidadeEspessuraLaje: 'cm',
        tipoUsoLaje: 'RESIDENCIAL_GERAL',
      },
    });
    app.analisarParede();
    expect(analiseGeometricaServiceMock.analisar).toHaveBeenCalledWith(
      expect.objectContaining({
        viga: null,
        estruturaMadeira: {
          pisoSuperior: {
            profundidade: 3,
            espessura: 0.025,
            tipoUso: 'RESIDENCIAL_GERAL',
            sobrecargaPersonalizada: null,
          },
        },
      }),
    );
  });

  it('não deve criar esteios ocultos quando o controle estiver desligado', async () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    await aguardarAppPronta(fixture);
    const app = acessarAppParaTeste(fixture);
    app.formularioDimensoes.patchValue({
      comprimento: 8,
      altura: 3,
      espessura: 10,
      codigoMaterial: 'TABUA_E_MATA_JUNTA',
      pilar: { incluir: false, menorDimensao: 19, unidadeMenorDimensao: 'cm' },
    });
    app.analisarParede();
    expect(analiseGeometricaServiceMock.analisar).toHaveBeenCalledWith(
      expect.not.objectContaining({
        estruturaMadeira: expect.anything(),
      }),
    );
  });

  it('deve ignorar o comprimento legado da laje sem profundidade', async () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    await aguardarAppPronta(fixture);
    const app = acessarAppParaTeste(fixture);
    app.formularioDimensoes.patchValue({
      comprimento: 4,
      altura: 3,
      espessura: 9,
      codigoMaterial: 'BLOCO_CERAMICO',
      viga: { comprimentoLaje: 5, larguraLaje: null, cargaLajePorArea: null },
    });

    app.analisarParede();

    expect(analiseGeometricaServiceMock.analisar).toHaveBeenCalledWith(
      expect.objectContaining({ viga: null }),
    );
  });

  it('deve adotar C25 quando a largura da viga for informada sem concreto', async () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    await aguardarAppPronta(fixture);
    const app = acessarAppParaTeste(fixture);
    app.formularioDimensoes.patchValue({
      comprimento: 4,
      altura: 3,
      espessura: 9,
      codigoMaterial: 'BLOCO_CERAMICO',
      viga: { largura: 12, fck: null },
    });

    app.analisarParede();

    expect(analiseGeometricaServiceMock.analisar).toHaveBeenCalledWith(
      expect.objectContaining({ viga: expect.objectContaining({ fck: 25 }) }),
    );
  });

  it('não deve calcular carga da laje sem suas duas dimensões', async () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    await aguardarAppPronta(fixture);
    const app = acessarAppParaTeste(fixture);
    app.formularioDimensoes.patchValue({
      comprimento: 4,
      altura: 3,
      espessura: 9,
      codigoMaterial: 'BLOCO_CERAMICO',
      viga: { cargaLajePorArea: 4, comprimentoLaje: null, larguraLaje: null },
    });

    app.analisarParede();

    expect(analiseGeometricaServiceMock.analisar).not.toHaveBeenCalled();
    expect(app.mensagemAnalise()).toContain('informe sua profundidade');
  });

  it('deve remover somente os dados da viga e aceitar a análise da parede', async () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    await aguardarAppPronta(fixture);
    const app = acessarAppParaTeste(fixture);
    app.formularioDimensoes.patchValue({
      comprimento: 4,
      altura: 3,
      espessura: 9,
      codigoMaterial: 'BLOCO_CERAMICO',
      viga: { largura: 12, fck: 25 },
    });

    app.removerDadosViga();
    app.analisarParede();

    expect(analiseGeometricaServiceMock.analisar).toHaveBeenCalledWith(
      expect.objectContaining({ viga: null }),
    );
    expect(app.formularioDimensoes.controls.viga.value.largura).toBeNull();
    expect(app.formularioDimensoes.controls.viga.value.fck).toBeNull();
  });

  it('deve remover todos os dados da laje sem alterar a viga', async () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    await aguardarAppPronta(fixture);
    const app = acessarAppParaTeste(fixture);
    app.formularioDimensoes.patchValue({
      viga: { largura: 12, fck: 25, comprimentoLaje: 5, larguraLaje: 3, cargaLajePorArea: 4 },
    });

    app.removerDadosLaje();

    const dados = app.formularioDimensoes.controls.viga.value;
    expect(dados.largura).toBe(12);
    expect(dados.comprimentoLaje).toBeNull();
    expect(dados.larguraLaje).toBeNull();
    expect(dados.cargaLajePorArea).toBeNull();
    expect(app.mensagemConfiguracaoLaje()).toBe('');
  });

  it('deve remover todos os dados do pilar e permitir analisar sem esse elemento', async () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    await aguardarAppPronta(fixture);
    const app = acessarAppParaTeste(fixture);
    app.formularioDimensoes.patchValue({
      comprimento: 4,
      altura: 3,
      espessura: 9,
      codigoMaterial: 'BLOCO_CERAMICO',
      pilar: { alturaLivre: 2.8, menorDimensao: 19 },
    });

    app.removerDadosPilar();
    app.analisarParede();

    expect(app.formularioDimensoes.controls.pilar.getRawValue()).toEqual({
      alturaLivre: null,
      unidadeAlturaLivre: 'm',
      incluir: false,
      menorDimensao: null,
      unidadeMenorDimensao: 'cm',
    });
    expect(app.mensagemConfiguracaoPilar()).toBe('');
    expect(analiseGeometricaServiceMock.analisar).toHaveBeenCalledWith(
      expect.not.objectContaining({ pilar: expect.anything() }),
    );
  });
});
