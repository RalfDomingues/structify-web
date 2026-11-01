import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import type { ConfiguracaoCena } from '../modelo-cena/configuracao-cena';

/** Mantém renderer, câmera, controles e observação de tamanho da vista de cargas. */
export class RuntimeVistaCargas3d {
  renderer?: THREE.WebGLRenderer;
  scene?: THREE.Scene;
  camera?: THREE.PerspectiveCamera;
  controls?: OrbitControls;
  private observer?: ResizeObserver;
  private aoMoverCamera?: () => void;
  private cameraConfigurada = false;

  iniciar(canvas: HTMLCanvasElement, aoRedimensionar: () => void, aoMoverCamera: () => void): void {
    this.aoMoverCamera = aoMoverCamera;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setClearColor(0xe8f1ee);
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(38, 1, 0.1, 1000);
    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = false;
    this.controls.addEventListener('change', aoMoverCamera);
    this.observer = new ResizeObserver(aoRedimensionar);
    this.observer.observe(canvas.parentElement!);
  }

  redimensionar(): boolean {
    if (!this.renderer || !this.camera) return false;
    const canvas = this.renderer.domElement;
    const largura = canvas.clientWidth;
    const altura = canvas.clientHeight;
    if (largura < 1 || altura < 1) return false;
    this.renderer.setSize(largura, altura, false);
    this.camera.aspect = largura / altura;
    this.camera.updateProjectionMatrix();
    return true;
  }

  posicionarCamera(
    configuracao: ConfiguracaoCena,
    modeloConjunto: boolean | undefined,
    malhasSelecionaveis: readonly THREE.Object3D[],
    forcar = false,
  ): boolean {
    if (!this.camera || !this.controls || (this.cameraConfigurada && !forcar)) return false;
    if (modeloConjunto && malhasSelecionaveis.length) {
      this.scene?.updateMatrixWorld(true);
      const limites = new THREE.Box3();
      malhasSelecionaveis.forEach((malha) => limites.expandByObject(malha));
      const centro = limites.getCenter(new THREE.Vector3());
      const dimensoes = limites.getSize(new THREE.Vector3());
      const alcance = Math.max(dimensoes.x, dimensoes.z, dimensoes.y, 1);
      this.controls.target.copy(centro);
      this.camera.position.set(
        centro.x + alcance * 0.8,
        centro.y + alcance * 0.6,
        centro.z + alcance * 1.2,
      );
      this.camera.near = 0.01;
      this.camera.far = Math.max(1000, alcance * 10);
    } else {
      const comprimento = configuracao.comprimento || 1;
      const altura = configuracao.altura || 1;
      const profundidade = Math.max(configuracao.espessura, configuracao.larguraLaje ?? 0, 0.5);
      this.controls.target.set(comprimento / 2, altura / 2, -profundidade / 4);
      this.camera.position.set(
        comprimento * 0.15,
        altura * 0.72,
        Math.max(comprimento, altura) * 1.15,
      );
      this.camera.near = 0.01;
      this.camera.far = Math.max(1000, comprimento * 10);
    }
    this.camera.updateProjectionMatrix();
    this.controls.update();
    this.cameraConfigurada = true;
    return true;
  }

  renderizar(): void {
    if (this.scene && this.camera && this.renderer) this.renderer.render(this.scene, this.camera);
  }

  desconectar(): void {
    this.observer?.disconnect();
    this.observer = undefined;
    if (this.aoMoverCamera) this.controls?.removeEventListener('change', this.aoMoverCamera);
    this.controls?.dispose();
    this.controls = undefined;
    this.aoMoverCamera = undefined;
  }

  liberarRenderizador(): void {
    this.renderer?.dispose();
    this.renderer = undefined;
    this.scene = undefined;
    this.camera = undefined;
  }
}
