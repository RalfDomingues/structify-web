import { AnaliseGeometricaResponse } from '../../../core/api/analise-geometrica.models';
import { adaptarAnaliseParaCena } from './adaptar-analise-para-cena';

describe('adaptarAnaliseParaCena', () => {
  it('deve representar o caminho completo sem depender do renderizador', () => {
    const cena = adaptarAnaliseParaCena(
      { comprimento: 8, altura: 2.8, espessura: 0.09, material: 'Bloco cerâmico', portas: 1, janelas: 2,
        aberturas: [
          { tipo: 'PORTA', largura: .9, altura: 2.1, quantidade: 1 },
          { tipo: 'JANELA', largura: 1.2, altura: 1.2, quantidade: 2 },
        ] },
      criarAnaliseCompleta(),
    );

    expect(cena.elementos.map((elemento) => elemento.id)).toEqual([
      'parede', 'porta-1', 'janela-2', 'janela-3', 'laje', 'viga-1', 'pilar-1',
    ]);
    expect(cena.vinculos).toEqual(expect.arrayContaining([
      { origemId: 'parede', destinoId: 'viga-1', rotulo: 'transfere peso' },
      { origemId: 'viga-1', destinoId: 'pilar-1', rotulo: 'transfere reação' },
    ]));
    expect(cena.parcelasCarga).toHaveLength(2);
    expect(cena.elementos.find((elemento) => elemento.id === 'viga-1')?.resultados)
      .toEqual(expect.arrayContaining([expect.objectContaining({ rotulo: 'Momento máximo', natureza: 'SOLICITACAO' })]));
    expect(cena.elementos.find((elemento) => elemento.id === 'viga-1')?.resultados.map((resultado) => resultado.rotulo))
      .toEqual(expect.arrayContaining(['Altura estimada antes do arredondamento', 'Cortante máximo', 'Reação no apoio A', 'Reação no apoio B']));
  });

  it('deve manter uma cena válida quando a análise possuir somente a parede', () => {
    const analise = criarAnaliseCompleta();
    analise.resultadoViga = null;
    analise.resultadoPilar = null;

    const cena = adaptarAnaliseParaCena(
      { comprimento: 4, altura: 3, espessura: 0.09, material: 'Bloco cerâmico', portas: 0, janelas: 0 }, analise,
    );

    expect(cena.elementos.map((elemento) => elemento.id)).toEqual(['parede']);
    expect(cena.vinculos).toEqual([]);
    expect(cena.parcelasCarga).toEqual([]);
  });

  it('deve preservar na cena de resultado a geometria configurada para a abertura', () => {
    const cena = adaptarAnaliseParaCena(
      { comprimento: 8, altura: 4, espessura: .09, material: 'Bloco cerâmico', portas: 0, janelas: 1,
        aberturas: [{ tipo: 'JANELA', largura: 2, altura: 1, quantidade: 1, centroHorizontal: 6, distanciaPiso: 2 }] },
      criarAnaliseCompleta(),
    );

    const janela = cena.elementos.find((elemento) => elemento.id === 'janela-1')!;
    expect(janela.posicao).toEqual({ x: 60.5, y: 30.5, largura: 21, altura: 12.5 });
    expect(janela.resultados[0].rastreabilidade.entrada).toContain('centro em 6 m');
    expect(janela.resultados[0].rastreabilidade.entrada).toContain('base em 2 m');
  });

  it('deve desenhar cada painel, viga e pilar retornado pela distribuição', () => {
    const analise = criarAnaliseCompleta();
    const viga = analise.resultadoViga!;
    const pilar = analise.resultadoPilar!;
    analise.distribuicaoEstrutural = {
      codigoRegra: 'PAINEL-GEO-001', quantidadePaineis: 2, quantidadePilares: 3,
      comprimentoAlvo: 4.5, comprimentoMinimoReferencia: 3, comprimentoMaximoReferencia: 7,
      paineis: [
        { indice: 1, inicio: 0, fim: 4, comprimento: 4, resultadoViga: viga },
        { indice: 2, inicio: 4, fim: 8, comprimento: 4, resultadoViga: viga },
      ],
      pilares: [
        { indice: 1, posicaoLongitudinal: 0, classificacao: 'EXTREMIDADE', paineisConectados: [1], resultadoPilar: pilar },
        { indice: 2, posicaoLongitudinal: 4, classificacao: 'INTERMEDIARIO', paineisConectados: [1, 2], resultadoPilar: pilar },
        { indice: 3, posicaoLongitudinal: 8, classificacao: 'EXTREMIDADE', paineisConectados: [2], resultadoPilar: pilar },
      ],
      estadoVerificacaoEstrutural: 'NAO_VERIFICADO', memoriaCalculo: 'Divisão próxima de 4,5 m.', fonte: 'Melo (2013).', limitacoes: 'Preliminar.',
    };

    const cena = adaptarAnaliseParaCena(
      { comprimento: 8, altura: 2.8, espessura: .09, material: 'Bloco cerâmico', portas: 0, janelas: 0 }, analise,
    );

    expect(cena.elementos.filter((elemento) => elemento.tipo === 'PAREDE')).toHaveLength(2);
    expect(cena.elementos.filter((elemento) => elemento.tipo === 'VIGA')).toHaveLength(2);
    expect(cena.elementos.filter((elemento) => elemento.tipo === 'PILAR')).toHaveLength(3);
    expect(cena.elementos.find((elemento) => elemento.id === 'pilar-2')?.resultados
      .find((resultado) => resultado.rotulo === 'Solicitação total de cálculo')?.rastreabilidade.entrada)
      .toContain('Reações das vigas conectadas');
  });

  it('nao deve representar laje ou pilar quando esses elementos nao foram informados', () => {
    const analise = criarAnaliseCompleta();
    analise.resultadoPilar = null;
    analise.resultadoViga!.parcelasCarga = analise.resultadoViga!.parcelasCarga
      .filter((parcela) => !parcela.codigo.startsWith('LAJE_'));
    analise.distribuicaoEstrutural = {
      codigoRegra: 'PAINEL-GEO-001', quantidadePaineis: 1, quantidadePilares: 0,
      comprimentoAlvo: 4.5, comprimentoMinimoReferencia: 3, comprimentoMaximoReferencia: 7,
      paineis: [{ indice: 1, inicio: 0, fim: 8, comprimento: 8, resultadoViga: analise.resultadoViga }],
      pilares: [], estadoVerificacaoEstrutural: 'NAO_VERIFICADO', memoriaCalculo: 'Sem pilares.',
      fonte: 'Melo (2013).', limitacoes: 'Preliminar.',
    };

    const cena = adaptarAnaliseParaCena(
      { comprimento: 8, altura: 2.8, espessura: .09, material: 'Bloco cerâmico', portas: 0, janelas: 0 }, analise,
    );

    expect(cena.elementos.some((elemento) => elemento.tipo === 'VIGA')).toBe(true);
    expect(cena.elementos.some((elemento) => elemento.tipo === 'LAJE')).toBe(false);
    expect(cena.elementos.some((elemento) => elemento.tipo === 'PILAR')).toBe(false);
  });
});

