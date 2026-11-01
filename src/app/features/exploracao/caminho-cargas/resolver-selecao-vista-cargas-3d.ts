import * as THREE from 'three';

export function resolverElementoSelecionadoVistaCargas3d(
  evento: PointerEvent,
  inicio: { x: number; y: number },
  canvas: HTMLCanvasElement,
  camera: THREE.Camera,
  malhasSelecionaveis: THREE.Object3D[],
): string | null {
  if (Math.hypot(evento.clientX - inicio.x, evento.clientY - inicio.y) > 5) return null;
  const retangulo = canvas.getBoundingClientRect();
  if (retangulo.width === 0 || retangulo.height === 0) return null;

  const ponteiro = new THREE.Vector2(
    ((evento.clientX - retangulo.left) / retangulo.width) * 2 - 1,
    -((evento.clientY - retangulo.top) / retangulo.height) * 2 + 1,
  );
  const raycaster = new THREE.Raycaster();
  raycaster.setFromCamera(ponteiro, camera);
  const intersecao = raycaster.intersectObjects(
    malhasSelecionaveis.filter((malha) => malha.visible),
    false,
  )[0];
  return (intersecao?.object.userData['elementoCenaId'] as string | undefined) ?? null;
}
