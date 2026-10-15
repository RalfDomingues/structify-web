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
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { criarGeometriaLajeRecortada } from '../modelo-cena/geometria-laje';
import { encaixarElementoMadeira } from '../modelo-cena/encaixe-elementos-madeira';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import type { ConfiguracaoCena } from '../modelo-cena/configuracao-cena';
import type { CenaAnalise, ElementoCena, GeometriaEspacialCena } from '../modelo-cena/modelo-cena';

@Component({
  selector: 'app-vista-cargas-3d',
  template: `<div
      class="palco-3d"
      (pointerdown)="registrarPonteiro($event)"
      (pointerup)="selecionarNoPonteiro($event)"
    >
      <canvas
        #canvas
        aria-label="Vista tridimensional esquemática da parede e dos elementos da análise"
      ></canvas>
      <div
        class="lista-elementos-3d"
        role="group"
        aria-label="Elementos da cena 3D; lista rolável horizontalmente"
        tabindex="0"
        (pointerdown)="$event.stopPropagation()"
        (pointerup)="$event.stopPropagation()"
      >
        @for (elemento of elementosEspaciais(); track elemento.id) {
          <button
            type="button"
            [attr.aria-pressed]="elemento.id === elementoSelecionadoId()"
            [class.selecionado]="elemento.id === elementoSelecionadoId()"
            (click)="selecionarElemento.emit(elemento.id)"
          >
            {{ elemento.rotulo }}
          </button>
        }
      </div>
      @if (falhaRenderizacao) {
        <p class="falha-3d" role="status">
          A vista 3D não pôde ser iniciada neste navegador. Use a vista 2D.
        </p>
      }
    </div>
    <div class="controles-3d" aria-label="Controles da vista 3D">
      <span>Arraste para orbitar · Shift + arraste para mover · roda para zoom</span>
      <div class="acoes-3d">
        @if (temLaje()) {
          <button type="button" (click)="alternarLaje()"
            [attr.aria-label]="lajeVisivel() ? 'Ocultar laje' : 'Mostrar laje'"
            [attr.aria-pressed]="lajeVisivel()">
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
        <button type="button" (click)="redefinirEnquadramento()">Reenquadrar</button>
      </div>
    </div>`,
  styles: [
    `
      :host {
        display: block;
        min-width: 0;
      }
      .palco-3d {
        position: relative;
        min-width: 0;
        height: 30rem;
        overflow: hidden;
        border-radius: 0.75rem;
        background: #e8f1ee;
      }
      canvas {
        display: block;
        width: 100%;
        height: 100%;
        outline: none;
      }
      .falha-3d {
        position: absolute;
        inset: 1rem auto auto 1rem;
        padding: 0.5rem;
        background: white;
      }
      .lista-elementos-3d {
        position: absolute;
        top: 0.65rem;
        left: 0.65rem;
        right: 0.65rem;
        display: flex;
        flex-wrap: nowrap;
        justify-content: flex-start;
        gap: 0.3rem;
        overflow-x: auto;
        overflow-y: hidden;
        padding: 0.15rem 0.1rem 0.45rem;
        overscroll-behavior-inline: contain;
        scrollbar-color: #70867c #ffffffd9;
        scrollbar-width: thin;
      }
      .lista-elementos-3d::-webkit-scrollbar {
        height: 0.45rem;
      }
      .lista-elementos-3d::-webkit-scrollbar-thumb {
        border-radius: 1rem;
        background: #70867c;
      }
      .lista-elementos-3d:focus-visible {
        outline: 2px solid #147d64;
        outline-offset: -2px;
      }
      .lista-elementos-3d button {
        flex: 0 0 auto;
        white-space: nowrap;
        border: 1px solid #70867c;
        border-radius: 0.35rem;
        padding: 0.25rem 0.45rem;
        background: #fffffff0;
        color: #243d34;
        font-size: 0.72rem;
        cursor: pointer;
      }
      .lista-elementos-3d button.selecionado {
        background: #173c35;
        color: white;
      }
      .controles-3d {
        display: flex;
        justify-content: space-between;
        align-items: center;
        gap: 0.75rem;
        padding: 0.5rem 0;
        color: #52625d;
        font-size: 0.78rem;
      }
      .controles-3d button {
        display: inline-flex;
        align-items: center;
        gap: 0.35rem;
        border: 1px solid #aab9b3;
        border-radius: 0.4rem;
        background: white;
        padding: 0.4rem 0.7rem;
        color: #173c35;
        cursor: pointer;
      }
      .acoes-3d {
        display: flex;
        flex-wrap: wrap;
        gap: 0.5rem;
      }
      @media (max-width: 800px) {
        .palco-3d {
          height: 24rem;
        }
      }
    `,
  ],
})
export class VistaCargas3dComponent implements AfterViewInit, OnDestroy {
  readonly cena = input.required<CenaAnalise>();
  readonly configuracao = input.required<ConfiguracaoCena>();
  readonly elementoSelecionadoId = input.required<string>();
  readonly selecionarElemento = output<string>();
  private readonly canvas = viewChild.required<ElementRef<HTMLCanvasElement>>('canvas');
  private renderer?: THREE.WebGLRenderer;
  private scene?: THREE.Scene;
  private camera?: THREE.PerspectiveCamera;
  private controls?: OrbitControls;
  private observer?: ResizeObserver;
  private readonly raycaster = new THREE.Raycaster();
  private readonly ponteiro = new THREE.Vector2();
  private pontoInicial: { x: number; y: number } | null = null;
  private cameraConfigurada = false;
  private readonly malhasSelecionaveis: THREE.Object3D[] = [];
  private readonly malhasLaje: THREE.Object3D[] = [];
  private grupoParedeAtual?: THREE.Group;
  protected readonly lajeVisivel = signal(true);
  protected falhaRenderizacao = false;
  protected elementosEspaciais(): ElementoCena[] {
    return this.cena().elementos.filter(
      (elemento) => !!elemento.geometriaEspacial && valida(elemento.geometriaEspacial),
    ).sort((a, b) => a.rotulo.localeCompare(b.rotulo, 'pt-BR', { numeric: true, sensitivity: 'base' }));
  }
  protected temLaje(): boolean {
    return this.cena().elementos.some(elemento => elemento.tipo === 'LAJE');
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
      this.renderer = new THREE.WebGLRenderer({
        canvas: this.canvas().nativeElement,
        antialias: true,
        alpha: false,
      });
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      this.renderer.setClearColor(0xe8f1ee);
      this.scene = new THREE.Scene();
      this.camera = new THREE.PerspectiveCamera(38, 1, 0.1, 1000);
      this.controls = new OrbitControls(this.camera, this.renderer.domElement);
      this.controls.enableDamping = false;
      this.controls.addEventListener('change', () => this.renderizar());
      this.observer = new ResizeObserver(() => this.atualizarTamanho());
      this.observer.observe(this.canvas().nativeElement.parentElement!);
      this.construirCena();
      this.atualizarTamanho();
    } catch {
      this.falhaRenderizacao = true;
    }
  }

  ngOnDestroy(): void {
    this.observer?.disconnect();
    this.controls?.dispose();
    this.scene?.traverse((objeto) => {
      if (objeto instanceof THREE.Mesh || objeto instanceof THREE.Line) {
        objeto.geometry.dispose();
        const materiais = Array.isArray(objeto.material) ? objeto.material : [objeto.material];
        materiais.forEach((material) => material.dispose());
      }
    });
    this.renderer?.dispose();
  }

  protected registrarPonteiro(evento: PointerEvent): void {
    this.pontoInicial = { x: evento.clientX, y: evento.clientY };
  }

  protected selecionarNoPonteiro(evento: PointerEvent): void {
    if (!this.camera || !this.renderer || !this.pontoInicial) return;
    const deslocamento = Math.hypot(
      evento.clientX - this.pontoInicial.x,
      evento.clientY - this.pontoInicial.y,
    );
    this.pontoInicial = null;
    if (deslocamento > 5) return;
    const retangulo = this.renderer.domElement.getBoundingClientRect();
    if (retangulo.width === 0 || retangulo.height === 0) return;
    this.ponteiro.set(
      ((evento.clientX - retangulo.left) / retangulo.width) * 2 - 1,
      -((evento.clientY - retangulo.top) / retangulo.height) * 2 + 1,
    );
    this.raycaster.setFromCamera(this.ponteiro, this.camera);
    const intersecao = this.raycaster.intersectObjects(
      this.malhasSelecionaveis.filter(malha => malha.visible), false,
    )[0];
    const id = intersecao?.object.userData['elementoCenaId'] as string | undefined;
    if (id) this.selecionarElemento.emit(id);
  }

  protected redefinirEnquadramento(): void {
    this.posicionarCamera();
    this.renderizar();
  }

  protected alternarLaje(): void {
    const visivel = !this.lajeVisivel();
    this.lajeVisivel.set(visivel);
    for (const malha of this.malhasLaje) malha.visible = visivel;
    this.renderizar();
  }

  private construirCena(): void {
    if (!this.scene) return;
    for (const objeto of [...this.scene.children]) {
      if (objeto.userData['fixo']) continue;
      this.scene.remove(objeto);
      objeto.traverse(filho => {
        if (!(filho instanceof THREE.Mesh || filho instanceof THREE.Line)) return;
        filho.geometry.dispose();
        const materiais = Array.isArray(filho.material) ? filho.material : [filho.material];
        materiais.forEach(material => material.dispose());
      });
    }
    this.malhasSelecionaveis.length = 0;
    this.malhasLaje.length = 0;
    if (!this.scene.children.some((objeto) => objeto.userData['fixo'])) {
      const luzAmbiente = new THREE.HemisphereLight(0xffffff, 0x64736c, 2);
      luzAmbiente.userData['fixo'] = true;
      const luz = new THREE.DirectionalLight(0xffffff, 2.2);
      luz.position.set(-4, 8, -7);
      luz.userData['fixo'] = true;
      this.scene.add(luzAmbiente, luz);
    }
    this.scene.background = new THREE.Color(0xe8f1ee);
    const grupos = new Map<string, THREE.Group>();
    for (const elemento of this.cena().elementos) {
      const geometria = elemento.geometriaEspacial;
      if (!geometria || !valida(geometria)) continue;
      const transformacao = elemento.transformacaoConjunto;
      if (transformacao && elemento.paredeConjuntoId) {
        let grupo = grupos.get(elemento.paredeConjuntoId);
        if (!grupo) {
          grupo = new THREE.Group();
          grupo.position.set(transformacao.x, 0, transformacao.z);
          grupo.rotation.y = transformacao.rotacaoY;
          grupos.set(elemento.paredeConjuntoId, grupo);
          this.scene.add(grupo);
        }
        this.grupoParedeAtual = grupo;
      } else this.grupoParedeAtual = undefined;
      if (elemento.tipo === 'PAREDE') this.adicionarParede(elemento, geometria);
      else if (elemento.tipo === 'ABERTURA') this.adicionarContornoAbertura(elemento, geometria);
      else this.adicionarVolume(elemento, geometria);
      // Volumes compartilhados preservam as seções de cada parede para recortes
      // e rastreabilidade, mas o editor representa o encontro com um único pilar.
      // Desenhar cada seção como uma caixa independente cria o aspecto de pilares duplicados.
    }
    this.grupoParedeAtual = undefined;
    if (!this.cameraConfigurada) {
      this.posicionarCamera();
      this.cameraConfigurada = true;
    }
    this.aplicarSelecao(untracked(() => this.elementoSelecionadoId()));
    this.renderizar();
  }

  private aplicarSelecao(idSelecionado: string): void {
    for (const malha of this.malhasSelecionaveis) {
      const corBase = malha.userData['corBase'] as number;
      const material = (malha as THREE.Mesh).material;
      const materiais = Array.isArray(material) ? material : [material];
      materiais.forEach((item) => {
        if ('color' in item)
          (item as THREE.MeshStandardMaterial).color.setHex(
            malha.userData['elementoCenaId'] === idSelecionado ? 0x147d64 : corBase,
          );
      });
    }
  }

  private adicionarParede(elemento: ElementoCena, geometria: GeometriaEspacialCena): void {
    if (!this.scene) return;
    const material = elemento.materialConjunto ?? this.configuracao().material;
    const madeira = cenarioMadeira(material);
    if (madeira && elemento.transformacaoConjunto)
      geometria = encaixarElementoMadeira(geometria, elemento.transformacaoConjunto,
        this.cena().elementos.filter(item => item.tipo === 'PILAR'));
    const sobreposicaoEsteio = madeira ? .04 : .01;
    // O editor recorta a parede somente nas faixas dos pilares que ele realmente
    // desenha. Apoios absorvidos por um encontro não devem criar um segundo vazio.
    const faixasPilares = this.cena().elementos
      .filter(item => item.tipo === 'PILAR' && item.paredeConjuntoId === elemento.paredeConjuntoId)
      .map(item => item.geometriaEspacial)
      .filter((apoio): apoio is GeometriaEspacialCena => !!apoio
        && apoio.y <= geometria.y + .002
        && apoio.y + apoio.altura >= geometria.y + geometria.altura - .002)
      // A vedação de madeira entra 4 cm sob o esteio. Em alvenaria, conserva
      // a sobreposição menor usada para resolver artefatos de rasterização.
      .map(apoio => ({ inicio: Math.max(geometria.x, apoio.x + sobreposicaoEsteio),
        fim: Math.min(geometria.x + geometria.comprimento, apoio.x + apoio.comprimento - sobreposicaoEsteio) }))
      .filter(faixa => faixa.fim - faixa.inicio > .002)
      .sort((a, b) => a.inicio - b.inicio);
    const trechosParede: Array<{ inicio: number; fim: number }> = [];
    let cursor = geometria.x;
    for (const faixa of faixasPilares) {
      if (faixa.inicio > cursor + .002) trechosParede.push({ inicio: cursor, fim: faixa.inicio });
      cursor = Math.max(cursor, faixa.fim);
    }
    if (cursor < geometria.x + geometria.comprimento - .002)
      trechosParede.push({ inicio: cursor, fim: geometria.x + geometria.comprimento });
    const aberturas = this.cena().elementos.filter(item => item.tipo === 'ABERTURA'
      && item.paredeConjuntoId === elemento.paredeConjuntoId);
    const geometrias = trechosParede.map(trecho => {
      const larguraTrecho = trecho.fim - trecho.inicio;
      const forma = new THREE.Shape();
      forma.moveTo(0, 0);
      forma.lineTo(larguraTrecho, 0);
      forma.lineTo(larguraTrecho, geometria.altura);
      forma.lineTo(0, geometria.altura);
      forma.closePath();
      for (const abertura of aberturas) {
        const vazio = abertura.geometriaEspacial;
        if (!vazio) continue;
        const inicio = Math.max(vazio.x, trecho.inicio);
        const fim = Math.min(vazio.x + vazio.comprimento, trecho.fim);
        const base = Math.max(vazio.y, geometria.y);
        const topo = Math.min(vazio.y + vazio.altura, geometria.y + geometria.altura);
        if (fim - inicio <= .002 || topo <= base) continue;
        const furo = new THREE.Path();
        furo.moveTo(inicio - trecho.inicio, base - geometria.y);
        furo.lineTo(inicio - trecho.inicio, topo - geometria.y);
        furo.lineTo(fim - trecho.inicio, topo - geometria.y);
        furo.lineTo(fim - trecho.inicio, base - geometria.y);
        furo.closePath();
        forma.holes.push(furo);
      }
      return new THREE.ExtrudeGeometry(forma, { depth: geometria.profundidade, bevelEnabled: false })
        .translate(trecho.inicio - geometria.x, 0, 0);
    });
    const geometriaParede = geometrias.length > 1
      ? mergeGeometries(geometrias) ?? geometrias[0]
      : geometrias[0] ?? new THREE.BufferGeometry();
    if (geometrias.length > 1) geometrias.forEach(geometriaTrecho => geometriaTrecho.dispose());
    const corBase = madeira ? 0xb17b4c : cenarioConcreto(material) ? 0xadb6b9 : 0xcdbb9d;
    const malha = new THREE.Mesh(
      geometriaParede,
      new THREE.MeshStandardMaterial({ color: corBase, roughness: madeira ? 0.92 : 0.85, side: THREE.DoubleSide }),
    );
    malha.position.set(geometria.x, geometria.y, geometria.z);
    this.registrarMalha(elemento, malha, corBase);
  }

  private adicionarContornoAbertura(
    elemento: ElementoCena,
    geometria: GeometriaEspacialCena,
  ): void {
    if (!this.scene) return;
    const janela = /(^|:)janela-/.test(elemento.id);
    const larguraAro = Math.min(0.075, geometria.comprimento * 0.12, geometria.altura * 0.08);
    const profundidadeAro = Math.min(0.07, geometria.profundidade * 0.65);
    const profundidadePainel = Math.max(0.012, Math.min(0.04, geometria.profundidade * 0.45));
    const centroZ = geometria.z + geometria.profundidade / 2;
    const adicionarPeca = (largura: number, altura: number, profundidade: number,
      x: number, y: number, z: number, cor: number, rugosidade = 0.72): THREE.Mesh => {
      const peca = new THREE.Mesh(new THREE.BoxGeometry(largura, altura, profundidade),
        new THREE.MeshStandardMaterial({ color: cor, roughness: rugosidade,
          transparent: janela && cor === 0x8bcddd, opacity: janela && cor === 0x8bcddd ? 0.72 : 1 }));
      peca.position.set(x, y, z);
      peca.castShadow = true;
      this.adicionarObjeto(peca);
      return peca;
    };
    const corAro = cenarioMadeira(elemento.materialConjunto ?? this.configuracao().material) ? 0x70482d : 0xf0e4d0;
    const larguraInterior = Math.max(0.01, geometria.comprimento - larguraAro * 2);
    const alturaInterior = Math.max(0.01, geometria.altura - larguraAro * 2);
    const base = geometria.y + geometria.altura / 2;
    const aroEsquerdo = adicionarPeca(larguraAro, geometria.altura, profundidadeAro,
      geometria.x + larguraAro / 2, base, centroZ, corAro);
    const aroDireito = adicionarPeca(larguraAro, geometria.altura, profundidadeAro,
      geometria.x + geometria.comprimento - larguraAro / 2, base, centroZ, corAro);
    const aroSuperior = adicionarPeca(larguraInterior, larguraAro, profundidadeAro,
      geometria.x + geometria.comprimento / 2, geometria.y + geometria.altura - larguraAro / 2, centroZ, corAro);
    [aroEsquerdo, aroDireito, aroSuperior].forEach((peca) => { peca.userData['decorativa'] = true; });
    let painel: THREE.Mesh;
    if (janela) {
      const aroInferior = adicionarPeca(larguraInterior, larguraAro, profundidadeAro,
        geometria.x + geometria.comprimento / 2, geometria.y + larguraAro / 2, centroZ, corAro);
      aroInferior.userData['decorativa'] = true;
      painel = adicionarPeca(larguraInterior, alturaInterior, profundidadePainel,
        geometria.x + geometria.comprimento / 2, base, centroZ, 0x8bcddd, 0.2);
      const montante = adicionarPeca(Math.max(0.018, larguraAro * 0.55), alturaInterior, profundidadePainel * 1.2,
        geometria.x + geometria.comprimento / 2, base, centroZ + profundidadePainel / 2, corAro);
      const travessa = adicionarPeca(larguraInterior, Math.max(0.018, larguraAro * 0.55), profundidadePainel * 1.2,
        geometria.x + geometria.comprimento / 2, base, centroZ + profundidadePainel / 2, corAro);
      montante.userData['decorativa'] = true;
      travessa.userData['decorativa'] = true;
    } else {
      painel = adicionarPeca(larguraInterior, alturaInterior, profundidadePainel,
        geometria.x + geometria.comprimento / 2, base, centroZ, 0x79533f);
      const puxador = new THREE.Mesh(new THREE.SphereGeometry(Math.max(0.018, larguraAro * 0.48), 12, 8),
        new THREE.MeshStandardMaterial({ color: 0xd7c18b, metalness: 0.72, roughness: 0.28 }));
      puxador.position.set(geometria.x + geometria.comprimento * 0.8, base, centroZ + profundidadePainel / 2);
      this.adicionarObjeto(puxador);
    }
    this.registrarMalha(elemento, painel, janela ? 0x8bcddd : 0x79533f);
  }

  private adicionarVolume(elemento: ElementoCena, geometria: GeometriaEspacialCena): void {
    const madeira = cenarioMadeira(elemento.materialConjunto ?? this.configuracao().material);
    if (madeira && elemento.transformacaoConjunto && elemento.tipo === 'VIGA'
      && /(^|:)(baldrame|frechal)-/.test(elemento.id))
      geometria = encaixarElementoMadeira(geometria, elemento.transformacaoConjunto,
        this.cena().elementos.filter(item => item.tipo === 'PILAR'));
    const corBase = corElemento(elemento, false, madeira);
    const corrigirContatoParedeViga = elemento.tipo === 'VIGA' && !madeira;
    const material = new THREE.MeshStandardMaterial({
      color: corBase,
      roughness: 0.75,
      transparent: geometria.esquematica,
      opacity: geometria.esquematica ? 0.68 : 1,
      depthWrite: !geometria.esquematica,
      // Desempata as faces coplanares no encontro entre a base da parede e o topo da viga.
      polygonOffset: corrigirContatoParedeViga,
      polygonOffsetFactor: corrigirContatoParedeViga ? -1 : 0,
      polygonOffsetUnits: corrigirContatoParedeViga ? -1 : 0,
    });
    const lajeRecortada = elemento.tipo === 'LAJE' && elemento.recortesPlanta;
    const malha = new THREE.Mesh(
      lajeRecortada ? criarGeometriaLajeRecortada({ inicioX: geometria.x,
        fimX: geometria.x + geometria.comprimento,
        inicioZ: geometria.z, fimZ: geometria.z + geometria.profundidade },
      geometria.y, geometria.altura, elemento.recortesPlanta!)
        : new THREE.BoxGeometry(geometria.comprimento, geometria.altura, geometria.profundidade),
      material,
    );
    if (!lajeRecortada) malha.position.set(
      geometria.x + geometria.comprimento / 2,
      geometria.y + geometria.altura / 2,
      geometria.z + geometria.profundidade / 2,
    );
    this.registrarMalha(elemento, malha, corBase);
  }

  private registrarMalha(elemento: ElementoCena, malha: THREE.Object3D, corBase: number): void {
    if (!this.scene) return;
    malha.userData['elementoCenaId'] = elemento.id;
    malha.userData['corBase'] = corBase;
    this.adicionarObjeto(malha);
    this.malhasSelecionaveis.push(malha);
    if (elemento.tipo === 'LAJE') {
      malha.visible = this.lajeVisivel();
      this.malhasLaje.push(malha);
    }
  }

  private adicionarObjeto(objeto: THREE.Object3D): void {
    (this.grupoParedeAtual ?? this.scene)?.add(objeto);
  }

  private posicionarCamera(): void {
    if (!this.camera || !this.controls) return;
    if (this.cena().modeloConjunto && this.malhasSelecionaveis.length) {
      this.scene?.updateMatrixWorld(true);
      const limites = new THREE.Box3();
      this.malhasSelecionaveis.forEach(malha => limites.expandByObject(malha));
      const centro = limites.getCenter(new THREE.Vector3());
      const dimensoes = limites.getSize(new THREE.Vector3());
      const alcance = Math.max(dimensoes.x, dimensoes.z, dimensoes.y, 1);
      this.controls.target.copy(centro);
      this.camera.position.set(centro.x + alcance * .8, centro.y + alcance * .6,
        centro.z + alcance * 1.2);
      this.camera.near = .01;
      this.camera.far = Math.max(1000, alcance * 10);
      this.camera.updateProjectionMatrix();
      this.controls.update();
      return;
    }
    const configuracao = this.configuracao();
    const comprimento = configuracao.comprimento || 1;
    const altura = configuracao.altura || 1;
    const profundidade = Math.max(configuracao.espessura, configuracao.larguraLaje ?? 0, 0.5);
    const alvo = new THREE.Vector3(comprimento / 2, altura / 2, -profundidade / 4);
    this.controls.target.copy(alvo);
    this.camera.position.set(
      comprimento * 0.15,
      altura * 0.72,
      Math.max(comprimento, altura) * 1.15,
    );
    this.camera.near = 0.01;
    this.camera.far = Math.max(1000, comprimento * 10);
    this.camera.updateProjectionMatrix();
    this.controls.update();
  }

  private atualizarTamanho(): void {
    const canvas = this.canvas().nativeElement;
    if (!this.renderer || !this.camera) return;
    const largura = canvas.clientWidth;
    const altura = canvas.clientHeight;
    if (largura < 1 || altura < 1) return;
    this.renderer.setSize(largura, altura, false);
    this.camera.aspect = largura / altura;
    this.camera.updateProjectionMatrix();
    this.renderizar();
  }

  private renderizar(): void {
    if (this.scene && this.camera && this.renderer) this.renderer.render(this.scene, this.camera);
  }
}