function criarAnaliseCompleta(): AnaliseGeometricaResponse {
  return {
    area: 18, volume: 1.62, areaBruta: 22.4, areaPortas: 1.89, areaJanelas: 2.88,
    areaAberturas: 4.77, areaLiquida: 17.63, memoriaCalculoAberturas: '22,4 - 4,77 = 17,63 m²',
    estimativaMaterial: { codigoMaterial: 'BLOCO_CERAMICO', nomeMaterial: 'Bloco cerâmico', quantidade: 250,
      unidade: 'un', percentualPerda: 5, memoriaCalculo: 'Área líquida × consumo.', aplicavel: true,
      motivoNaoAplicabilidade: '', aviso: '' },
    resultadosRegrasTecnicas: [],
    resultadoViga: {
      codigoRegraGeometrica: 'VIGA-GEO-001', codigoRegraCarga: 'VIGA-CARGA-001', vao: 8, largura: .12,
      alturaEstimadaSemArredondamento: .8, alturaAdotada: .8, fck: 25,
      parcelasCarga: [
        { codigo: 'PAREDE', descricao: 'Parede', valor: 3, unidade: 'kN/m', natureza: 'PERMANENTE', memoriaCalculo: 'Peso / comprimento.' },
        { codigo: 'LAJE_SOBRECARGA', descricao: 'Sobrecarga da laje', valor: 2, unidade: 'kN/m', natureza: 'VARIAVEL', memoriaCalculo: 'Carga × influência.' },
      ],
      cargaCaracteristicaTotal: 5, momentoFletorCaracteristicoMaximo: 40, cortanteCaracteristicoMaximo: 20,
      reacaoApoioA: 20, reacaoApoioB: 20, avisoCargaLaje: null, estadoVerificacaoEstrutural: 'NAO_VERIFICADO',
      memoriaCalculo: 'h = L/10.', fonte: 'Melo (2013).', limitacoes: 'Não verifica resistência.',
    },
    resultadoPilar: {
      codigoRegra: 'PILAR-GEO-001', alturaLivre: 2.8, posicao: 'EXTREMIDADE', menorDimensao: .19, maiorDimensao: .25,
      areaTeorica: .04, areaAdotada: .0475, coeficienteCorrecaoPosicao: 1.5, coeficienteAdicionalGammaN: 1,
      solicitacaoVigaDeCalculo: 28, pesoProprioPilarCaracteristico: 3, solicitacaoTotalDeCalculo: 32.2,
      parcelasSolicitacao: [], estadoVerificacaoEstrutural: 'NAO_VERIFICADO', memoriaCalculo: 'Reação + peso próprio.',
      fonte: 'Melo (2013).', limitacoes: 'Não verifica resistência.',
    },
  };
}
