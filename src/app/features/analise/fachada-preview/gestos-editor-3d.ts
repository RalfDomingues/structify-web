import { TipoAbertura } from '../../../core/api/analise-geometrica.models';

export interface PosicaoAbertura3d {
  indice: number;
  centro: number;
  base: number;
}

export interface Dimensoes3d {
  alvo: 'PAREDE' | 'ABERTURA';
  indice: number | null;
  largura: number;
  altura: number;
}

export function arrastouComBotaoDireito(
  inicio: { x: number; y: number } | null,
  atual: { x: number; y: number },
): boolean {
  return inicio !== null && Math.hypot(atual.x - inicio.x, atual.y - inicio.y) > 6;
}

/** Converte o deslocamento no plano XY do editor nos mesmos metros usados pelo editor 2D. */
export function moverAbertura3d(
  indice: number,
  tipo: TipoAbertura,
  centroInicial: number,
  baseInicial: number,
  deltaX: number,
  deltaY: number,
): PosicaoAbertura3d {
  return {
    indice,
    centro: centroInicial + deltaX,
    base: tipo === 'PORTA' ? 0 : baseInicial + deltaY,
  };
}

export function redimensionarElemento3d(
  alvo: 'PAREDE' | 'ABERTURA',
  indice: number | null,
  larguraInicial: number,
  alturaInicial: number,
  deltaX: number,
  deltaY: number,
): Dimensoes3d {
  return { alvo, indice, largura: larguraInicial + deltaX, altura: alturaInicial + deltaY };
}
