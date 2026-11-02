import { TestBed } from '@angular/core/testing';
import type { AbstractControl } from '@angular/forms';

import { App } from './app';
import {
  acessarAppParaTeste,
  aguardarAppPronta,
  analiseGeometricaServiceMock,
  exigirSnapshotParedesLivres,
  prepararAppTeste,
} from './suporte-testes-app';
import {
  criarCenaAnalise,
  criarLajeCompartilhadaAnalise,
} from './features/exploracao/modelo-cena/criar-cena-analise';

describe('App: casa e conjunto 3D', () => {
  beforeEach(prepararAppTeste);
  afterEach(() => vi.clearAllMocks());

  it('deve carregar um cenário de demonstração completo', async () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    await aguardarAppPronta(fixture);
    const app = acessarAppParaTeste(fixture);

    app.carregarCenarioDemonstracao();

    expect(app.formularioDimensoes.getRawValue()).toEqual(
      expect.objectContaining({
        comprimento: 8,
        altura: 2.8,
        espessura: 9,
        codigoMaterial: 'BLOCO_CERAMICO',
      }),
    );
    expect(app.aberturas).toHaveLength(3);
    expect(app.aberturas.at(0).getRawValue()).toEqual(
      expect.objectContaining({ tipo: 'JANELA', largura: 1.2, altura: 1.2 }),
    );
    expect(app.aberturas.at(1).getRawValue()).toEqual(
      expect.objectContaining({ tipo: 'PORTA', largura: 0.9, altura: 2.1 }),
    );
    expect(app.aberturas.at(2).getRawValue()).toEqual(
      expect.objectContaining({ tipo: 'JANELA', largura: 1.2, altura: 1.2 }),
    );
    expect(
      app.aberturas.controls.map(
        (abertura: AbstractControl) => abertura.get('centroHorizontal')!.value,
      ),
    ).toEqual([1.775, 4.697, 6.3]);
    expect(app.mensagemConflitoAberturas()).toBe('');
    expect(app.mensagemAnalise()).toContain('Cenário carregado');
  });

  it('mantém o exemplo de fachada no fluxo de parede única', async () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    await aguardarAppPronta(fixture);
    const app = acessarAppParaTeste(fixture);
    const pagina = fixture.nativeElement as HTMLElement;
    const botoes = Array.from(pagina.querySelectorAll<HTMLButtonElement>('button'));
    const fachada = botoes.find((botao) => botao.textContent?.includes('Criar casa 2D exemplo'))!;

    fachada.click();
    expect(app.casa()).toBeNull();
    expect(app.criarSnapshotAtual().schemaVersion).toBe(1);
    expect(botoes.some((botao) => botao.textContent?.includes('Criar casa 3D de exemplo'))).toBe(
      true,
    );
  });

  it('analisa todas as paredes do exemplo 3D e preserva os resultados ao trocar de aba', async () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    await aguardarAppPronta(fixture);
    const app = acessarAppParaTeste(fixture);
    app.carregarModelo3dDemonstracao();
    expect(app.criarSnapshotAtual().schemaVersion).toBe(3);
    expect(app.paredesAdicionais()).toHaveLength(6);
    expect(app.formularioDimensoes.controls.viga.controls.larguraLaje.value).toBe(6);
    expect(app.mensagemConflitoAberturas()).toBe('');
    app.analisarParede();
    await aguardarAppPronta(fixture);
    expect(analiseGeometricaServiceMock.analisar).toHaveBeenCalledTimes(1);
    expect(requisicoesAnaliseConjunto()).toHaveLength(8);
    expect(app.analisesConjunto()).toHaveLength(7);
    const laje = criarLajeCompartilhadaAnalise(
      app.analisesConjunto(),
      app.paredesAdicionais(),
      app.resultadoLajeConjunto(),
      app.solicitacoesVigasCompartilhadas(),
    );
    expect(laje).toMatchObject({ comprimento: 8, profundidade: 6 });
    expect(requisicoesAnaliseConjunto()[0].viga.vaoLaje).toBe(3);
    const cena = criarCenaAnalise(
      app.analisesConjunto(),
      app.paredesAdicionais(),
      laje,
      app.resultadosPilaresCompartilhados(),
      app.configuracaoAnalisada(),
      app.resultadoAnalise(),
    );
    expect(
      cena?.elementos.filter((elemento: { tipo: string }) => elemento.tipo === 'LAJE'),
    ).toHaveLength(1);
    expect(
      requisicoesAnaliseConjunto()
        .slice(1)
        .map((request) => request.viga?.areaInfluenciaLaje),
    ).toEqual([null, null, null, null, null, null, null]);
    expect(
      requisicoesAnaliseConjunto()
        .slice(1)
        .map((request) => request.posicoesApoiosIntermediarios),
    ).toEqual([[4], [3], [2, 4], [3], [4, 6], [3], []]);
    app.selecionarParedeLivre(2);
    expect(app.resultadoAnalise()).toEqual(app.analisesConjunto()[2].resultado);
    expect(app.configuracaoAnalisada()).toEqual(app.analisesConjunto()[2].configuracao);
  });

  it('analisa a malha parcial quando os apoios restantes ainda formam panos completos', async () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    await aguardarAppPronta(fixture);
    const app = acessarAppParaTeste(fixture);
    app.carregarModelo3dDemonstracao();
    app.paredesAdicionais.set(
      app.paredesAdicionais().filter((parede: { id: number }) => parede.id !== 5),
    );
    analiseGeometricaServiceMock.analisar.mockClear();

    app.analisarParede();
    await aguardarAppPronta(fixture);

    expect(requisicoesAnaliseConjunto()).toHaveLength(7);
    expect(requisicoesAnaliseConjunto()[0]).toMatchObject({
      comprimento: 8,
      viga: { areaInfluenciaLaje: 48, vaoLaje: 3 },
    });
    expect(app.analisesConjunto()).toHaveLength(6);
    const laje = criarLajeCompartilhadaAnalise(
      app.analisesConjunto(),
      app.paredesAdicionais(),
      app.resultadoLajeConjunto(),
      app.solicitacoesVigasCompartilhadas(),
    );
    expect(laje?.malhaApoios?.tipo).toBe('GRADE_INTERNA');
    expect(app.mensagemAnalise()).toBe('');
  });

  it('analisa uma casa tipo estúdio fechada sem exigir divisórias internas', async () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    await aguardarAppPronta(fixture);
    const app = acessarAppParaTeste(fixture);
    app.carregarModelo3dDemonstracao();
    app.paredesAdicionais.set(
      app.paredesAdicionais().filter((parede: { id: number }) => parede.id <= 3),
    );
    analiseGeometricaServiceMock.analisar.mockClear();

    app.analisarParede();
    await aguardarAppPronta(fixture);

    expect(app.mensagemAnalise()).toBe('');
    expect(app.analisesConjunto()).toHaveLength(4);
    expect(requisicoesAnaliseConjunto()).toHaveLength(5);
    expect(
      requisicoesAnaliseConjunto()
        .slice(1)
        .map((request) => request.viga?.areaInfluenciaLaje),
    ).toEqual([null, null, null, null]);
  });

  it('persiste o novo comprimento e a altura após redimensionar uma parede secundária no 3D', async () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    await aguardarAppPronta(fixture);
    const app = acessarAppParaTeste(fixture);
    app.carregarModelo3dDemonstracao();
    app.selecionarParedeLivre(1);
    app.aplicarAlteracaoDimensoes({ alvo: 'PAREDE', indice: null, largura: 5, altura: 3 });
    const snapshot = app.criarSnapshotAtual();
    exigirSnapshotParedesLivres(snapshot);
    expect(snapshot.paredesAdicionais[0]).toMatchObject({ fimZ: -5, altura: 3 });
    expect(snapshot.paredesAdicionais[0].valores).toMatchObject({ comprimento: 5, altura: 3 });
  });

  it('preserva a laje compartilhada ao promover uma parede perpendicular à principal', async () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    await aguardarAppPronta(fixture);
    const app = acessarAppParaTeste(fixture);
    app.carregarModelo3dDemonstracao();
    app.excluirParedePrincipal();
    const valores = app.formularioDimensoes.getRawValue();
    expect(valores.comprimento).toBe(6);
    expect(valores.viga.larguraLaje).toBe(8);
    expect(app.criarSnapshotAtual().schemaVersion).toBe(3);
  });

  it('preserva a casa atual se a substituição pelo exemplo for cancelada', async () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    await aguardarAppPronta(fixture);
    const app = acessarAppParaTeste(fixture);
    app.carregarCasaDemonstracao();
    app.formularioDimensoes.controls.altura.setValue(3.1);
    const confirmar = vi.spyOn(globalThis, 'confirm').mockReturnValue(false);
    app.carregarCasaDemonstracao();
    expect(app.formularioDimensoes.controls.altura.value).toBe(3.1);
    expect(app.casa()?.paredes).toHaveLength(4);
    confirmar.mockRestore();
  });

  it('cria o exemplo de quatro paredes com o material de madeira selecionado', async () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    await aguardarAppPronta(fixture);
    const app = acessarAppParaTeste(fixture);
    app.formularioDimensoes.controls.codigoMaterial.setValue('TABUA_E_MATA_JUNTA');
    app.carregarCasaDemonstracao();
    expect(app.casa()?.paredes).toHaveLength(4);
    expect(
      app
        .casa()
        ?.paredes.every(
          (parede: { valores: Record<string, unknown> }) =>
            parede.valores['codigoMaterial'] === 'TABUA_E_MATA_JUNTA',
        ),
    ).toBe(true);
    expect(app.casa()?.paredes[0].aberturas).toHaveLength(3);
    expect(app.casa()?.paredes[1].valores['comprimento']).toBe(6);
  });
});

function requisicoesAnaliseConjunto() {
  return [
    ...analiseGeometricaServiceMock.analisar.mock.calls.map(([request]) => request),
    ...analiseGeometricaServiceMock.analisarLote.mock.calls.flatMap(([requests]) => requests),
  ];
}
