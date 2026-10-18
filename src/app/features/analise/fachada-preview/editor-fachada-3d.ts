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
import { TipoAbertura } from '../../../core/api/analise-geometrica.models';
import type { ModeloFachadaPreview } from './projetar-fachada';
import type { ParedeAdicionalProjeto } from '../../../core/api/perfis-locais.service';
import { comprimentoParedeAdicional, coordenadaFaceParede, posicionarRetanguloForaDasReservas,
  projetarParedePerpendicular, aberturasParedeAdicional,
  contextoAberturasParedeAdicional,
  reservaAberturaParedeAdicional } from './geometria-parede-adicional';
import { pilarNoPlano, pilaresCoincidentes, type PilarNoPlano } from '../../exploracao/modelo-cena/pilares-compartilhados';
import { secaoPilarNaPlanta } from '../../exploracao/modelo-cena/recortes-laje';
import { criarGeometriaLajeRecortada } from '../../exploracao/modelo-cena/geometria-laje';
import { criarGeometriaParedeEditor } from './geometria-parede-editor';
import { criarTexturaParedeEditor } from './textura-parede-editor';
import { descartarRecursosMalhasEditor } from './recursos-cena-editor';
import { criarPreviaParedeEditor3d, posicionarPreviaParedeEditor3d } from './previa-parede-editor-3d';
import { resolverMenuContexto3d, type MenuContexto3d } from './menu-contexto-editor-3d';
import { decidirCancelamentoEditor3d, moverAberturaPeloTeclado } from './comandos-teclado-editor';
import { AFASTAMENTO_OPERACIONAL_ABERTURAS } from '../geometria-aberturas/geometria-aberturas';
import { converterParaMetros } from '../../../shared/unidades/comprimento';
import { centralizarNoPilarEstreito, encaixarAlturaParedeNaLaje,
  encaixarDimensoesParedeAdicional, resolverOrigemParedeNaFace } from './encaixe-paredes';
import {
  arrastouComBotaoDireito,
  criarParedeAdicionalDoGesto,
  decidirAcaoPointerDown3d,
  decidirPointerDownAdicaoParede3d,
  decidirPointerMove3d,
  decidirPointerUp3d,
  iniciarGestoAberturaAdicional,
  iniciarGestoPrincipal3d,
  permiteIniciarParede3d,
  moverAbertura3d,
  redimensionarElemento3d,
  resolverMovimentoAberturaAdicional,
  resolverPreviaDimensoesParedeAdicional,
  resolverPreviaDimensoesParedePrincipal,
  resolverSolturaAberturaAdicional,
  resolverSolturaPrincipal,
  type AcaoEditor3d,
  type GestoAberturaAdicionalEmMovimento,
  type GestoPrincipal3d,
} from './gestos-editor-3d';

