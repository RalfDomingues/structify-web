import * as THREE from 'three';
import { descartarRecursosMalhasEditor } from './recursos-cena-editor';

describe('recursos da cena do editor 3D', () => {
  it('descarta uma vez recursos compartilhados entre malhas e linhas removidas', () => {
    const geometria = new THREE.BufferGeometry();
    const textura = new THREE.Texture();
    const material = new THREE.MeshStandardMaterial({ map: textura });
    const geometriaLinha = new THREE.BufferGeometry();
    const materialLinha = new THREE.LineBasicMaterial();
    const descartarGeometria = vi.spyOn(geometria, 'dispose');
    const descartarTextura = vi.spyOn(textura, 'dispose');
    const descartarMaterial = vi.spyOn(material, 'dispose');
    const descartarGeometriaLinha = vi.spyOn(geometriaLinha, 'dispose');
    const descartarMaterialLinha = vi.spyOn(materialLinha, 'dispose');
    const grupo = new THREE.Group();
    grupo.add(
      new THREE.Mesh(geometria, material),
      new THREE.Mesh(geometria, material),
      new THREE.LineSegments(geometriaLinha, materialLinha),
    );

    descartarRecursosMalhasEditor([grupo]);

    expect(descartarGeometria).toHaveBeenCalledTimes(1);
    expect(descartarTextura).toHaveBeenCalledTimes(1);
    expect(descartarMaterial).toHaveBeenCalledTimes(1);
    expect(descartarGeometriaLinha).toHaveBeenCalledTimes(1);
    expect(descartarMaterialLinha).toHaveBeenCalledTimes(1);
  });
});
