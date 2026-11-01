import * as THREE from 'three';
import type { ModeloFachadaPreview } from './projetar-fachada';
import type { AcaoEditor3d } from './acoes-editor-fachada-3d';
import type { RaycasterEditorFachada3d } from './raycaster-editor-fachada-3d';

/** Centraliza consultas de ponteiro à cena e aos planos usados pelos gestos do editor. */
export class ConsultasInteracaoEditorFachada3d {
  constructor(
    private readonly raycaster: RaycasterEditorFachada3d,
    private readonly obterRenderer: () => THREE.WebGLRenderer | undefined,
    private readonly obterCamera: () => THREE.Camera | undefined,
    private readonly obterObjetosInterativos: () => THREE.Object3D[],
    private readonly obterModelo: () => ModeloFachadaPreview,
  ) {}

  intersecar(evento: MouseEvent): AcaoEditor3d | null {
    const hit = this.intersecarHit(evento);
    return (hit?.object.userData['acao'] as AcaoEditor3d | undefined) ?? null;
  }

  intersecarHit(evento: Pick<MouseEvent, 'clientX' | 'clientY'>): THREE.Intersection | null {
    const renderer = this.obterRenderer();
    const camera = this.obterCamera();
    if (!renderer || !camera) return null;
    return this.raycaster.intersecarObjetos(
      evento,
      renderer.domElement,
      camera,
      this.obterObjetosInterativos(),
    );
  }

  intersectarPlano(evento: MouseEvent): THREE.Vector3 | null {
    const renderer = this.obterRenderer();
    const camera = this.obterCamera();
    if (!renderer || !camera) return null;
    const frente = this.obterModelo().espessuraMetros / 2 + 0.02;
    return this.raycaster.intersecarPlano(evento, renderer.domElement, camera, frente);
  }

  intersectarPlanoParede(evento: MouseEvent, parede: THREE.Mesh): THREE.Vector3 | null {
    const renderer = this.obterRenderer();
    const camera = this.obterCamera();
    if (!renderer || !camera) return null;
    return this.raycaster.intersecarPlanoParede(evento, renderer.domElement, camera, parede);
  }

  intersectarPlanoTransformado(
    evento: MouseEvent,
    plano: THREE.Plane,
    inversa: THREE.Matrix4,
  ): THREE.Vector3 | null {
    const renderer = this.obterRenderer();
    const camera = this.obterCamera();
    if (!renderer || !camera) return null;
    return this.raycaster.intersecarPlanoTransformado(
      evento,
      renderer.domElement,
      camera,
      plano,
      inversa,
    );
  }

  intersectarPlanoVertical(
    evento: MouseEvent,
    eixo: 'X' | 'Z',
    coordenada: number,
  ): THREE.Vector3 | null {
    const renderer = this.obterRenderer();
    const camera = this.obterCamera();
    if (!renderer || !camera) return null;
    return this.raycaster.intersecarPlanoVertical(
      evento,
      renderer.domElement,
      camera,
      eixo,
      coordenada,
    );
  }
}
