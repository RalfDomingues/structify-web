import type {
  AnaliseGeometricaRequest,
  AnaliseGeometricaResponse,
  AberturaRequest,
  ConsolidacaoMateriais,
} from '../../../core/api/analise-geometrica.models';
import type { ParedeAdicionalProjeto } from '../../../core/api/perfis-locais.service';
import { aberturasParedeAdicional } from '../casa/geometria-parede-adicional';
import type { MalhaApoiosLaje } from '../casa/apoios-laje-casa';
import { mapearAnalise } from './mapear-analise';
import type { ValoresFormularioAnalise } from './formulario-analise';
import type { AnaliseParedeConjunto, ConfiguracaoAnalisada } from '../modelos-analise';
import type { RequisicaoParedeConjunto } from './preparar-analise-conjunto';
import type { CenaAnalise } from '../../exploracao/modelo-cena/modelo-cena';
import { consumoConcretoC25Litros } from './consumo-concreto-c25';

export type { AnaliseParedeConjunto } from '../modelos-analise';

export function mapearParedeAdicionalParaAnalise(
  parede: ParedeAdicionalProjeto,
  nomeMaterial: string,
): { configuracao: ConfiguracaoAnalisada; request: AnaliseGeometricaRequest } {
  const aberturas: AberturaRequest[] = aberturasParedeAdicional(parede).map((abertura) => ({
    tipo: abertura.tipo,
    largura: abertura.largura,
    altura: abertura.altura,
    quantidade: 1,
    centroHorizontal: abertura.centroHorizontal,
    distanciaPiso: abertura.distanciaPiso,
  }));
  return mapearAnalise(
    parede.valores as unknown as ValoresFormularioAnalise,
    aberturas,
    nomeMaterial,
    parede.valores?.['codigoMaterial'] === 'TABUA_E_MATA_JUNTA',
  );
}

export function semDistribuirCargaDaLaje(
  request: AnaliseGeometricaRequest,
): AnaliseGeometricaRequest {
  return {
    ...request,
    viga: request.viga
      ? {
          ...request.viga,
          cargaLajePorArea: null,
          areaInfluenciaLaje: null,
          vaoLaje: null,
          espessuraLaje: null,
          tipoUsoLaje: null,
          sobrecargaPersonalizadaLaje: null,
        }
      : null,
    ...(request.estruturaMadeira
      ? { estruturaMadeira: { ...request.estruturaMadeira, pisoSuperior: null } }
      : {}),
  };
}

/** Mantém cada request efetivo ligado à resposta, ao ID e aos avisos da mesma parede. */
export function correlacionarParedesAnalisadas(
  requisicoes: RequisicaoParedeConjunto[],
  requestsEfetivos: AnaliseGeometricaRequest[],
  resultados: AnaliseGeometricaResponse[],
  avisos: string[][],
  funcoes: Array<AnaliseParedeConjunto['funcao']> = [],
): AnaliseParedeConjunto[] {
  if (
    requestsEfetivos.length !== requisicoes.length ||
    resultados.length !== requisicoes.length ||
    avisos.length !== requisicoes.length ||
    (funcoes.length && funcoes.length !== requisicoes.length)
  ) {
    throw new Error(
      'Não foi possível correlacionar as requisições e respostas de todas as paredes.',
    );
  }
  return requisicoes.map((item, indice) => ({
    id: item.id,
    rotulo: item.rotulo,
    funcao: funcoes[indice],
    configuracao: item.configuracao,
    requestEfetivo: requestsEfetivos[indice],
    resultado: resultados[indice],
    avisos: avisos[indice],
  }));
}

