import * as THREE from 'three';

/** Concentra a conversão entre coordenadas do canvas e consultas geométricas do editor. */
export class RaycasterEditorFachada3d {
  private readonly raycaster = new THREE.Raycaster();
  private readonly ponteiro = new THREE.Vector2();
  private readonly ponto = new THREE.Vector3();

  intersecarObjetos(
    evento: Pick<MouseEvent, 'clientX' | 'clientY'>,
    canvas: HTMLCanvasElement,
    camera: THREE.Camera,
    objetos: THREE.Object3D[],
  ): THREE.Intersection | null {
    this.definirRaio(evento, canvas, camera);
    return this.raycaster.intersectObjects(objetos, false)[0] ?? null;
  }

  intersecarPlano(
    evento: MouseEvent,
    canvas: HTMLCanvasElement,
    camera: THREE.Camera,
    coordenadaZ: number,
  ): THREE.Vector3 | null {
    this.definirRaio(evento, canvas, camera);
    const plano = new THREE.Plane(new THREE.Vector3(0, 0, 1), -coordenadaZ);
    return this.raycaster.ray.intersectPlane(plano, this.ponto)?.clone() ?? null;
  }

  intersecarPlanoVertical(
    evento: MouseEvent,
    canvas: HTMLCanvasElement,
    camera: THREE.Camera,
    eixo: 'X' | 'Z',
    coordenada: number,
  ): THREE.Vector3 | null {
    this.definirRaio(evento, canvas, camera);
    const normal = eixo === 'X' ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 0, 1);
    const plano = new THREE.Plane(normal, -coordenada);
    return this.raycaster.ray.intersectPlane(plano, this.ponto)?.clone() ?? null;
  }

  intersecarPlanoParede(
    evento: MouseEvent,
    canvas: HTMLCanvasElement,
    camera: THREE.Camera,
    parede: THREE.Mesh,
  ): THREE.Vector3 | null {
    this.definirRaio(evento, canvas, camera);
    parede.updateWorldMatrix(true, false);
    const normal = new THREE.Vector3(0, 0, 1).transformDirection(parede.matrixWorld);
    const origem = parede.localToWorld(new THREE.Vector3());
    const plano = new THREE.Plane().setFromNormalAndCoplanarPoint(normal, origem);
    const ponto = this.raycaster.ray.intersectPlane(plano, new THREE.Vector3());
    return ponto ? parede.worldToLocal(ponto) : null;
  }

  intersecarPlanoTransformado(
    evento: MouseEvent,
    canvas: HTMLCanvasElement,
    camera: THREE.Camera,
    plano: THREE.Plane,
    inversa: THREE.Matrix4,
  ): THREE.Vector3 | null {
    this.definirRaio(evento, canvas, camera);
    const ponto = this.raycaster.ray.intersectPlane(plano, new THREE.Vector3());
    return ponto?.applyMatrix4(inversa) ?? null;
  }

  private definirRaio(
    evento: Pick<MouseEvent, 'clientX' | 'clientY'>,
    canvas: HTMLCanvasElement,
    camera: THREE.Camera,
  ): void {
    const retangulo = canvas.getBoundingClientRect();
    this.ponteiro.set(
      ((evento.clientX - retangulo.left) / retangulo.width) * 2 - 1,
      (-(evento.clientY - retangulo.top) / retangulo.height) * 2 + 1,
    );
    this.raycaster.setFromCamera(this.ponteiro, camera);
  }
}
