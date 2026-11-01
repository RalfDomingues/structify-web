import * as THREE from 'three';
import type { ModeloFachadaPreview } from './projetar-fachada';
import type { ParedeAdicionalProjeto } from '../../../core/api/perfis-locais.service';
import { coordenadaFaceParede } from '../casa/geometria-parede-adicional';
import { resolverOrigemParedeNaFace } from './encaixe-paredes';
import type { GestoParedeEditor3d } from './gesto-insercao-parede-editor-3d';

export function origemParedePeloCursorEditor3d(
  ponto: THREE.Vector3,
  gesto: GestoParedeEditor3d,
  deslocamento: { x: number; z: number },
  limitarNaFace: (valor: number, gesto: GestoParedeEditor3d) => number,
): THREE.Vector3 {
  if (gesto.eixo === 'X') {
    ponto.x = gesto.inicio.x;
    ponto.y = 0;
    ponto.z = limitarNaFace(ponto.z - deslocamento.z, gesto);
  } else {
    ponto.x = limitarNaFace(ponto.x - deslocamento.x, gesto);
    ponto.y = 0;
    ponto.z = gesto.sobreParedeOriginal
      ? coordenadaFaceParede(gesto.profundidadeFace, gesto.normal.z)
      : gesto.inicio.z;
  }
  return ponto;
}

export function limitarOrigemParedeNaFaceEditor3d(
  valor: number,
  gesto: GestoParedeEditor3d,
  modelo: ModeloFachadaPreview,
  paredesAdicionais: ParedeAdicionalProjeto[],
  aplicarEncaixe = false,
): { valor: number; guia: string } {
  const origem = resolverOrigemParedeNaFace(
    valor,
    {
      eixo: gesto.eixo,
      inicioX: gesto.inicio.x,
      inicioZ: gesto.inicio.z,
      espessura: gesto.espessura,
      limiteMin: gesto.limiteMin,
      limiteMax: gesto.limiteMax,
      reservas: gesto.reservas,
      pilares: gesto.pilares,
      sobreParedeOriginal: gesto.sobreParedeOriginal,
    },
    modelo,
    paredesAdicionais,
    aplicarEncaixe,
  );
  return { valor: origem.valor, guia: origem.guia };
}