/** Transfere somente a área tributária declarada para o apoio desta parede. */
export function distribuirCargaDaLaje(
  request: AnaliseGeometricaRequest,
  principal: AnaliseGeometricaRequest,
  resultadoLaje: AnaliseGeometricaResponse,
  numeroParedes: number,
  areaTributaria?: number,
): AnaliseGeometricaRequest {
  const areaTotal =
    principal.viga?.areaInfluenciaLaje ?? resultadoLaje.casaAraucaria?.pisoSuperior?.area ?? 0;
  const area = areaTributaria ?? (numeroParedes === 4 ? areaTotal / 4 : 0);
  if (!(area > 0) || request.codigoMaterial !== principal.codigoMaterial) {
    return semDistribuirCargaDaLaje(request);
  }
  if (principal.viga?.areaInfluenciaLaje != null && request.viga) {
    return {
      ...request,
      viga: {
        ...request.viga,
        cargaLajePorArea: principal.viga.cargaLajePorArea,
        areaInfluenciaLaje: area,
        vaoLaje: principal.viga.vaoLaje,
        espessuraLaje: principal.viga.espessuraLaje,
        tipoUsoLaje: principal.viga.tipoUsoLaje,
        sobrecargaPersonalizadaLaje: principal.viga.sobrecargaPersonalizadaLaje,
      },
    };
  }
  const piso = resultadoLaje.casaAraucaria?.pisoSuperior;
  if (piso && request.estruturaMadeira) {
    const pesoBarrotes =
      piso.pesoBarrotesTotal ??
      piso.barrotes.reduce(
        (total, barrote) =>
          total +
          (barrote.volume / (barrote.solicitacao.largura * barrote.solicitacao.altura)) *
            barrote.solicitacao.cargaLinearPesoProprio,
        0,
      );
    return {
      ...request,
      estruturaMadeira: {
        ...request.estruturaMadeira,
        pisoSuperior: null,
        cargaPisoCompartilhadoPermanente:
          ((piso.pesoAssoalhoPorArea * piso.area + pesoBarrotes) * area) / areaTotal,
        cargaPisoCompartilhadoVariavel: piso.sobrecargaUsoPorArea * area,
      },
    };
  }
  return semDistribuirCargaDaLaje(request);
}

export function resumirConjunto(analises: AnaliseParedeConjunto[]) {
  const materiais = new Map<string, { material: string; unidade: string; quantidade: number }>();
  for (const parede of analises) {
    for (const total of parede.resultado.consolidacaoMateriais?.totais ?? []) {
      const chave = `${total.material}\0${total.unidade}`;
      const anterior = materiais.get(chave);
      materiais.set(chave, {
        material: total.material,
        unidade: total.unidade,
        quantidade: (anterior?.quantidade ?? 0) + total.quantidade,
      });
    }
  }
  return {
    areaBruta: analises.reduce((soma, parede) => soma + parede.resultado.areaBruta, 0),
    areaLiquida: analises.reduce((soma, parede) => soma + parede.resultado.areaLiquida, 0),
    areaAberturas: analises.reduce((soma, parede) => soma + parede.resultado.areaAberturas, 0),
    materiais: [...materiais.values()],
  };
}

