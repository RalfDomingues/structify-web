import {
  aplicarSecoesPilaresCompartilhados,
  deduplicarPilaresCena,
  pilarNoPlano,
  pilaresCoincidentes,
} from './pilares-compartilhados';
import type { CenaAnalise } from './modelo-cena';

describe('pilares compartilhados no modelo', () => {
  it('reconhece um pilar único no canto de duas paredes perpendiculares', () => {
    const principal = pilarNoPlano({
      x: 7.81,
      y: 0,
      z: -0.095,
      comprimento: 0.19,
      altura: 2.8,
      profundidade: 0.19,
      esquematica: false,
    });
    const lateral = pilarNoPlano(
      {
        x: -0.19,
        y: 0,
        z: -0.095,
        comprimento: 0.19,
        altura: 2.8,
        profundidade: 0.19,
        esquematica: false,
      },
      { x: 8, z: 0, rotacaoY: Math.PI / 2 },
    );
    expect(pilaresCoincidentes(principal, lateral)).toBe(true);
  });

  it('reconhece encontro em T e preserva pilares distantes', () => {
    const meio = pilarNoPlano({
      x: 1.905,
      y: 0,
      z: -0.095,
      comprimento: 0.19,
      altura: 2.8,
      profundidade: 0.19,
      esquematica: false,
    });
    const divisoria = pilarNoPlano(
      {
        x: 0,
        y: 0,
        z: -0.095,
        comprimento: 0.19,
        altura: 2.8,
        profundidade: 0.19,
        esquematica: false,
      },
      { x: 2, z: 0, rotacaoY: Math.PI / 2 },
    );
    expect(pilaresCoincidentes(meio, divisoria)).toBe(true);
    expect(pilaresCoincidentes(meio, { ...divisoria, x: 4 })).toBe(false);
  });

  it('mantém uma peça no encontro e redireciona vínculos de ambas as paredes', () => {
    const geometria = {
      x: 1.905,
      y: 0,
      z: -0.095,
      comprimento: 0.19,
      altura: 2.7,
      profundidade: 0.19,
      esquematica: false,
    };
    const elementos = [
      {
        id: 'principal:pilar-2',
        tipo: 'PILAR',
        rotulo: 'Parede principal · Pilar 2',
        geometriaEspacial: geometria,
        resultados: [{ rotulo: 'Reação', valor: '2 kN' }],
        correlacoesAnaliseParede: [{ idParede: null, rotuloParede: 'Parede principal' }],
      },
      {
        id: '1:pilar-1',
        tipo: 'PILAR',
        rotulo: 'Parede 1 · Pilar 1',
        geometriaEspacial: { ...geometria, x: 0 },
        transformacaoConjunto: { x: 2, z: 0, rotacaoY: Math.PI / 2 },
        resultados: [{ rotulo: 'Reação', valor: '3 kN' }],
        correlacoesAnaliseParede: [{ idParede: 1, rotuloParede: 'Parede 1' }],
      },
    ] as unknown as CenaAnalise['elementos'];
    const vinculos = [{ origemId: '1:viga-1', destinoId: '1:pilar-1', rotulo: 'reação' }];
    const parcelasCarga = [
      {
        id: 'carga-1',
        origemId: '1:viga-1',
        destinoId: '1:pilar-1',
        rotulo: 'reação',
        valor: '3 kN',
        natureza: 'PERMANENTE' as const,
      },
    ];
    deduplicarPilaresCena(elementos, vinculos, parcelasCarga);
    expect(elementos).toHaveLength(1);
    expect(elementos[0].volumesCompartilhados).toHaveLength(1);
    expect(
      pilarNoPlano(
        elementos[0].volumesCompartilhados![0].geometria,
        elementos[0].volumesCompartilhados![0].transformacao,
      ).z,
    ).toBeCloseTo(-0.095);
    expect(elementos[0].resultados.map((resultado) => resultado.valor)).toEqual(['2 kN', '3 kN']);
    expect(elementos[0].correlacoesAnaliseParede?.map((correlacao) => correlacao.idParede)).toEqual(
      [null, 1],
    );
    expect(vinculos[0].destinoId).toBe('principal:pilar-2');
    expect(parcelasCarga[0].destinoId).toBe('principal:pilar-2');
  });

  it('recalcula o volume líquido da laje com a seção final do apoio compartilhado', () => {
    const elementos = [
      {
        id: 'laje-compartilhada',
        tipo: 'LAJE',
        rotulo: 'Laje compartilhada',
        posicao: { x: 0, y: 0, largura: 100, altura: 10 },
        geometriaEspacial: {
          x: 0,
          y: 2.7,
          z: -6,
          comprimento: 8,
          altura: 0.1,
          profundidade: 6,
          esquematica: true,
        },
        quantitativoLajeCompartilhada: {
          comprimento: 8,
          profundidade: 6,
          espessura: 0.1,
          materialMadeira: false,
        },
        resultados: [
          {
            rotulo: 'Volume após recortes dos apoios',
            valor: '4.800,00 L',
            natureza: 'QUANTITATIVO',
            grupo: 'QUANTITATIVOS',
            estadoVerificacao: 'NAO_SE_APLICA',
            ordem: 1,
            destaque: 'COMPLEMENTAR',
            rastreabilidade: {
              entrada: '',
              regra: '',
              fonte: '',
              hipotese: '',
              limitacao: '',
            },
          },
        ],
      },
      {
        id: 'pilar-encontro',
        tipo: 'PILAR',
        rotulo: 'Pilar compartilhado',
        fckPilar: 25,
        posicao: { x: 0, y: 0, largura: 1, altura: 1 },
        geometriaEspacial: {
          x: 0.905,
          y: 0,
          z: -0.295,
          comprimento: 0.19,
          altura: 2.8,
          profundidade: 0.19,
          esquematica: false,
        },
        apoioCompartilhado: true,
        resultados: [],
      },
    ] as unknown as CenaAnalise['elementos'];
    const resultado = {
      codigoRegra: 'PILAR-GEO-001',
      alturaLivre: 2.8,
      posicao: 'CANTO',
      menorDimensao: 0.3,
      maiorDimensao: 0.4,
      areaTeorica: 0.12,
      areaAdotada: 0.12,
      coeficienteCorrecaoPosicao: 1,
      coeficienteAdicionalGammaN: 1,
      solicitacaoVigaDeCalculo: 20,
      pesoProprioPilarCaracteristico: 0.84,
      solicitacaoTotalDeCalculo: 28,
      parcelasSolicitacao: [],
      estadoVerificacaoEstrutural: 'NAO_VERIFICADO',
      memoriaCalculo: '',
      fonte: '',
      limitacoes: '',
    };

    aplicarSecoesPilaresCompartilhados(elementos, new Map([['pilar-encontro', resultado]]));

    const laje = elementos[0];
    expect(laje.recortesPlanta).toHaveLength(1);
    expect(laje.resultados[0].valor).toBe('4.788,00 L');
    expect(laje.resultados[0].rastreabilidade.regra).toContain(
      '0,12 m² de seções dos apoios adotadas',
    );
    expect(
      elementos[1].resultados.filter((item) => item.rotulo === 'Volume geométrico de concreto'),
    ).toHaveLength(1);
    expect(
      elementos[1].resultados.find((item) => item.rotulo === 'Consumo estimado de concreto C25')
        ?.valor,
    ).toBe('370,61 L');
  });
});
