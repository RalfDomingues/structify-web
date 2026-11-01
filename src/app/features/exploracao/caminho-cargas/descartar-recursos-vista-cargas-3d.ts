import * as THREE from 'three';

/** Descarta geometrias e materiais de malhas/linhas removidas da vista. */
export function descartarRecursosVistaCargas3d(raizes: readonly THREE.Object3D[]): void {
  for (const raiz of raizes)
    raiz.traverse((objeto) => {
      if (!(objeto instanceof THREE.Mesh || objeto instanceof THREE.Line)) return;
      objeto.geometry.dispose();
      const materiais = Array.isArray(objeto.material) ? objeto.material : [objeto.material];
      materiais.forEach((material) => material.dispose());
    });
}
