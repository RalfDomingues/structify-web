import {
  AnaliseGeometricaResponse,
  PainelParede,
} from '../../../core/api/analise-geometrica.models';
import { ConfiguracaoCena } from './configuracao-cena';

/** Distribui o quantitativo inteiro da API conforme a área de blocos de cada painel. */
export function alocarMaterialPaineis(
  configuracao: ConfiguracaoCena,
  analise: AnaliseGeometricaResponse,
  paineis: PainelParede[],
): number[] {
  const areas = paineis.map((painel) => {
    const inicio = painel.inicioVedacao ?? painel.inicio;
    const fim = painel.fimVedacao ?? painel.fim;
    const areaBruta = Math.max(0, fim - inicio) * configuracao.altura;
    const areaAberturas = (configuracao.aberturas ?? []).reduce((soma, abertura) => {
      if (abertura.centroHorizontal == null) return soma;
      return (
        soma +
        intersecao(
          inicio,
          fim,
          abertura.centroHorizontal - abertura.largura / 2,
          abertura.centroHorizontal + abertura.largura / 2,
        ) *
          abertura.altura
      );
    }, 0);
    const areaPecas = (analise.elementosVao ?? [])
      .filter((peca) => peca.aplicavel && peca.cabeNaParede)
      .reduce(
        (soma, peca) =>
          soma + intersecao(inicio, fim, peca.inicioHorizontal, peca.fimHorizontal) * peca.altura,
        0,
      );
    return Math.max(0, areaBruta - areaAberturas - areaPecas);
  });
  const totalArea = areas.reduce((soma, area) => soma + area, 0);
  if (totalArea <= 0) return areas.map(() => 0);
  const total = analise.estimativaMaterial.quantidade;
  const cotas = areas.map((area) => (total * area) / totalArea);
  if (analise.estimativaMaterial.unidade !== 'un') return cotas;

  const inteiros = cotas.map(Math.floor);
  let restantes = Math.round(total) - inteiros.reduce((soma, quantidade) => soma + quantidade, 0);
  const ordem = cotas
    .map((valor, indice) => ({ indice, fracao: valor - inteiros[indice] }))
    .sort((a, b) => b.fracao - a.fracao || a.indice - b.indice);
  for (const item of ordem) {
    if (restantes <= 0) break;
    inteiros[item.indice]++;
    restantes--;
  }
  return inteiros;
}

function intersecao(inicioA: number, fimA: number, inicioB: number, fimB: number): number {
  return Math.max(0, Math.min(fimA, fimB) - Math.max(inicioA, inicioB));
}
