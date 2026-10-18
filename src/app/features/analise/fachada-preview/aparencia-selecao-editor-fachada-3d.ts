import * as THREE from 'three';
import type { AcaoEditor3d } from './acoes-editor-fachada-3d';

/** Centraliza os efeitos visuais da seleção das aberturas e paredes do editor. */
export class AparenciaSelecaoEditorFachada3d {
  aplicarAberturas(paineis: Map<number, THREE.Mesh>, indiceSelecionado: number | null): void {
    for (const [indice, malha] of paineis) {
      const material = malha.material as THREE.MeshStandardMaterial;
      material.color.setHex(
        indice === indiceSelecionado ? 0x51c6a0 : (malha.userData['corBase'] as number),
      );
      material.emissive.setHex(indice === indiceSelecionado ? 0x0e4f3d : 0x000000);
    }
  }

  aplicarParedes(objetos: THREE.Object3D[], idSelecionado: number | null): void {
    for (const objeto of objetos) {
      const acao = objeto.userData['acao'] as AcaoEditor3d | undefined;
      if (acao?.tipo !== 'PAREDE_ADICIONAL' || !(objeto instanceof THREE.Mesh)) continue;
      const material = objeto.material as THREE.MeshStandardMaterial;
      material.emissive.setHex(acao.id === idSelecionado ? 0x5a3600 : 0x000000);
    }
  }
}
