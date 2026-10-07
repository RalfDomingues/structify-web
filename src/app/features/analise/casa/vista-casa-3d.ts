import { AfterViewInit, Component, ElementRef, OnDestroy, effect, input, output, viewChild } from '@angular/core';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import type { ParedeCasaProjeto, SnapshotCasaProjeto } from '../../../core/api/perfis-locais.service';
import { converterParaMetros, type UnidadeComprimento } from '../../../shared/unidades/comprimento';
import { aberturasVisiveisDaParede } from './modelo-casa';

@Component({
  selector: 'app-vista-casa-3d',
  template: `<section class="casa-3d" aria-label="Modelo espacial das quatro paredes">
    <div class="lista-paredes" role="group" aria-label="Selecionar parede da casa">
      @for (parede of casa().paredes; track parede.id) {
        <button type="button" [attr.aria-pressed]="parede.id === casa().paredeAtivaId"
          (click)="selecionarParede.emit(parede.id)">{{ rotulo(parede.id) }}</button>
      }
    </div>
    <div class="palco">
      <canvas #canvas (pointerdown)="iniciarClique($event)" (pointerup)="selecionarNoCanvas($event)"
        aria-label="Vista tridimensional da casa. Selecione uma parede pela lista acima para editá-la."></canvas>
      @if (falha) { <p role="status">Não foi possível iniciar a vista 3D neste navegador.</p> }
    </div>
    <div class="rodape"><span>Arraste para orbitar · Shift + arraste para mover · roda para zoom</span>
      <button type="button" (click)="reenquadrar()">Reenquadrar</button></div>
    <p class="limite">A análise abaixo pertence à parede selecionada. Os encontros entre paredes e a
      transferência de cargas do conjunto ainda não são calculados.</p>
  </section>`,
  styles: [`
    .casa-3d { margin: 1rem 0; padding: 1rem; border: 1px solid #d1ddd7; border-radius: .8rem; background: #f8faf9; }
    .lista-paredes, .rodape { display: flex; flex-wrap: wrap; align-items: center; gap: .45rem; }
    .lista-paredes { margin-bottom: .7rem; }
    button { padding: .45rem .7rem; border: 1px solid #8ca79b; border-radius: .4rem; color: #173c35;
      background: white; font: inherit; cursor: pointer; }
    button[aria-pressed='true'] { background: #173c35; color: white; }
    button:focus-visible { outline: 3px solid #319578; outline-offset: 2px; }
    .palco { position: relative; height: clamp(24rem, 42vw, 38rem); overflow: hidden; border-radius: .6rem; background: #e8f1ee; }
    canvas { display: block; width: 100%; height: 100%; touch-action: none; cursor: grab; }
    .palco p { position: absolute; top: .5rem; left: .5rem; padding: .5rem; background: white; }
    .rodape { justify-content: space-between; padding: .6rem 0; font-size: .8rem; }
    .limite { margin: .2rem 0 0; color: #52625d; font-size: .8rem; }
  `],
})
export class VistaCasa3dComponent implements AfterViewInit, OnDestroy {
  readonly casa = input.required<SnapshotCasaProjeto>();
  readonly selecionarParede = output<string>();
  private readonly canvas = viewChild.required<ElementRef<HTMLCanvasElement>>('canvas');
  protected falha = false;
  private renderer?: THREE.WebGLRenderer;
  private scene?: THREE.Scene;
  private camera?: THREE.PerspectiveCamera;
  private controls?: OrbitControls;
  private observer?: ResizeObserver;
  private cameraConfigurada = false;
  private readonly raycaster = new THREE.Raycaster();
  private readonly ponteiro = new THREE.Vector2();
  private readonly malhas: THREE.Mesh[] = [];
  private pontoInicial: { x: number; y: number } | null = null;
  private readonly atualizar = effect(() => {
    this.casa();
    if (this.scene) this.construirCena();
  });

  protected rotulo(id: string): string {
    return ({ frente: 'Frente', direita: 'Direita', fundos: 'Fundos', esquerda: 'Esquerda' } as Record<string, string>)[id]
      ?? id;
  }

  ngAfterViewInit(): void {
    try {
      const canvas = this.canvas().nativeElement;
      this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      this.scene = new THREE.Scene();
      this.scene.background = new THREE.Color(0xe8f1ee);
      this.camera = new THREE.PerspectiveCamera(40, 1, .01, 1000);
      this.controls = new OrbitControls(this.camera, canvas);
      this.controls.addEventListener('change', () => this.renderizar());
      this.observer = new ResizeObserver(() => this.atualizarTamanho());
      this.observer.observe(canvas.parentElement!);
      this.construirCena();
      this.atualizarTamanho();
    } catch { this.falha = true; }
  }

  ngOnDestroy(): void {
    this.observer?.disconnect();
    this.controls?.dispose();
    this.limparMalhas();
    this.renderer?.dispose();
  }

  protected iniciarClique(evento: PointerEvent): void {
    this.pontoInicial = { x: evento.clientX, y: evento.clientY };
  }