type Acao = AcaoEditor3d;
interface FaixaPilarEditor { inicio: number; fim: number; }
interface EncontroPilarEditor {
  x: number; z: number; base: number; altura: number; secao: number;
}
interface PilaresAdicionaisEditor {
  faixas: FaixaPilarEditor[];
  compartilhados: Set<number>;
}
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
      <button type="button" [disabled]="adicionandoParede()"
        (click)="iniciarAdicionarParede()">
        Adicionar parede
      </button>
      @if (modelo().lajeConfigurada) {
        <button type="button" [attr.aria-pressed]="lajeVisivel()"
          [attr.aria-label]="lajeVisivel() ? 'Ocultar laje na vista 3D' : 'Mostrar laje na vista 3D'"
          (click)="alternarLaje()">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor"
            stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            @if (lajeVisivel()) {
              <path d="M2 12s3.6-6 10-6 10 6 10 6-3.6 6-10 6S2 12 2 12Z" />
              <circle cx="12" cy="12" r="3" />
            } @else {
              <path d="M2 12s3.6-6 10-6c2.1 0 3.9.6 5.3 1.5M22 12s-3.6 6-10 6c-2.1 0-3.9-.6-5.3-1.5" />
              <path d="m3 3 18 18" />
            }
          </svg>
          {{ lajeVisivel() ? 'Ocultar laje' : 'Mostrar laje' }}
        </button>
      }
      @if (inicioParede()) {
        <button type="button" class="confirmar-parede" (click)="confirmarParedePosicionada()">
          Confirmar parede
        </button>
      }
      @if (adicionandoParede()) {
        <button type="button" (click)="descartarPreviaParede()">Descartar prévia</button>
      }
      @if (paredesAdicionais().length) {
        <button type="button" (click)="desfazerUltimaParede()">Desfazer última parede</button>
      }
      @if (paredeSelecionada()) {
        @if (alturaAlvoParedeSelecionada() !== null) {
          <button type="button" (click)="alinharParedeSelecionadaNaLaje()">
            Alinhar topo à laje
          </button>
        }
        <button type="button" class="excluir" (click)="excluirParedeSelecionada()">Excluir parede selecionada</button>
      } @else if (!paredesAdicionais().length && !adicionandoParede()) {
        <button type="button" class="excluir" (click)="excluirParedePrincipal.emit()">Excluir parede</button>
      }
      @if (aberturaSelecionada() !== null) {
        <button type="button" class="excluir" (click)="excluirSelecionada()">
          Excluir abertura
        </button>
      }
      <span
        >Arraste portas e janelas para mover. Use a alça no canto da parede ou da abertura para redimensionar. Arraste o
        fundo para orbitar; botão direito na parede para inserir; Shift + arraste para mover a
        vista; roda para zoom. A ponta da parede encaixa quando chega perto de outra.
        Clique em uma abertura no desenho para movê-la com as setas ou excluí-la com Delete.</span
      >
    </div>
    @if (adicionandoParede()) {
      <p class="orientacao-parede" role="status">
        Clique na face da parede, viga ou pilar para criar uma prévia amarela 2D. Arraste a prévia até o lugar
        desejado e solte; depois use <strong>Confirmar parede</strong>. Defina o comprimento na aba da nova parede. A face define
        o lado. A prévia respeita as faixas reservadas ao redor de portas e janelas da parede original.
        Pressione Escape ou <strong>Descartar prévia</strong> para removê-la.
      </p>
    }
    @if (avisoPosicionamento()) {
      <p class="orientacao-parede" role="status">{{ avisoPosicionamento() }}</p>
    }
    <div class="avisos-encaixe" aria-live="polite">
      <p class="orientacao-parede encaixe" [class.inativo]="!encaixeAtivo()">{{ encaixeAtivo() }}</p>
      <p class="orientacao-parede encaixe" [class.inativo]="!nivelLajeAtivo() && !profundidadeLajeAtiva() && !alturaReferenciaAtiva()">{{ alturaReferenciaAtiva() || (nivelLajeAtivo() && profundidadeLajeAtiva()
        ? 'Altura e ponta alinhadas à laje; encaixe ao soltar.'
        : profundidadeLajeAtiva() ? 'Ponta alinhada à borda da laje; encaixe ao soltar.'
        : 'Parede alinhada à face inferior da laje.') }}</p>
    </div>
    <div
      class="palco"
      (keydown)="teclado($event)"
      tabindex="0"
      aria-label="Editor tridimensional da fachada"
    >
      <canvas
        #canvas
        [class.inserindo]="ferramenta() !== null"
        [class.adicionando]="adicionandoParede()"
        [class.arrastando]="arrastando()"
        aria-label="Editor tridimensional da parede. Use Adicionar parede e clique na parede para iniciar uma nova."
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
            <button type="button" role="menuitem" (click)="adicionarParedePeloMenu()">
              Adicionar parede
            </button>
            <button type="button" role="menuitem" (click)="inserirPeloMenu('PORTA')">
              Inserir porta
            </button>
            <button type="button" role="menuitem" (click)="inserirPeloMenu('JANELA')">
              Inserir janela
            </button>
            <button type="button" role="menuitem" class="excluir-menu" (click)="excluirPeloMenu()">
              Excluir parede
            </button>
          } @else if (menu.alvo === 'PAREDE_ADICIONAL') {
            <button type="button" role="menuitem" (click)="adicionarParedePeloMenu()">
              Adicionar parede
            </button>
            <button type="button" role="menuitem" (click)="inserirPeloMenu('PORTA')">
              Inserir porta
            </button>
            <button type="button" role="menuitem" (click)="inserirPeloMenu('JANELA')">
              Inserir janela
            </button>
            <button type="button" role="menuitem" class="excluir-menu" (click)="excluirPeloMenu()">
              Excluir parede {{ menu.id }}
            </button>
          } @else if (menu.alvo === 'APOIO') {
            <button type="button" role="menuitem" (click)="adicionarParedePeloMenu()">
              Adicionar parede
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
      @if (avisoEdicao()) {
        <p class="aviso-edicao" role="status">{{ avisoEdicao() }}</p>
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
        display: inline-flex;
        align-items: center;
        gap: .3rem;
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
      .barra-editor .confirmar-parede { background: #246b4a; color: #fff; }
      .orientacao-parede { margin: 0 0 .6rem; padding: .55rem .7rem; border-radius: .45rem; background: #fff6d8; color: #6c5200; font-size: .82rem; }
      .orientacao-parede.encaixe { background: #e4f6ee; color: #145d40; }
      .avisos-encaixe { display: grid; grid-template-rows: repeat(2, 2.1rem); gap: .25rem; margin-bottom: .6rem; }
      .avisos-encaixe .orientacao-parede { margin: 0; overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }
      .avisos-encaixe .inativo { visibility: hidden; }
      .orientacao-parede input { width: 4.5rem; margin: 0 .4rem; }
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
      canvas.inserindo, canvas.adicionando {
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
  readonly avisoEdicao = input('');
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
  readonly paredesAdicionais = input<ParedeAdicionalProjeto[]>([]);
  readonly paredeAtivaId = input<number | null>(null);
  readonly paredesAdicionaisAlteradas = output<ParedeAdicionalProjeto[]>();
  readonly excluirParedePrincipal = output<void>();
  readonly selecionarParede = output<number | null>();
  protected readonly ferramenta = signal<TipoAbertura | null>(null);
  protected readonly adicionandoParede = signal(false);
  protected readonly inicioParede = signal(false);
  protected readonly avisoPosicionamento = signal('');
  protected readonly paredeSelecionada = signal<ParedeAdicionalProjeto | null>(null);
  protected readonly aberturaSelecionada = signal<number | null>(null);
  protected readonly arrastando = signal(false);
  protected readonly lajeVisivel = signal(true);
  protected readonly encaixeAtivo = signal('');
  protected readonly nivelLajeAtivo = signal(false);
  protected readonly profundidadeLajeAtiva = signal(false);
  protected readonly alturaReferenciaAtiva = signal('');
  protected readonly menuContexto = signal<MenuContexto3d | null>(null);
  protected falha = false;
  private readonly canvas = viewChild.required<ElementRef<HTMLCanvasElement>>('canvas');
  /** Runtime exclusivo deste componente; reconstruções trocam a cena, não seus recursos de controle. */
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
  private proximoIdParede = 1;
  private previaParede?: THREE.Group;
  private arrastandoPreviaParede = false;
  private deslocamentoParede = new THREE.Vector3();
  private gestoParede: { eixo: 'X' | 'Z'; inicio: THREE.Vector3; fim: THREE.Vector3;
    comprimento: number; altura: number; espessura: number; normal: THREE.Vector3;
    sentido: -1 | 1; limiteMin: number; limiteMax: number;
    reservas: { inicio: number; fim: number }[];
    pilares: { inicio: number; fim: number }[];
    profundidadeFace: number;
    sobreParedeOriginal: boolean } | null = null;
  private grupoModelo?: THREE.Group;
  private lajeMalha?: THREE.Mesh;
  private paredeMalha?: THREE.Mesh;
  private geometriaTemporariaPendente = false;
  private gesto: (GestoPrincipal3d & { grupo: THREE.Group }) | null = null;
  private gestoAberturaAdicional: (GestoAberturaAdicionalEmMovimento & {
    parede: THREE.Mesh; grupo: THREE.Group;
  }) | null = null;
  private gestoParedeAdicional: { parede: THREE.Mesh; comprimento: number; altura: number;
    dados: ParedeAdicionalProjeto;
    inicioX: number; inicioY: number; inversaInicial: THREE.Matrix4; plano: THREE.Plane;
    larguraNova: number; alturaNova: number } | null = null;
  private botaoDireitoInicio: { x: number; y: number } | null = null;
  private botaoDireitoArrastou = false;
  private clicou = false;
  private cameraConfigurada = false;
  private assinaturaGeometria = '';
  private contextoAnterior: string | null = null;
  private quadroRenderizacao: number | null = null;
  private readonly quadrosReconstrucao = new Set<number>();
  private readonly atualizarAposMoverCamera = (): void => this.renderizar();
  private readonly reconstruir = effect(() => {
    const assinatura = JSON.stringify([this.modelo(), this.paredesAdicionais()]);
    if (!this.scene || assinatura === this.assinaturaGeometria) return;
    if (this.gestoAberturaAdicional) return;
    this.assinaturaGeometria = assinatura;
    this.construirCena();
  });
  private readonly acompanharParedeAtiva = effect(() => {
    const id = this.paredeAtivaId();
    const paredes = this.paredesAdicionais();
    this.paredeSelecionada.set(paredes.find(parede => parede.id === id) ?? null);
    if (id !== null) this.aberturaSelecionada.set(null);
    if (!this.gesto && !this.gestoParedeAdicional && !this.gestoParede) {
      this.encaixeAtivo.set('');
      this.alturaReferenciaAtiva.set('');
      this.profundidadeLajeAtiva.set(false);
    }
    if (this.scene) this.aplicarSelecaoParedes();
  });

  protected escolherFerramenta(tipo: TipoAbertura): void {
    this.cancelarAdicaoParede();
    this.ferramenta.set(this.ferramenta() === tipo ? null : tipo);
  }
  protected alternarLaje(): void {
    this.lajeVisivel.update(visivel => !visivel);
    if (this.lajeMalha) this.lajeMalha.visible = this.lajeVisivel();
    this.renderizar();
  }
  protected iniciarAdicionarParede(): void {
    this.avisoPosicionamento.set('');
    if (this.adicionandoParede()) return;
    this.ferramenta.set(null);
    this.adicionandoParede.set(true);
  }
  protected descartarPreviaParede(): void {
    this.cancelarAdicaoParede();
  }
  protected desfazerUltimaParede(): void {
    if (!this.paredesAdicionais().length) return;
    if (this.paredeSelecionada()?.id === this.paredesAdicionais().at(-1)?.id)
      this.paredeSelecionada.set(null);
    this.atualizarParedes(this.paredesAdicionais().slice(0, -1));
  }
  protected alturaAlvoParedeSelecionada(): number | null {
    const parede = this.paredeSelecionada();
    if (!parede || !this.modelo().lajeConfigurada) return null;
    const altura = encaixarAlturaParedeNaLaje(parede.altura, parede.baseY,
      this.nivelInferiorLaje());
    return altura !== null && Math.abs(altura - parede.altura) > 0.001 ? altura : null;
  }
  protected alinharParedeSelecionadaNaLaje(): void {
    const parede = this.paredeSelecionada();
    const altura = this.alturaAlvoParedeSelecionada();
    if (!parede || altura === null) return;
    const comprimento = comprimentoParedeAdicional(parede);
    this.alterarDimensoes.emit({ alvo: 'PAREDE', indice: null, largura: comprimento, altura });
  }
  private nivelInferiorLaje(): number {
    // A geometria da laje começa 5 mm abaixo do topo nominal da parede.
    return this.modelo().alturaParede - 0.005;
  }
  protected excluirParedeSelecionada(): void {
    const id = this.paredeSelecionada()?.id;
    if (id == null) return;
    this.paredeSelecionada.set(null);
    this.atualizarParedes(this.paredesAdicionais().filter(parede => parede.id !== id));
  }
  private aplicarSelecaoParedes(): void {
    for (const objeto of this.objetosInterativos) {
      const acao = objeto.userData['acao'] as Acao | undefined;
      if (acao?.tipo !== 'PAREDE_ADICIONAL' || !(objeto instanceof THREE.Mesh)) continue;
      const material = objeto.material as THREE.MeshStandardMaterial;
      material.emissive.setHex(acao.id === this.paredeSelecionada()?.id ? 0x5a3600 : 0x000000);
    }
    this.renderizar();
  }
  private atualizarParedes(paredes: ParedeAdicionalProjeto[]): void {
    this.paredesAdicionaisAlteradas.emit(paredes);
    if (this.scene) this.construirCena(paredes);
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
    if (menu?.alvo !== 'PAREDE' && menu?.alvo !== 'PAREDE_ADICIONAL') return;
    this.ferramenta.set(null);
    this.selecionarParede.emit(menu.alvo === 'PAREDE_ADICIONAL' ? menu.id : null);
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
      this.selecionarParede.emit(null);
      this.aberturaSelecionada.set(null);
      this.aplicarSelecao();
      this.excluirAbertura.emit(menu.indice);
    } else if (menu?.alvo === 'ABERTURA_ADICIONAL') {
      this.selecionarParede.emit(menu.id);
      this.excluirAbertura.emit(menu.indice);
    } else if (menu?.alvo === 'PAREDE_ADICIONAL') {
      this.paredeSelecionada.set(null);
      this.atualizarParedes(this.paredesAdicionais().filter(parede => parede.id !== menu.id));
    } else if (menu?.alvo === 'PAREDE') {
      this.cancelarAdicaoParede();
      this.excluirParedePrincipal.emit();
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
      this.controls.addEventListener('change', this.atualizarAposMoverCamera);
      canvas.addEventListener('pointerdown', this.pointerDown, true);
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
      this.descartarRuntime();
    }
  }

  ngOnDestroy(): void {
    this.descartarRuntime();
  }

  /** Idempotente para limpar tanto uma inicialização parcial quanto a destruição normal. */
  private descartarRuntime(): void {
    const canvas = this.canvas().nativeElement;
    canvas.removeEventListener('pointerdown', this.pointerDown, true);
    canvas.removeEventListener('pointermove', this.pointerMove);
    canvas.removeEventListener('pointerup', this.pointerUp);
    canvas.removeEventListener('pointercancel', this.pointerCancel);
    canvas.removeEventListener('contextmenu', this.contextMenu);
    this.observer?.disconnect();
    this.observer = undefined;
    this.controls?.removeEventListener('change', this.atualizarAposMoverCamera);
    this.controls?.dispose();
    this.controls = undefined;
    if (this.quadroRenderizacao !== null) cancelAnimationFrame(this.quadroRenderizacao);
    this.quadroRenderizacao = null;
    this.quadrosReconstrucao.forEach(quadro => cancelAnimationFrame(quadro));
    this.quadrosReconstrucao.clear();
    if (this.scene) descartarRecursosMalhasEditor([this.scene]);
    this.renderer?.dispose();
    this.scene = undefined;
    this.camera = undefined;
    this.renderer = undefined;
    this.previaParede = undefined;
    this.grupoModelo = undefined;
    this.lajeMalha = undefined;
    this.paredeMalha = undefined;
    this.gesto = null;
    this.gestoAberturaAdicional = null;
    this.gestoParedeAdicional = null;
    this.gestoParede = null;
    this.objetosInterativos.length = 0;
    this.gruposAberturas.clear();
    this.paineisAberturas.clear();
  }

  protected teclado(event: KeyboardEvent): void {
    if (event.key === 'Escape') {
      const cancelamento = decidirCancelamentoEditor3d({
        menuAberto: this.menuContexto() !== null,
        adicionandoParede: this.adicionandoParede(),
        ferramentaAtiva: this.ferramenta() !== null,
        gestoAbertura: this.gesto !== null,
        gestoAberturaAdicional: this.gestoAberturaAdicional !== null,
        gestoParedeAdicional: this.gestoParedeAdicional !== null,
        aberturaSelecionada: this.aberturaSelecionada() !== null,
      });
      if (!cancelamento) return;
      event.preventDefault();
      switch (cancelamento) {
        case 'MENU': this.menuContexto.set(null); break;
        case 'ADICAO_PAREDE': this.cancelarAdicaoParede(); break;
        case 'FERRAMENTA': this.ferramenta.set(null); break;
        case 'GESTO_ABERTURA': this.cancelarGesto(); break;
        case 'GESTO_ABERTURA_ADICIONAL': this.cancelarGestoAberturaAdicional(); break;
        case 'GESTO_PAREDE_ADICIONAL': this.cancelarGestoParedeAdicional(); break;
        case 'SELECAO_ABERTURA':
          this.aberturaSelecionada.set(null);
          this.aplicarSelecao();
          this.renderizar();
          break;
      }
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
    const posicao = moverAberturaPeloTeclado(a, event.key, event.shiftKey);
    if (!posicao) return;
    event.preventDefault();
    this.posicionarAbertura.emit(posicao);
  }

  private readonly pointerDown = (event: PointerEvent): void => {
    this.menuContexto.set(null);
    if (event.button === 2) {
      this.botaoDireitoInicio = { x: event.clientX, y: event.clientY };
      this.botaoDireitoArrastou = false;
      return;
    }
    if (!this.renderer || !this.camera || event.button !== 0) return;
    if (this.adicionandoParede()) {
      const hitParede = this.intersecarHit(event);
      const acaoParede = hitParede?.object.userData['acao'] as Acao | undefined;
      const decisao = decidirPointerDownAdicaoParede3d({
        gestoAtivo: !!this.gestoParede,
        hitNaPrevia: hitParede?.object.userData['previaParede'] === true,
        hitPermiteIniciar: permiteIniciarParede3d(acaoParede),
      });
      if (decisao.bloquearEvento) {
        event.preventDefault();
        event.stopImmediatePropagation();
      }
      if (decisao.tipo === 'MOVER_PREVIA') {
        if (!hitParede || !this.gestoParede) return;
        this.arrastandoPreviaParede = true;
        this.deslocamentoParede.set(
          hitParede.point.x - this.gestoParede.inicio.x,
          0,
          hitParede.point.z - this.gestoParede.inicio.z);
        this.capturarPonteiroGesto(event, false);
        this.atualizarPreviaParede(event);
      } else if (decisao.tipo === 'INICIAR') this.iniciarArrasteParede(event);
      return;
    }
    const decisao = decidirAcaoPointerDown3d(this.intersecar(event), this.ferramenta());
    switch (decisao.tipo) {
      case 'SEM_ALVO':
        this.clicou = false;
        return;
      case 'INSERIR_ABERTURA_PAREDE':
        this.canvas().nativeElement.parentElement?.focus();
        this.selecionarParede.emit(null);
        if (this.inserirNoPonto(event, decisao.tipoAbertura)) this.ferramenta.set(null);
        return;
      case 'INSERIR_ABERTURA_PAREDE_ADICIONAL': {
        const hit = this.intersecarHit(event);
        if (hit) {
          const local = hit.object.worldToLocal(hit.point.clone());
          this.selecionarParede.emit(decisao.acao.id);
          const evento = { tipo: decisao.tipoAbertura, centroHorizontal: local.x, centroVertical: local.y };
          const valido = this.podeInserirAberturaNoPonto()(evento);
          this.inserirAbertura.emit(evento);
          if (valido) this.ferramenta.set(null);
        }
        return;
      }
      case 'REDIMENSIONAR_PAREDE_ADICIONAL': {
        const acao = decisao.acao;
        const parede = this.intersecarHit(event)?.object.parent;
        const dados = this.paredesAdicionais().find(item => item.id === acao.id);
        if (!(parede instanceof THREE.Mesh) || !dados) return;
        const comprimento = comprimentoParedeAdicional(dados);
        parede.updateWorldMatrix(true, false);
        const inversaInicial = parede.matrixWorld.clone().invert();
        const normal = new THREE.Vector3(0, 0, 1).transformDirection(parede.matrixWorld);
        const origem = parede.localToWorld(new THREE.Vector3(0, 0, 0));
        const plano = new THREE.Plane().setFromNormalAndCoplanarPoint(normal, origem);
        const ponto = this.intersectarPlanoGestoParedeAdicional(event, plano, inversaInicial);
        if (!ponto) return;
        this.paredeSelecionada.set(dados);
        this.aplicarSelecaoParedes();
        this.selecionarParede.emit(acao.id);
        this.gestoParedeAdicional = { parede, dados, comprimento, altura: dados.altura,
          inicioX: ponto.x, inicioY: ponto.y, inversaInicial, plano,
          larguraNova: comprimento, alturaNova: dados.altura };
        this.nivelLajeAtivo.set(false);
        this.profundidadeLajeAtiva.set(false);
        this.capturarPonteiroGesto(event);
        return;
      }
      case 'GESTO_ABERTURA_ADICIONAL': {
        const acao = decisao.acao;
        this.selecionarParede.emit(acao.id);
        const hit = this.intersecarHit(event);
        const grupo = hit?.object.parent;
        const parede = grupo?.parent;
        const dadosParede = this.paredesAdicionais().find(item => item.id === acao.id);
        if (grupo instanceof THREE.Group && parede instanceof THREE.Mesh && dadosParede) {
          const ponto = this.intersectarPlanoParedeAdicional(event, parede);
          if (ponto) {
            const dadosGesto = iniciarGestoAberturaAdicional(dadosParede, acao.indice, ponto,
              acao.tipo === 'ABERTURA_ADICIONAL' ? 'MOVER' : 'REDIMENSIONAR');
            if (dadosGesto) {
              this.gestoAberturaAdicional = { ...dadosGesto, parede, grupo };
              this.capturarPonteiroGesto(event);
            }
          }
        }
        this.clicou = false;
        return;
      }
      case 'SELECIONAR_PAREDE': {
        const acao = decisao.acao;
        if (acao.tipo === 'PAREDE_ADICIONAL') {
          const id = acao.id;
          this.paredeSelecionada.set(this.paredesAdicionais().find(parede => parede.id === id) ?? null);
        } else this.paredeSelecionada.set(null);
        this.aplicarSelecaoParedes();
        this.selecionarParede.emit(acao.tipo === 'PAREDE_ADICIONAL' ? acao.id : null);
        this.clicou = true;
        return;
      }
      case 'ALVO_SEM_GESTO':
        this.clicou = false;
        this.selecionarParede.emit(null);
        this.canvas().nativeElement.parentElement?.focus();
        event.preventDefault();
        if (this.controls) this.controls.enabled = true;
        return;
      case 'GESTO_PRINCIPAL':
        break;
    }
    this.clicou = false;
    this.selecionarParede.emit(null);
    this.capturarPonteiroGesto(event, false);
    this.canvas().nativeElement.parentElement?.focus();
    const indiceAbertura = 'indice' in decisao.acao ? decisao.acao.indice : null;
    const abertura = indiceAbertura === null ? null
      : this.modelo().aberturas.find(a => a.indiceControle === indiceAbertura);
    const hit = this.intersectarPlano(event);
    if (!hit) {
      this.soltarPonteiroGesto(event, false);
      return;
    }
    if (decisao.acao.tipo === 'ABERTURA') {
      this.aberturaSelecionada.set(decisao.acao.indice);
      this.aplicarSelecao();
    }
    const grupo =
      decisao.acao.tipo === 'REDIMENSIONAR_PAREDE'
        ? this.grupoModelo
        : 'indice' in decisao.acao
          ? this.gruposAberturas.get(decisao.acao.indice)
          : undefined;
    if (!grupo) {
      this.soltarPonteiroGesto(event, false);
      return;
    }
    this.gesto = { ...iniciarGestoPrincipal3d(decisao.acao, hit, abertura,
      { comprimento: this.modelo().comprimentoParede, altura: this.modelo().alturaParede }), grupo };
    this.arrastando.set(true);
    this.renderizar();
  };
  private capturarPonteiroGesto(event: PointerEvent, marcarArraste = true): void {
    event.preventDefault();
    if (this.controls) this.controls.enabled = false;
    this.renderer?.domElement.setPointerCapture(event.pointerId);
    if (marcarArraste) this.arrastando.set(true);
  }
  private soltarPonteiroGesto(event: PointerEvent, limparArraste = true): void {
    if (limparArraste) this.arrastando.set(false);
    if (this.controls) this.controls.enabled = true;
    this.liberarCapturaPonteiro(event);
  }
  private liberarCapturaPonteiro(event: PointerEvent): void {
    if (this.renderer?.domElement.hasPointerCapture(event.pointerId))
      this.renderer.domElement.releasePointerCapture(event.pointerId);
  }
  private agendarReconstrucaoCena(podeReconstruir: () => boolean = () => true): void {
    const quadro = requestAnimationFrame(() => {
      this.quadrosReconstrucao.delete(quadro);
      if (podeReconstruir() && this.scene) this.construirCena();
    });
    this.quadrosReconstrucao.add(quadro);
  }
  private readonly pointerMove = (event: PointerEvent): void => {
    const decisao = decidirPointerMove3d({
      arrastandoPreviaParede: !!this.gestoParede && this.arrastandoPreviaParede,
      gestoAberturaAdicional: this.gestoAberturaAdicional !== null,
      gestoParedeAdicional: this.gestoParedeAdicional !== null,
      gestoPrincipal: this.gesto !== null,
    });
    if (arrastouComBotaoDireito(this.botaoDireitoInicio, { x: event.clientX, y: event.clientY }))
      this.botaoDireitoArrastou = true;
    if (decisao === 'PREVIA_PAREDE' && this.gestoParede) {
      this.atualizarPreviaParede(event);
      return;
    }
    if (decisao === 'ABERTURA_ADICIONAL' && this.gestoAberturaAdicional) {
      const g = this.gestoAberturaAdicional;
      const ponto = this.intersectarPlanoParedeAdicional(event, g.parede);
      if (!ponto) return;
      const movimento = resolverMovimentoAberturaAdicional(g, ponto);
      if (!movimento) return;
      if (movimento.modo === 'REDIMENSIONAR') {
        g.grupo.scale.set(movimento.largura / g.largura, movimento.altura / g.altura, 1);
        g.grupo.position.x = movimento.centro - movimento.largura / 2;
        g.grupo.position.y = movimento.base;
        g.dimensoes = { largura: movimento.largura, altura: movimento.altura };
      } else {
        g.grupo.position.set(movimento.centro - g.largura / 2,
          movimento.base, g.grupo.position.z);
        g.alteracao = { centro: movimento.centro, base: movimento.base };
      }
      this.atualizarGeometriaParedeAdicional(g, movimento);
      this.renderizar();
      return;
    }
    if (decisao === 'PAREDE_ADICIONAL' && this.gestoParedeAdicional) {
      const g = this.gestoParedeAdicional;
      const ponto = this.intersectarPlanoGestoParedeAdicional(event, g.plano, g.inversaInicial);
      if (!ponto) return;
      const previa = resolverPreviaDimensoesParedeAdicional(g, ponto,
        { comprimento: this.modelo().comprimentoParede, espessura: this.modelo().espessuraMetros },
        this.paredesAdicionais(), this.lajeParaEncaixe());
      g.larguraNova = previa.largura;
      g.alturaNova = previa.altura;
      this.profundidadeLajeAtiva.set(previa.bordaLajeAtiva);
      this.encaixeAtivo.set(previa.guiaComprimento);
      this.nivelLajeAtivo.set(previa.nivelLajeAtivo);
      g.parede.scale.set(g.larguraNova / g.comprimento, g.alturaNova / g.altura, 1);
      this.renderizar();
      return;
    }
    if (decisao !== 'GESTO_PRINCIPAL' || !this.gesto) return;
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
      const previa = resolverPreviaDimensoesParedePrincipal(g.largura, g.altura,
        dx, dy, this.paredesAdicionais());
      const nova = previa.dimensoes;
      this.encaixeAtivo.set(previa.guiaComprimento);
      this.alturaReferenciaAtiva.set(previa.guiaAltura);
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
    const decisao = decidirPointerUp3d({
      botaoDireito: event.button === 2,
      arrastandoPreviaParede: this.arrastandoPreviaParede,
      gestoAberturaAdicional: this.gestoAberturaAdicional !== null,
      gestoParedeAdicional: this.gestoParedeAdicional !== null,
      gestoPrincipal: this.gesto !== null,
      clicou: this.clicou,
    });
    if (decisao === 'BOTAO_DIREITO') {
      if (arrastouComBotaoDireito(this.botaoDireitoInicio, { x: event.clientX, y: event.clientY }))
        this.botaoDireitoArrastou = true;
      return;
    }
    if (decisao === 'PREVIA_PAREDE') {
      this.arrastandoPreviaParede = false;
      this.soltarPonteiroGesto(event, false);
      return;
    }
    if (decisao === 'ABERTURA_ADICIONAL' && this.gestoAberturaAdicional) {
      const g = this.gestoAberturaAdicional;
      const intencoes = resolverSolturaAberturaAdicional(g);
      this.gestoAberturaAdicional = null;
      this.soltarPonteiroGesto(event);
      if (intencoes.posicao) this.posicionarAbertura.emit(intencoes.posicao);
      if (intencoes.dimensoes) this.alterarDimensoes.emit(intencoes.dimensoes);
      if (intencoes.reconstruirCena)
        this.agendarReconstrucaoCena(() => !this.gestoAberturaAdicional);
      return;
    }
    if (decisao === 'PAREDE_ADICIONAL' && this.gestoParedeAdicional) {
      const g = this.gestoParedeAdicional;
      this.gestoParedeAdicional = null;
      this.encaixeAtivo.set('');
      this.nivelLajeAtivo.set(false);
      this.profundidadeLajeAtiva.set(false);
      this.soltarPonteiroGesto(event);
      g.parede.scale.set(1, 1, 1);
      const encaixe = encaixarDimensoesParedeAdicional(g.dados, g.larguraNova, g.alturaNova,
        { comprimento: this.modelo().comprimentoParede, espessura: this.modelo().espessuraMetros },
        this.paredesAdicionais(), this.lajeParaEncaixe());
      g.larguraNova = encaixe.comprimento;
      g.alturaNova = encaixe.altura;
      if (Math.abs(g.larguraNova - g.comprimento) > .001
        || Math.abs(g.alturaNova - g.altura) > .001) {
        this.alterarDimensoes.emit({ alvo: 'PAREDE', indice: null,
          largura: g.larguraNova, altura: g.alturaNova });
        this.agendarReconstrucaoCena();
      }
      return;
    }
    if (decisao === 'GESTO_PRINCIPAL' && this.gesto) {
      const alteracao = resolverSolturaPrincipal(this.gesto.alteracao, this.paredesAdicionais());
      this.gesto = null;
      this.encaixeAtivo.set('');
      this.alturaReferenciaAtiva.set('');
      this.soltarPonteiroGesto(event);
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
      if (alteracao) this.agendarReconstrucaoCena(() => !this.gesto);
      return;
    }
    if (decisao === 'CLIQUE') {
      const acao = this.intersecar(event);
      if (acao?.tipo === 'PAREDE' && this.ferramenta()) {
        if (this.inserirNoPonto(event, this.ferramenta()!)) this.ferramenta.set(null);
      } else if (acao?.tipo === 'PAREDE' || acao?.tipo === 'PAREDE_ADICIONAL') {
        this.aberturaSelecionada.set(null);
        this.aplicarSelecao();
        this.renderizar();
      }
      this.clicou = false;
    }
  };
  private readonly pointerCancel = (event: PointerEvent): void => {
    this.botaoDireitoInicio = null;
    this.botaoDireitoArrastou = false;
    this.cancelarGesto();
    this.cancelarGestoAberturaAdicional();
    this.cancelarGestoParedeAdicional();
    this.liberarCapturaPonteiro(event);
    if (this.gestoParede) {
      this.arrastandoPreviaParede = false;
      if (this.controls) this.controls.enabled = true;
    }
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
    const retangulo = this.renderer!.domElement.getBoundingClientRect();
    let pontoParede: { x: number; y: number } | null = null;
    if (acao?.tipo === 'PAREDE_ADICIONAL') {
      const hit = this.intersecarHit(event);
      if (hit) pontoParede = hit.object.worldToLocal(hit.point.clone());
    } else if (acao?.tipo === 'PAREDE') {
      pontoParede = this.intersectarPlano(event);
    }
    const menu = resolverMenuContexto3d({
      acao, cursor: { x: event.clientX, y: event.clientY }, retangulo, pontoParede,
      dimensoesParedePrincipal: { comprimento: this.modelo().comprimentoParede,
        altura: this.modelo().alturaParede },
    });
    if (menu !== undefined) this.menuContexto.set(menu);
  };

  private intersecar(event: MouseEvent): Acao | null {
    const hit = this.intersecarHit(event);
    return (hit?.object.userData['acao'] as Acao | undefined) ?? null;
  }
  protected adicionarParedePeloMenu(): void {
    const menu = this.menuContexto();
    this.menuContexto.set(null);
    if (!menu || menu.alvo === 'ABERTURA' || menu.alvo === 'ABERTURA_ADICIONAL'
      || !this.renderer) return;
    this.cancelarAdicaoParede();
    this.ferramenta.set(null);
    this.adicionandoParede.set(true);
    const retangulo = this.renderer.domElement.getBoundingClientRect();
    this.iniciarArrasteParede({ clientX: retangulo.left + menu.origemX,
      clientY: retangulo.top + menu.origemY } as PointerEvent);
  }
  private intersecarHit(event: MouseEvent): THREE.Intersection | null {
    if (!this.renderer || !this.camera) return null;
    this.definirRaio(event);
    return this.raycaster.intersectObjects(this.objetosInterativos, false)[0] ?? null;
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
  private intersectarPlanoParedeAdicional(event: MouseEvent, parede: THREE.Mesh): THREE.Vector3 | null {
    this.definirRaio(event);
    parede.updateWorldMatrix(true, false);
    const normal = new THREE.Vector3(0, 0, 1).transformDirection(parede.matrixWorld);
    const origem = parede.localToWorld(new THREE.Vector3(0, 0, 0));
    const plano = new THREE.Plane().setFromNormalAndCoplanarPoint(normal, origem);
    const ponto = this.raycaster.ray.intersectPlane(plano, new THREE.Vector3());
    return ponto ? parede.worldToLocal(ponto) : null;
  }
  private intersectarPlanoGestoParedeAdicional(event: MouseEvent,
    plano: THREE.Plane, inversaInicial: THREE.Matrix4): THREE.Vector3 | null {
    this.definirRaio(event);
    const ponto = this.raycaster.ray.intersectPlane(plano, new THREE.Vector3());
    return ponto?.applyMatrix4(inversaInicial) ?? null;
  }
  private cancelarGestoParedeAdicional(): void {
    if (!this.gestoParedeAdicional) return;
    this.encaixeAtivo.set('');
    this.nivelLajeAtivo.set(false);
    this.profundidadeLajeAtiva.set(false);
    this.gestoParedeAdicional.parede.scale.set(1, 1, 1);
    this.gestoParedeAdicional = null;
    this.arrastando.set(false);
    if (this.controls) this.controls.enabled = true;
    this.renderizar();
  }
  private cancelarGestoAberturaAdicional(): void {
    const gesto = this.gestoAberturaAdicional;
    if (!gesto) return;
    gesto.grupo.position.set(gesto.centro - gesto.largura / 2,
      gesto.base, gesto.grupo.position.z);
    gesto.grupo.scale.set(1, 1, 1);
    this.atualizarGeometriaParedeAdicional(gesto, {
      centro: gesto.centro, base: gesto.base,
      largura: gesto.largura, altura: gesto.altura });
    this.gestoAberturaAdicional = null;
    this.arrastando.set(false);
    if (this.controls) this.controls.enabled = true;
    this.renderizar();
  }
  private atualizarGeometriaParedeAdicional(
    gesto: NonNullable<typeof this.gestoAberturaAdicional>,
    alvo: { centro: number; base: number; largura: number; altura: number },
  ): void {
    const aberturas = aberturasParedeAdicional(gesto.dadosParede).map(abertura =>
      abertura.indiceControle === gesto.indice ? { ...abertura,
        centroHorizontal: alvo.centro, distanciaPiso: alvo.base,
        largura: alvo.largura, altura: alvo.altura } : abertura);
    const pilares = gesto.parede.userData['pilaresVisuais'] as ModeloFachadaPreview['pilares'];
    const anterior = gesto.parede.geometry;
    gesto.parede.geometry = criarGeometriaParedeEditor(aberturas, pilares, {
      comprimentoParede: gesto.comprimento, alturaParede: gesto.alturaParede,
      espessuraMetros: gesto.dadosParede.espessura,
    }).translate(0, 0, -gesto.dadosParede.espessura / 2);
    anterior.dispose();
  }
  private intersectarPlanoVertical(event: MouseEvent, eixo: 'X' | 'Z', coordenada: number): THREE.Vector3 | null {
    if (!this.renderer || !this.camera) return null;
    this.definirRaio(event);
    const normal = eixo === 'X' ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 0, 1);
    const plano = new THREE.Plane(normal, -coordenada);
    return this.raycaster.ray.intersectPlane(plano, this.ponto)?.clone() ?? null;
  }
  private iniciarArrasteParede(event: PointerEvent): void {
    if (!this.renderer || !this.controls) return;
    const hit = this.intersecarHit(event);
    const acao = hit?.object.userData['acao'] as Acao | undefined;
    if (!hit || !permiteIniciarParede3d(acao)) return;
    if (!hit.face) return;
    hit.object.updateWorldMatrix(true, false);
    const normal = hit.face.normal.clone()
      .applyMatrix3(new THREE.Matrix3().getNormalMatrix(hit.object.matrixWorld)).normalize();
    const ancora = hit.point.clone();
    if (Math.abs(normal.y) > 0.7) normal.set(0, 0, Math.sign(this.camera!.position.z - ancora.z) || 1);
    // O retângulo é a seção transversal da parede nova, com largura igual à espessura.
    // O comprimento inicial é editado depois na aba de formulário da nova parede.
    const eixo: 'X' | 'Z' = Math.abs(normal.x) > Math.abs(normal.z) ? 'X' : 'Z';
    const limites = new THREE.Box3().setFromObject(hit.object);
    const espessura = Math.max(0.05, this.modelo().espessuraMetros);
    let limiteMin = eixo === 'X' ? limites.min.z : limites.min.x;
    let limiteMax = eixo === 'X' ? limites.max.z : limites.max.x;
    const sobreParedeOriginal = eixo === 'Z' && acao.tipo !== 'PAREDE_ADICIONAL';
    const profundidadeFace = acao.tipo === 'VIGA'
      ? Math.max(0.08, this.modelo().espessuraMetros, this.modelo().larguraVigaMetros)
      : Math.max(0.08, this.modelo().espessuraMetros);
    const pilares = sobreParedeOriginal ? this.faixasPilares() : [];
    if (sobreParedeOriginal) {
      // A malha da parede tem furos nos pilares; o trilho inclui a parede inteira.
      limiteMin = 0;
      limiteMax = this.modelo().comprimentoParede;
      for (const faixa of pilares) {
        if (faixa.fim - faixa.inicio >= espessura) continue;
        const centroPilar = (faixa.inicio + faixa.fim) / 2;
        if (faixa.inicio <= 0.001) limiteMin = Math.min(limiteMin, centroPilar - espessura / 2);
        if (faixa.fim >= limiteMax - 0.001)
          limiteMax = Math.max(limiteMax, centroPilar + espessura / 2);
      }
    } else if (acao.tipo === 'PILAR' && limiteMax - limiteMin < espessura) {
      const centroPilar = (limiteMin + limiteMax) / 2;
      limiteMin = centroPilar - espessura / 2;
      limiteMax = centroPilar + espessura / 2;
    }
    const reservas = sobreParedeOriginal
      ? this.faixasReservadasAberturas() : [];
    ancora.y = 0;
    const centro = posicionarRetanguloForaDasReservas(
      eixo === 'X' ? ancora.z : centralizarNoPilarEstreito(ancora.x, espessura, pilares),
      espessura, limiteMin, limiteMax, reservas);
    if (centro === null) {
      this.avisoPosicionamento.set('Não há espaço nesta face fora das áreas reservadas às aberturas. Escolha outra face.');
      return;
    }
    this.avisoPosicionamento.set('');
    if (eixo === 'X') ancora.z = centro;
    else {
      ancora.x = centro;
      if (sobreParedeOriginal)
        ancora.z = coordenadaFaceParede(profundidadeFace, normal.z);
    }
    this.gestoParede = { eixo, inicio: ancora, fim: ancora.clone(), comprimento: 0.5,
      altura: this.modelo().alturaParede,
      espessura, normal, sentido: 1,
      limiteMin, limiteMax, reservas, pilares, profundidadeFace, sobreParedeOriginal };
    this.atualizarFimParede(this.gestoParede);
    this.inicioParede.set(true);
    this.canvas().nativeElement.parentElement?.focus();
    this.desenharPreviaParede(this.gestoParede);
    this.renderizar();
  }
  private atualizarPreviaParede(event: PointerEvent): void {
    const gesto = this.gestoParede;
    if (!this.scene || !gesto) return;
    const inicio = this.atualizarOrigemPeloCursor(event, gesto);
    if (!inicio) return;
    gesto.inicio.copy(inicio);
    this.atualizarFimParede(gesto);
    this.desenharPreviaParede(gesto);
  }
  private atualizarFimParede(gesto: NonNullable<typeof this.gestoParede>): void {
    const direcao = (gesto.sentido * (gesto.eixo === 'X'
      ? Math.sign(gesto.normal.x) || 1 : Math.sign(gesto.normal.z) || 1)) as -1 | 1;
    const projecao = projetarParedePerpendicular(gesto.eixo,
      gesto.inicio.x, gesto.inicio.z, direcao, gesto.comprimento);
    gesto.fim.set(projecao.fimX, gesto.inicio.y, projecao.fimZ);
  }
  private atualizarOrigemPeloCursor(event: PointerEvent, gesto: NonNullable<typeof this.gestoParede>): THREE.Vector3 | null {
    let ponto: THREE.Vector3 | null;
    if (gesto.eixo === 'X') {
      ponto = this.intersectarPlanoVertical(event, 'X', gesto.inicio.x);
      if (!ponto) return null;
      ponto.x = gesto.inicio.x;
      ponto.y = 0;
      ponto.z = this.limitarNaFace(ponto.z - this.deslocamentoParede.z, gesto);
    } else {
      ponto = this.intersectarPlanoVertical(event, 'Z', gesto.inicio.z);
      if (!ponto) return null;
      ponto.x = this.limitarNaFace(ponto.x - this.deslocamentoParede.x, gesto);
      ponto.y = 0;
      ponto.z = gesto.sobreParedeOriginal
        ? coordenadaFaceParede(gesto.profundidadeFace, gesto.normal.z)
        : gesto.inicio.z;
    }
    return ponto;
  }
  private limitarNaFace(valor: number, gesto: NonNullable<typeof this.gestoParede>,
    aplicarEncaixe = false): number {
    const origem = resolverOrigemParedeNaFace(valor,
      { eixo: gesto.eixo, inicioX: gesto.inicio.x, inicioZ: gesto.inicio.z,
        espessura: gesto.espessura, limiteMin: gesto.limiteMin, limiteMax: gesto.limiteMax,
        reservas: gesto.reservas, pilares: gesto.pilares,
        sobreParedeOriginal: gesto.sobreParedeOriginal },
      this.modelo(), this.paredesAdicionais(), aplicarEncaixe);
    this.encaixeAtivo.set(origem.guia);
    return origem.valor;
  }
  private faixasPilares(): { inicio: number; fim: number }[] {
    const comprimento = this.modelo().comprimentoParede;
    return this.modelo().pilares.map(pilar => {
      const inicio = parseFloat(pilar.estilo['left']) / 100 * comprimento;
      const largura = parseFloat(pilar.estilo['width']) / 100 * comprimento;
      return { inicio, fim: inicio + largura };
    });
  }
  private faixasReservadasAberturas(): { inicio: number; fim: number }[] {
    return this.modelo().aberturas.map(abertura => {
      const reserva = abertura.reservaElementosLocais;
      const margem = reserva ? 0 : AFASTAMENTO_OPERACIONAL_ABERTURAS;
      const inicio = reserva?.esquerda ?? abertura.centroHorizontal - abertura.largura / 2;
      const fim = reserva ? reserva.esquerda + reserva.largura
        : abertura.centroHorizontal + abertura.largura / 2;
      return { inicio: inicio - margem, fim: fim + margem };
    });
  }
  private desenharPreviaParede(gesto: NonNullable<typeof this.gestoParede>): void {
    if (!this.scene) return;
    if (!this.previaParede) {
      const previa = criarPreviaParedeEditor3d(gesto);
      this.previaParede = previa.grupo;
      this.scene.add(this.previaParede);
      this.objetosInterativos.unshift(...previa.alvosInterativos);
    }
    posicionarPreviaParedeEditor3d(this.previaParede, gesto);
    this.renderizar();
  }
  protected confirmarParedePosicionada(): void {
    const gesto = this.gestoParede;
    if (!gesto) return;
    const coordenada = gesto.eixo === 'X' ? gesto.inicio.z : gesto.inicio.x;
    const origemEncaixada = this.limitarNaFace(coordenada, gesto, true);
    if (gesto.eixo === 'X') gesto.inicio.z = origemEncaixada;
    else gesto.inicio.x = origemEncaixada;
    this.gestoParede = null;
    this.encaixeAtivo.set('');
    this.inicioParede.set(false);
    this.adicionandoParede.set(false);
    this.arrastandoPreviaParede = false;
    const comprimento = gesto.comprimento;
    if (comprimento >= 0.5) {
      const { parede, alturaAlinhada } = criarParedeAdicionalDoGesto(gesto,
        this.proximoIdParede++, this.modelo().lajeConfigurada, this.nivelInferiorLaje());
      this.paredeSelecionada.set(parede);
      this.nivelLajeAtivo.set(alturaAlinhada);
      this.atualizarParedes([...this.paredesAdicionais(), parede]);
      this.selecionarParede.emit(parede.id);
    } else {
      this.limparPreviaParede();
      this.renderizar();
    }
    if (this.controls) this.controls.enabled = true;
  }
  private cancelarAdicaoParede(): void {
    this.avisoPosicionamento.set('');
    this.encaixeAtivo.set('');
    this.adicionandoParede.set(false);
    this.inicioParede.set(false);
    this.arrastandoPreviaParede = false;
    this.gestoParede = null;
    if (this.controls) this.controls.enabled = true;
    this.limparPreviaParede();
    this.renderizar();
  }
  private limparPreviaParede(): void {
    if (!this.previaParede) return;
    this.objetosInterativos.splice(0, this.objetosInterativos.length,
      ...this.objetosInterativos.filter(objeto => objeto.parent !== this.previaParede));
    this.scene?.remove(this.previaParede);
    descartarRecursosMalhasEditor([this.previaParede]);
    this.previaParede = undefined;
  }
  private criarMalhaParedeAdicional(parede: ParedeAdicionalProjeto): THREE.Mesh {
    const comprimento = comprimentoParedeAdicional(parede);
    const altura = parede.altura;
    const espessura = parede.espessura;
    const aberturas = aberturasParedeAdicional(parede);
    const viga = parede.valores?.['viga'] as Record<string, unknown> | undefined;
    const medida = (valor: unknown, unidade: unknown): number =>
      typeof valor === 'number' && Number.isFinite(valor)
        ? converterParaMetros(valor, unidade === 'mm' || unidade === 'cm' ? unidade : 'm') : 0;
    const configuracao = this.configuracoesPilaresAdicionais.get(parede.id);
    const faixasPilares = configuracao?.faixas ?? contextoAberturasParedeAdicional(parede).faixasPilares;
    const existentes: PilarNoPlano[] = this.faixasPilares().map(faixa => pilarNoPlano({
      x: faixa.inicio, y: 0, z: -this.modelo().espessuraMetros / 2,
      comprimento: faixa.fim - faixa.inicio, altura: this.modelo().alturaParede,
      profundidade: this.modelo().espessuraMetros, esquematica: false }));
    const anteriores = this.paredesAdicionais().slice(0,
      Math.max(0, this.paredesAdicionais().findIndex(item => item.id === parede.id)));
    for (const anterior of anteriores) {
      for (const faixa of contextoAberturasParedeAdicional(anterior).faixasPilares) {
        existentes.push(this.posicaoPilarAdicional(anterior, faixa));
      }
    }
    const faixasDesenhadas = faixasPilares
      .map((faixa, indice) => ({ faixa, indice }))
      .filter(({ faixa, indice }) => !configuracao?.compartilhados.has(indice)
        && !existentes.some(existente => this.pilarCobreVisualmente(existente,
          this.posicaoPilarAdicional(parede, faixa))));
    const pilaresVisuais = faixasPilares.map((faixa, indice) => ({ indice, estilo: {
      left: `${faixa.inicio / comprimento * 100}%`,
      width: `${(faixa.fim - faixa.inicio) / comprimento * 100}%`,
    } })) as ModeloFachadaPreview['pilares'];
    const geometria = criarGeometriaParedeEditor(aberturas, pilaresVisuais, {
      comprimentoParede: comprimento, alturaParede: altura, espessuraMetros: espessura,
    }).translate(0, 0, -espessura / 2);
    const codigoMaterial = parede.valores?.['codigoMaterial'];
    const materialDefinido = codigoMaterial === 'BLOCO_CERAMICO'
      || codigoMaterial === 'BLOCO_CONCRETO' || codigoMaterial === 'TABUA_E_MATA_JUNTA';
    const textura = materialDefinido && codigoMaterial !== 'BLOCO_CONCRETO'
      ? criarTexturaParedeEditor(codigoMaterial === 'TABUA_E_MATA_JUNTA', comprimento, altura,
        this.renderer?.capabilities.getMaxAnisotropy() ?? 1)
      : undefined;
    const malha = new THREE.Mesh(geometria,
      new THREE.MeshStandardMaterial({ map: textura,
        color: !materialDefinido ? 0xe2b522 : codigoMaterial === 'BLOCO_CONCRETO' ? 0xadb6b9 : 0xffffff,
        roughness: 0.88, side: THREE.DoubleSide }));
    malha.position.set(parede.inicioX, parede.baseY, parede.inicioZ);
    const sentido = Math.sign(parede.eixo === 'X'
      ? parede.fimZ - parede.inicioZ : parede.fimX - parede.inicioX);
    malha.rotation.y = parede.eixo === 'X'
      ? (sentido > 0 ? -Math.PI / 2 : Math.PI / 2)
      : (sentido > 0 ? 0 : Math.PI);
    malha.userData['acao'] = { tipo: 'PAREDE_ADICIONAL', id: parede.id } satisfies Acao;
    malha.userData['pilaresVisuais'] = pilaresVisuais;
    malha.castShadow = true;
    malha.receiveShadow = true;
    for (const { faixa } of faixasDesenhadas) {
      const secao = Math.max(espessura, faixa.fim - faixa.inicio);
      const apoio = new THREE.Mesh(
        new THREE.BoxGeometry(faixa.fim - faixa.inicio, altura, secao),
        new THREE.MeshBasicMaterial({ color: codigoMaterial === 'TABUA_E_MATA_JUNTA' ? 0x765032 : 0x596970 }));
      apoio.position.set((faixa.inicio + faixa.fim) / 2, altura / 2, 0);
      apoio.castShadow = true;
      apoio.receiveShadow = true;
      apoio.userData['acao'] = { tipo: 'PILAR' } satisfies Acao;
      malha.add(apoio);
      this.objetosInterativos.push(apoio);
    }
    if (viga?.['largura'] != null || viga?.['fck'] != null || viga?.['cargaAdicionalLinear'] != null
      || viga?.['larguraLaje'] != null || viga?.['espessuraLaje'] != null
      || ((parede.valores?.['pilar'] as Record<string, unknown> | undefined)?.['incluir'] === true)) {
      const alturaViga = Math.min(0.22, Math.max(0.12, altura * 0.06));
      const larguraViga = viga?.['largura'] == null ? espessura
        : Math.max(espessura, medida(viga['largura'], viga['unidadeLargura']));
      const apoio = new THREE.Mesh(
        new THREE.BoxGeometry(comprimento, alturaViga, larguraViga),
        new THREE.MeshStandardMaterial({ color: 0x68767d, roughness: 0.76 }));
      apoio.position.set(comprimento / 2, -alturaViga / 2, 0);
      apoio.castShadow = true;
      apoio.receiveShadow = true;
      apoio.userData['acao'] = { tipo: 'VIGA' } satisfies Acao;
      malha.add(apoio);
      this.objetosInterativos.push(apoio);
    }
    for (const abertura of aberturas) {
      const grupo = new THREE.Group();
      grupo.position.set(abertura.centroHorizontal - abertura.largura / 2,
        abertura.distanciaPiso, espessura / 2 + 0.025);
      malha.add(grupo);
      const painel = new THREE.Mesh(
        new THREE.BoxGeometry(abertura.largura, abertura.altura, 0.04),
        new THREE.MeshStandardMaterial({
          color: abertura.tipo === 'JANELA' ? 0x9bd3e1 : 0x79533f,
          roughness: abertura.tipo === 'JANELA' ? 0.2 : 0.72,
          metalness: abertura.tipo === 'JANELA' ? 0.08 : 0,
          transparent: abertura.tipo === 'JANELA',
          opacity: abertura.tipo === 'JANELA' ? 0.72 : 1,
        }),
      );
      painel.position.set(abertura.largura / 2, abertura.altura / 2, 0);
      painel.castShadow = true;
      painel.userData['acao'] = { tipo: 'ABERTURA_ADICIONAL', id: parede.id,
        indice: abertura.indiceControle } satisfies Acao;
      grupo.add(painel);
      this.objetosInterativos.push(painel);
      const reserva = reservaAberturaParedeAdicional(abertura,
        contextoAberturasParedeAdicional(parede));
      const esquerdaReserva = reserva.esquerda
        - (abertura.centroHorizontal - abertura.largura / 2);
      const direitaReserva = reserva.direita
        - (abertura.centroHorizontal - abertura.largura / 2);
      const baseReserva = reserva.base - abertura.distanciaPiso;
      const topoReserva = reserva.topo - abertura.distanciaPiso;
      for (const z of [0.012, -espessura - 0.04]) {
        const contorno = new THREE.LineSegments(
          new THREE.BufferGeometry().setFromPoints([
            new THREE.Vector3(esquerdaReserva, baseReserva, z),
            new THREE.Vector3(direitaReserva, baseReserva, z),
            new THREE.Vector3(direitaReserva, baseReserva, z),
            new THREE.Vector3(direitaReserva, topoReserva, z),
            new THREE.Vector3(direitaReserva, topoReserva, z),
            new THREE.Vector3(esquerdaReserva, topoReserva, z),
            new THREE.Vector3(esquerdaReserva, topoReserva, z),
            new THREE.Vector3(esquerdaReserva, baseReserva, z),
          ]),
          new THREE.LineDashedMaterial({ color: 0x176b5b, dashSize: 0.08, gapSize: 0.045 }));
        contorno.computeLineDistances();
        grupo.add(contorno);
      }
      const larguraAro = Math.max(0.035, Math.min(0.075, espessura * 0.38));
      const corAro = codigoMaterial === 'TABUA_E_MATA_JUNTA' ? 0x67472e : 0xf0e4d0;
      const criarAro = (largura: number, alturaAro: number, x: number, y: number, z = 0) => {
        const aro = new THREE.Mesh(new THREE.BoxGeometry(largura, alturaAro, 0.07),
          new THREE.MeshStandardMaterial({ color: corAro, roughness: 0.68 }));
        aro.position.set(x, y, z);
        aro.castShadow = true;
        grupo.add(aro);
      };
      criarAro(larguraAro, abertura.altura + 2 * larguraAro,
        -larguraAro / 2, abertura.altura / 2);
      criarAro(larguraAro, abertura.altura + 2 * larguraAro,
        abertura.largura + larguraAro / 2, abertura.altura / 2);
      criarAro(abertura.largura + 2 * larguraAro, larguraAro,
        abertura.largura / 2, abertura.altura + larguraAro / 2);
      if (abertura.tipo === 'JANELA') {
        criarAro(abertura.largura + 2 * larguraAro, larguraAro,
          abertura.largura / 2, -larguraAro / 2);
        criarAro(larguraAro * 0.55, abertura.altura,
          abertura.largura / 2, abertura.altura / 2, 0.025);
        criarAro(abertura.largura, larguraAro * 0.55,
          abertura.largura / 2, abertura.altura / 2, 0.025);
      } else {
        const puxador = new THREE.Mesh(new THREE.SphereGeometry(0.035, 12, 8),
          new THREE.MeshStandardMaterial({ color: 0xd7c18b, metalness: 0.75, roughness: 0.25 }));
        puxador.position.set(abertura.largura * 0.82, abertura.altura * 0.48, 0.05);
        grupo.add(puxador);
      }
      const alca = this.criarAlca(abertura.largura, abertura.altura, 0.09, {
        tipo: 'REDIMENSIONAR_ABERTURA_ADICIONAL', id: parede.id,
        indice: abertura.indiceControle });
      grupo.add(alca);
      this.objetosInterativos.push(alca);
    }
    const alcaParede = this.criarAlca(comprimento, altura, espessura / 2 + 0.09,
      { tipo: 'REDIMENSIONAR_PAREDE_ADICIONAL', id: parede.id });
    malha.add(alcaParede);
    this.objetosInterativos.push(alcaParede);
    return malha;
  }

  private posicaoPilarAdicional(parede: ParedeAdicionalProjeto,
    faixa: { inicio: number; fim: number }): PilarNoPlano {
    const sentido = Math.sign(parede.eixo === 'X'
      ? parede.fimZ - parede.inicioZ : parede.fimX - parede.inicioX);
    return pilarNoPlano({ x: faixa.inicio, y: parede.baseY, z: -parede.espessura / 2,
      comprimento: faixa.fim - faixa.inicio, altura: parede.altura,
      profundidade: parede.espessura, esquematica: false },
    { x: parede.inicioX, z: parede.inicioZ,
      rotacaoY: parede.eixo === 'X' ? -sentido * Math.PI / 2 : sentido < 0 ? Math.PI : 0 });
  }

  private pilarCobreVisualmente(existente: PilarNoPlano, candidato: PilarNoPlano): boolean {
    const tolerancia = 0.001;
    return existente.x - existente.larguraX / 2 <= candidato.x - candidato.larguraX / 2 + tolerancia
      && existente.x + existente.larguraX / 2 >= candidato.x + candidato.larguraX / 2 - tolerancia
      && existente.z - existente.larguraZ / 2 <= candidato.z - candidato.larguraZ / 2 + tolerancia
      && existente.z + existente.larguraZ / 2 >= candidato.z + candidato.larguraZ / 2 - tolerancia
      && existente.base <= candidato.base + tolerancia
      && existente.topo >= candidato.topo - tolerancia;
  }

  private lajeParaEncaixe(): { inicioX: number; fimX: number; inicioZ: number;
    fimZ: number; nivelInferior: number } | null {
    const modelo = this.modelo();
    if (!modelo.lajeConfigurada) return null;
    const espessura = Math.max(0.08, modelo.espessuraMetros);
    const profundidade = Math.max(0.1, modelo.profundidadeLajeMetros);
    return {
      inicioX: -espessura / 2, fimX: modelo.comprimentoParede + espessura / 2,
      inicioZ: espessura / 2 - profundidade, fimZ: espessura / 2,
      nivelInferior: this.nivelInferiorLaje(),
    };
  }

  private configuracoesPilaresAdicionais = new Map<number, PilaresAdicionaisEditor>();
  private faixasPilaresPrincipais: FaixaPilarEditor[] = [];
  private indicesPilaresPrincipaisCompartilhados = new Set<number>();
  private encontrosPilares: EncontroPilarEditor[] = [];

  private prepararPilaresCompartilhados(paredes: ParedeAdicionalProjeto[]): void {
    const modelo = this.modelo();
    const principais = modelo.pilares.map(pilar => {
      const inicio = parseFloat(pilar.estilo['left']) / 100 * modelo.comprimentoParede;
      const largura = parseFloat(pilar.estilo['width']) / 100 * modelo.comprimentoParede;
      return { inicio, fim: inicio + largura };
    });
    const adicionais = paredes.map(parede => ({ parede,
      faixas: contextoAberturasParedeAdicional(parede).faixasPilares.map(faixa => ({ ...faixa })) }));
    this.faixasPilaresPrincipais = principais.map(faixa => ({ ...faixa }));
    this.indicesPilaresPrincipaisCompartilhados = new Set();
    this.configuracoesPilaresAdicionais = new Map(adicionais.map(({ parede, faixas }) =>
      [parede.id, { faixas: faixas.map(faixa => ({ ...faixa })), compartilhados: new Set<number>() }]));
    this.encontrosPilares = [];

    type Extremidade = { id: number | null; parede?: ParedeAdicionalProjeto; lado: 'INICIO' | 'FIM';
      x: number; z: number; base: number; altura: number; comprimento: number;
      faixas: FaixaPilarEditor[]; principal: boolean };
    const extremidades: Extremidade[] = [
      { id: null, lado: 'INICIO', x: 0, z: 0, base: 0, altura: modelo.alturaParede,
        comprimento: modelo.comprimentoParede, faixas: this.faixasPilaresPrincipais, principal: true },
      { id: null, lado: 'FIM', x: modelo.comprimentoParede, z: 0, base: 0, altura: modelo.alturaParede,
        comprimento: modelo.comprimentoParede, faixas: this.faixasPilaresPrincipais, principal: true },
      ...adicionais.flatMap(({ parede, faixas }) => [
        { id: parede.id, parede, lado: 'INICIO' as const, x: parede.inicioX, z: parede.inicioZ,
          base: parede.baseY, altura: parede.altura, comprimento: comprimentoParedeAdicional(parede),
          faixas, principal: false },
        { id: parede.id, parede, lado: 'FIM' as const, x: parede.fimX, z: parede.fimZ,
          base: parede.baseY, altura: parede.altura, comprimento: comprimentoParedeAdicional(parede),
          faixas, principal: false },
      ]),
    ];
    const extremidadeComPilar = (ext: Extremidade) => ext.faixas.map((faixa, indice) => ({ faixa, indice }))
      .filter(({ faixa }) => ext.lado === 'INICIO' ? faixa.inicio <= 0.015 : faixa.fim >= ext.comprimento - 0.015);
    const processados = new Set<string>();
    for (let i = 0; i < extremidades.length; i++) {
      for (let j = i + 1; j < extremidades.length; j++) {
        const a = extremidades[i], b = extremidades[j];
        if (a.id === b.id || Math.hypot(a.x - b.x, a.z - b.z) > 0.015
          || Math.min(a.base + a.altura, b.base + b.altura) <= Math.max(a.base, b.base) + 0.015) continue;
        const pa = extremidadeComPilar(a)[0], pb = extremidadeComPilar(b)[0];
        if (!pa || !pb) continue;
        const chave = `${a.x.toFixed(3)}:${a.z.toFixed(3)}:${Math.max(pa.faixa.fim - pa.faixa.inicio, pb.faixa.fim - pb.faixa.inicio).toFixed(3)}`;
        if (processados.has(chave)) continue;
        processados.add(chave);
        const secao = Math.max(pa.faixa.fim - pa.faixa.inicio, pb.faixa.fim - pb.faixa.inicio,
          modelo.espessuraMetros, a.parede?.espessura ?? 0, b.parede?.espessura ?? 0);
        const substituir = (ext: Extremidade, apoio: { faixa: FaixaPilarEditor; indice: number }) => {
          const inicio = ext.lado === 'INICIO' ? -secao / 2 : ext.comprimento - secao / 2;
          ext.faixas[apoio.indice] = { inicio, fim: inicio + secao };
          if (ext.principal) this.indicesPilaresPrincipaisCompartilhados.add(apoio.indice);
          else {
            const configuracao = this.configuracoesPilaresAdicionais.get(ext.id!)!;
            configuracao.faixas[apoio.indice] = { inicio, fim: inicio + secao };
            configuracao.compartilhados.add(apoio.indice);
          }
        };
        substituir(a, pa); substituir(b, pb);
        const base = Math.min(a.base, b.base);
        this.encontrosPilares.push({ x: (a.x + b.x) / 2, z: (a.z + b.z) / 2,
          base, altura: Math.max(a.base + a.altura, b.base + b.altura) - base,
          secao });
      }
    }

    // Encontro em T: a ponta da divisória deve ser recortada pela metade da
    // seção do pilar já presente no meio da outra parede, não pela seção inteira.
    const pilaresInternos: Array<{ id: number | null; plano: PilarNoPlano; secao: number }> = [
      ...this.faixasPilaresPrincipais.flatMap(faixa => faixa.inicio > 0.015
        && faixa.fim < modelo.comprimentoParede - 0.015 ? [{ id: null,
          plano: pilarNoPlano({ x: faixa.inicio, y: 0, z: -Math.max(modelo.espessuraMetros,
            faixa.fim - faixa.inicio) / 2, comprimento: faixa.fim - faixa.inicio,
            altura: modelo.alturaParede,
            profundidade: Math.max(modelo.espessuraMetros, faixa.fim - faixa.inicio),
            esquematica: false }),
          secao: faixa.fim - faixa.inicio }] : []),
      ...adicionais.flatMap(({ parede }) => {
        const configuracao = this.configuracoesPilaresAdicionais.get(parede.id)!;
        const comprimento = comprimentoParedeAdicional(parede);
        return configuracao.faixas.flatMap(faixa => faixa.inicio > 0.015
          && faixa.fim < comprimento - 0.015 ? [{ id: parede.id,
            plano: this.posicaoPilarAdicional(parede, faixa), secao: faixa.fim - faixa.inicio }] : []);
      }),
    ];
    for (const { parede } of adicionais) {
      const configuracao = this.configuracoesPilaresAdicionais.get(parede.id)!;
      const comprimento = comprimentoParedeAdicional(parede);
      for (const lado of ['INICIO', 'FIM'] as const) {
        const indice = configuracao.faixas.findIndex(faixa => lado === 'INICIO'
          ? faixa.inicio <= 0.015 : faixa.fim >= comprimento - 0.015);
        if (indice < 0 || configuracao.compartilhados.has(indice)) continue;
        const faixa = configuracao.faixas[indice];
        const plano = this.posicaoPilarAdicional(parede, faixa);
        const encontroX = lado === 'INICIO' ? parede.inicioX : parede.fimX;
        const encontroZ = lado === 'INICIO' ? parede.inicioZ : parede.fimZ;
        const encontro = pilaresInternos.find(item => item.id !== parede.id
          && Math.hypot(item.plano.x - encontroX, item.plano.z - encontroZ) <= 0.015
          && pilaresCoincidentes(item.plano, plano));
        if (!encontro) continue;
        const secao = Math.max(encontro.secao, faixa.fim - faixa.inicio, parede.espessura);
        const inicio = lado === 'INICIO' ? -secao / 2 : comprimento - secao / 2;
        configuracao.faixas[indice] = { inicio, fim: inicio + secao };
        configuracao.compartilhados.add(indice);
      }
    }
  }

  private secoesPilaresSobLaje(paredes: ParedeAdicionalProjeto[], alturaLaje: number) {
    const t = this.modelo().espessuraMetros;
    const pilares: PilarNoPlano[] = this.faixasPilaresPrincipais.map(faixa => pilarNoPlano({
      x: faixa.inicio, y: 0, z: -t / 2, comprimento: faixa.fim - faixa.inicio,
      altura: this.modelo().alturaParede,
      profundidade: Math.max(t, faixa.fim - faixa.inicio), esquematica: false }));
    for (const parede of paredes) {
      const faixas = this.configuracoesPilaresAdicionais.get(parede.id)?.faixas
        ?? contextoAberturasParedeAdicional(parede).faixasPilares;
      for (const faixa of faixas) {
        const secao = Math.max(parede.espessura, faixa.fim - faixa.inicio);
        pilares.push(pilarNoPlano({ x: faixa.inicio, y: parede.baseY, z: -secao / 2,
          comprimento: faixa.fim - faixa.inicio, altura: parede.altura,
          profundidade: secao, esquematica: false }, {
          x: parede.inicioX, z: parede.inicioZ,
          rotacaoY: parede.eixo === 'X'
            ? -Math.sign(parede.fimZ - parede.inicioZ) * Math.PI / 2
            : Math.sign(parede.fimX - parede.inicioX) < 0 ? Math.PI : 0,
        }));
      }
    }
    // O recorte atravessa toda a espessura da laje. Pilar que termina sob o topo
    // não pode abrir um furo vertical completo acima dele.
    return pilares.filter(pilar => pilar.topo >= alturaLaje + this.modelo().espessuraLajeMetros - 0.001
      && pilar.base < alturaLaje)
      .map(pilar => secaoPilarNaPlanta(pilar));
  }
  private inserirNoPonto(event: MouseEvent, tipo: TipoAbertura): boolean {
    const p = this.intersectarPlano(event);
    if (!p) return false;
    const evento = { tipo, centroHorizontal: p.x, centroVertical: p.y };
    const valido = this.podeInserirAberturaNoPonto()(evento);
    this.inserirAbertura.emit(evento);
    return valido;
  }

  private construirCena(paredes = this.paredesAdicionais()): void {
    if (!this.scene) return;
    this.proximoIdParede = Math.max(0, ...paredes.map(parede => parede.id)) + 1;
    const contexto = this.modelo().contextoProjeto;
    if (this.contextoAnterior !== null && contexto !== this.contextoAnterior) {
      this.aberturaSelecionada.set(null);
      this.ferramenta.set(null);
      this.adicionandoParede.set(false);
      this.inicioParede.set(false);
      this.gestoParede = null;
      this.arrastandoPreviaParede = false;
      this.controls && (this.controls.enabled = true);
      this.paredeSelecionada.set(null);
      this.proximoIdParede = Math.max(0, ...paredes.map(parede => parede.id)) + 1;
      this.menuContexto.set(null);
      this.gesto = null;
      this.arrastando.set(false);
      if (this.controls) this.controls.enabled = true;
      this.cameraConfigurada = false;
    }
    this.contextoAnterior = contexto;
    this.assinaturaGeometria = JSON.stringify([this.modelo(), paredes]);
    this.prepararPilaresCompartilhados(paredes);
    this.limparPreviaParede();
    const obsoletos = [...this.scene.children].filter(objeto => !objeto.userData['fixo']);
    obsoletos.forEach(objeto => this.scene!.remove(objeto));
    descartarRecursosMalhasEditor(obsoletos);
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
    const textura = m.paredeConcreto ? undefined : criarTexturaParedeEditor(m.paredeMadeira, L, H,
      this.renderer?.capabilities.getMaxAnisotropy() ?? 1);
    const parede = new THREE.Mesh(
      criarGeometriaParedeEditor(m.aberturas, this.faixasPilaresPrincipais.map((faixa, indice) => ({
        indice: indice + 1, estilo: { left: `${faixa.inicio / L * 100}%`,
          width: `${(faixa.fim - faixa.inicio) / L * 100}%` },
      })), m),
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
    for (const paredeAdicional of paredes) {
      const malhaAdicional = this.criarMalhaParedeAdicional(paredeAdicional);
      this.scene.add(malhaAdicional);
      this.objetosInterativos.push(malhaAdicional);
    }
    for (const encontro of this.encontrosPilares) {
      const pilar = new THREE.Mesh(new THREE.BoxGeometry(encontro.secao, encontro.altura, encontro.secao),
        new THREE.MeshBasicMaterial({ color: m.paredeMadeira ? 0x765032 : 0x596970 }));
      pilar.position.set(encontro.x, encontro.base + encontro.altura / 2, encontro.z);
      pilar.castShadow = true;
      pilar.receiveShadow = true;
      pilar.userData['acao'] = { tipo: 'PILAR' } satisfies Acao;
      this.scene.add(pilar);
      this.objetosInterativos.push(pilar);
    }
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
      const margem = AFASTAMENTO_OPERACIONAL_ABERTURAS;
      const reserva = a.reservaElementosLocais ?? {
        esquerda: a.centroHorizontal - a.largura / 2 - margem,
        base: Math.max(0, a.distanciaPiso - (a.tipo === 'PORTA' ? 0 : margem)),
        largura: a.largura + 2 * margem,
        altura: a.altura + margem + (a.tipo === 'PORTA' ? 0 : margem),
      };
      const x = reserva.esquerda - (a.centroHorizontal - a.largura / 2);
      const y = reserva.base - a.distanciaPiso;
      const x2 = x + reserva.largura;
      const y2 = y + reserva.altura;
      for (const z of [0.012, -frente - t / 2 - 0.012]) {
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
    for (const [indice, faixa] of this.faixasPilaresPrincipais.entries()) {
      if (this.indicesPilaresPrincipaisCompartilhados.has(indice)) continue;
      const left = faixa.inicio, w = faixa.fim - faixa.inicio;
      const secao = Math.max(t, w);
      const mesh = new THREE.Mesh(
        new THREE.BoxGeometry(w, H, secao),
        new THREE.MeshBasicMaterial({ color: m.paredeMadeira ? 0x765032 : 0x596970 }),
      );
      mesh.position.set(left + w / 2, H / 2, 0);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.userData['acao'] = { tipo: 'PILAR' } satisfies Acao;
      this.grupoModelo.add(mesh);
      this.objetosInterativos.push(mesh);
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
      mesh.userData['acao'] = { tipo: 'VIGA' } satisfies Acao;
      this.grupoModelo.add(mesh);
      this.objetosInterativos.push(mesh);
    }
    this.lajeMalha = undefined;
    if (m.lajeConfigurada) {
      const ep = Math.max(0.03, m.espessuraLajeMetros),
        depth = Math.max(0.1, m.profundidadeLajeMetros);
      const mesh = new THREE.Mesh(
        criarGeometriaLajeRecortada({ inicioX: -t / 2, fimX: L + t / 2,
          inicioZ: t / 2 - depth, fimZ: t / 2 }, H - 0.005, ep,
        this.secoesPilaresSobLaje(paredes, H - 0.005)),
        new THREE.MeshStandardMaterial({ color: m.paredeMadeira ? 0xc89a64 : 0x9aaba6, roughness: 0.82 }),
      );
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.visible = this.lajeVisivel();
      this.lajeMalha = mesh;
      this.grupoModelo.add(mesh);
    }
    const alca = this.criarAlca(L, H, frente, { tipo: 'REDIMENSIONAR_PAREDE' });
    this.grupoModelo.add(alca);
    this.objetosInterativos.push(alca);
    this.aplicarSelecao();
    this.aplicarSelecaoParedes();
    this.plano.constant = -frente;
    this.posicionarCamera();
    this.atualizarTamanho();
    if (this.gestoParede) this.desenharPreviaParede(this.gestoParede);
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
    this.paredeMalha.geometry = criarGeometriaParedeEditor(aberturas, this.modelo().pilares, this.modelo());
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
    this.encaixeAtivo.set('');
    this.alturaReferenciaAtiva.set('');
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
      // OrbitControls mantém deltas de amortecimento após o gesto de órbita.
      // Atualizá-los enquanto o controle está bloqueado por um arraste de
      // geometria move a câmera sob o cursor e faz a prévia parecer oscilar.
      const mudou = this.controls?.enabled ? this.controls.update() : false;
      if (this.scene && this.camera && this.renderer) this.renderer.render(this.scene, this.camera);
      if (mudou) this.renderizar();
    });
  }
}
