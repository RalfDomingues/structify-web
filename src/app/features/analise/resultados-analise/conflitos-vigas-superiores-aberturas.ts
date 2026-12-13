import type { CenaAnalise } from '../../exploracao/modelo-cena/modelo-cena';
import { pilarNoPlano } from '../../exploracao/modelo-cena/pilares-compartilhados';

export interface ConflitoVigaSuperiorAbertura {
  paredeId: string;
  aberturaId: string;
  vigaId: string;
  texto: string;
}

/** Detecta interseção volumétrica entre vãos e vigas superiores já posicionadas na análise. */
export function detectarConflitosVigasSuperioresAberturas(
  cena: CenaAnalise | null,
): ConflitoVigaSuperiorAbertura[] {
  if (!cena?.modeloConjunto) return [];
  const elementos = cena.elementosVista2D ?? cena.elementos;
  const aberturas = elementos.filter(
    (elemento) => elemento.tipo === 'ABERTURA' && elemento.geometriaEspacial,
  );
  const vigas = elementos.filter(
    (elemento) =>
      elemento.tipo === 'VIGA' &&
      elemento.id.startsWith('viga-topo-') &&
      elemento.geometriaEspacial,
  );
  const conflitos: ConflitoVigaSuperiorAbertura[] = [];
  for (const abertura of aberturas) {
    const vao = pilarNoPlano(abertura.geometriaEspacial!, abertura.transformacaoConjunto);
    for (const viga of vigas) {
      const volumeViga = pilarNoPlano(viga.geometriaEspacial!, viga.transformacaoConjunto);
      const sobreposicaoX = Math.min(
        vao.x + vao.larguraX / 2,
        volumeViga.x + volumeViga.larguraX / 2,
      ) - Math.max(vao.x - vao.larguraX / 2, volumeViga.x - volumeViga.larguraX / 2);
      const sobreposicaoZ = Math.min(
        vao.z + vao.larguraZ / 2,
        volumeViga.z + volumeViga.larguraZ / 2,
      ) - Math.max(vao.z - vao.larguraZ / 2, volumeViga.z - volumeViga.larguraZ / 2);
      const sobreposicaoY = Math.min(vao.topo, volumeViga.topo) - Math.max(vao.base, volumeViga.base);
      if (sobreposicaoX <= 0.001 || sobreposicaoZ <= 0.001 || sobreposicaoY <= 0.001) continue;
      conflitos.push({
        paredeId: abertura.paredeConjuntoId ?? 'principal',
        aberturaId: abertura.id,
        vigaId: viga.id,
        texto:
          `${abertura.rotulo} intersecta o volume geométrico de ${viga.rotulo}. ` +
          'A abertura ocupa a faixa da viga superior proposta; revise a altura do vão ou a solução estrutural.',
      });
    }
  }
  return conflitos;
}
