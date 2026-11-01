import {
  AfterViewInit,
  Component,
  ElementRef,
  OnDestroy,
  effect,
  input,
  output,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import * as THREE from 'three';
import type { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import type { ConfiguracaoCena } from '../modelo-cena/configuracao-cena';
import type { CenaAnalise, ElementoCena } from '../modelo-cena/modelo-cena';
import { ConstrutorMalhasVistaCargas3d } from './construtor-malhas-vista-cargas-3d';
import { RuntimeVistaCargas3d } from './runtime-vista-cargas-3d';
import { descartarRecursosVistaCargas3d } from './descartar-recursos-vista-cargas-3d';
import { resolverElementoSelecionadoVistaCargas3d } from './resolver-selecao-vista-cargas-3d';
import { prepararCenaVistaCargas3d } from './preparar-cena-vista-cargas-3d';
import {
  elementosEspaciaisVistaCargas,
  vistaCargasTemLaje,
} from './apresentacao-elementos-vista-cargas-3d';
import {
  definirVisibilidadeLajeVistaCargas3d,
  destacarElementoSelecionadoVistaCargas3d,
} from './atualizar-apresentacao-malhas-vista-cargas-3d';

@Component({
  selector: 'app-vista-cargas-3d',
  templateUrl: './vista-cargas-3d.html',
  styleUrl: './vista-cargas-3d.scss',
})
export class VistaCargas3dComponent implements AfterViewInit, OnDestroy {
  readonly cena = input.required<CenaAnalise>();
  readonly configuracao = input.required<ConfiguracaoCena>();
  readonly elementoSelecionadoId = input.required<string>();
  readonly selecionarElemento = output<string>();
  private readonly canvas = viewChild.required<ElementRef<HTMLCanvasElement>>('canvas');
  private readonly runtime = new RuntimeVistaCargas3d();
  private get renderer(): THREE.WebGLRenderer | undefined {
    return this.runtime.renderer;
  }
  private get scene(): THREE.Scene | undefined {
    return this.runtime.scene;
  }
  private get camera(): THREE.PerspectiveCamera | undefined {
    return this.runtime.camera;
  }
  private get controls(): OrbitControls | undefined {
    return this.runtime.controls;
  }
  private pontoInicial: { x: number; y: number } | null = null;
  private readonly malhasSelecionaveis: THREE.Object3D[] = [];
  private readonly malhasLaje: THREE.Object3D[] = [];
  private grupoParedeAtual?: THREE.Group;
  protected readonly lajeVisivel = signal(true);
  protected readonly falhaRenderizacao = signal(false);
  protected elementosEspaciais(): ElementoCena[] {
    return elementosEspaciaisVistaCargas(this.cena());
  }
  protected temLaje(): boolean {
    return vistaCargasTemLaje(this.cena());
  }
  private readonly reconstruir = effect(() => {
    this.cena();
    this.configuracao();
    if (this.scene && this.camera) this.construirCena();
  });
  private readonly atualizarSelecao = effect(() => {
    this.aplicarSelecao(this.elementoSelecionadoId());
    this.renderizar();
  });

  ngAfterViewInit(): void {
    try {
      this.runtime.iniciar(
        this.canvas().nativeElement,
        () => this.atualizarTamanho(),
        () => this.renderizar(),
      );
      this.construirCena();
      this.atualizarTamanho();
    } catch {
      this.falhaRenderizacao.set(true);
    }
  }

  ngOnDestroy(): void {
    this.runtime.desconectar();
    if (this.scene) descartarRecursosVistaCargas3d([this.scene]);
    this.runtime.liberarRenderizador();
  }

  protected registrarPonteiro(evento: PointerEvent): void {
    this.pontoInicial = { x: evento.clientX, y: evento.clientY };
  }

  protected selecionarNoPonteiro(evento: PointerEvent): void {
    if (!this.camera || !this.renderer || !this.pontoInicial) return;
    const inicio = this.pontoInicial;
    this.pontoInicial = null;
    const id = resolverElementoSelecionadoVistaCargas3d(
      evento,
      inicio,
      this.renderer.domElement,
      this.camera,
      this.malhasSelecionaveis,
    );
    if (id) this.selecionarElemento.emit(id);
  }

  protected redefinirEnquadramento(): void {
    this.posicionarCamera(true);
    this.renderizar();
  }

  protected alternarLaje(): void {
    const visivel = !this.lajeVisivel();
    this.lajeVisivel.set(visivel);
    definirVisibilidadeLajeVistaCargas3d(this.malhasLaje, visivel);
    this.renderizar();
  }

  private construirCena(): void {
    if (!this.scene) return;
    prepararCenaVistaCargas3d(this.scene, this.malhasSelecionaveis, this.malhasLaje);
    const construtor = new ConstrutorMalhasVistaCargas3d(
      this.scene,
      this.cena(),
      this.configuracao(),
      this.lajeVisivel(),
    );
    const malhas = construtor.construir();
    this.malhasSelecionaveis.push(...malhas.malhasSelecionaveis);
    this.malhasLaje.push(...malhas.malhasLaje);
    this.posicionarCamera();
    this.aplicarSelecao(untracked(() => this.elementoSelecionadoId()));
    this.renderizar();
  }

  private aplicarSelecao(idSelecionado: string): void {
    destacarElementoSelecionadoVistaCargas3d(this.malhasSelecionaveis, idSelecionado);
  }

  private posicionarCamera(forcar = false): void {
    this.runtime.posicionarCamera(
      this.configuracao(),
      this.cena().modeloConjunto,
      this.malhasSelecionaveis,
      forcar,
    );
  }

  private atualizarTamanho(): void {
    if (this.runtime.redimensionar()) this.renderizar();
  }

  private renderizar(): void {
    this.runtime.renderizar();
  }
}
