import type { AnaliseGeometricaRequest, AnaliseGeometricaResponse, AberturaRequest, ConsolidacaoMateriais } from '../../../core/api/analise-geometrica.models';
import type { ParedeAdicionalProjeto } from '../../../core/api/perfis-locais.service';
import { aberturasParedeAdicional } from '../casa/geometria-parede-adicional';
import type { MalhaApoiosLaje } from '../casa/apoios-laje-casa';
import { mapearAnalise } from './mapear-analise';
import type { ValoresFormularioAnalise } from './formulario-analise';
import type { AnaliseParedeConjunto, ConfiguracaoAnalisada } from '../modelos-analise';
import type { RequisicaoParedeConjunto } from './preparar-analise-conjunto';

export type { AnaliseParedeConjunto } from '../modelos-analise';

export function mapearParedeAdicionalParaAnalise(
  parede: ParedeAdicionalProjeto, nomeMaterial: string,
): { configuracao: ConfiguracaoAnalisada; request: AnaliseGeometricaRequest } {
  const aberturas: AberturaRequest[] = aberturasParedeAdicional(parede).map(abertura => ({
    tipo: abertura.tipo, largura: abertura.largura, altura: abertura.altura,
    quantidade: 1, centroHorizontal: abertura.centroHorizontal, distanciaPiso: abertura.distanciaPiso,
  }));
  return mapearAnalise(parede.valores as unknown as ValoresFormularioAnalise, aberturas,
    nomeMaterial, parede.valores?.['codigoMaterial'] === 'TABUA_E_MATA_JUNTA');
}

