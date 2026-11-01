import * as THREE from 'three';

/** Libera os recursos das malhas pertencentes às raízes retiradas da cena do editor. */
export function descartarRecursosMalhasEditor(raizes: readonly THREE.Object3D[]): void {
  const geometrias = new Set<THREE.BufferGeometry>();
  const materiais = new Set<THREE.Material>();
  const texturas = new Set<THREE.Texture>();

  for (const raiz of raizes)
    raiz.traverse((objeto) => {
      if (!(objeto instanceof THREE.Mesh || objeto instanceof THREE.LineSegments)) return;
      geometrias.add(objeto.geometry);
      const usados = Array.isArray(objeto.material) ? objeto.material : [objeto.material];
      usados.forEach((material) => {
        materiais.add(material);
        if ('map' in material && material.map instanceof THREE.Texture) texturas.add(material.map);
      });
    });

  geometrias.forEach((geometria) => geometria.dispose());
  texturas.forEach((textura) => textura.dispose());
  materiais.forEach((material) => material.dispose());
}
