import {
  AfterViewInit,
  Component,
  ElementRef,
  OnDestroy,
  effect,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { TipoAbertura } from '../../../core/api/analise-geometrica.models';
import type { ModeloFachadaPreview } from './projetar-fachada';
import {
  arrastouComBotaoDireito,
  moverAbertura3d,
  redimensionarElemento3d,
} from './gestos-editor-3d';

type Acao =
  | { tipo: 'PAREDE' }
  | { tipo: 'ABERTURA'; indice: number }
  | { tipo: 'REDIMENSIONAR_PAREDE' }
  | { tipo: 'REDIMENSIONAR_ABERTURA'; indice: number };
type AlteracaoPendente =
  | { tipo: 'POSICAO'; indice: number; centro: number; base: number }
  | {
      tipo: 'DIMENSOES';
      alvo: 'PAREDE' | 'ABERTURA';
      indice: number | null;
      largura: number;
      altura: number;
    };
type AberturaGeometrica = Pick<
  ModeloFachadaPreview['aberturas'][number],
  'centroHorizontal' | 'distanciaPiso' | 'largura' | 'altura'
>;
type MenuContexto3d =
  | { alvo: 'PAREDE'; x: number; y: number; centroHorizontal: number; centroVertical: number }
  | { alvo: 'ABERTURA'; x: number; y: number; indice: number };

@Component({
  selector: 'app-editor-fachada-3d',
  template: `<div class="barra-editor" role="toolbar" aria-label="Ferramentas de edição 3D">
      <button
        type="button"
        [class.ativo]="ferramenta() === 'JANELA'"
        [attr.aria-pressed]="ferramenta() === 'JANELA'"
        (click)="escolherFerramenta('JANELA')"
      >
        Inserir janela
      </button>
      <button
        type="button"
        [class.ativo]="ferramenta() === 'PORTA'"
        [attr.aria-pressed]="ferramenta() === 'PORTA'"
        (click)="escolherFerramenta('PORTA')"
      >
        Inserir porta
      </button>
      @if (aberturaSelecionada() !== null) {
        <button type="button" class="excluir" (click)="excluirSelecionada()">
          Excluir abertura
        </button>
      }
      <span
        >Arraste portas e janelas para mover. Use a alça no canto para redimensionar. Arraste o
        fundo para orbitar; botão direito na parede para inserir; Shift + arraste para mover a
        vista; roda para zoom. Selecione uma abertura na lista para mover com as setas ou excluir
        com Delete.</span
      >
    </div>
    @if (modelo().aberturas.length) {
      <div class="lista-aberturas" role="group" aria-label="Aberturas da parede 3D" (keydown)="teclado($event)">
        @for (abertura of modelo().aberturas; track abertura.indiceControle) {
          <button
            type="button"
            [attr.aria-pressed]="aberturaSelecionada() === abertura.indiceControle"
            (click)="selecionarAbertura(abertura.indiceControle)"
          >
            {{ abertura.identificacao }}
          </button>
        }
      </div>
    }
    <div
      class="palco"
      (keydown)="teclado($event)"
      tabindex="0"
      aria-label="Editor tridimensional da fachada"
    >
      <canvas
        #canvas
        [class.inserindo]="ferramenta() !== null"
        [class.arrastando]="arrastando()"
        aria-label="Parede tridimensional editável. Clique com o botão direito para inserir uma abertura ou use as ferramentas da barra."
      ></canvas>
      @if (menuContexto(); as menu) {
        <div
          class="menu-contexto"
          role="menu"
          [style.left.px]="menu.x"
          [style.top.px]="menu.y"
          (pointerdown)="$event.stopPropagation()"
          (contextmenu)="$event.preventDefault()"
        >
          @if (menu.alvo === 'PAREDE') {
            <button type="button" role="menuitem" (click)="inserirPeloMenu('PORTA')">
              Inserir porta
            </button>
            <button type="button" role="menuitem" (click)="inserirPeloMenu('JANELA')">
              Inserir janela
            </button>
          } @else {
            <button type="button" role="menuitem" class="excluir-menu" (click)="excluirPeloMenu()">
              Excluir abertura
            </button>
          }
        </div>
      }
      @if (aberturaAtiva(); as abertura) {
        <div class="selecao" role="status">
          {{ abertura.identificacao }} · {{ abertura.largura }} × {{ abertura.altura }} m
          selecionada
        </div>
      }
      @if (modelo().avisoEdicao) {
        <p class="aviso-edicao" role="status">{{ modelo().avisoEdicao }}</p>
      }
      @if (falha) {
        <p role="status" class="falha">
          Não foi possível iniciar a vista 3D neste navegador. Use a vista 2D.
        </p>
      }
    </div>
    <div class="rodape">
      <span class="dica">Arraste para orbitar · Shift + arraste para mover · roda para zoom</span
      ><button type="button" (click)="reenquadrar()">Reenquadrar</button>
    </div>`,
  styles: [
    `
      :host {
        display: block;
        width: 100%;
        min-width: 0;
        color: #253a33;
      }
      .barra-editor {
        display: flex;
        align-items: center;
        flex-wrap: wrap;
        gap: 0.4rem;
        margin: 0 0 0.65rem;
        padding: 0.35rem;
        border: 1px solid #d6dedb;
        border-radius: 0.65rem;
        background: #f8faf9;
      }
      button {
        padding: 0.5rem 0.75rem;
        border: 1px solid #d0dad5;
        border-radius: 0.45rem;
        background: #fff;
        color: #29483e;
        font: inherit;
        font-size: 0.8rem;
        font-weight: 700;
        cursor: pointer;
        transition:
          background 0.15s,
          border-color 0.15s,
          transform 0.15s;
      }
      button:hover {
        border-color: #8da99c;
        background: #f2f7f4;
      }
      button:active {
        transform: translateY(1px);
      }
      button:focus-visible {
        outline: 3px solid #319578;
        outline-offset: 2px;
      }
      button.ativo {
        border-color: #173c35;
        background: #173c35;
        color: #fff;
      }
      .barra-editor .excluir {
        margin-left: auto;
        color: #92352d;
        border-color: #e7cbc7;
      }
      .barra-editor .excluir:hover {
        background: #fff5f4;
      }
      .barra-editor span {
        color: #52625d;
        font-size: 0.75rem;
        line-height: 1.35;
      }
      .lista-aberturas {
        display: flex;
        gap: 0.4rem;
        overflow-x: auto;
        padding: 0 0.1rem 0.65rem;
      }
      .lista-aberturas button[aria-pressed='true'] {
        border-color: #173c35;
        background: #173c35;
        color: #fff;
      }
      .palco {
        position: relative;
        height: clamp(32rem, 42vw, 40rem);
        overflow: hidden;
        border: 1px solid #d1ddd7;
        border-radius: 0.8rem;
        background: #e8f1ee;
        outline: none;
        box-shadow:
          0 6px 18px #263c3312,
          inset 0 1px #ffffffb0;
      }
      .palco:focus-visible {
        box-shadow:
          0 0 0 3px #1b78b5,
          0 8px 24px #263c3318;
      }
      canvas {
        display: block;
        width: 100%;
        height: 100%;
        touch-action: none;
        cursor: grab;
      }
      canvas.inserindo {
        cursor: crosshair;
      }
      canvas.arrastando {
        cursor: grabbing;
      }
      .selecao {
        position: absolute;
        left: 0.75rem;
        top: 0.75rem;
        padding: 0.45rem 0.65rem;
        border: 1px solid #c5d8d0;
        border-radius: 0.45rem;
        background: #ffffffeb;
        color: #244a3d;
        font-size: 0.75rem;
        font-weight: 750;
        box-shadow: 0 2px 10px #243a3014;
        pointer-events: none;
      }
      .menu-contexto {
        position: absolute;
        z-index: 5;
        display: grid;
        min-width: 9rem;
        padding: 0.25rem;
        border: 1px solid #b9cac2;
        border-radius: 0.45rem;
        background: #fff;
        box-shadow: 0 0.5rem 1.25rem #243a3033;
      }
      .menu-contexto button {
        padding: 0.55rem 0.7rem;
        border: 0;
        border-radius: 0.25rem;
        background: #fff;
        color: #173c35;
        text-align: left;
        cursor: pointer;
      }
      .menu-contexto button:hover,
      .menu-contexto button:focus-visible {
        background: #e8f1ee;
      }
      .menu-contexto .excluir-menu {
        color: #92352d;
      }
      .aviso-edicao {
        position: absolute;
        right: 0.75rem;
        bottom: 0.75rem;
        max-width: min(25rem, calc(100% - 1.5rem));
        margin: 0;
        padding: 0.6rem 0.75rem;
        border: 1px solid #e4b8aa;
        border-radius: 0.45rem;
        background: #fff9f4ef;
        color: #85362b;
        font-size: 0.78rem;
        pointer-events: none;
      }
      .falha {
        position: absolute;
        inset: 0.75rem auto auto 0.75rem;
        padding: 0.6rem 0.75rem;
        border-radius: 0.45rem;
        background: white;
        color: #92352d;
      }
      .rodape {
        display: flex;
        justify-content: space-between;
        align-items: center;
        gap: 0.6rem;
        padding: 0.6rem 0;
        color: #52625d;
        font-size: 0.78rem;
      }
      .rodape .dica {
        color: #718078;
        font-size: 0.72rem;
      }
      @media (max-width: 700px) {
        .palco {
          height: 25rem;
        }
        .barra-editor span {
          width: 100%;
          margin-left: 0;
        }
      }
    `,
  ],
})
export class EditorFachada3dComponent implements AfterViewInit, OnDestroy {
  readonly modelo = input.required<ModeloFachadaPreview>();
  readonly preverPosicaoAbertura =
    input.required<
      (indice: number, centro: number, base: number) => { centro: number; base: number } | null
    >();
  readonly podeInserirAberturaNoPonto =
    input.required<
      (evento: { tipo: TipoAbertura; centroHorizontal: number; centroVertical: number }) => boolean
    >();
  readonly inserirAbertura = output<{
    tipo: TipoAbertura;
    centroHorizontal: number;
    centroVertical: number;
  }>();
  readonly excluirAbertura = output<number>();
  readonly posicionarAbertura = output<{ indice: number; centro: number; base: number }>();
  readonly alterarDimensoes = output<{
    alvo: 'PAREDE' | 'ABERTURA';
    indice: number | null;
    largura: number;
    altura: number;
  }>();
  protected readonly ferramenta = signal<TipoAbertura | null>(null);
  protected readonly aberturaSelecionada = signal<number | null>(null);
  protected readonly arrastando = signal(false);
  protected readonly menuContexto = signal<MenuContexto3d | null>(null);
  protected falha = false;
  private readonly canvas = viewChild.required<ElementRef<HTMLCanvasElement>>('canvas');
  private renderer?: THREE.WebGLRenderer;
  private scene?: THREE.Scene;
  private camera?: THREE.PerspectiveCamera;
  private controls?: OrbitControls;
  private observer?: ResizeObserver;
  private readonly raycaster = new THREE.Raycaster();
  private readonly pointer = new THREE.Vector2();
  private readonly plano = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0);
  private readonly ponto = new THREE.Vector3();
  private readonly objetosInterativos: THREE.Object3D[] = [];
  private readonly gruposAberturas = new Map<number, THREE.Group>();
  private readonly paineisAberturas = new Map<number, THREE.Mesh>();
  private grupoModelo?: THREE.Group;
  private paredeMalha?: THREE.Mesh;
  private geometriaTemporariaPendente = false;
  private gesto: {
    acao: Acao;
    x: number;
    y: number;
    centro: number;
    base: number;
    largura: number;
    altura: number;
    grupo: THREE.Group;
    alteracao: AlteracaoPendente | null;
  } | null = null;
  private botaoDireitoInicio: { x: number; y: number } | null = null;
  private botaoDireitoArrastou = false;
  private clicou = false;
  private cameraConfigurada = false;
  private assinaturaGeometria = '';
  private contextoAnterior: string | null = null;
  private quadroRenderizacao: number | null = null;
  private readonly reconstruir = effect(() => {
    const assinatura = JSON.stringify(this.modelo());
    if (!this.scene || assinatura === this.assinaturaGeometria) return;
    this.assinaturaGeometria = assinatura;
    this.construirCena();
  });

  protected escolherFerramenta(tipo: TipoAbertura): void {
    this.ferramenta.set(this.ferramenta() === tipo ? null : tipo);
  }
  protected selecionarAbertura(indice: number): void {
    this.aberturaSelecionada.set(indice);
    this.aplicarSelecao();
    this.renderizar();
  }
  protected aberturaAtiva(): ModeloFachadaPreview['aberturas'][number] | null {
    const indice = this.aberturaSelecionada();
    return indice === null
      ? null
      : (this.modelo().aberturas.find((abertura) => abertura.indiceControle === indice) ?? null);
  }
  protected excluirSelecionada(): void {
    const indice = this.aberturaSelecionada();
    this.aberturaSelecionada.set(null);
    this.aplicarSelecao();
    if (indice !== null) this.excluirAbertura.emit(indice);
    this.renderizar();
  }
  protected reenquadrar(): void {
    this.posicionarCamera(true);
    this.renderizar();
  }
  protected inserirPeloMenu(tipo: TipoAbertura): void {
    const menu = this.menuContexto();
    this.menuContexto.set(null);
    if (menu?.alvo !== 'PAREDE') return;
    this.ferramenta.set(null);
    this.inserirAbertura.emit({
      tipo,
      centroHorizontal: menu.centroHorizontal,
      centroVertical: menu.centroVertical,
    });
  }
  protected excluirPeloMenu(): void {
    const menu = this.menuContexto();
    this.menuContexto.set(null);
    if (menu?.alvo === 'ABERTURA') {
      this.aberturaSelecionada.set(null);
      this.aplicarSelecao();
      this.excluirAbertura.emit(menu.indice);
    }
  }

  ngAfterViewInit(): void {
    try {
      const canvas = this.canvas().nativeElement;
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
      this.controls.addEventListener('change', () => this.renderizar());
      canvas.addEventListener('pointerdown', this.pointerDown);
      canvas.addEventListener('pointermove', this.pointerMove);
      canvas.addEventListener('pointerup', this.pointerUp);
      canvas.addEventListener('pointercancel', this.pointerCancel);
      canvas.addEventListener('contextmenu', this.contextMenu);
      this.observer = new ResizeObserver(() => this.atualizarTamanho());
      this.observer.observe(canvas.parentElement!);
      this.construirCena();
      this.atualizarTamanho();
    } catch {
      this.falha = true;
    }
  }

  ngOnDestroy(): void {
    const canvas = this.canvas().nativeElement;
    canvas.removeEventListener('pointerdown', this.pointerDown);
    canvas.removeEventListener('pointermove', this.pointerMove);
    canvas.removeEventListener('pointerup', this.pointerUp);
    canvas.removeEventListener('pointercancel', this.pointerCancel);
    canvas.removeEventListener('contextmenu', this.contextMenu);
    this.observer?.disconnect();
    this.controls?.dispose();
    if (this.quadroRenderizacao !== null) cancelAnimationFrame(this.quadroRenderizacao);
    this.scene?.traverse((o) => {
      if (o instanceof THREE.Mesh || o instanceof THREE.LineSegments) {
        o.geometry.dispose();
        const ms = Array.isArray(o.material) ? o.material : [o.material];
        ms.forEach((m) => {
          if ('map' in m && m.map instanceof THREE.Texture) m.map.dispose();
          m.dispose();
        });
      }
    });
    this.renderer?.dispose();
    this.scene = undefined;
    this.camera = undefined;
    this.renderer = undefined;
  }

  protected teclado(event: KeyboardEvent): void {
    if (event.key === 'Escape' && this.menuContexto()) {
      event.preventDefault();
      this.menuContexto.set(null);
      return;
    }
    if (event.key === 'Escape' && this.ferramenta()) {
      event.preventDefault();
      this.ferramenta.set(null);
      return;
    }
    if (event.key === 'Escape' && this.gesto) {
      event.preventDefault();
      this.cancelarGesto();
      return;
    }
    if (event.key === 'Escape' && this.aberturaSelecionada() !== null) {
      event.preventDefault();
      this.aberturaSelecionada.set(null);
      this.aplicarSelecao();
      this.renderizar();
      return;
    }
    const i = this.aberturaSelecionada();
    if (i === null) return;
    if (event.key === 'Delete' || event.key === 'Backspace') {
      event.preventDefault();
      this.excluirSelecionada();
      return;
    }
    const a = this.modelo().aberturas.find((x) => x.indiceControle === i);
    if (!a) return;
    if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(event.key)) return;
    if (a.tipo === 'PORTA' && (event.key === 'ArrowUp' || event.key === 'ArrowDown')) return;
    event.preventDefault();
    const passo = event.shiftKey ? 0.1 : 0.01;
    this.posicionarAbertura.emit({
      indice: i,
      centro:
        a.centroHorizontal +
        (event.key === 'ArrowRight' ? passo : event.key === 'ArrowLeft' ? -passo : 0),
      base:
        a.distanciaPiso +
        (event.key === 'ArrowUp' ? passo : event.key === 'ArrowDown' ? -passo : 0),
    });
  }

  private readonly pointerDown = (event: PointerEvent): void => {
    this.menuContexto.set(null);
    if (event.button === 2) {
      this.botaoDireitoInicio = { x: event.clientX, y: event.clientY };
      this.botaoDireitoArrastou = false;
      return;
    }
    if (!this.renderer || !this.camera || event.button !== 0) return;
    const acao = this.intersecar(event);
    if (!acao) {
      this.clicou = false;
      return;
    }
    if (acao.tipo === 'PAREDE' && this.ferramenta()) {
      this.canvas().nativeElement.parentElement?.focus();
      if (this.inserirNoPonto(event, this.ferramenta()!)) this.ferramenta.set(null);
      return;
    }
    if (acao.tipo === 'PAREDE') {
      this.clicou = true;
      return;
    }
    event.preventDefault();
    this.clicou = false;
    this.controls!.enabled = false;
    this.renderer.domElement.setPointerCapture(event.pointerId);
    this.canvas().nativeElement.parentElement?.focus();
    const abertura =
      'indice' in acao
        ? this.modelo().aberturas.find((a) => a.indiceControle === acao.indice)
        : null;
    const hit = this.intersectarPlano(event);
    if (!hit) {
      this.controls!.enabled = true;
      this.renderer.domElement.releasePointerCapture(event.pointerId);
      return;
    }
    if (acao.tipo === 'ABERTURA') {
      this.aberturaSelecionada.set(acao.indice);
      this.aplicarSelecao();
    }
    const grupo =
      acao.tipo === 'REDIMENSIONAR_PAREDE'
        ? this.grupoModelo
        : 'indice' in acao
          ? this.gruposAberturas.get(acao.indice)
          : undefined;
    if (!grupo) {
      this.controls!.enabled = true;
      this.renderer.domElement.releasePointerCapture(event.pointerId);
      return;
    }
    this.gesto = {
      acao,
      x: hit.x,
      y: hit.y,
      centro: abertura?.centroHorizontal ?? 0,
      base: abertura?.distanciaPiso ?? 0,
      largura:
        acao.tipo === 'REDIMENSIONAR_PAREDE'
          ? this.modelo().comprimentoParede
          : (abertura?.largura ?? 0),
      altura:
        acao.tipo === 'REDIMENSIONAR_PAREDE' ? this.modelo().alturaParede : (abertura?.altura ?? 0),
      grupo,
      alteracao: null,
    };
    this.arrastando.set(true);
    this.renderizar();
  };
  private readonly pointerMove = (event: PointerEvent): void => {
    if (arrastouComBotaoDireito(this.botaoDireitoInicio, { x: event.clientX, y: event.clientY }))
      this.botaoDireitoArrastou = true;
    if (!this.gesto) return;
    const hit = this.intersectarPlano(event);
    if (!hit) return;
    const g = this.gesto,
      acao = g.acao,
      dx = hit.x - g.x,
      dy = hit.y - g.y;
    if (acao.tipo === 'ABERTURA') {
      const a = this.modelo().aberturas.find((x) => x.indiceControle === acao.indice);
      if (!a) return;
      const nova = moverAbertura3d(a.indiceControle, a.tipo, g.centro, g.base, dx, dy);
      const posicao = this.preverPosicaoAbertura()(a.indiceControle, nova.centro, nova.base);
      if (!posicao) return;
      g.grupo.position.x = posicao.centro - a.largura / 2;
      g.grupo.position.y = posicao.base;
      g.alteracao = { tipo: 'POSICAO', indice: a.indiceControle, ...posicao };
    } else if (acao.tipo === 'REDIMENSIONAR_PAREDE') {
      const nova = redimensionarElemento3d('PAREDE', null, g.largura, g.altura, dx, dy);
      g.grupo.scale.set(
        Math.max(0.015, nova.largura) / g.largura,
        Math.max(0.015, nova.altura) / g.altura,
        1,
      );
      g.alteracao = { tipo: 'DIMENSOES', ...nova };
    } else if (acao.tipo === 'REDIMENSIONAR_ABERTURA') {
      const nova = redimensionarElemento3d('ABERTURA', acao.indice, g.largura, g.altura, dx, dy);
      g.grupo.scale.set(
        Math.max(0.015, nova.largura) / g.largura,
        Math.max(0.015, nova.altura) / g.altura,
        1,
      );
      g.alteracao = { tipo: 'DIMENSOES', ...nova };
    }
    this.geometriaTemporariaPendente = true;
    this.renderizar();
  };
  private readonly pointerUp = (event: PointerEvent): void => {
    if (event.button === 2) {
      if (arrastouComBotaoDireito(this.botaoDireitoInicio, { x: event.clientX, y: event.clientY }))
        this.botaoDireitoArrastou = true;
      return;
    }
    if (this.gesto) {
      const alteracao = this.gesto.alteracao;
      this.gesto = null;
      this.arrastando.set(false);
      this.controls!.enabled = true;
      if (this.renderer!.domElement.hasPointerCapture(event.pointerId))
        this.renderer!.domElement.releasePointerCapture(event.pointerId);
      if (alteracao?.tipo === 'POSICAO')
        this.posicionarAbertura.emit({
          indice: alteracao.indice,
          centro: alteracao.centro,
          base: alteracao.base,
        });
      else if (alteracao?.tipo === 'DIMENSOES')
        this.alterarDimensoes.emit({
          alvo: alteracao.alvo,
          indice: alteracao.indice,
          largura: alteracao.largura,
          altura: alteracao.altura,
        });
      if (alteracao)
        requestAnimationFrame(() => {
          if (!this.gesto && this.scene) this.construirCena();
        });
      return;
    }
    if (this.clicou) {
      const acao = this.intersecar(event);
      if (acao?.tipo === 'PAREDE' && this.ferramenta()) {
        if (this.inserirNoPonto(event, this.ferramenta()!)) this.ferramenta.set(null);
      } else if (acao?.tipo === 'PAREDE') {
        this.aberturaSelecionada.set(null);
        this.aplicarSelecao();
        this.renderizar();
      }
      this.clicou = false;
    }
  };
  private readonly pointerCancel = (): void => {
    this.botaoDireitoInicio = null;
    this.botaoDireitoArrastou = false;
    this.cancelarGesto();
  };
  private readonly contextMenu = (event: MouseEvent): void => {
    event.preventDefault();
    if (
      this.botaoDireitoArrastou ||
      arrastouComBotaoDireito(this.botaoDireitoInicio, { x: event.clientX, y: event.clientY })
    ) {
      this.botaoDireitoInicio = null;
      this.botaoDireitoArrastou = false;
      return;
    }
    this.botaoDireitoInicio = null;
    const acao = this.intersecar(event);
    if (!acao) {
      this.menuContexto.set(null);
      return;
    }
    const retangulo = this.renderer!.domElement.getBoundingClientRect();
    const x = Math.min(
      Math.max(0, event.clientX - retangulo.left),
      Math.max(0, retangulo.width - 160),
    );
    const y = Math.min(
      Math.max(0, event.clientY - retangulo.top),
      Math.max(0, retangulo.height - 95),
    );
    if ('indice' in acao) {
      this.menuContexto.set({ alvo: 'ABERTURA', x, y, indice: acao.indice });
      return;
    }
    const ponto = this.intersectarPlano(event);
    if (
      !ponto ||
      ponto.x < 0 ||
      ponto.x > this.modelo().comprimentoParede ||
      ponto.y < 0 ||
      ponto.y > this.modelo().alturaParede
    )
      return;
    this.menuContexto.set({
      alvo: 'PAREDE',
      x,
      y,
      centroHorizontal: ponto.x,
      centroVertical: ponto.y,
    });
  };

  private intersecar(event: MouseEvent): Acao | null {
    if (!this.renderer || !this.camera) return null;
    this.definirRaio(event);
    const hit = this.raycaster.intersectObjects(this.objetosInterativos, false)[0];
    return (hit?.object.userData['acao'] as Acao | undefined) ?? null;
  }
  private definirRaio(event: MouseEvent): void {
    const r = this.renderer!.domElement.getBoundingClientRect();
    this.pointer.set(
      ((event.clientX - r.left) / r.width) * 2 - 1,
      (-(event.clientY - r.top) / r.height) * 2 + 1,
    );
    this.raycaster.setFromCamera(this.pointer, this.camera!);
  }
  private intersectarPlano(event: MouseEvent): THREE.Vector3 | null {
    this.definirRaio(event);
    const front = this.modelo().espessuraMetros / 2 + 0.02;
    this.plano.constant = -front;
    return this.raycaster.ray.intersectPlane(this.plano, this.ponto)?.clone() ?? null;
  }
  private inserirNoPonto(event: MouseEvent, tipo: TipoAbertura): boolean {
    const p = this.intersectarPlano(event);
    if (!p) return false;
    const evento = { tipo, centroHorizontal: p.x, centroVertical: p.y };
    const valido = this.podeInserirAberturaNoPonto()(evento);
    this.inserirAbertura.emit(evento);
    return valido;
  }

  private construirCena(): void {
    if (!this.scene) return;
    const contexto = this.modelo().contextoProjeto;
    if (this.contextoAnterior !== null && contexto !== this.contextoAnterior) {
      this.aberturaSelecionada.set(null);
      this.ferramenta.set(null);
      this.menuContexto.set(null);
      this.gesto = null;
      this.arrastando.set(false);
      if (this.controls) this.controls.enabled = true;
      this.cameraConfigurada = false;
    }
    this.contextoAnterior = contexto;
    this.assinaturaGeometria = JSON.stringify(this.modelo());
    for (const o of [...this.scene.children]) {
      if (o.userData['fixo']) continue;
      this.scene.remove(o);
      o.traverse((child) => {
        if (!(child instanceof THREE.Mesh || child instanceof THREE.LineSegments)) return;
        child.geometry.dispose();
        const ms = Array.isArray(child.material) ? child.material : [child.material];
        ms.forEach((material) => {
          if ('map' in material && material.map instanceof THREE.Texture) material.map.dispose();
          material.dispose();
        });
      });
    }
    this.objetosInterativos.length = 0;
    this.gruposAberturas.clear();
    this.paineisAberturas.clear();
    this.paredeMalha = undefined;
    this.geometriaTemporariaPendente = false;
    const m = this.modelo(),
      L = m.comprimentoParede,
      H = m.alturaParede,
      t = Math.max(0.08, m.espessuraMetros);
    const alturaVigaVisual = m.vigaConfigurada ? Math.min(0.22, Math.max(0.12, H * 0.06)) : 0;
    const nivelPiso = -alturaVigaVisual - 0.025;
    if (!this.scene.children.some((o) => o.userData['fixo'])) {
      const amb = new THREE.HemisphereLight(0xffffff, 0x728078, 2.15);
      amb.userData['fixo'] = true;
      const luz = new THREE.DirectionalLight(0xfff8eb, 3.1);
      luz.position.set(-5, 9, 8);
      luz.castShadow = true;
      luz.shadow.mapSize.set(1024, 1024);
      luz.shadow.camera.left = -12;
      luz.shadow.camera.right = 12;
      luz.shadow.camera.top = 10;
      luz.shadow.camera.bottom = -5;
      luz.userData['fixo'] = true;
      const preenchimento = new THREE.DirectionalLight(0xdce9ff, 0.75);
      preenchimento.position.set(8, 4, -7);
      preenchimento.userData['fixo'] = true;
      this.scene.add(amb, luz, preenchimento);
    }
    let piso = this.scene.getObjectByName('piso-editor') as THREE.Mesh | undefined;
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
      this.scene.add(piso);
    }
    piso.position.set(L / 2, nivelPiso, 0);
    let grade = this.scene.getObjectByName('grade-editor') as THREE.GridHelper | undefined;
    if (!grade) {
      grade = new THREE.GridHelper(200, 400, 0xb8c8c0, 0xd2ddd7);
      grade.name = 'grade-editor';
      (grade.material as THREE.Material).transparent = true;
      (grade.material as THREE.Material).opacity = 0.36;
      grade.userData['fixo'] = true;
      this.scene.add(grade);
    }
    grade.position.set(L / 2, nivelPiso + 0.007, 0);
    this.grupoModelo = new THREE.Group();
    this.scene.add(this.grupoModelo);
    const textura = m.paredeConcreto ? undefined : this.criarTexturaParede(m.paredeMadeira, L, H);
    const parede = new THREE.Mesh(
      this.criarGeometriaParede(m.aberturas, m.pilares),
      new THREE.MeshStandardMaterial({
        map: textura,
        color: m.paredeConcreto ? 0xadb6b9 : 0xffffff,
        roughness: 0.88,
        side: THREE.DoubleSide,
      }),
    );
    parede.position.z = -t / 2;
    parede.castShadow = true;
    parede.receiveShadow = true;
    parede.userData['acao'] = { tipo: 'PAREDE' } satisfies Acao;
    this.paredeMalha = parede;
    this.grupoModelo.add(parede);
    this.objetosInterativos.push(parede);
    const frente = t / 2 + 0.025;
    for (const a of m.aberturas) {
      const grupo = new THREE.Group();
      grupo.position.set(a.centroHorizontal - a.largura / 2, a.distanciaPiso, frente);
      this.grupoModelo.add(grupo);
      this.gruposAberturas.set(a.indiceControle, grupo);
      const corpo = new THREE.Mesh(
        new THREE.BoxGeometry(a.largura, a.altura, a.tipo === 'PORTA' ? 0.055 : 0.018),
        new THREE.MeshStandardMaterial({
          color: a.tipo === 'JANELA' ? 0x9bd3e1 : 0x79533f,
          roughness: a.tipo === 'JANELA' ? 0.2 : 0.72,
          metalness: a.tipo === 'JANELA' ? 0.08 : 0,
          transparent: a.tipo === 'JANELA',
          opacity: a.tipo === 'JANELA' ? 0.72 : 1,
        }),
      );
      corpo.position.set(a.largura / 2, a.altura / 2, 0);
      corpo.castShadow = true;
      corpo.userData['acao'] = { tipo: 'ABERTURA', indice: a.indiceControle } satisfies Acao;
      corpo.userData['corBase'] = a.tipo === 'JANELA' ? 0x9bd3e1 : 0x79533f;
      grupo.add(corpo);
      this.objetosInterativos.push(corpo);
      this.paineisAberturas.set(a.indiceControle, corpo);
      if (a.reservaElementosLocais) {
        const reserva = a.reservaElementosLocais;
        const x = reserva.esquerda - (a.centroHorizontal - a.largura / 2);
        const y = reserva.base - a.distanciaPiso;
        const x2 = x + reserva.largura;
        const y2 = y + reserva.altura;
        const z = 0.07;
        const contorno = new THREE.LineSegments(
          new THREE.BufferGeometry().setFromPoints([
            new THREE.Vector3(x, y, z),
            new THREE.Vector3(x2, y, z),
            new THREE.Vector3(x2, y, z),
            new THREE.Vector3(x2, y2, z),
            new THREE.Vector3(x2, y2, z),
            new THREE.Vector3(x, y2, z),
            new THREE.Vector3(x, y2, z),
            new THREE.Vector3(x, y, z),
          ]),
          new THREE.LineDashedMaterial({ color: 0x176b5b, dashSize: 0.08, gapSize: 0.045 }),
        );
        contorno.computeLineDistances();
        grupo.add(contorno);
      }
      const larguraAro = Math.max(0.035, Math.min(0.075, t * 0.38)),
        corAro = m.paredeMadeira ? 0x67472e : 0xf0e4d0;
      const criarAro = (w: number, h: number, x: number, y: number, z: number) => {
        const aro = new THREE.Mesh(
          new THREE.BoxGeometry(w, h, 0.07),
          new THREE.MeshStandardMaterial({ color: corAro, roughness: 0.68 }),
        );
        aro.position.set(x, y, z);
        aro.castShadow = true;
        grupo.add(aro);
      };
      criarAro(larguraAro, a.altura + larguraAro * 2, -larguraAro / 2, a.altura / 2, 0);
      criarAro(larguraAro, a.altura + larguraAro * 2, a.largura + larguraAro / 2, a.altura / 2, 0);
      criarAro(a.largura + larguraAro * 2, larguraAro, a.largura / 2, a.altura + larguraAro / 2, 0);
      if (a.tipo === 'JANELA') {
        criarAro(a.largura + larguraAro * 2, larguraAro, a.largura / 2, -larguraAro / 2, 0);
        criarAro(larguraAro * 0.55, a.altura, a.largura / 2, a.altura / 2, 0.025);
        criarAro(a.largura, larguraAro * 0.55, a.largura / 2, a.altura / 2, 0.025);
      } else {
        const puxador = new THREE.Mesh(
          new THREE.SphereGeometry(0.035, 12, 8),
          new THREE.MeshStandardMaterial({ color: 0xd7c18b, metalness: 0.75, roughness: 0.25 }),
        );
        puxador.position.set(a.largura * 0.82, a.altura * 0.48, 0.05);
        grupo.add(puxador);
      }
      const handle = this.criarAlca(a.largura, a.altura, 0.09, {
        tipo: 'REDIMENSIONAR_ABERTURA',
        indice: a.indiceControle,
      });
      grupo.add(handle);
      this.objetosInterativos.push(handle);
    }
    for (const p of m.pilares) {
      const left = (parseFloat(p.estilo['left']) / 100) * L,
        w = (parseFloat(p.estilo['width']) / 100) * L;
      const mesh = new THREE.Mesh(
        new THREE.BoxGeometry(w, H, t),
        new THREE.MeshStandardMaterial({ color: 0x596970, roughness: 0.8 }),
      );
      mesh.position.set(left + w / 2, H / 2, 0);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      this.grupoModelo.add(mesh);
    }
    if (m.vigaConfigurada) {
      const larguraInformada = Math.max(t, m.larguraVigaMetros);
      const mesh = new THREE.Mesh(
        new THREE.BoxGeometry(L, alturaVigaVisual, larguraInformada),
        new THREE.MeshStandardMaterial({ color: 0x68767d, roughness: 0.76 }),
      );
      mesh.position.set(L / 2, -alturaVigaVisual / 2, 0);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      this.grupoModelo.add(mesh);
    }
    if (m.lajeConfigurada) {
      const ep = Math.max(0.03, m.espessuraLajeMetros),
        depth = Math.max(0.1, m.profundidadeLajeMetros);
      const mesh = new THREE.Mesh(
        new THREE.BoxGeometry(L, ep, depth),
        new THREE.MeshStandardMaterial({ color: 0x9aaba6, roughness: 0.82 }),
      );
      // Mantém a laje encostada à face posterior da parede, sem atravessar
      // seu volume. A profundidade continua integral e segue para trás.
      mesh.position.set(L / 2, H - ep / 2, -t / 2 - depth / 2);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      this.grupoModelo.add(mesh);
    }
    const alca = this.criarAlca(L, H, frente, { tipo: 'REDIMENSIONAR_PAREDE' });
    this.grupoModelo.add(alca);
    this.objetosInterativos.push(alca);
    this.aplicarSelecao();
    this.plano.constant = -frente;
    this.posicionarCamera();
    this.atualizarTamanho();
  }
  private criarGeometriaParede(
    aberturas: AberturaGeometrica[],
    pilares: ModeloFachadaPreview['pilares'],
  ): THREE.BufferGeometry {
    const m = this.modelo();
    const faixasPilares = pilares
      .map((pilar) => {
        const inicio = (parseFloat(pilar.estilo['left']) / 100) * m.comprimentoParede;
        const largura = (parseFloat(pilar.estilo['width']) / 100) * m.comprimentoParede;
        return {
          inicio: Math.max(0, inicio),
          fim: Math.min(m.comprimentoParede, inicio + largura),
        };
      })
      .sort((a, b) => a.inicio - b.inicio);
    const trechosParede: { inicio: number; fim: number }[] = [];
    let cursor = 0;
    for (const faixa of faixasPilares) {
      if (faixa.inicio > cursor) trechosParede.push({ inicio: cursor, fim: faixa.inicio });
      cursor = Math.max(cursor, faixa.fim);
    }
    if (cursor < m.comprimentoParede)
      trechosParede.push({ inicio: cursor, fim: m.comprimentoParede });

    const geometrias = trechosParede.map(({ inicio, fim }) => {
      const forma = new THREE.Shape();
      const larguraTrecho = fim - inicio;
      forma.moveTo(0, 0);
      forma.lineTo(larguraTrecho, 0);
      forma.lineTo(larguraTrecho, m.alturaParede);
      forma.lineTo(0, m.alturaParede);
      forma.closePath();
      for (const a of aberturas) {
        const largura = Math.min(Math.max(0.015, a.largura), m.comprimentoParede);
        const altura = Math.min(Math.max(0.015, a.altura), m.alturaParede);
        const x = Math.min(
          Math.max(0, a.centroHorizontal - largura / 2),
          m.comprimentoParede - largura,
        );
        if (x < inicio || x + largura > fim) continue;
        const y = Math.min(Math.max(0, a.distanciaPiso), m.alturaParede - altura);
        const furo = new THREE.Path();
        furo.moveTo(x - inicio, y);
        furo.lineTo(x - inicio, y + altura);
        furo.lineTo(x - inicio + largura, y + altura);
        furo.lineTo(x - inicio + largura, y);
        furo.closePath();
        forma.holes.push(furo);
      }
      return new THREE.ExtrudeGeometry(forma, {
        depth: Math.max(0.08, m.espessuraMetros),
        bevelEnabled: false,
      }).translate(inicio, 0, 0);
    });
    if (geometrias.length === 0) return new THREE.BufferGeometry();
    if (geometrias.length === 1) return geometrias[0];
    const geometriaParede = mergeGeometries(geometrias);
    geometrias.forEach((geometria) => geometria.dispose());
    return geometriaParede ?? new THREE.BufferGeometry();
  }

  private atualizarGeometriaTemporaria(): void {
    if (!this.geometriaTemporariaPendente || !this.paredeMalha || !this.gesto?.alteracao) return;
    this.geometriaTemporariaPendente = false;
    const alteracao = this.gesto.alteracao;
    if (alteracao.tipo === 'DIMENSOES' && alteracao.alvo === 'PAREDE') return;
    const aberturas = this.modelo().aberturas.map((abertura) => {
      if (abertura.indiceControle !== alteracao.indice) return abertura;
      if (alteracao.tipo === 'POSICAO')
        return { ...abertura, centroHorizontal: alteracao.centro, distanciaPiso: alteracao.base };
      return { ...abertura, largura: alteracao.largura, altura: alteracao.altura };
    });
    const anterior = this.paredeMalha.geometry;
    this.paredeMalha.geometry = this.criarGeometriaParede(aberturas, this.modelo().pilares);
    anterior.dispose();
  }

  private criarAlca(x: number, y: number, z: number, acao: Acao): THREE.Mesh {
    const mesh = new THREE.Mesh(
      new THREE.SphereGeometry(0.085, 16, 12),
      new THREE.MeshStandardMaterial({
        color: 0x147d64,
        roughness: 0.32,
        metalness: 0.08,
        emissive: 0x073e30,
        emissiveIntensity: 0.2,
      }),
    );
    mesh.position.set(x, y, z);
    mesh.userData['acao'] = acao;
    mesh.castShadow = true;
    return mesh;
  }
  private criarTexturaParede: (
    madeira: boolean,
    comprimento: number,
    altura: number,
  ) => THREE.CanvasTexture = (madeira, comprimento, altura) => {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 256;
    const ctx = canvas.getContext('2d');
    if (!ctx) return new THREE.CanvasTexture(canvas);
    if (madeira) {
      ctx.fillStyle = '#c58d58';
      ctx.fillRect(0, 0, 512, 256);
      ctx.strokeStyle = '#9a683f';
      ctx.lineWidth = 5;
      for (let x = 0; x <= 512; x += 128) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, 256);
        ctx.stroke();
      }
      ctx.strokeStyle = '#d8aa78';
      ctx.lineWidth = 2;
      for (let y = 24; y < 256; y += 48) {
        ctx.beginPath();
        ctx.moveTo(4, y);
        ctx.bezierCurveTo(140, y - 5, 300, y + 6, 508, y - 2);
        ctx.stroke();
      }
      ctx.strokeStyle = '#a87549';
      ctx.lineWidth = 2;
      ctx.strokeRect(1, 1, 510, 254);
    } else {
      ctx.fillStyle = '#cbb091';
      ctx.fillRect(0, 0, 512, 256);
      ctx.strokeStyle = '#a78c70';
      ctx.lineWidth = 4;
      for (let y = 0, row = 0; y <= 256; y += 64, row++) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(512, y);
        ctx.stroke();
        for (let x = (row % 2) * 64; x <= 512; x += 128) {
          ctx.beginPath();
          ctx.moveTo(x, y);
          ctx.lineTo(x, y + 64);
          ctx.stroke();
        }
      }
    }
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.RepeatWrapping;
    texture.repeat.set(comprimento / (madeira ? 0.8 : 1.6), altura / (madeira ? 1 : 0.8));
    texture.anisotropy = this.renderer?.capabilities.getMaxAnisotropy() ?? 1;
    return texture;
  };
  private aplicarSelecao(): void {
    for (const [indice, malha] of this.paineisAberturas) {
      const material = malha.material as THREE.MeshStandardMaterial;
      material.color.setHex(
        indice === this.aberturaSelecionada() ? 0x51c6a0 : (malha.userData['corBase'] as number),
      );
      material.emissive.setHex(indice === this.aberturaSelecionada() ? 0x0e4f3d : 0x000000);
    }
  }
  private cancelarGesto(): void {
    if (!this.gesto) return;
    this.gesto = null;
    this.arrastando.set(false);
    if (this.controls) this.controls.enabled = true;
    this.construirCena();
  }
  private posicionarCamera(forcar = false): void {
    if (!this.camera || !this.controls || (this.cameraConfigurada && !forcar)) return;
    const m = this.modelo(),
      l = m.comprimentoParede,
      h = m.alturaParede,
      aspect =
        this.canvas().nativeElement.clientWidth /
        Math.max(1, this.canvas().nativeElement.clientHeight),
      tan = Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2)),
      dist = Math.max((l * 1.24) / (2 * tan * Math.max(0.5, aspect)), (h * 1.42) / (2 * tan));
    this.controls.target.set(l / 2, h * 0.47, 0);
    this.camera.position.set(l / 2 + dist * 0.1, h * 0.47 + dist * 0.13, dist);
    this.camera.near = 0.01;
    this.camera.far = Math.max(1000, l * 10);
    this.camera.updateProjectionMatrix();
    this.controls.update();
    this.cameraConfigurada = true;
  }
  private atualizarTamanho(): void {
    if (!this.renderer || !this.camera) return;
    const c = this.canvas().nativeElement,
      w = c.clientWidth,
      h = c.clientHeight;
    if (w < 1 || h < 1) return;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderizar();
  }
  private renderizar(): void {
    if (!this.scene || !this.camera || !this.renderer || this.quadroRenderizacao !== null) return;
    this.quadroRenderizacao = requestAnimationFrame(() => {
      this.quadroRenderizacao = null;
      this.atualizarGeometriaTemporaria();
      const mudou = this.controls?.update() ?? false;
      if (this.scene && this.camera && this.renderer) this.renderer.render(this.scene, this.camera);
      if (mudou) this.renderizar();
    });
  }
}
