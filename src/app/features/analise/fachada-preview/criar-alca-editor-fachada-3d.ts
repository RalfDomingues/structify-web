import * as THREE from 'three';
import type { AcaoEditor3d } from './acoes-editor-fachada-3d';

export function criarAlcaEditorFachada3d(
  x: number,
  y: number,
  z: number,
  acao: AcaoEditor3d,
): THREE.Mesh {
  const malha = new THREE.Mesh(
    new THREE.SphereGeometry(0.085, 16, 12),
    new THREE.MeshStandardMaterial({
      color: 0x147d64,
      roughness: 0.32,
      metalness: 0.08,
      emissive: 0x073e30,
      emissiveIntensity: 0.2,
    }),
  );
  malha.position.set(x, y, z);
  malha.userData['acao'] = acao;
  malha.castShadow = true;
  return malha;
}
