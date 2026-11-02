import { lastValueFrom, of } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';
import type {
  AnaliseGeometricaRequest,
  AnaliseGeometricaResponse,
  ResultadoDistribuicaoEstrutural,
  ResultadoPisoMadeira,
  SolicitacoesVigasCompartilhadasRequest,
  SolicitacoesVigasCompartilhadasResponse,
} from '../../../core/api/analise-geometrica.models';
import type { AnaliseGeometricaService } from '../../../core/api/analise-geometrica.service';
import type { ParedeAdicionalProjeto } from '../../../core/api/perfis-locais.service';
import { detectarMalhaApoiosLaje } from '../casa/apoios-laje-casa';
import type { RequisicaoParedeConjunto } from './preparar-analise-conjunto';
import { analisarConjunto } from './analisar-conjunto';

function resposta(
  piso: ResultadoPisoMadeira | null,
  distribuicaoEstrutural?: ResultadoDistribuicaoEstrutural,
): AnaliseGeometricaResponse {
  return {
    area: 48,
    volume: 0,
    areaBruta: 48,
    areaPortas: 0,
    areaJanelas: 0,
    areaAberturas: 0,
    areaLiquida: 48,
    memoriaCalculoAberturas: 'Sem aberturas.',
    estimativaMaterial: {
      codigoMaterial: 'TABUA_E_MATA_JUNTA',
      nomeMaterial: 'Madeira',
      quantidade: 0,
      unidade: 'un',
      percentualPerda: 0,
      memoriaCalculo: '',
      aplicavel: false,
      motivoNaoAplicabilidade: 'Sem estimativa.',
      aviso: '',
    },
    resultadosRegrasTecnicas: [],
    distribuicaoEstrutural: distribuicaoEstrutural ?? null,
    casaAraucaria: piso
      ? {
          paineis: [],
          inventarioEstrutura: {
            pecas: [],
            volumeTotal: 0,
            pesoProprioTotal: 0,
            memoriaCalculo: '',
            fonte: '',
            limitacoes: '',
          },
          solicitacoes: {
            baldrames: [],
            frechais: [],
            cargasAxiaisPilares: [],
            estadoVerificacaoEstrutural: 'NAO_VERIFICADO',
            memoriaCalculo: '',
            limitacoes: '',
          },
          pisoSuperior: piso,
          volumeVedacao: 0,
          volumeTotalMadeira: 0,
          fonte: '',
          hipotese: '',
          limitacoes: '',
        }
      : null,
  };
}

