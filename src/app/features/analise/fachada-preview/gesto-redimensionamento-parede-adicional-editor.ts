import * as THREE from 'three';
import type { ParedeAdicionalProjeto } from '../../../core/api/perfis-locais.service';
import { comprimentoParedeAdicional } from '../casa/geometria-parede-adicional';
import { encaixarDimensoesParedeAdicional } from './encaixe-paredes';
import { resolverPreviaDimensoesParedeAdicional } from './gestos-editor-3d';

export interface GestoRedimensionamentoParedeAdicionalEditor3d {
  parede: THREE.Mesh;
  comprimento: number;
  altura: number;
  dados: ParedeAdicionalProjeto;
  inicioX: number;
  inicioY: number;
  inversaInicial: THREE.Matrix4;
  plano: THREE.Plane;
  larguraNova: number;
  alturaNova: number;
}

export function iniciarGestoRedimensionamentoParedeAdicionalEditor3d(
  parede: THREE.Mesh,
  dados: ParedeAdicionalProjeto,
  ponto: { x: number; y: number },
  inversaInicial: THREE.Matrix4,
  plano: THREE.Plane,
): GestoRedimensionamentoParedeAdicionalEditor3d {
  const comprimento = comprimentoParedeAdicional(dados);
  return {
    parede,
    dados,
    comprimento,
    altura: dados.altura,
    inicioX: ponto.x,
    inicioY: ponto.y,
    inversaInicial,
    plano,
    larguraNova: comprimento,
    alturaNova: dados.altura,
  };
}

export function atualizarGestoRedimensionamentoParedeAdicionalEditor3d(
  gesto: GestoRedimensionamentoParedeAdicionalEditor3d,
  ponto: { x: number; y: number },
  principal: { comprimento: number; espessura: number },
  paredes: ParedeAdicionalProjeto[],
  laje: Parameters<typeof encaixarDimensoesParedeAdicional>[5],
) {
  const previa = resolverPreviaDimensoesParedeAdicional(gesto, ponto, principal, paredes, laje);
  gesto.larguraNova = previa.largura;
  gesto.alturaNova = previa.altura;
  gesto.parede.scale.set(gesto.larguraNova / gesto.comprimento, gesto.alturaNova / gesto.altura, 1);
  return previa;
}

export function finalizarGestoRedimensionamentoParedeAdicionalEditor3d(
  gesto: GestoRedimensionamentoParedeAdicionalEditor3d,
  principal: { comprimento: number; espessura: number },
  paredes: ParedeAdicionalProjeto[],
  laje: Parameters<typeof encaixarDimensoesParedeAdicional>[5],
): { comprimento: number; altura: number } {
  gesto.parede.scale.set(1, 1, 1);
  const encaixe = encaixarDimensoesParedeAdicional(
    gesto.dados,
    gesto.larguraNova,
    gesto.alturaNova,
    principal,
    paredes,
    laje,
  );
  return { comprimento: encaixe.comprimento, altura: encaixe.altura };
}