function valida(geometria: GeometriaEspacialCena): boolean {
  return (
    [
      geometria.x,
      geometria.y,
      geometria.z,
      geometria.comprimento,
      geometria.altura,
      geometria.profundidade,
    ].every(Number.isFinite) &&
    geometria.comprimento > 0 &&
    geometria.altura > 0 &&
    geometria.profundidade > 0
  );
}

function corElemento(elemento: ElementoCena, selecionado: boolean, madeira: boolean): number {
  if (selecionado) return 0x147d64;
  if (madeira) {
    if (elemento.tipo === 'PILAR') return 0x765032;
    if (elemento.tipo === 'VIGA') return 0x90613b;
    if (elemento.tipo === 'LAJE') return 0xc89a64;
  }
  switch (elemento.tipo) {
    case 'VERGA':
    case 'CONTRAVERGA':
      return 0xd9903d;
    case 'VIGA':
      return 0x687d76;
    case 'PILAR':
      return 0x596970;
    case 'APOIO':
      return 0x899b94;
    case 'LAJE':
      return 0xa9c0b9;
    default:
      return 0x9b744d;
  }
}

function cenarioMadeira(material: string): boolean {
  return /madeira|arauc[aá]ria|t[aá]bua/i.test(material);
}

function cenarioConcreto(material: string): boolean {
  return /concreto|cimento/i.test(material);
}
