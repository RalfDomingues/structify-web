import * as THREE from 'three';
import { describe, expect, it, vi } from 'vitest';
import { prepararCenaVistaCargas3d } from './preparar-cena-vista-cargas-3d';

describe('prepararCenaVistaCargas3d', () => {
  it('preserva objetos fixos, descarta os dinâmicos e limpa as listas da cena anterior', () => {
    const cena = new THREE.Scene();
    const objetoFixo = new THREE.Group();
    objetoFixo.userData['fixo'] = true;
    const geometriaDinamica = new THREE.BoxGeometry(1, 1, 1);
    const materialDinamico = new THREE.MeshBasicMaterial();
    const objetoDinamico = new THREE.Mesh(geometriaDinamica, materialDinamico);
    cena.add(objetoFixo, objetoDinamico);
    const descartarGeometria = vi.spyOn(geometriaDinamica, 'dispose');
    const descartarMaterial = vi.spyOn(materialDinamico, 'dispose');
    const malhasSelecionaveis: THREE.Object3D[] = [objetoDinamico];
    const malhasLaje: THREE.Object3D[] = [objetoDinamico];

    prepararCenaVistaCargas3d(cena, malhasSelecionaveis, malhasLaje);

    expect(cena.children).toEqual([objetoFixo]);
    expect(descartarGeometria).toHaveBeenCalledOnce();
    expect(descartarMaterial).toHaveBeenCalledOnce();
    expect(malhasSelecionaveis).toEqual([]);
    expect(malhasLaje).toEqual([]);
  });
});
