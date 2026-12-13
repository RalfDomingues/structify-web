import type { ElementoCena, GeometriaEspacialCena } from './modelo-cena';
import { pilarNoPlano } from './pilares-compartilhados';

const SOBREPOSICAO_ENCONTRO_ESTEIO_METROS = 0.01;

// Aproxima painéis, baldrames e frechais da seção de esteio que permanece
// visível após reunir os apoios das quinas. Os resultados não são alterados.
export function encaixarElementoMadeira(
  elemento: GeometriaEspacialCena,
  transformacao: NonNullable<ElementoCena['transformacaoConjunto']>,
  pilares: ElementoCena[],
): GeometriaEspacialCena {
  const cosseno = Math.cos(transformacao.rotacaoY);
  const seno = Math.sin(transformacao.rotacaoY);
  const inicioOriginal = elemento.x;
  const fimOriginal = elemento.x + elemento.comprimento;
  let inicio = inicioOriginal;
  let fim = fimOriginal;
  for (const pilar of pilares) {
    if (!pilar.geometriaEspacial) continue;
    const secao = pilarNoPlano(pilar.geometriaEspacial, pilar.transformacaoConjunto);
    if (secao.base > elemento.y + 0.002 || secao.topo < elemento.y + elemento.altura - 0.002)
      continue;
    const deslocamentoX = secao.x - transformacao.x;
    const deslocamentoZ = secao.z - transformacao.z;
    const centroX = cosseno * deslocamentoX - seno * deslocamentoZ;
    const centroZ = seno * deslocamentoX + cosseno * deslocamentoZ;
    const larguraX = Math.abs(cosseno) * secao.larguraX + Math.abs(seno) * secao.larguraZ;
    const larguraZ = Math.abs(seno) * secao.larguraX + Math.abs(cosseno) * secao.larguraZ;
    if (
      centroZ + larguraZ / 2 < elemento.z - 0.002 ||
      centroZ - larguraZ / 2 > elemento.z + elemento.profundidade + 0.002
    )
      continue;
    const esquerda = centroX - larguraX / 2;
    const direita = centroX + larguraX / 2;
    // Em quinas, a seção quadrada pode aparecer girada: a distância até o
    // painel inclui a largura transversal do esteio que foi reunido.
    const alcance = larguraX + larguraZ + 0.02;
    if (
      direita <= inicioOriginal + SOBREPOSICAO_ENCONTRO_ESTEIO_METROS &&
      inicioOriginal - direita <= alcance
    )
      inicio = Math.min(inicio, direita - SOBREPOSICAO_ENCONTRO_ESTEIO_METROS);
    if (
      esquerda >= fimOriginal - SOBREPOSICAO_ENCONTRO_ESTEIO_METROS &&
      esquerda - fimOriginal <= alcance
    )
      fim = Math.max(fim, esquerda + SOBREPOSICAO_ENCONTRO_ESTEIO_METROS);
  }
  return { ...elemento, x: inicio, comprimento: fim - inicio };
}
