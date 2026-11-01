import { AnaliseGeometricaResponse } from '../../../core/api/analise-geometrica.models';
import { formatarNumeroResultado } from '../../../shared/formatacao/numero-resultado';
import { GrupoResultadoCena, ResultadoCena } from './modelo-cena';

export function criarResultadoCena(
  rotulo: string,
  valor: string,
  natureza: ResultadoCena['natureza'],
  estadoVerificacao: string,
  entrada: string,
  regra: string,
  fonte: string,
  limitacao: string,
  apresentacao: {
    ordem?: number;
    destaque?: ResultadoCena['destaque'];
    hipotese?: string;
    interpretacao?: string;
  } = {},
): ResultadoCena {
  return {
    rotulo,
    valor,
    natureza,
    estadoVerificacao,
    grupo: grupoDoResultado(natureza),
    ordem: apresentacao.ordem ?? 100,
    destaque: apresentacao.destaque ?? 'COMPLEMENTAR',
    rastreabilidade: { entrada, regra, fonte, hipotese: apresentacao.hipotese ?? '', limitacao },
    interpretacao: apresentacao.interpretacao,
  };
}

export function criarResultadoConsumoMaterial(
  analise: AnaliseGeometricaResponse,
  material: string,
  origem: string,
  rotulo: string,
): ResultadoCena[] {
  const total = analise.consolidacaoMateriais?.totais.find(
    (item) => item.material === material && item.unidade === 'L',
  );
  const parcela = total?.parcelas.find((item) => item.origem === origem);
  if (!parcela) return [];
  return [
    criarResultadoCena(
      rotulo,
      formatarQuantidadeLitros(parcela.quantidade),
      'QUANTITATIVO',
      'NAO_SE_APLICA',
      `${origem}; parcela incluída no total de ${material} (${formatarQuantidadeLitros(total!.quantidade)}).`,
      parcela.memoriaCalculo,
      parcela.fonte,
      parcela.politicaPerdas,
    ),
  ];
}

export function formatarResultado(valor: number): string {
  return formatarNumeroResultado(valor);
}

export function formatarMetrosCubicos(valor: number): string {
  return Number(valor.toFixed(8)).toLocaleString('pt-BR', { maximumFractionDigits: 8 });
}

export function formatarQuantidadeLitros(quantidade: number): string {
  return `${formatarNumeroResultado(quantidade)} L`;
}

export function converterMetrosCubicosParaLitros(volume: number): string {
  return formatarQuantidadeLitros(volume * 1000);
}

function grupoDoResultado(natureza: ResultadoCena['natureza']): GrupoResultadoCena {
  return (
    {
      GEOMETRIA: 'GEOMETRIA',
      QUANTITATIVO: 'QUANTITATIVOS',
      SOLICITACAO: 'ACOES_SOLICITACOES',
      VERIFICACAO: 'VERIFICACAO',
    } as const
  )[natureza];
}