export function consolidarMateriaisConjunto(
  analises: AnaliseParedeConjunto[],
  lajeCompartilhada?: AnaliseGeometricaResponse | null,
  malhaApoios?: MalhaApoiosLaje | null,
  cena?: CenaAnalise | null,
): ConsolidacaoMateriais | null {
  const pilaresFisicos = cena?.elementos.filter((elemento) => elemento.tipo === 'PILAR') ?? [];
  const temEsteios = analises.some((analise) =>
    analise.resultado.consolidacaoMateriais?.totais.some(
      (total) => total.material === 'Esteios de madeira',
    ),
  );
  const substituirEsteios = temEsteios && pilaresFisicos.length > 0;
  const pilaresConcreto = pilaresFisicos.filter((pilar) => pilar.fckPilar === 25);
  const substituirPilaresConcreto =
    pilaresConcreto.length > 0 && pilaresConcreto.every((pilar) => !!pilar.resultadoPilar);
  const fckVigasSuperiores = analises.find((analise) => analise.requestEfetivo?.viga)
    ?.requestEfetivo?.viga?.fck;
  const consolidados = analises.flatMap((analise) =>
    analise.resultado.consolidacaoMateriais
      ? [
          {
            rotulo: analise.rotulo,
            consolidacao: {
              ...analise.resultado.consolidacaoMateriais,
              totais: analise.resultado.consolidacaoMateriais.totais.flatMap((total) => {
                if (substituirEsteios && total.material === 'Esteios de madeira') return [];
                if (
                  !substituirPilaresConcreto ||
                  total.material !== 'Concreto usinado bombeável C25'
                )
                  return [total];
                const parcelas = total.parcelas.filter(
                  (parcela) => !/^Pilar \d+\b/.test(parcela.origem),
                );
                return parcelas.length
                  ? [
                      {
                        ...total,
                        parcelas,
                        quantidade: parcelas.reduce(
                          (soma, parcela) => soma + parcela.quantidade,
                          0,
                        ),
                      },
                    ]
                  : [];
              }),
            },
          },
        ]
      : [],
  );
  if (substituirEsteios) {
    const quantidade = pilaresFisicos.length;
    consolidados.push({
      rotulo: 'Apoios físicos do conjunto',
      consolidacao: {
        totais: [
          {
            material: 'Esteios de madeira',
            unidade: 'un',
            quantidade,
            parcelas: [
              {
                origem: 'Esteios compartilhados',
                quantidade,
                memoriaCalculo: `${quantidade} apoios físicos distintos após reunir encontros de paredes.`,
                fonte: 'Malha estrutural do conjunto.',
                politicaPerdas: 'Sem perdas adicionais.',
              },
            ],
          },
        ],
        volumesSemComposicao: [],
        limitacao: '',
      },
    });
  }
  if (lajeCompartilhada?.casaAraucaria?.pisoSuperior && lajeCompartilhada.consolidacaoMateriais) {
    const trechosBarrotes = malhaApoios?.panos.reduce(
      (soma, pano) =>
        soma + Math.ceil((pano.eixoBarrotes === 'X' ? pano.profundidade : pano.largura) / 0.5),
      0,
    );
    consolidados.push({
      rotulo: 'Piso superior compartilhado',
      consolidacao: {
        ...lajeCompartilhada.consolidacaoMateriais,
        totais: [
          ...lajeCompartilhada.consolidacaoMateriais.totais.filter(
            (total) =>
              total.material === 'Tábuas de assoalho superior' ||
              (total.material === 'Barrotes do piso superior' &&
                (!trechosBarrotes || total.unidade !== 'un')),
          ),
          ...(trechosBarrotes
            ? [
                {
                  material: 'Barrotes do piso superior',
                  unidade: 'un',
                  quantidade: trechosBarrotes,
                  parcelas: [
                    {
                      origem: 'Trechos representados nos panos',
                      quantidade: trechosBarrotes,
                      memoriaCalculo: 'Soma de teto(largura transversal de cada pano / 0,5 m).',
                      fonte: 'Malha geométrica do piso compartilhado.',
                      politicaPerdas: 'Sem perdas ou emendas adicionais.',
                    },
                  ],
                },
              ]
            : []),
        ],
        volumesSemComposicao: [],
      },
    });
  } else if (lajeCompartilhada?.consolidacaoMateriais) {
    const referencia = lajeCompartilhada.consolidacaoMateriais;
    consolidados.push({
      rotulo: 'Laje compartilhada',
      consolidacao: {
        ...referencia,
        totais: referencia.totais.flatMap((total) => {
          const parcelas = total.parcelas.filter((parcela) => parcela.origem.startsWith('Laje ('));
          return parcelas.length
            ? [
                {
                  ...total,
                  parcelas,
                  quantidade: parcelas.reduce((soma, parcela) => soma + parcela.quantidade, 0),
                },
              ]
            : [];
        }),
        volumesSemComposicao: referencia.volumesSemComposicao.filter((volume) =>
          volume.elemento.startsWith('Laje ('),
        ),
      },
    });
  }
  if (cena) {
    const fonteC25 =
      'CAIXA/SINAPI, Caderno Técnico Concretagem para Estruturas de Concreto Armado, concreto usinado bombeável C25: 1,103 m³/m³.';
    const perdasC25 =
      '10,3% de perdas e sobras incorporadas no coeficiente; sem acréscimo adicional.';
    const parcelas = [
      ...pilaresConcreto
        .filter((pilar) => substituirPilaresConcreto)
        .map((pilar) => ({
          origem: pilar.rotulo,
          volume: pilar.resultadoPilar!.areaAdotada * pilar.resultadoPilar!.alturaLivre,
        })),
      ...cena.elementos
        .filter(
          (elemento) =>
            elemento.id.startsWith('viga-topo-') &&
            elemento.geometriaEspacial &&
            fckVigasSuperiores === 25,
        )
        .map((viga) => ({
          origem: viga.rotulo,
          volume:
            viga.geometriaEspacial!.comprimento *
            viga.geometriaEspacial!.altura *
            viga.geometriaEspacial!.profundidade,
        })),
    ].filter((parcela) => Number.isFinite(parcela.volume) && parcela.volume > 0);
    if (parcelas.length) {
      consolidados.push({
        rotulo: 'Estrutura física compartilhada',
        consolidacao: {
          totais: [
            {
              material: 'Concreto usinado bombeável C25',
              unidade: 'L',
              quantidade: parcelas.reduce(
                (soma, parcela) => soma + consumoConcretoC25Litros(parcela.volume),
                0,
              ),
              parcelas: parcelas.map((parcela) => ({
                origem: parcela.origem,
                quantidade: consumoConcretoC25Litros(parcela.volume),
                memoriaCalculo: `${parcela.volume} m³ geométricos × 1,103 m³/m³ × 1000 L/m³.`,
                fonte: fonteC25,
                politicaPerdas: perdasC25,
              })),
            },
          ],
          volumesSemComposicao: [],
          limitacao: '',
        },
      });
    }
    const vigasSemComposicao = cena.elementos.filter(
      (elemento) =>
        elemento.id.startsWith('viga-topo-') &&
        elemento.geometriaEspacial &&
        fckVigasSuperiores !== 25,
    );
    if (vigasSemComposicao.length) {
      consolidados.push({
        rotulo: 'Vigas superiores compartilhadas',
        consolidacao: {
          totais: [],
          volumesSemComposicao: vigasSemComposicao.map((viga) => ({
            elemento: viga.rotulo,
            volume:
              viga.geometriaEspacial!.comprimento *
              viga.geometriaEspacial!.altura *
              viga.geometriaEspacial!.profundidade,
            memoriaCalculo:
              'Volume geométrico da viga; composição C25 não aplicável sem fck 25 MPa.',
          })),
          limitacao: '',
        },
      });
    }
  }
  if (!consolidados.length) return null;
  const totais = new Map<string, ConsolidacaoMateriais['totais'][number]>();
  for (const { rotulo, consolidacao } of consolidados) {
    for (const total of consolidacao.totais) {
      const chave = `${total.material}\0${total.unidade}`;
      const anterior = totais.get(chave);
      const parcelas = total.parcelas.map((parcela) => ({
        ...parcela,
        origem: `${rotulo} · ${parcela.origem}`,
      }));
      totais.set(chave, {
        material: total.material,
        unidade: total.unidade,
        quantidade: (anterior?.quantidade ?? 0) + total.quantidade,
        parcelas: [...(anterior?.parcelas ?? []), ...parcelas],
      });
    }
  }
  return {
    totais: [...totais.values()],
    volumesSemComposicao: consolidados.flatMap(({ rotulo, consolidacao }) =>
      consolidacao.volumesSemComposicao.map((volume) => ({
        ...volume,
        elemento: `${rotulo} · ${volume.elemento}`,
      })),
    ),
    limitacao: [
      ...new Set(consolidados.map((item) => item.consolidacao.limitacao).filter(Boolean)),
    ].join(' '),
  };
}