  protected selecionarNoCanvas(evento: PointerEvent): void {
    if (!this.pontoInicial || !this.camera || !this.renderer) return;
    const deslocamento = Math.hypot(evento.clientX - this.pontoInicial.x, evento.clientY - this.pontoInicial.y);
    this.pontoInicial = null;
    if (deslocamento > 5) return;
    const limites = this.renderer.domElement.getBoundingClientRect();
    if (!limites.width || !limites.height) return;
    this.ponteiro.set((evento.clientX - limites.left) / limites.width * 2 - 1,
      -(evento.clientY - limites.top) / limites.height * 2 + 1);
    this.raycaster.setFromCamera(this.ponteiro, this.camera);
    const malha = this.raycaster.intersectObjects(this.malhas, false)[0]?.object;
    const id = malha?.userData['paredeId'] as string | undefined;
    if (id) this.selecionarParede.emit(id);
  }

  protected reenquadrar(): void {
    this.posicionarCamera();
    this.renderizar();
  }

  private construirCena(): void {
    if (!this.scene) return;
    this.limparMalhas();
    if (!this.scene.children.length) {
      this.scene.add(new THREE.HemisphereLight(0xffffff, 0x71847c, 2));
      const luz = new THREE.DirectionalLight(0xffffff, 2);
      luz.position.set(-5, 9, 7);
      this.scene.add(luz);
    }
    for (const parede of this.casa().paredes) {
      const malha = this.criarParede(parede);
      if (!malha) continue;
      this.scene.add(malha);
      this.malhas.push(malha);
    }
    if (!this.cameraConfigurada) { this.posicionarCamera(); this.cameraConfigurada = true; }
    this.renderizar();
  }

  private criarParede(parede: ParedeCasaProjeto): THREE.Mesh | null {
    const valores = parede.valores;
    const medida = (campo: string, unidade: string): number => {
      const valor = valores[campo];
      return typeof valor === 'number' ? converterParaMetros(valor, valores[unidade] as UnidadeComprimento) : 0;
    };
    const comprimento = medida('comprimento', 'unidadeComprimento');
    const altura = medida('altura', 'unidadeAltura');
    const espessura = medida('espessura', 'unidadeEspessura');
    if (comprimento <= 0 || altura <= 0 || espessura <= 0) return null;
    const forma = new THREE.Shape();
    forma.moveTo(0, 0); forma.lineTo(comprimento, 0); forma.lineTo(comprimento, altura);
    forma.lineTo(0, altura); forma.closePath();
    for (const { largura, altura: alturaAbertura, centro, base } of aberturasVisiveisDaParede(parede)) {
      if (largura <= 0 || alturaAbertura <= 0
        || centro - largura / 2 < 0 || centro + largura / 2 > comprimento
        || base < 0 || base + alturaAbertura > altura) continue;
      const furo = new THREE.Path();
      furo.moveTo(centro - largura / 2, base);
      furo.lineTo(centro - largura / 2, base + alturaAbertura);
      furo.lineTo(centro + largura / 2, base + alturaAbertura);
      furo.lineTo(centro + largura / 2, base); furo.closePath();
      forma.holes.push(furo);
    }
    const madeira = valores['codigoMaterial'] === 'TABUA_E_MATA_JUNTA';
    const selecionada = parede.id === this.casa().paredeAtivaId;
    const malha = new THREE.Mesh(new THREE.ExtrudeGeometry(forma,
      { depth: espessura, bevelEnabled: false }),
      new THREE.MeshStandardMaterial({ color: selecionada ? 0x147d64 : madeira ? 0xa8794d : 0xcdbb9d,
        roughness: .85, side: THREE.DoubleSide }));
    const angulo = parede.orientacao * Math.PI / 180;
    malha.position.set(parede.origemX + espessura / 2 * Math.sin(angulo), 0,
      parede.origemZ - espessura / 2 * Math.cos(angulo));
    malha.rotation.y = -angulo;
    malha.userData['paredeId'] = parede.id;
    return malha;
  }

  private limparMalhas(): void {
    for (const malha of this.malhas) {
      this.scene?.remove(malha);
      malha.geometry.dispose();
      (malha.material as THREE.Material).dispose();
    }
    this.malhas.length = 0;
  }

  private posicionarCamera(): void {
    if (!this.camera || !this.controls) return;
    const direita = this.casa().paredes.find(p => p.id === 'direita');
    const fundos = this.casa().paredes.find(p => p.id === 'fundos');
    const largura = direita?.origemX ?? 4;
    const profundidade = fundos?.origemZ ?? 4;
    const dimensao = Math.max(largura, profundidade, 3);
    this.controls.target.set(largura / 2, 1, profundidade / 2);
    this.camera.position.set(largura / 2 + dimensao, dimensao * .9,
      profundidade / 2 + dimensao);
    this.camera.lookAt(this.controls.target);
    this.controls.update();
  }

  private atualizarTamanho(): void {
    if (!this.renderer || !this.camera) return;
    const canvas = this.canvas().nativeElement;
    if (!canvas.clientWidth || !canvas.clientHeight) return;
    this.renderer.setSize(canvas.clientWidth, canvas.clientHeight, false);
    this.camera.aspect = canvas.clientWidth / canvas.clientHeight;
    this.camera.updateProjectionMatrix();
    this.renderizar();
  }

  private renderizar(): void {
    if (this.renderer && this.scene && this.camera) this.renderer.render(this.scene, this.camera);
  }
}
