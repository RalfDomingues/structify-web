import type { AnaliseGeometricaRequest, AnaliseGeometricaResponse, AberturaRequest, ConsolidacaoMateriais } from '../../../core/api/analise-geometrica.models';
import type { ParedeAdicionalProjeto } from '../../../core/api/perfis-locais.service';
import { aberturasParedeAdicional } from '../fachada-preview/geometria-parede-adicional';
import { mapearAnalise, type ConfiguracaoAnalisada } from './mapear-analise';
import type { ValoresFormularioAnalise } from './formulario-analise';

export interface AnaliseParedeConjunto {
  id: number | null;
  rotulo: string;
  configuracao: ConfiguracaoAnalisada;
  resultado: AnaliseGeometricaResponse;
}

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

export function consolidarMateriaisConjunto(analises: AnaliseParedeConjunto[]): ConsolidacaoMateriais | null {
  const consolidados = analises.flatMap(analise => analise.resultado.consolidacaoMateriais
    ? [{ rotulo: analise.rotulo, consolidacao: analise.resultado.consolidacaoMateriais }] : []);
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
