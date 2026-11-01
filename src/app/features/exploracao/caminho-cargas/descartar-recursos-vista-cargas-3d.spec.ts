import * as THREE from 'three';
import { describe, expect, it, vi } from 'vitest';
import { descartarRecursosVistaCargas3d } from './descartar-recursos-vista-cargas-3d';

describe('descartarRecursosVistaCargas3d', () => {
  it('descarta a geometria e todos os materiais de malhas e linhas aninhadas', () => {
    const raiz = new THREE.Group();
    const geometriaMalha = new THREE.BoxGeometry(1, 1, 1);
    const materiaisMalha = [new THREE.MeshBasicMaterial(), new THREE.MeshBasicMaterial()];
    const geometriaLinha = new THREE.BufferGeometry();
    const materialLinha = new THREE.LineBasicMaterial();

    raiz.add(new THREE.Mesh(geometriaMalha, materiaisMalha));
    raiz.add(new THREE.Line(geometriaLinha, materialLinha));
    raiz.add(new THREE.Group());

    const descarteMalha = vi.spyOn(geometriaMalha, 'dispose');
    const descarteMateriaisMalha = materiaisMalha.map((material) => vi.spyOn(material, 'dispose'));
    const descarteLinha = vi.spyOn(geometriaLinha, 'dispose');
    const descarteMaterialLinha = vi.spyOn(materialLinha, 'dispose');

    descartarRecursosVistaCargas3d([raiz]);

    expect(descarteMalha).toHaveBeenCalledOnce();
    expect(descarteMateriaisMalha.map((spy) => spy.mock.calls.length)).toEqual([1, 1]);
    expect(descarteLinha).toHaveBeenCalledOnce();
    expect(descarteMaterialLinha).toHaveBeenCalledOnce();
  });
});
