import * as THREE from 'three';

/** Garante iluminação, piso e grade fixos da cena do editor de fachada. */
export function garantirAmbienteEditorFachada(
  scene: THREE.Scene,
  comprimentoParede: number,
  nivelPiso: number,
): void {
  if (!scene.children.some((objeto) => objeto.userData['fixo'])) {
    const ambiente = new THREE.HemisphereLight(0xffffff, 0x728078, 2.15);
    ambiente.userData['fixo'] = true;
    const principal = new THREE.DirectionalLight(0xfff8eb, 3.1);
    principal.position.set(-5, 9, 8);
    principal.castShadow = true;
    principal.shadow.mapSize.set(1024, 1024);
    principal.shadow.camera.left = -12;
    principal.shadow.camera.right = 12;
    principal.shadow.camera.top = 10;
    principal.shadow.camera.bottom = -5;
    principal.userData['fixo'] = true;
    const preenchimento = new THREE.DirectionalLight(0xdce9ff, 0.75);
    preenchimento.position.set(8, 4, -7);
    preenchimento.userData['fixo'] = true;
    scene.add(ambiente, principal, preenchimento);
  }

  let piso = scene.getObjectByName('piso-editor') as THREE.Mesh | undefined;
  if (!piso) {
    piso = new THREE.Mesh(
      new THREE.PlaneGeometry(1, 1),
      new THREE.MeshStandardMaterial({ color: 0xe3eae6, roughness: 1 }),
    );
    piso.name = 'piso-editor';
    piso.rotation.x = -Math.PI / 2;
    piso.scale.set(200, 200, 1);
    piso.receiveShadow = true;
    piso.userData['fixo'] = true;
    scene.add(piso);
  }
  piso.position.set(comprimentoParede / 2, nivelPiso, 0);

  let grade = scene.getObjectByName('grade-editor') as THREE.GridHelper | undefined;
  if (!grade) {
    grade = new THREE.GridHelper(200, 400, 0xb8c8c0, 0xd2ddd7);
    grade.name = 'grade-editor';
    (grade.material as THREE.Material).transparent = true;
    (grade.material as THREE.Material).opacity = 0.36;
    grade.userData['fixo'] = true;
    scene.add(grade);
  }
  grade.position.set(comprimentoParede / 2, nivelPiso + 0.007, 0);
}
