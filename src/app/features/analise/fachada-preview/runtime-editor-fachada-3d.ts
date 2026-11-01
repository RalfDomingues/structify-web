import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

export interface EventosRuntimeEditorFachada3d {
  ponteiroPressionado: (evento: PointerEvent) => void;
  ponteiroMovido: (evento: PointerEvent) => void;
  ponteiroSolto: (evento: PointerEvent) => void;
  ponteiroCancelado: (evento: PointerEvent) => void;
  menuContexto: (evento: MouseEvent) => void;
}

export class RuntimeEditorFachada3d {
  renderer?: THREE.WebGLRenderer;
  scene?: THREE.Scene;
  camera?: THREE.PerspectiveCamera;
  controls?: OrbitControls;
  private observer?: ResizeObserver;
  private canvas?: HTMLCanvasElement;
  private eventos?: EventosRuntimeEditorFachada3d;
  private atualizarAposMoverCamera?: () => void;
  private quadroRenderizacao: number | null = null;
  private cameraConfigurada = false;

  iniciar(
    canvas: HTMLCanvasElement,
    eventos: EventosRuntimeEditorFachada3d,
    aoRedimensionar: () => void,
    aoMoverCamera: () => void,
  ): void {
    this.canvas = canvas;
    this.eventos = eventos;
    this.atualizarAposMoverCamera = aoMoverCamera;

    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setClearColor(0xe8f1ee);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0xe8f1ee);
    this.camera = new THREE.PerspectiveCamera(36, 1, 0.01, 1000);
    this.controls = new OrbitControls(this.camera, canvas);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.08;
    this.controls.screenSpacePanning = true;
    this.controls.minDistance = 1;
    this.controls.maxDistance = 100;
    this.controls.addEventListener('change', aoMoverCamera);

    canvas.addEventListener('pointerdown', eventos.ponteiroPressionado, true);
    canvas.addEventListener('pointermove', eventos.ponteiroMovido);
    canvas.addEventListener('pointerup', eventos.ponteiroSolto);
    canvas.addEventListener('pointercancel', eventos.ponteiroCancelado);
    canvas.addEventListener('contextmenu', eventos.menuContexto);
    this.observer = new ResizeObserver(aoRedimensionar);
    this.observer.observe(canvas.parentElement!);
  }

  desconectar(): void {
    if (this.quadroRenderizacao !== null) cancelAnimationFrame(this.quadroRenderizacao);
    this.quadroRenderizacao = null;
    if (this.canvas && this.eventos) {
      this.canvas.removeEventListener('pointerdown', this.eventos.ponteiroPressionado, true);
      this.canvas.removeEventListener('pointermove', this.eventos.ponteiroMovido);
      this.canvas.removeEventListener('pointerup', this.eventos.ponteiroSolto);
      this.canvas.removeEventListener('pointercancel', this.eventos.ponteiroCancelado);
      this.canvas.removeEventListener('contextmenu', this.eventos.menuContexto);
    }
    this.observer?.disconnect();
    this.observer = undefined;
    if (this.atualizarAposMoverCamera) {
      this.controls?.removeEventListener('change', this.atualizarAposMoverCamera);
    }
    if (typeof this.controls?.dispose === 'function') this.controls.dispose();
    this.controls = undefined;
    this.canvas = undefined;
    this.eventos = undefined;
    this.atualizarAposMoverCamera = undefined;
  }

  liberarRenderizador(): void {
    if (this.quadroRenderizacao !== null) cancelAnimationFrame(this.quadroRenderizacao);
    this.quadroRenderizacao = null;
    this.renderer?.dispose();
    this.renderer = undefined;
    this.scene = undefined;
    this.camera = undefined;
  }

  solicitarRenderizacao(antesDeRenderizar: () => void): void {
    if (!this.scene || !this.camera || !this.renderer || this.quadroRenderizacao !== null) return;
    this.quadroRenderizacao = requestAnimationFrame(() => {
      this.quadroRenderizacao = null;
      if (!this.scene || !this.camera || !this.renderer) return;
      antesDeRenderizar();
      // OrbitControls mantém deltas de amortecimento após o gesto de órbita.
      // Atualizá-los enquanto o controle está bloqueado por um arraste de
      // geometria move a câmera sob o cursor e faz a prévia parecer oscilar.
      const mudou = this.controls?.enabled ? this.controls.update() : false;
      this.renderer.render(this.scene, this.camera);
      if (mudou) this.solicitarRenderizacao(antesDeRenderizar);
    });
  }

  redimensionar(): boolean {
    if (!this.canvas || !this.renderer || !this.camera) return false;
    const largura = this.canvas.clientWidth;
    const altura = this.canvas.clientHeight;
    if (largura < 1 || altura < 1) return false;
    this.renderer.setSize(largura, altura, false);
    this.camera.aspect = largura / altura;
    this.camera.updateProjectionMatrix();
    return true;
  }

  posicionarCamera(comprimento: number, altura: number, forcar = false): boolean {
    if (!this.camera || !this.controls || (this.cameraConfigurada && !forcar) || !this.canvas)
      return false;
    const proporcao = this.canvas.clientWidth / Math.max(1, this.canvas.clientHeight);
    const tangente = Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2));
    const distancia = Math.max(
      (comprimento * 1.24) / (2 * tangente * Math.max(0.5, proporcao)),
      (altura * 1.42) / (2 * tangente),
    );
    this.controls.target.set(comprimento / 2, altura * 0.47, 0);
    this.camera.position.set(
      comprimento / 2 + distancia * 0.1,
      altura * 0.47 + distancia * 0.13,
      distancia,
    );
    this.camera.near = 0.01;
    this.camera.far = Math.max(1000, comprimento * 10);
    this.camera.updateProjectionMatrix();
    this.controls.update();
    this.cameraConfigurada = true;
    return true;
  }

  redefinirCamera(): void {
    this.cameraConfigurada = false;
  }

  capturarPonteiro(evento: PointerEvent): void {
    if (this.controls) this.controls.enabled = false;
    this.renderer?.domElement.setPointerCapture(evento.pointerId);
  }

  liberarPonteiro(evento: PointerEvent): void {
    const canvas = this.renderer?.domElement;
    if (canvas?.hasPointerCapture(evento.pointerId)) canvas.releasePointerCapture(evento.pointerId);
  }

  habilitarControles(): void {
    if (this.controls) this.controls.enabled = true;
  }
}
