import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { recortarPlantaLaje, type RetanguloPlanta } from './recortes-laje';

export function criarGeometriaLajeRecortada(
  planta: RetanguloPlanta, baseY: number, espessura: number,
  apoios: RetanguloPlanta[],
): THREE.BufferGeometry {
  const partes = recortarPlantaLaje(planta, apoios).map(parte => {
    const geometria = new THREE.BoxGeometry(
      parte.fimX - parte.inicioX, espessura, parte.fimZ - parte.inicioZ);
    geometria.translate((parte.inicioX + parte.fimX) / 2,
      baseY + espessura / 2, (parte.inicioZ + parte.fimZ) / 2);
    return geometria;
  });
  if (!partes.length) return new THREE.BufferGeometry();
  const unificada = mergeGeometries(partes, false);
  partes.forEach(parte => parte.dispose());
  if (!unificada) throw new Error('Não foi possível gerar o recorte da laje.');
  return unificada;
}
