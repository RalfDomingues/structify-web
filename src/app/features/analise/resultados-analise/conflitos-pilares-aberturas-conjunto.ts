import type { CenaAnalise } from '../../exploracao/modelo-cena/modelo-cena';
import { pilarNoPlano } from '../../exploracao/modelo-cena/pilares-compartilhados';
import { formatarNumeroResultado } from '../../../shared/formatacao/numero-resultado';

export interface ConflitoPilarAberturaConjunto {
  paredeId: string;
  aberturaId: string;
  texto: string;
}

/** Identifica aproximações entre paredes conectadas antes da deduplicação visual dos apoios. */
export function detectarConflitosPilaresAberturasConjunto(
  cena: CenaAnalise | null,
): ConflitoPilarAberturaConjunto[] {
  if (!cena?.modeloConjunto) return [];
  const elementos = cena.elementosVista2D ?? cena.elementos;
  const pilares = elementos.filter(
    (elemento) => elemento.tipo === 'PILAR' && elemento.geometriaEspacial,
  );
  const aberturas = elementos.filter(
    (elemento) => elemento.tipo === 'ABERTURA' && elemento.geometriaEspacial,
  );
  const conflitos: ConflitoPilarAberturaConjunto[] = [];
  for (const abertura of aberturas) {
    const vao = pilarNoPlano(abertura.geometriaEspacial!, abertura.transformacaoConjunto);
    for (const pilar of pilares) {
      if (pilar.paredeConjuntoId === abertura.paredeConjuntoId) continue;
      const apoio = pilarNoPlano(pilar.geometriaEspacial!, pilar.transformacaoConjunto);
      const sobreposicaoX = (vao.larguraX + apoio.larguraX) / 2 - Math.abs(vao.x - apoio.x);
      const sobreposicaoZ = (vao.larguraZ + apoio.larguraZ) / 2 - Math.abs(vao.z - apoio.z);
      const sobreposicaoVertical = Math.min(vao.topo, apoio.topo) - Math.max(vao.base, apoio.base);
      // Uma folga transversal pequena cobre apoios encostados à face, sem exigir
      // que a malha do pilar atravesse visualmente toda a espessura da parede.
      const vaoNoEixoX = Math.abs(Math.cos(abertura.transformacaoConjunto?.rotacaoY ?? 0)) > 0.5;
      const longitudinal = vaoNoEixoX ? sobreposicaoX : sobreposicaoZ;
      const transversal = vaoNoEixoX ? sobreposicaoZ : sobreposicaoX;
      if (longitudinal <= 0.001 || transversal < -0.05 || sobreposicaoVertical <= 0.001) continue;
      conflitos.push({
        paredeId: abertura.paredeConjuntoId ?? '',
        aberturaId: abertura.id,
        texto:
          `${abertura.rotulo} (${abertura.id}) conflita com a projeção do apoio ${pilar.rotulo} (${pilar.id}) ` +
          `próximo de x=${formatarNumeroResultado(apoio.x)} m, z=${formatarNumeroResultado(apoio.z)} m. ` +
          'Revise o encontro entre as paredes e o vão; esta ligação não foi verificada.',
      });
    }
  }
  return conflitos;
}
