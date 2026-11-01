import * as THREE from 'three';

export function destacarElementoSelecionadoVistaCargas3d(
  malhas: THREE.Object3D[],
  idSelecionado: string,
): void {
  for (const malha of malhas) {
    const corBase = malha.userData['corBase'] as number;
    const material = (malha as THREE.Mesh).material;
    const materiais = Array.isArray(material) ? material : [material];
    materiais.forEach((item) => {
      if ('color' in item) {
        (item as THREE.MeshStandardMaterial).color.setHex(
          malha.userData['elementoCenaId'] === idSelecionado ? 0x147d64 : corBase,
        );
      }
    });
  }
}

export function definirVisibilidadeLajeVistaCargas3d(
  malhas: THREE.Object3D[],
  visivel: boolean,
): void {
  for (const malha of malhas) malha.visible = visivel;
}
