import {
  correlacionarParedesAnalisadas,
  consolidarMateriaisConjunto,
  distribuirCargaDaLaje,
  resumirConjunto,
  semDistribuirCargaDaLaje,
  type AnaliseParedeConjunto,
} from './analise-conjunto';
import type {
  AnaliseGeometricaRequest,
  AnaliseGeometricaResponse,
} from '../../../core/api/analise-geometrica.models';
import type { MalhaApoiosLaje } from '../casa/apoios-laje-casa';
import type { CenaAnalise } from '../../exploracao/modelo-cena/modelo-cena';
import type { RequisicaoParedeConjunto } from './preparar-analise-conjunto';

describe('análise do conjunto', () => {
  it('mantém a requisição efetiva, a resposta e o aviso vinculados à parede correta', () => {
    const configuracao = { comprimento: 8 } as AnaliseParedeConjunto['configuracao'];
    const requestEfetivo = { comprimento: 8, posicoesApoiosIntermediarios: [2, 6] };
    const resultado = { areaLiquida: 21 } as AnaliseGeometricaResponse;
    const avisos = ['Apoio intermediário em 4 m omitido após conflito com abertura.'];
    const requisicoes = [
      { id: 6, rotulo: 'Parede 6', configuracao, parede: {}, request: { comprimento: 8 } },
    ] as unknown as RequisicaoParedeConjunto[];

    const [analise] = correlacionarParedesAnalisadas(
      requisicoes,
      [requestEfetivo as unknown as AnaliseGeometricaRequest],
      [resultado],
      [avisos],
      ['APOIO'],
    );

    expect(analise).toMatchObject({
      id: 6,
      rotulo: 'Parede 6',
      requestEfetivo,
      resultado,
      avisos,
      funcao: 'APOIO',
    });
  });

  it('atribui um quarto da área da laje de concreto a cada parede', () => {
    const principal = {
      comprimento: 8,
      altura: 2.8,
      espessura: 0.09,
      codigoMaterial: 'BLOCO_CERAMICO',
      aberturas: [],
      viga: {
        largura: 0.19,
        fck: 25,
        cargaLajePorArea: 4,
        areaInfluenciaLaje: 48,
        vaoLaje: 6,
        espessuraLaje: 0.1,
        tipoUsoLaje: 'RESIDENCIAL_GERAL',
        sobrecargaPersonalizadaLaje: null,
        cargaAdicionalLinear: null,
        naturezaCargaAdicional: null,
      },
    };
    const secundaria = {
      ...principal,
      comprimento: 6,
      viga: { ...principal.viga, areaInfluenciaLaje: null, vaoLaje: null, espessuraLaje: null },
    };
    const distribuida = distribuirCargaDaLaje(
      secundaria,
      principal,
      {} as AnaliseGeometricaResponse,
      4,
    );
    expect(distribuida.viga).toMatchObject({
      areaInfluenciaLaje: 12,
      vaoLaje: 6,
      espessuraLaje: 0.1,
      cargaLajePorArea: 4,
    });
  });
  it('distribui áreas tributárias a seis apoios e não entrega carga à divisória', () => {
    const principal = {
      comprimento: 8,
      altura: 2.8,
      espessura: 0.09,
      codigoMaterial: 'BLOCO_CERAMICO',
      aberturas: [],
      viga: {
        largura: 0.3,
        fck: 25,
        cargaLajePorArea: 5,
        areaInfluenciaLaje: 48,
        vaoLaje: 3,
        espessuraLaje: 0.15,
        tipoUsoLaje: 'RESIDENCIAL_GERAL',
        sobrecargaPersonalizadaLaje: null,
        cargaAdicionalLinear: null,
        naturezaCargaAdicional: null,
      },
    };
    const areas = [7.5, 4.5, 7.5, 4.5, 15, 9, 0];
    const distribuidas = areas.map((area) =>
      distribuirCargaDaLaje(principal, principal, {} as AnaliseGeometricaResponse, 7, area),
    );
    expect(distribuidas.map((item) => item.viga?.areaInfluenciaLaje)).toEqual([
      7.5,
      4.5,
      7.5,
      4.5,
      15,
      9,
      null,
    ]);
    expect(distribuidas[6].viga?.cargaLajePorArea).toBeNull();
    expect(distribuidas.slice(0, 6).every((item) => item.viga?.vaoLaje === 3)).toBe(true);
    expect(areas.reduce((soma, area) => soma + area, 0)).toBe(48);
  });
  it('divide as ações de piso de madeira mantendo só uma referência completa', () => {
    const request = {
      comprimento: 8,
      altura: 2.8,
      espessura: 0.1,
      codigoMaterial: 'TABUA_E_MATA_JUNTA',
      aberturas: [],
      viga: null,
      estruturaMadeira: {
        larguraPilar: 0.19,
        pisoSuperior: {
          profundidade: 6,
          espessura: 0.025,
          tipoUso: 'RESIDENCIAL_GERAL',
          sobrecargaPersonalizada: null,
        },
      },
    };
    const resultado = {
      casaAraucaria: {
        pisoSuperior: {
          area: 48,
          pesoAssoalhoPorArea: 0.125,
          sobrecargaUsoPorArea: 1.5,
          pesoBarrotesTotal: 0.48,
          barrotes: [{ solicitacao: { cargaLinearPesoProprio: 0.08, vao: 6 } }],
        },
      },
    } as unknown as AnaliseGeometricaResponse;
    const distribuida = distribuirCargaDaLaje(request, request, resultado, 4);
    expect(distribuida.estruturaMadeira).toMatchObject({
      pisoSuperior: null,
      cargaPisoCompartilhadoPermanente: 1.62,
      cargaPisoCompartilhadoVariavel: 18,
    });
  });
  it('retira cargas de laje e piso das análises individuais sem retirar a viga', () => {
    const concreto = semDistribuirCargaDaLaje({
      comprimento: 8,
      altura: 2.8,
      espessura: 0.09,
      codigoMaterial: 'BLOCO_CERAMICO',
      aberturas: [],
      pilar: null,
      viga: {
        largura: 0.6,
        fck: 25,
        cargaLajePorArea: 4,
        areaInfluenciaLaje: 48,
        vaoLaje: 6,
        espessuraLaje: 0.1,
        tipoUsoLaje: 'RESIDENCIAL_GERAL',
        sobrecargaPersonalizadaLaje: null,
        cargaAdicionalLinear: null,
        naturezaCargaAdicional: null,
      },
    });
    expect(concreto.viga).toMatchObject({
      largura: 0.6,
      fck: 25,
      cargaLajePorArea: null,
      areaInfluenciaLaje: null,
      vaoLaje: null,
    });
    const madeira = semDistribuirCargaDaLaje({
      comprimento: 8,
      altura: 2.8,
      espessura: 0.1,
      codigoMaterial: 'TABUA_E_MATA_JUNTA',
      aberturas: [],
      viga: null,
      estruturaMadeira: {
        larguraPilar: 0.19,
        pisoSuperior: {
          profundidade: 6,
          espessura: 0.025,
          tipoUso: 'RESIDENCIAL_GERAL',
          sobrecargaPersonalizada: null,
        },
      },
    });
    expect(madeira.estruturaMadeira?.pisoSuperior).toBeNull();
  });
  it('soma áreas e materiais da API sem misturar unidades', () => {
    const analises = [
      {
        id: null,
        rotulo: 'Parede principal',
        resultado: {
          areaBruta: 20,
          areaLiquida: 17,
          areaAberturas: 3,
          consolidacaoMateriais: {
            totais: [
              { material: 'Bloco', unidade: 'un', quantidade: 100 },
              { material: 'Argamassa', unidade: 'm³', quantidade: 0.2 },
            ],
          },
        },
      },
      {
        id: 1,
        rotulo: 'Parede 1',
        resultado: {
          areaBruta: 10,
          areaLiquida: 9,
          areaAberturas: 1,
          consolidacaoMateriais: {
            totais: [
              { material: 'Bloco', unidade: 'un', quantidade: 50 },
              { material: 'Argamassa', unidade: 'L', quantidade: 100 },
            ],
          },
        },
      },
    ] as unknown as AnaliseParedeConjunto[];
    expect(resumirConjunto(analises)).toEqual({
      areaBruta: 30,
      areaLiquida: 26,
      areaAberturas: 4,
      materiais: [
        { material: 'Bloco', unidade: 'un', quantidade: 150 },
        { material: 'Argamassa', unidade: 'm³', quantidade: 0.2 },
        { material: 'Argamassa', unidade: 'L', quantidade: 100 },
      ],
    });
  });
  it('leva as parcelas de todas as paredes ao quantitativo final com origem rastreável', () => {
    const analises = [
      {
        id: null,
        rotulo: 'Parede principal',
        resultado: {
          consolidacaoMateriais: {
            totais: [
              {
                material: 'Bloco',
                unidade: 'un',
                quantidade: 100,
                parcelas: [
                  {
                    origem: 'Vedação',
                    quantidade: 100,
                    memoriaCalculo: 'A',
                    fonte: 'API',
                    politicaPerdas: '5%',
                  },
                ],
              },
            ],
            volumesSemComposicao: [],
            limitacao: 'Sem laje compartilhada',
          },
        },
      },
      {
        id: 1,
        rotulo: 'Parede 1',
        resultado: {
          consolidacaoMateriais: {
            totais: [
              {
                material: 'Bloco',
                unidade: 'un',
                quantidade: 50,
                parcelas: [
                  {
                    origem: 'Vedação',
                    quantidade: 50,
                    memoriaCalculo: 'B',
                    fonte: 'API',
                    politicaPerdas: '5%',
                  },
                ],
              },
            ],
            volumesSemComposicao: [],
            limitacao: 'Sem laje compartilhada',
          },
        },
      },
    ] as unknown as AnaliseParedeConjunto[];
    const consolidacao = consolidarMateriaisConjunto(analises);
    expect(consolidacao?.totais[0].quantidade).toBe(150);
    expect(consolidacao?.totais[0].parcelas.map((parcela) => parcela.origem)).toEqual([
      'Parede principal · Vedação',
      'Parede 1 · Vedação',
    ]);
    expect(consolidacao?.limitacao).toBe('Sem laje compartilhada');
  });
  it('inclui o assoalho e os barrotes compartilhados uma única vez', () => {
    const parcela = {
      origem: 'Piso',
      quantidade: 48,
      memoriaCalculo: '8 × 6',
      fonte: 'API',
      politicaPerdas: 'Sem perdas',
    };
    const laje = {
      casaAraucaria: { pisoSuperior: { area: 48 } },
      consolidacaoMateriais: {
        totais: [
          {
            material: 'Tábuas de assoalho superior',
            unidade: 'm²',
            quantidade: 48,
            parcelas: [parcela],
          },
          {
            material: 'Barrotes do piso superior',
            unidade: 'm',
            quantidade: 96,
            parcelas: [{ ...parcela, quantidade: 96 }],
          },
          { material: 'Vedação', unidade: 'm²', quantidade: 20, parcelas: [parcela] },
        ],
        volumesSemComposicao: [],
        limitacao: '',
      },
    } as unknown as AnaliseGeometricaResponse;
    const consolidacao = consolidarMateriaisConjunto([], laje);
    expect(consolidacao?.totais.map((total) => [total.material, total.quantidade])).toEqual([
      ['Tábuas de assoalho superior', 48],
      ['Barrotes do piso superior', 96],
    ]);
    const malha = {
      panos: [
        { eixoBarrotes: 'Z', largura: 4, profundidade: 3 },
        { eixoBarrotes: 'X', largura: 2, profundidade: 3 },
      ],
    } as MalhaApoiosLaje;
    const comTrechos = consolidarMateriaisConjunto([], laje, malha);
    expect(
      comTrechos?.totais
        .filter((total) => total.material === 'Barrotes do piso superior')
        .map((total) => [total.unidade, total.quantidade]),
    ).toEqual([
      ['m', 96],
      ['un', 14],
    ]);
  });
  it('inclui somente a parcela da laje de concreto compartilhada no total do conjunto', () => {
    const parcela = {
      origem: 'Laje (faixa de influência)',
      quantidade: 7941.6,
      memoriaCalculo: '48 × 0,15 × 1,103',
      fonte: 'SINAPI',
      politicaPerdas: '10,3%',
    };
    const referencia = {
      consolidacaoMateriais: {
        totais: [
          {
            material: 'Concreto usinado bombeável C25',
            unidade: 'L',
            quantidade: 9000,
            parcelas: [parcela, { ...parcela, origem: 'Viga 1', quantidade: 1058.4 }],
          },
        ],
        volumesSemComposicao: [],
        limitacao: '',
      },
    } as unknown as AnaliseGeometricaResponse;
    const consolidacao = consolidarMateriaisConjunto([], referencia);
    expect(consolidacao?.totais).toHaveLength(1);
    expect(consolidacao?.totais[0].quantidade).toBe(7941.6);
    expect(consolidacao?.totais[0].parcelas.map((item) => item.origem)).toEqual([
      'Laje compartilhada · Laje (faixa de influência)',
    ]);
  });
  it('conta uma vez cada esteio físico e substitui a referência dos barrotes pelos trechos', () => {
    const parcela = (origem: string, quantidade: number) => ({
      origem,
      quantidade,
      memoriaCalculo: 'Referência',
      fonte: 'API',
      politicaPerdas: 'Sem perdas',
    });
    const analises = [0, 1].map((indice) => ({
      rotulo: `Parede ${indice}`,
      resultado: {
        consolidacaoMateriais: {
          totais: [
            {
              material: 'Esteios de madeira',
              unidade: 'un',
              quantidade: 2,
              parcelas: [parcela('Esteios', 2)],
            },
            {
              material: 'Tábuas de fechamento',
              unidade: 'un',
              quantidade: 10,
              parcelas: [parcela('Parede', 10)],
            },
          ],
          volumesSemComposicao: [],
          limitacao: '',
        },
      },
    })) as unknown as AnaliseParedeConjunto[];
    const laje = {
      casaAraucaria: { pisoSuperior: { area: 12 } },
      consolidacaoMateriais: {
        totais: [
          {
            material: 'Barrotes do piso superior',
            unidade: 'un',
            quantidade: 4,
            parcelas: [parcela('Piso', 4)],
          },
        ],
        volumesSemComposicao: [],
        limitacao: '',
      },
    } as unknown as AnaliseGeometricaResponse;
    const malha = {
      panos: [
        { eixoBarrotes: 'Z', largura: 2, profundidade: 3 },
        { eixoBarrotes: 'X', largura: 2, profundidade: 3 },
      ],
    } as MalhaApoiosLaje;
    const cena = {
      elementos: [0, 1, 2].map((indice) => ({
        id: `pilar-${indice}`,
        tipo: 'PILAR',
        rotulo: `Esteio ${indice}`,
      })),
    } as CenaAnalise;
    const total = consolidarMateriaisConjunto(analises, laje, malha, cena)!;
    expect(total.totais.find((item) => item.material === 'Esteios de madeira')?.quantidade).toBe(3);
    expect(total.totais.find((item) => item.material === 'Tábuas de fechamento')?.quantidade).toBe(
      20,
    );
    expect(
      total.totais
        .filter((item) => item.material === 'Barrotes do piso superior')
        .map((item) => [item.unidade, item.quantidade]),
    ).toEqual([['un', 10]]);
    expect(
      total.totais
        .flatMap((item) => item.parcelas)
        .filter((item) => item.origem.includes('Trechos representados')),
    ).toHaveLength(1);
    for (const item of total.totais) {
      expect(item.parcelas.reduce((soma, parcela) => soma + parcela.quantidade, 0)).toBeCloseTo(
        item.quantidade,
        6,
      );
    }
  });
  it('troca pilares repetidos pelas seções únicas e inclui vigas superiores no C25', () => {
    const parcela = (origem: string, quantidade: number) => ({
      origem,
      quantidade,
      memoriaCalculo: 'API',
      fonte: 'SINAPI',
      politicaPerdas: '10,3%',
    });
    const analises = [0, 1].map((indice) => ({
      rotulo: `Parede ${indice}`,
      requestEfetivo: { viga: { fck: 25 } },
      resultado: {
        consolidacaoMateriais: {
          totais: [
            {
              material: 'Concreto usinado bombeável C25',
              unidade: 'L',
              quantidade: 500,
              parcelas: [parcela('Viga 1', 300), parcela('Pilar 1', 200)],
            },
          ],
          volumesSemComposicao: [],
          limitacao: '',
        },
      },
    })) as unknown as AnaliseParedeConjunto[];
    const cena = {
      elementos: [
        {
          id: 'pilar-unico',
          tipo: 'PILAR',
          rotulo: 'Pilar compartilhado',
          fckPilar: 25,
          resultadoPilar: { areaAdotada: 0.04, alturaLivre: 2.5 },
        },
        {
          id: 'viga-topo-1',
          tipo: 'VIGA',
          rotulo: 'Viga superior 1',
          geometriaEspacial: { comprimento: 4, altura: 0.5, profundidade: 0.2 },
        },
        {
          id: 'viga-topo-2',
          tipo: 'VIGA',
          rotulo: 'Viga superior 2',
          geometriaEspacial: { comprimento: 3, altura: 0.4, profundidade: 0.2 },
        },
      ],
    } as CenaAnalise;
    const total = consolidarMateriaisConjunto(analises, null, null, cena)!;
    const concreto = total.totais.find(
      (item) => item.material === 'Concreto usinado bombeável C25',
    )!;
    expect(concreto.quantidade).toBeCloseTo(600 + (0.1 + 0.4 + 0.24) * 1103, 6);
    expect(concreto.parcelas.filter((item) => item.origem.includes('Pilar'))).toHaveLength(1);
    expect(concreto.parcelas.filter((item) => item.origem.includes('Viga superior'))).toHaveLength(
      2,
    );
    expect(concreto.parcelas.reduce((soma, item) => soma + item.quantidade, 0)).toBeCloseTo(
      concreto.quantidade,
      6,
    );
  });
  it('não atribui consumo C25 a viga de outra classe de concreto', () => {
    const analises = [
      {
        rotulo: 'Parede principal',
        requestEfetivo: { viga: { fck: 30 } },
        resultado: {
          consolidacaoMateriais: { totais: [], volumesSemComposicao: [], limitacao: '' },
        },
      },
    ] as unknown as AnaliseParedeConjunto[];
    const cena = {
      elementos: [
        {
          id: 'viga-topo-1',
          tipo: 'VIGA',
          rotulo: 'Viga superior',
          geometriaEspacial: { comprimento: 4, altura: 0.5, profundidade: 0.2 },
        },
      ],
    } as CenaAnalise;
    const total = consolidarMateriaisConjunto(analises, null, null, cena)!;
    expect(
      total.totais.find((item) => item.material === 'Concreto usinado bombeável C25'),
    ).toBeUndefined();
    expect(total.volumesSemComposicao).toEqual([
      expect.objectContaining({
        elemento: 'Vigas superiores compartilhadas · Viga superior',
        volume: 0.4,
      }),
    ]);
  });
});
