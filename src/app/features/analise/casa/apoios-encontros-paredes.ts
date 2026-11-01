import type { ParedeAdicionalProjeto } from '../../../core/api/perfis-locais.service';
import type { RequisicaoParedeConjunto } from '../formulario-analise/preparar-analise-conjunto';

export interface SegmentoParede {
  id: number | null;
  eixo: 'X' | 'Z';
  fixo: number;
  inicio: number;
  fim: number;
  base: number;
  topo: number;
  estrutural: boolean;
  /** Espessura da parede, usada apenas nos encontros físicos do editor. */
  espessura?: number;
}

const tolerancia = 0.015;
const dentro = (valor: number, a: number, b: number, margem = tolerancia) =>
  valor >= Math.min(a, b) - margem && valor <= Math.max(a, b) + margem;

/** Prioriza os encontros reais e completa apenas os vãos que excedem 7 m. */
export function apoiosPorEncontrosParedes(
  requisicoes: RequisicaoParedeConjunto[],
  paredes: ParedeAdicionalProjeto[],
): Map<number | null, number[]> {
  const principal = requisicoes.find((item) => item.id === null);
  if (!principal) return new Map();
  const segmentos: SegmentoParede[] = [
    {
      id: null,
      eixo: 'Z',
      fixo: 0,
      inicio: 0,
      fim: principal.configuracao.comprimento,
      base: 0,
      topo: principal.configuracao.altura,
      estrutural: !!principal.request.pilar || !!principal.request.estruturaMadeira,
    },
  ];
  for (const parede of paredes) {
    const requisicao = requisicoes.find((item) => item.id === parede.id);
    if (!requisicao) continue;
    segmentos.push({
      id: parede.id,
      eixo: parede.eixo,
      fixo: parede.eixo === 'X' ? parede.inicioX : parede.inicioZ,
      inicio: parede.eixo === 'X' ? parede.inicioZ : parede.inicioX,
      fim: parede.eixo === 'X' ? parede.fimZ : parede.fimX,
      base: parede.baseY,
      topo: parede.baseY + parede.altura,
      estrutural: !!requisicao.request.pilar || !!requisicao.request.estruturaMadeira,
    });
  }
  return apoiosPorEncontrosGeometricos(segmentos);
}

export function apoiosPorEncontrosGeometricos(
  segmentos: SegmentoParede[],
): Map<number | null, number[]> {
  const resultado = new Map<number | null, number[]>();
  for (const segmento of segmentos.filter((item) => item.estrutural)) {
    const comprimento = Math.abs(segmento.fim - segmento.inicio);
    const sentido = Math.sign(segmento.fim - segmento.inicio) || 1;
    const margemPonta = segmento.espessura ? segmento.espessura / 2 + tolerancia : tolerancia;
    const contatos = segmentos
      .filter(
        (outro) =>
          outro !== segmento &&
          outro.estrutural &&
          outro.eixo !== segmento.eixo &&
          Math.min(segmento.topo, outro.topo) > Math.max(segmento.base, outro.base) + tolerancia &&
          dentro(
            outro.fixo,
            segmento.inicio,
            segmento.fim,
            outro.espessura ? outro.espessura / 2 + tolerancia : tolerancia,
          ) &&
          dentro(
            segmento.fixo,
            outro.inicio,
            outro.fim,
            segmento.espessura ? segmento.espessura / 2 + tolerancia : tolerancia,
          ),
      )
      .map((outro) => (outro.fixo - segmento.inicio) * sentido)
      .filter((posicao) => posicao > margemPonta && posicao < comprimento - margemPonta)
      .sort((a, b) => a - b)
      .filter((posicao, indice, valores) => !indice || posicao - valores[indice - 1] > tolerancia);
    if (!contatos.length) continue;
    const limites = [0, ...contatos, comprimento];
    const apoios = [...contatos];
    for (let indice = 1; indice < limites.length; indice++) {
      const inicio = limites[indice - 1],
        fim = limites[indice];
      const quantidade = Math.ceil((fim - inicio) / 7);
      for (let parcial = 1; parcial < quantidade; parcial++)
        apoios.push(inicio + ((fim - inicio) * parcial) / quantidade);
    }
    resultado.set(
      segmento.id,
      apoios.sort((a, b) => a - b).map((posicao) => Math.round(posicao * 1e6) / 1e6),
    );
  }
  return resultado;
}
