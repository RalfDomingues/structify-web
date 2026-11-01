import * as THREE from 'three';
import { descartarRecursosVistaCargas3d } from './descartar-recursos-vista-cargas-3d';

export function prepararCenaVistaCargas3d(
  cena: THREE.Scene,
  malhasSelecionaveis: THREE.Object3D[],
  malhasLaje: THREE.Object3D[],
): void {
  for (const objeto of [...cena.children]) {
    if (objeto.userData['fixo']) continue;
    cena.remove(objeto);
    descartarRecursosVistaCargas3d([objeto]);
  }
  malhasSelecionaveis.length = 0;
  malhasLaje.length = 0;

  if (!cena.children.some((objeto) => objeto.userData['fixo'])) {
    const luzAmbiente = new THREE.HemisphereLight(0xffffff, 0x64736c, 2);
    luzAmbiente.userData['fixo'] = true;
    const luz = new THREE.DirectionalLight(0xffffff, 2.2);
    luz.position.set(-4, 8, -7);
    luz.userData['fixo'] = true;
    cena.add(luzAmbiente, luz);
  }
  cena.background = new THREE.Color(0xe8f1ee);
}