describe('analisarConjunto', () => {
  it('conclui a análise de uma mansão de 36 cômodos com 85 paredes de madeira', async () => {
    const aberturas: NonNullable<AnaliseGeometricaRequest['aberturas']> = [
      {
        tipo: 'PORTA',
        largura: 1,
        altura: 2.1,
        quantidade: 1,
        distanciaPiso: 0,
      },
      {
        tipo: 'JANELA',
        largura: 1.2,
        altura: 1.2,
        quantidade: 2,
        distanciaPiso: 1,
      },
    ];
    const request: AnaliseGeometricaRequest = {
      comprimento: 8,
      altura: 3.2,
      espessura: 0.1,
      codigoMaterial: 'TABUA_E_MATA_JUNTA',
      aberturas,
      viga: null,
      estruturaMadeira: {
        larguraPilar: 0.19,
        pisoSuperior: null,
      },
    };
    const configuracao = {
      comprimento: 8,
      altura: 3.2,
      espessura: 0.1,
      material: 'Madeira',
      portas: 1,
      janelas: 2,
      aberturas: [],
    };
    const paredes: ParedeAdicionalProjeto[] = [];
    let id = 1;
    // Malha ortogonal conectada: 9 × 4 cômodos, com vãos de 8 m.
    for (let linha = 0; linha <= 4; linha++)
      for (let coluna = 0; coluna < 9; coluna++)
        paredes.push({
          id: id++,
          eixo: 'X',
          inicioX: coluna * 8,
          inicioZ: linha * 8,
          fimX: (coluna + 1) * 8,
          fimZ: linha * 8,
          baseY: 0,
          altura: 3.2,
          espessura: 0.1,
          sentido: 1,
        });
    for (let coluna = 0; coluna <= 9; coluna++)
      for (let linha = 0; linha < 4; linha++)
        paredes.push({
          id: id++,
          eixo: 'Z',
          inicioX: coluna * 8,
          inicioZ: linha * 8,
          fimX: coluna * 8,
          fimZ: (linha + 1) * 8,
          baseY: 0,
          altura: 3.2,
          espessura: 0.1,
          sentido: 1,
        });
    const requisicoes: RequisicaoParedeConjunto[] = [
      {
        id: null,
        rotulo: 'Parede principal',
        parede: paredes[0],
        configuracao,
        request,
      },
      ...paredes.slice(1).map((parede) => ({
        id: parede.id,
        rotulo: `Parede ${parede.id}`,
        parede,
        configuracao,
        request: { ...request },
      })),
    ];
    const analisarLote = vi.fn((requests: AnaliseGeometricaRequest[]) =>
      of(
        requests.map(() => ({
          status: 200,
          mensagem: null,
          resultado: resposta(null),
          campos: [],
        })),
      ),
    );
    const api = {
      analisarLote,
    } as unknown as AnaliseGeometricaService;

    const resultado = await lastValueFrom(
      analisarConjunto(api, requisicoes, paredes, null, request, request, false),
    );

    expect(paredes).toHaveLength(85);
    expect(api.analisarLote).toHaveBeenCalledTimes(1);
    expect(api.analisarLote).toHaveBeenCalledWith(expect.arrayContaining([request]));
    expect(analisarLote.mock.calls[0][0]).toHaveLength(85);
    expect(resultado.resultados).toHaveLength(85);
    expect(resultado.resultadosPilares.size).toBe(0);
  });

  it('envia a área da malha de madeira à parede apoiada e não atribui área às paredes laterais', async () => {
    const parede = (
      id: number,
      eixo: 'X' | 'Z',
      inicioX: number,
      inicioZ: number,
      fimX: number,
      fimZ: number,
    ): ParedeAdicionalProjeto => ({
      id,
      eixo,
      inicioX,
      inicioZ,
      fimX,
      fimZ,
      baseY: 0,
      altura: 2.8,
      espessura: 0.1,
      sentido: -1,
      valores: { pilar: { incluir: true } },
    });
    const paredes = [
      parede(1, 'X', 8, 0, 8, -6),
      parede(2, 'Z', 8, -6, 0, -6),
      parede(3, 'X', 0, -6, 0, 0),
    ];
    const malha = detectarMalhaApoiosLaje(8, 6, paredes, true, 0.1)!;
    const requestBase: AnaliseGeometricaRequest = {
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
    const requisicoes: RequisicaoParedeConjunto[] = [
      {
        id: null,
        rotulo: 'Parede principal',
        parede: paredes[1],
        configuracao: {
          comprimento: 8,
          altura: 2.8,
          espessura: 0.1,
          material: 'Madeira',
          portas: 0,
          janelas: 0,
          aberturas: [],
        },
        request: requestBase,
      },
      ...paredes.map((item) => ({
        id: item.id,
        rotulo: `Parede ${item.id}`,
        parede: item,
        configuracao: {
          comprimento: item.id === 2 ? 8 : 6,
          altura: 2.8,
          espessura: 0.1,
          material: 'Madeira',
          portas: 0,
          janelas: 0,
          aberturas: [],
        },
        request: { ...requestBase, comprimento: item.id === 2 ? 8 : 6 },
      })),
    ];
    const pisoSuperior: ResultadoPisoMadeira = {
      area: 48,
      espessuraAssoalho: 0.025,
      profundidade: 6,
      volumeAssoalho: 1.2,
      volumeBarrotes: 0,
      volumeTotal: 1.2,
      pesoBarrotesTotal: 0,
      pesoAssoalhoPorArea: 0.125,
      sobrecargaUsoPorArea: 1.5,
      barrotes: [],
      reacoesNoFrechalPorPainel: [],
      estadoVerificacaoEstrutural: 'NAO_VERIFICADO',
      memoriaCalculo: '',
      fonte: 'fixture',
      limitacoes: '',
    };
    const resultadoReferencia = resposta(pisoSuperior);
    const resultadoParede = resposta(null);
    const requestsRecebidos: AnaliseGeometricaRequest[] = [];
    let primeiraChamada = true;
    const api = {
      analisar: vi.fn((request: AnaliseGeometricaRequest) => {
        if (primeiraChamada) {
          primeiraChamada = false;
          return of(resultadoReferencia);
        }
        return of(resultadoParede);
      }),
      analisarLote: vi.fn((requests: AnaliseGeometricaRequest[]) => {
        requestsRecebidos.push(...requests);
        return of(
          requests.map(() => ({
            status: 200,
            mensagem: null,
            resultado: resultadoParede,
            campos: [],
          })),
        );
      }),
    } as unknown as AnaliseGeometricaService;

    await lastValueFrom(
      analisarConjunto(api, requisicoes, paredes, malha, requestBase, requestBase, true),
    );

    expect(malha.panos.map((pano) => pano.area)).toEqual([48]);
    expect(
      requestsRecebidos.map((request) => request.estruturaMadeira?.cargaPisoCompartilhadoVariavel),
    ).toEqual([36, undefined, 36, undefined]);
    expect(requestsRecebidos[0].estruturaMadeira).toMatchObject({
      cargaPisoCompartilhadoPermanente: 3,
      cargaPisoCompartilhadoVariavel: 36,
      pisoSuperior: null,
    });
    expect(requestsRecebidos[2].estruturaMadeira).toMatchObject({
      cargaPisoCompartilhadoPermanente: 3,
      cargaPisoCompartilhadoVariavel: 36,
      pisoSuperior: null,
    });
    for (const indice of [1, 3]) {
      expect(requestsRecebidos[indice].estruturaMadeira?.pisoSuperior).toBeNull();
      expect(
        requestsRecebidos[indice].estruturaMadeira?.cargaPisoCompartilhadoPermanente,
      ).toBeUndefined();
    }
    expect(
      [requestsRecebidos[0], requestsRecebidos[2]].reduce(
        (soma, request) => soma + (request.estruturaMadeira?.cargaPisoCompartilhadoVariavel ?? 0),
        0,
      ),
    ).toBe(72);
  });

  it('encaminha ao endpoint de vigas compartilhadas os perfis gerados pela malha de concreto', async () => {
    const parede = (
      id: number,
      eixo: 'X' | 'Z',
      inicioX: number,
      inicioZ: number,
      fimX: number,
      fimZ: number,
    ): ParedeAdicionalProjeto => ({
      id,
      eixo,
      inicioX,
      inicioZ,
      fimX,
      fimZ,
      baseY: 0,
      altura: 2.8,
      espessura: 0.1,
      sentido: -1,
      valores: { pilar: { incluir: true } },
    });
    const paredes = [
      parede(1, 'X', 8, 0, 8, -6),
      parede(2, 'Z', 8, -6, 0, -6),
      parede(3, 'X', 0, -6, 0, 0),
    ];
    const malha = detectarMalhaApoiosLaje(8, 6, paredes, false, 0.1)!;
    const viga = {
      largura: 0.19,
      fck: 25,
      cargaLajePorArea: 2,
      areaInfluenciaLaje: 48,
      vaoLaje: 6,
      espessuraLaje: 0.15,
      tipoUsoLaje: 'RESIDENCIAL_GERAL',
      sobrecargaPersonalizadaLaje: null,
      cargaAdicionalLinear: null,
      naturezaCargaAdicional: null,
    };
    const request: AnaliseGeometricaRequest = {
      comprimento: 8,
      altura: 2.8,
      espessura: 0.1,
      codigoMaterial: 'BLOCO_CERAMICO',
      aberturas: [],
      viga,
      pilar: null,
    };
    const requisicoes: RequisicaoParedeConjunto[] = [
      {
        id: null,
        rotulo: 'Parede principal',
        parede: paredes[1],
        configuracao: {
          comprimento: 8,
          larguraLaje: 6,
          altura: 2.8,
          espessura: 0.1,
          material: 'Concreto',
          portas: 0,
          janelas: 0,
          aberturas: [],
        },
        request,
      },
      ...paredes.map((item) => ({
        id: item.id,
        rotulo: `Parede ${item.id}`,
        parede: item,
        configuracao: {
          comprimento: item.id === 2 ? 8 : 6,
          larguraLaje: 6,
          altura: 2.8,
          espessura: 0.1,
          material: 'Concreto',
          portas: 0,
          janelas: 0,
          aberturas: [],
        },
        request,
      })),
    ];
    const distribuicao: ResultadoDistribuicaoEstrutural = {
      codigoRegra: 'fixture',
      quantidadePaineis: 1,
      quantidadePilares: 0,
      comprimentoAlvo: 8,
      comprimentoMinimoReferencia: 8,
      comprimentoMaximoReferencia: 8,
      paineis: [
        {
          indice: 0,
          inicio: 0,
          fim: 8,
          comprimento: 8,
          resultadoViga: {
            codigoRegraGeometrica: 'fixture',
            codigoRegraCarga: 'fixture',
            vao: 8,
            largura: 0.19,
            alturaEstimadaSemArredondamento: 0.8,
            alturaAdotada: 0.8,
            fck: 25,
            parcelasCarga: [
              {
                codigo: 'LAJE_PERMANENTE_FIXTURE',
                descricao: 'Permanente da laje',
                valor: 12,
                unidade: 'kN/m',
                natureza: 'PERMANENTE',
                memoriaCalculo: '',
              },
              {
                codigo: 'LAJE_VARIAVEL_FIXTURE',
                descricao: 'Variável da laje',
                valor: 18,
                unidade: 'kN/m',
                natureza: 'VARIAVEL',
                memoriaCalculo: '',
              },
            ],
            cargaCaracteristicaTotal: 0,
            momentoFletorCaracteristicoMaximo: 0,
            cortanteCaracteristicoMaximo: 0,
            reacaoApoioA: 0,
            reacaoApoioB: 0,
            avisoCargaLaje: null,
            estadoVerificacaoEstrutural: 'NAO_VERIFICADO',
            memoriaCalculo: '',
            fonte: 'fixture',
            limitacoes: '',
          },
        },
      ],
      pilares: [],
      estadoVerificacaoEstrutural: 'NAO_VERIFICADO',
      memoriaCalculo: '',
      fonte: 'fixture',
      limitacoes: '',
    };
    const referencia = resposta(null, distribuicao);
    const paredeResponse = resposta(null);
    const analisar = vi.fn().mockReturnValue(of(paredeResponse));
    analisar.mockReturnValueOnce(of(referencia));
    const requestsVigas: SolicitacoesVigasCompartilhadasRequest[] = [];
    const calcularVigas = vi.fn((requestVigas: SolicitacoesVigasCompartilhadasRequest) => {
      requestsVigas.push(requestVigas);
      const respostaVigas: SolicitacoesVigasCompartilhadasResponse = { tramos: [] };
      return of(respostaVigas);
    });
    const api = {
      analisar,
      analisarLote: vi.fn((requests: AnaliseGeometricaRequest[]) =>
        of(
          requests.map(() => ({
            status: 200,
            mensagem: null,
            resultado: paredeResponse,
            campos: [],
          })),
        ),
      ),
      calcularSolicitacoesVigasCompartilhadas: calcularVigas,
    } as unknown as AnaliseGeometricaService;

    await lastValueFrom(analisarConjunto(api, requisicoes, paredes, malha, request, request, true));

    expect(calcularVigas).toHaveBeenCalledOnce();
    const requestVigas = requestsVigas[0];
    const areasTributarias = requestVigas.tramos
      .map(
        (tramo) =>
          tramo.trechos.reduce(
            (soma, trecho) =>
              soma +
              ((trecho.variavelInicio + trecho.variavelFim) * (trecho.fim - trecho.inicio)) / 2,
            0,
          ) / 3,
      )
      .sort((a, b) => a - b);
    expect(areasTributarias).toHaveLength(4);
    [9, 9, 15, 15].forEach((area, indice) => expect(areasTributarias[indice]).toBeCloseTo(area, 8));
    const cargaVariavelTotal = areasTributarias.reduce((total, area) => total + area * 3, 0);
    expect(cargaVariavelTotal).toBeCloseTo(3 * 8 * 6, 8);
  });
});