export function semDistribuirCargaDaLaje(request: AnaliseGeometricaRequest): AnaliseGeometricaRequest {
  return { ...request,
    viga: request.viga ? { ...request.viga, cargaLajePorArea: null,
      areaInfluenciaLaje: null, vaoLaje: null, espessuraLaje: null,
      tipoUsoLaje: null, sobrecargaPersonalizadaLaje: null } : null,
    ...(request.estruturaMadeira ? { estruturaMadeira: { ...request.estruturaMadeira,
      pisoSuperior: null } } : {}),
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
  if (requestsEfetivos.length !== requisicoes.length || resultados.length !== requisicoes.length
    || avisos.length !== requisicoes.length || (funcoes.length && funcoes.length !== requisicoes.length)) {
    throw new Error('Não foi possível correlacionar as requisições e respostas de todas as paredes.');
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
  request: AnaliseGeometricaRequest, principal: AnaliseGeometricaRequest,
  resultadoLaje: AnaliseGeometricaResponse, numeroParedes: number,
  areaTributaria?: number,
): AnaliseGeometricaRequest {
  const areaTotal = principal.viga?.areaInfluenciaLaje
    ?? resultadoLaje.casaAraucaria?.pisoSuperior?.area ?? 0;
  const area = areaTributaria ?? (numeroParedes === 4 ? areaTotal / 4 : 0);
  if (!(area > 0) || request.codigoMaterial !== principal.codigoMaterial) {
    return semDistribuirCargaDaLaje(request);
  }
  if (principal.viga?.areaInfluenciaLaje != null && request.viga) {
    return { ...request, viga: { ...request.viga,
      cargaLajePorArea: principal.viga.cargaLajePorArea,
      areaInfluenciaLaje: area,
      vaoLaje: principal.viga.vaoLaje, espessuraLaje: principal.viga.espessuraLaje,
      tipoUsoLaje: principal.viga.tipoUsoLaje,
      sobrecargaPersonalizadaLaje: principal.viga.sobrecargaPersonalizadaLaje } };
  }
  const piso = resultadoLaje.casaAraucaria?.pisoSuperior;
  if (piso && request.estruturaMadeira) {
    const pesoBarrotes = piso.pesoBarrotesTotal ?? piso.barrotes.reduce((total, barrote) => total
      + barrote.volume / (barrote.solicitacao.largura * barrote.solicitacao.altura)
        * barrote.solicitacao.cargaLinearPesoProprio, 0);
    return { ...request, estruturaMadeira: { ...request.estruturaMadeira, pisoSuperior: null,
      cargaPisoCompartilhadoPermanente: (piso.pesoAssoalhoPorArea * piso.area + pesoBarrotes) * area / areaTotal,
      cargaPisoCompartilhadoVariavel: piso.sobrecargaUsoPorArea * area } };
  }
  return semDistribuirCargaDaLaje(request);
}

export function resumirConjunto(analises: AnaliseParedeConjunto[]) {
  const materiais = new Map<string, { material: string; unidade: string; quantidade: number }>();
  for (const parede of analises) {
    for (const total of parede.resultado.consolidacaoMateriais?.totais ?? []) {
      const chave = `${total.material}\0${total.unidade}`;
      const anterior = materiais.get(chave);
      materiais.set(chave, { material: total.material, unidade: total.unidade,
        quantidade: (anterior?.quantidade ?? 0) + total.quantidade });
    }
  }
  return {
    areaBruta: analises.reduce((soma, parede) => soma + parede.resultado.areaBruta, 0),
    areaLiquida: analises.reduce((soma, parede) => soma + parede.resultado.areaLiquida, 0),
    areaAberturas: analises.reduce((soma, parede) => soma + parede.resultado.areaAberturas, 0),
    materiais: [...materiais.values()],
  };
}

export function consolidarMateriaisConjunto(analises: AnaliseParedeConjunto[],
  lajeCompartilhada?: AnaliseGeometricaResponse | null,
  malhaApoios?: MalhaApoiosLaje | null): ConsolidacaoMateriais | null {
  const consolidados = analises.flatMap(analise => analise.resultado.consolidacaoMateriais
    ? [{ rotulo: analise.rotulo, consolidacao: analise.resultado.consolidacaoMateriais }] : []);
  if (lajeCompartilhada?.casaAraucaria?.pisoSuperior && lajeCompartilhada.consolidacaoMateriais) {
    const trechosBarrotes = malhaApoios?.panos.reduce((soma, pano) => soma
      + Math.ceil((pano.eixoBarrotes === 'X' ? pano.profundidade : pano.largura) / .5), 0);
    consolidados.push({ rotulo: 'Piso superior compartilhado', consolidacao: {
      ...lajeCompartilhada.consolidacaoMateriais,
      totais: [
        ...lajeCompartilhada.consolidacaoMateriais.totais.filter(total =>
          total.material === 'Tábuas de assoalho superior' || total.material === 'Barrotes do piso superior'),
        ...(trechosBarrotes ? [{ material: 'Barrotes do piso superior', unidade: 'un',
          quantidade: trechosBarrotes, parcelas: [{ origem: 'Trechos representados nos panos',
            quantidade: trechosBarrotes,
            memoriaCalculo: 'Soma de teto(largura transversal de cada pano / 0,5 m).',
            fonte: 'Malha geométrica do piso compartilhado.',
            politicaPerdas: 'Sem perdas ou emendas adicionais.' }] }] : []),
      ],
      volumesSemComposicao: [],
    } });
  } else if (lajeCompartilhada?.consolidacaoMateriais) {
    const referencia = lajeCompartilhada.consolidacaoMateriais;
    consolidados.push({ rotulo: 'Laje compartilhada', consolidacao: {
      ...referencia,
      totais: referencia.totais.flatMap(total => {
        const parcelas = total.parcelas.filter(parcela => parcela.origem.startsWith('Laje ('));
        return parcelas.length ? [{ ...total, parcelas,
          quantidade: parcelas.reduce((soma, parcela) => soma + parcela.quantidade, 0) }] : [];
      }),
      volumesSemComposicao: referencia.volumesSemComposicao.filter(volume =>
        volume.elemento.startsWith('Laje (')),
    } });
  }
  if (!consolidados.length) return null;
  const totais = new Map<string, ConsolidacaoMateriais['totais'][number]>();
  for (const { rotulo, consolidacao } of consolidados) {
    for (const total of consolidacao.totais) {
      const chave = `${total.material}\0${total.unidade}`;
      const anterior = totais.get(chave);
      const parcelas = total.parcelas.map(parcela => ({ ...parcela, origem: `${rotulo} · ${parcela.origem}` }));
      totais.set(chave, { material: total.material, unidade: total.unidade,
        quantidade: (anterior?.quantidade ?? 0) + total.quantidade,
        parcelas: [...(anterior?.parcelas ?? []), ...parcelas] });
    }
  }
  return { totais: [...totais.values()],
    volumesSemComposicao: consolidados.flatMap(({ rotulo, consolidacao }) =>
      consolidacao.volumesSemComposicao.map(volume => ({ ...volume,
        elemento: `${rotulo} · ${volume.elemento}` }))),
    limitacao: [...new Set(consolidados.map(item => item.consolidacao.limitacao).filter(Boolean))].join(' ') };
}
