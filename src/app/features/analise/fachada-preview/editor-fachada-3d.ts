import {
  AfterViewInit,
  Component,
  ElementRef,
  OnDestroy,
  computed,
  effect,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { ControlesEditorFachada3dComponent } from './controles-editor-fachada-3d';
import { MenuContextoFachada3dComponent } from './menu-contexto-fachada-3d';
import { AvisosPosicionamentoFachada3dComponent } from './avisos-posicionamento-fachada-3d';
import { StatusEditorFachada3dComponent } from './status-editor-fachada-3d';
import * as THREE from 'three';
import type { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { TipoAbertura } from '../../../core/api/analise-geometrica.models';
import type { ModeloFachadaPreview } from './projetar-fachada';
import type { ParedeAdicionalProjeto } from '../../../core/api/perfis-locais.service';

import {
  FluxoGestosParedesAdicionaisEditor3d,
  type ContextoFluxoGestosParedesAdicionaisEditor3d,
} from './fluxo-gestos-paredes-adicionais-editor-3d';
import { EstadoCenaEditorFachada3d } from './estado-cena-editor-fachada-3d';
import { FluxoReconstrucaoCenaEditor3d } from './fluxo-reconstrucao-cena-editor-3d';
import { AparenciaSelecaoEditorFachada3d } from './aparencia-selecao-editor-fachada-3d';
import { RuntimeEditorFachada3d } from './runtime-editor-fachada-3d';
import { ComandosEditorFachada3d } from './comandos-editor-fachada-3d';
import { RaycasterEditorFachada3d } from './raycaster-editor-fachada-3d';
import { ConsultasInteracaoEditorFachada3d } from './consultas-interacao-editor-fachada-3d';
import { FluxoGestoPrincipalEditor3d } from './fluxo-gesto-principal-editor-3d';
import {
  FluxoInsercaoParedeEditor3d,
  type ContextoFluxoInsercaoParedeEditor3d,
} from './fluxo-insercao-parede-editor-3d';
import { type MenuContexto3d } from './menu-contexto-editor-3d';
import { FluxoMenuContextoEditor3d } from './fluxo-menu-contexto-editor-3d';
import {
  FluxoInteracaoPonteiroEditor3d,
  type ContextoInteracaoPonteiroEditor3d,
} from './fluxo-interacao-ponteiro-editor-3d';
import type { AcaoEditor3d } from './acoes-editor-fachada-3d';
import { posicaoPilarAdicionalEditor } from './geometria-pilares-adicionais-editor';
import { faixasPilaresCompartilhadosEditor } from './preparar-pilares-compartilhados-editor';

type Acao = AcaoEditor3d;
@Component({
  selector: 'app-editor-fachada-3d',
  imports: [
    ControlesEditorFachada3dComponent,
    MenuContextoFachada3dComponent,
    AvisosPosicionamentoFachada3dComponent,
    StatusEditorFachada3dComponent,
  ],
  templateUrl: './editor-fachada-3d.html',
  styleUrl: './editor-fachada-3d.scss',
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
  readonly excluirAberturaAdicional = output<{ paredeId: number; indice: number }>();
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
  private readonly comandos: ComandosEditorFachada3d = new ComandosEditorFachada3d({
    obterModelo: () => this.modelo(),
    obterParedes: () => this.paredesAdicionais(),
    obterFerramenta: () => this.ferramenta(),
    definirFerramenta: (ferramenta) => this.ferramenta.set(ferramenta),
    obterAdicionandoParede: () => this.adicionandoParede(),
    definirAdicionandoParede: (valor) => this.adicionandoParede.set(valor),
    definirAvisoPosicionamento: (mensagem) => this.avisoPosicionamento.set(mensagem),
    cancelarAdicaoParede: () => this.cancelarAdicaoParede(),
    obterParedeSelecionada: () => this.paredeSelecionada(),
    definirParedeSelecionada: (parede) => this.paredeSelecionada.set(parede),
    atualizarParedes: (paredes) => this.atualizarParedes(paredes),
    nivelInferiorLaje: () => this.nivelInferiorLaje(),
    emitirDimensoes: (evento) => this.alterarDimensoes.emit(evento),
    emitirPosicaoAbertura: (posicao) => this.posicionarAbertura.emit(posicao),
    obterAberturaSelecionada: () => this.aberturaSelecionada(),
    obterParedeAtivaId: () => this.paredeAtivaId(),
    definirAberturaSelecionada: (indice) => this.aberturaSelecionada.set(indice),
    definirMenuContexto: (menu) => this.menuContexto.set(menu),
    obterMenuContexto: () => this.menuContexto(),
    emitirSelecaoParede: (id) => this.selecionarParede.emit(id),
    emitirExclusaoAbertura: (indice) => this.excluirAbertura.emit(indice),
    emitirExclusaoAberturaAdicional: (evento) => this.excluirAberturaAdicional.emit(evento),
    emitirInsercaoAbertura: (evento) => this.inserirAbertura.emit(evento),
    emitirExclusaoParedePrincipal: () => this.excluirParedePrincipal.emit(),
    aplicarSelecaoAberturas: () => this.aplicarSelecao(),
    renderizar: () => this.renderizar(),
    reenquadrarCamera: () => this.posicionarCamera(true),
    estadoCancelamento: () => ({
      menuAberto: this.menuContexto() !== null,
      adicionandoParede: this.adicionandoParede(),
      ferramentaAtiva: this.ferramenta() !== null,
      gestoAbertura: this.fluxoGestoPrincipal.ativo,
      gestoAberturaAdicional: this.fluxoGestosParedesAdicionais.aberturaAtiva,
      gestoParedeAdicional: this.fluxoGestosParedesAdicionais.paredeAtiva,
      aberturaSelecionada: this.aberturaSelecionada() !== null,
    }),
    cancelarGestoPrincipal: () => this.cancelarGesto(),
    cancelarGestoAberturaAdicional: () => this.fluxoGestosParedesAdicionais.cancelarAbertura(),
    cancelarGestoParedeAdicional: () => this.fluxoGestosParedesAdicionais.cancelarParede(),
  });
  protected readonly falha = signal(false);
  private readonly canvas = viewChild.required<ElementRef<HTMLCanvasElement>>('canvas');
  /** O runtime concentra apenas os recursos e listeners próprios do Three.js. */
  private readonly runtime = new RuntimeEditorFachada3d();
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
  private readonly estadoCena = new EstadoCenaEditorFachada3d();
  private readonly faixasCompartilhadas = computed(() =>
    faixasPilaresCompartilhadosEditor(
      this.modelo(),
      this.paredesAdicionais(),
      posicaoPilarAdicionalEditor,
    ),
  );
  private readonly consultasInteracao = new ConsultasInteracaoEditorFachada3d(
    new RaycasterEditorFachada3d(),
    () => this.renderer,
    () => this.camera,
    () => this.estadoCena.objetosInterativos,
    () => this.modelo(),
  );
  private readonly aparenciaSelecao = new AparenciaSelecaoEditorFachada3d();
  private readonly contextoInsercaoParede: ContextoFluxoInsercaoParedeEditor3d =
    this.criarContextoInsercaoParede();
  private readonly fluxoInsercaoParede = new FluxoInsercaoParedeEditor3d(
    this.contextoInsercaoParede,
  );
  private readonly fluxoMenuContexto = new FluxoMenuContextoEditor3d({
    renderer: () => this.renderer,
    modelo: () => this.modelo(),
    intersecar: (evento) => this.consultasInteracao.intersecar(evento),
    intersecarHit: (evento) => this.consultasInteracao.intersecarHit(evento),
    intersectarPlano: (evento) => this.consultasInteracao.intersectarPlano(evento),
    definirMenu: (menu) => this.menuContexto.set(menu),
  });
  private readonly fluxoGestoPrincipal = new FluxoGestoPrincipalEditor3d();
  private readonly contextoGestosParedes: ContextoFluxoGestosParedesAdicionaisEditor3d =
    this.criarContextoGestosParedesAdicionais();
  private readonly fluxoGestosParedesAdicionais = new FluxoGestosParedesAdicionaisEditor3d(
    this.contextoGestosParedes,
  );
  private readonly fluxoReconstrucaoCena = new FluxoReconstrucaoCenaEditor3d(
    this.estadoCena,
    this.fluxoInsercaoParede,
    {
      obterCena: () => this.scene,
      obterModelo: () => this.modelo(),
      obterParedes: () => this.paredesAdicionais(),
      obterAnisotropia: () => this.renderer?.capabilities.getMaxAnisotropy() ?? 1,
      lajeVisivel: () => this.lajeVisivel(),
      gestoAberturaAdicionalAtivo: () => this.fluxoGestosParedesAdicionais.aberturaAtiva,
      aoMudarContexto: () => {
        this.aberturaSelecionada.set(null);
        this.ferramenta.set(null);
        this.adicionandoParede.set(false);
        this.inicioParede.set(false);
        this.fluxoInsercaoParede.redefinirGesto();
        this.runtime.habilitarControles();
        this.paredeSelecionada.set(null);
        this.menuContexto.set(null);
        this.fluxoGestoPrincipal.limpar();
        this.arrastando.set(false);
        this.runtime.habilitarControles();
        this.runtime.redefinirCamera();
      },
      aplicarSelecaoAberturas: () => this.aplicarSelecao(),
      aplicarSelecaoParedes: () => this.aplicarSelecaoParedes(),
      posicionarCamera: (forcar) => this.posicionarCamera(forcar),
      atualizarTamanho: () => this.atualizarTamanho(),
      obterMalhaParedePrincipal: () => this.estadoCena.paredeMalha,
      obterAlteracaoGestoPrincipal: () => this.fluxoGestoPrincipal.alteracao,
    },
  );
  private readonly contextoInteracaoPonteiro: ContextoInteracaoPonteiroEditor3d =
    this.criarContextoInteracaoPonteiro();
  private readonly fluxoInteracaoPonteiro = new FluxoInteracaoPonteiroEditor3d(
    this.contextoInteracaoPonteiro,
  );
  private clicou = false;
  private readonly quadrosReconstrucao = new Set<number>();
  private readonly atualizarAposMoverCamera = (): void => this.renderizar();
  private readonly reconstruir = effect(() => {
    this.fluxoReconstrucaoCena.reconstruirSeNecessario();
  });
  private readonly acompanharParedeAtiva = effect(() => {
    const id = this.paredeAtivaId();
    const paredes = this.paredesAdicionais();
    this.paredeSelecionada.set(paredes.find((parede) => parede.id === id) ?? null);
    if (id !== null) this.aberturaSelecionada.set(null);
    if (
      !this.fluxoGestoPrincipal.ativo &&
      !this.fluxoGestosParedesAdicionais.paredeAtiva &&
      !this.fluxoInsercaoParede.gestoAtivo
    ) {
      this.encaixeAtivo.set('');
      this.alturaReferenciaAtiva.set('');
      this.profundidadeLajeAtiva.set(false);
    }
    if (this.scene) this.aplicarSelecaoParedes();
  });

  protected escolherFerramenta(tipo: TipoAbertura): void {
    this.comandos.escolherFerramenta(tipo);
  }
  protected alternarLaje(): void {
    this.lajeVisivel.update((visivel) => !visivel);
    if (this.estadoCena.lajeMalha) this.estadoCena.lajeMalha.visible = this.lajeVisivel();
    this.renderizar();
  }
  protected iniciarAdicionarParede(): void {
    this.comandos.iniciarAdicionarParede();
  }
  protected descartarPreviaParede(): void {
    this.comandos.descartarPreviaParede();
  }
  protected desfazerUltimaParede(): void {
    this.comandos.desfazerUltimaParede();
  }
  protected alturaAlvoParedeSelecionada(): number | null {
    return this.comandos.alturaAlvoParedeSelecionada();
  }
  protected alinharParedeSelecionadaNaLaje(): void {
    this.comandos.alinharParedeSelecionadaNaLaje();
  }
  private nivelInferiorLaje(): number {
    // A geometria da laje começa 5 mm abaixo do topo nominal da parede.
    return this.modelo().alturaParede - 0.005;
  }
  protected excluirParedeSelecionada(): void {
    this.comandos.excluirParedeSelecionada();
  }
  private aplicarSelecaoParedes(): void {
    this.aparenciaSelecao.aplicarParedes(
      this.estadoCena.objetosInterativos,
      this.paredeSelecionada()?.id ?? null,
    );
    this.renderizar();
  }
  private atualizarParedes(paredes: ParedeAdicionalProjeto[]): void {
    this.paredesAdicionaisAlteradas.emit(paredes);
    if (this.scene) this.fluxoReconstrucaoCena.reconstruir(paredes);
  }
  protected aberturaAtiva(): ModeloFachadaPreview['aberturas'][number] | null {
    return this.comandos.aberturaAtiva();
  }
  protected excluirSelecionada(): void {
    this.comandos.excluirSelecionada();
  }
  protected reenquadrar(): void {
    this.comandos.reenquadrar();
  }
  protected inserirPeloMenu(tipo: TipoAbertura): void {
    this.comandos.inserirPeloMenu(tipo);
  }
  protected excluirPeloMenu(): void {
    this.comandos.excluirPeloMenu();
  }

  ngAfterViewInit(): void {
    try {
      const canvas = this.canvas().nativeElement;
      this.runtime.iniciar(
        canvas,
        {
          ponteiroPressionado: this.pointerDown,
          ponteiroMovido: this.pointerMove,
          ponteiroSolto: this.pointerUp,
          ponteiroCancelado: this.pointerCancel,
          menuContexto: this.contextMenu,
        },
        () => this.atualizarTamanho(),
        this.atualizarAposMoverCamera,
      );
      this.fluxoReconstrucaoCena.reconstruir();
      this.atualizarTamanho();
    } catch {
      this.falha.set(true);
      this.descartarRuntime();
    }
  }

  ngOnDestroy(): void {
    this.descartarRuntime();
  }

  /** Idempotente para limpar tanto uma inicialização parcial quanto a destruição normal. */
  private descartarRuntime(): void {
    this.runtime.desconectar();
    this.quadrosReconstrucao.forEach((quadro) => cancelAnimationFrame(quadro));
    this.quadrosReconstrucao.clear();
    this.estadoCena.limpar(this.scene);
    this.runtime.liberarRenderizador();
    this.fluxoGestoPrincipal.limpar();
    this.fluxoGestosParedesAdicionais.limpar();
    this.fluxoInsercaoParede.redefinirGesto();
    this.fluxoMenuContexto.cancelar();
  }

  protected teclado(event: KeyboardEvent): void {
    this.comandos.teclado(event);
  }

  private readonly pointerDown = (event: PointerEvent): void => {
    this.menuContexto.set(null);
    if (event.button === 2) {
      this.fluxoMenuContexto.iniciar(event);
      return;
    }
    this.fluxoInteracaoPonteiro.executar(event);
  };

  private criarContextoInteracaoPonteiro(): ContextoInteracaoPonteiroEditor3d {
    return {
      rendererDisponivel: () => !!this.renderer,
      cameraDisponivel: () => !!this.camera,
      adicionandoParede: () => this.adicionandoParede(),
      ferramenta: () => this.ferramenta(),
      modelo: () => this.modelo(),
      paredes: () => this.paredesAdicionais(),
      intersecar: (evento: MouseEvent) => this.consultasInteracao.intersecar(evento),
      intersecarHit: (evento: MouseEvent) => this.consultasInteracao.intersecarHit(evento),
      intersecarPlano: (evento: MouseEvent) => this.consultasInteracao.intersectarPlano(evento),
      focoEditor: () => this.canvas().nativeElement.parentElement?.focus(),
      inserirNoPonto: (evento: MouseEvent, tipo: TipoAbertura) => this.inserirNoPonto(evento, tipo),
      definirFerramenta: (tipo: TipoAbertura | null) => this.ferramenta.set(tipo),
      selecionarParede: (id: number | null) => this.selecionarParede.emit(id),
      definirParedeSelecionada: (parede: ParedeAdicionalProjeto | null) =>
        this.paredeSelecionada.set(parede),
      aplicarSelecaoParedes: () => this.aplicarSelecaoParedes(),
      clicou: () => this.clicou,
      definirClique: (valor: boolean) => {
        this.clicou = valor;
      },
      definirAberturaSelecionada: (indice: number | null) => this.aberturaSelecionada.set(indice),
      aplicarSelecaoAbertura: () => this.aplicarSelecao(),
      capturar: (evento: PointerEvent, marcarArraste?: boolean) =>
        this.capturarPonteiroGesto(evento, marcarArraste),
      soltar: (evento: PointerEvent, limparArraste?: boolean) =>
        this.soltarPonteiroGesto(evento, limparArraste),
      habilitarControles: () => this.runtime.habilitarControles(),
      definirArrastando: (valor: boolean) => this.arrastando.set(valor),
      renderizar: () => this.renderizar(),
      grupoModelo: () => this.estadoCena.grupoModelo,
      gruposAberturas: () => this.estadoCena.gruposAberturas,
      iniciarGestoPrincipal: (
        acao: Acao,
        hit: THREE.Vector3,
        abertura: ModeloFachadaPreview['aberturas'][number] | null | undefined,
        dimensoes: { comprimento: number; altura: number },
        grupo: THREE.Group,
      ) => this.fluxoGestoPrincipal.iniciar(acao, hit, abertura, dimensoes, grupo),
      fluxoInsercaoParede: this.fluxoInsercaoParede,
      fluxoGestoPrincipal: this.fluxoGestoPrincipal,
      fluxoMenuContexto: this.fluxoMenuContexto,
      preverPosicaoAbertura: () => this.preverPosicaoAbertura(),
      definirEncaixe: (valor: string) => this.encaixeAtivo.set(valor),
      definirAlturaReferencia: (valor: string) => this.alturaReferenciaAtiva.set(valor),
      definirGeometriaTemporariaPendente: (valor: boolean) => {
        if (valor) this.fluxoReconstrucaoCena.marcarGeometriaTemporariaPendente();
      },
      emitirPosicaoAbertura: (alteracao: {
        tipo: 'POSICAO';
        indice: number;
        centro: number;
        base: number;
      }) =>
        this.posicionarAbertura.emit({
          indice: alteracao.indice,
          centro: alteracao.centro,
          base: alteracao.base,
        }),
      emitirDimensoes: (alteracao: {
        tipo: 'DIMENSOES';
        alvo: 'PAREDE' | 'ABERTURA';
        indice: number | null;
        largura: number;
        altura: number;
      }) =>
        this.alterarDimensoes.emit({
          alvo: alteracao.alvo,
          indice: alteracao.indice,
          largura: alteracao.largura,
          altura: alteracao.altura,
        }),
      agendarReconstrucao: (podeReconstruir?: () => boolean) =>
        this.agendarReconstrucaoCena(podeReconstruir),
      cancelarGestoPrincipal: () => this.cancelarGesto(),
      liberarPonteiro: (evento: PointerEvent) => this.liberarCapturaPonteiro(evento),
      fluxoGestosParedes: this.fluxoGestosParedesAdicionais,
      inserirAberturaNaParedeAdicional: (
        acao: Extract<Acao, { tipo: 'PAREDE_ADICIONAL' }>,
        tipo: TipoAbertura,
        evento: PointerEvent,
      ) => {
        const hit = this.consultasInteracao.intersecarHit(evento);
        if (!hit) return;
        const local = hit.object.worldToLocal(hit.point.clone());
        this.selecionarParede.emit(acao.id);
        const insercao = { tipo, centroHorizontal: local.x, centroVertical: local.y };
        const valido = this.podeInserirAberturaNoPonto()(insercao);
        this.inserirAbertura.emit(insercao);
        if (valido) this.ferramenta.set(null);
      },
    };
  }
  private capturarPonteiroGesto(event: PointerEvent, marcarArraste = true): void {
    event.preventDefault();
    this.runtime.capturarPonteiro(event);
    if (marcarArraste) this.arrastando.set(true);
  }
  private soltarPonteiroGesto(event: PointerEvent, limparArraste = true): void {
    if (limparArraste) this.arrastando.set(false);
    this.runtime.habilitarControles();
    this.liberarCapturaPonteiro(event);
  }
  private liberarCapturaPonteiro(event: PointerEvent): void {
    this.runtime.liberarPonteiro(event);
  }
  private agendarReconstrucaoCena(podeReconstruir: () => boolean = () => true): void {
    const quadro = requestAnimationFrame(() => {
      this.quadrosReconstrucao.delete(quadro);
      if (podeReconstruir() && this.scene) this.fluxoReconstrucaoCena.reconstruir();
    });
    this.quadrosReconstrucao.add(quadro);
  }
  private readonly pointerMove = (event: PointerEvent): void => {
    this.fluxoInteracaoPonteiro.mover(event);
  };
  private readonly pointerUp = (event: PointerEvent): void => {
    this.fluxoInteracaoPonteiro.soltar(event);
  };
  private readonly pointerCancel = (event: PointerEvent): void => {
    this.fluxoInteracaoPonteiro.cancelar(event);
  };
  private readonly contextMenu = (event: MouseEvent): void => {
    this.fluxoMenuContexto.abrir(event);
  };

  protected adicionarParedePeloMenu(): void {
    const menu = this.menuContexto();
    this.menuContexto.set(null);
    if (!menu || menu.alvo === 'ABERTURA' || menu.alvo === 'ABERTURA_ADICIONAL' || !this.renderer)
      return;
    this.cancelarAdicaoParede();
    this.ferramenta.set(null);
    this.adicionandoParede.set(true);
    const retangulo = this.renderer.domElement.getBoundingClientRect();
    this.fluxoInsercaoParede.iniciar({
      clientX: retangulo.left + menu.origemX,
      clientY: retangulo.top + menu.origemY,
    });
  }
  protected confirmarParedePosicionada(): void {
    this.fluxoInsercaoParede.confirmar();
  }
  private cancelarAdicaoParede(): void {
    this.fluxoInsercaoParede.cancelar();
  }
  private criarContextoInsercaoParede(): ContextoFluxoInsercaoParedeEditor3d {
    return {
      modelo: () => this.modelo(),
      paredes: () => this.paredesAdicionais(),
      cena: () => this.scene,
      objetosInterativos: () => this.estadoCena.objetosInterativos,
      intersecarHit: (evento: MouseEvent) => this.consultasInteracao.intersecarHit(evento),
      profundidadeCamera: () => this.camera?.position.z ?? 0,
      controlesDisponiveis: () => !!this.renderer && !!this.camera && !!this.controls,
      intersecarPlanoVertical: (evento: MouseEvent, eixo: 'X' | 'Z', coordenada: number) =>
        this.consultasInteracao.intersectarPlanoVertical(evento, eixo, coordenada),
      nivelInferiorLaje: () => this.nivelInferiorLaje(),
      definirAviso: (mensagem: string) => this.avisoPosicionamento.set(mensagem),
      definirInicio: (valor: boolean) => this.inicioParede.set(valor),
      definirAdicionando: (valor: boolean) => this.adicionandoParede.set(valor),
      definirEncaixe: (mensagem: string) => this.encaixeAtivo.set(mensagem),
      definirNivelLaje: (valor: boolean) => this.nivelLajeAtivo.set(valor),
      definirParedeSelecionada: (parede: ParedeAdicionalProjeto | null) =>
        this.paredeSelecionada.set(parede),
      emitirSelecao: (id: number) => this.selecionarParede.emit(id),
      emitirParedes: (paredes: ParedeAdicionalProjeto[]) => this.atualizarParedes(paredes),
      capturarPonteiro: (evento: PointerEvent, marcarArraste?: boolean) =>
        this.capturarPonteiroGesto(evento, marcarArraste),
      habilitarControles: () => this.runtime.habilitarControles(),
      focarEditor: () => this.canvas().nativeElement.parentElement?.focus(),
      renderizar: () => this.renderizar(),
    };
  }
  private criarContextoGestosParedesAdicionais(): ContextoFluxoGestosParedesAdicionaisEditor3d {
    return {
      modelo: () => this.modelo(),
      paredes: () => this.paredesAdicionais(),
      faixasPilaresCompartilhados: (paredeId: number) =>
        this.faixasCompartilhadas().adicionais.get(paredeId) ?? [],
      nivelInferiorLaje: () => this.nivelInferiorLaje(),
      hit: (evento: MouseEvent) => this.consultasInteracao.intersecarHit(evento),
      intersectarParede: (evento: MouseEvent, parede: THREE.Mesh) =>
        this.consultasInteracao.intersectarPlanoParede(evento, parede),
      intersectarPlanoTransformado: (
        evento: MouseEvent,
        plano: THREE.Plane,
        inversa: THREE.Matrix4,
      ) => this.consultasInteracao.intersectarPlanoTransformado(evento, plano, inversa),
      selecionarParede: (id: number) => this.selecionarParede.emit(id),
      definirParedeSelecionada: (parede: ParedeAdicionalProjeto) =>
        this.paredeSelecionada.set(parede),
      aplicarSelecaoParedes: () => this.aplicarSelecaoParedes(),
      capturar: (evento: PointerEvent) => this.capturarPonteiroGesto(evento),
      soltar: (evento: PointerEvent) => this.soltarPonteiroGesto(evento),
      definirArrastando: (valor: boolean) => this.arrastando.set(valor),
      definirEncaixe: (valor: string) => this.encaixeAtivo.set(valor),
      definirAlturaReferencia: (valor: string) => this.alturaReferenciaAtiva.set(valor),
      definirNivelLaje: (valor: boolean) => this.nivelLajeAtivo.set(valor),
      definirProfundidadeLaje: (valor: boolean) => this.profundidadeLajeAtiva.set(valor),
      habilitarControles: () => this.runtime.habilitarControles(),
      renderizar: () => this.renderizar(),
      emitirPosicaoAbertura: (posicao: { indice: number; centro: number; base: number }) =>
        this.posicionarAbertura.emit(posicao),
      emitirDimensoes: (dimensoes: {
        alvo: 'PAREDE' | 'ABERTURA';
        indice: number | null;
        largura: number;
        altura: number;
      }) => this.alterarDimensoes.emit(dimensoes),
      emitirParedes: (paredes: ParedeAdicionalProjeto[]) => this.atualizarParedes(paredes),
      agendarReconstrucao: (podeReconstruir?: () => boolean) =>
        this.agendarReconstrucaoCena(podeReconstruir),
    };
  }
  private inserirNoPonto(event: MouseEvent, tipo: TipoAbertura): boolean {
    const p = this.consultasInteracao.intersectarPlano(event);
    if (!p) return false;
    const evento = { tipo, centroHorizontal: p.x, centroVertical: p.y };
    const valido = this.podeInserirAberturaNoPonto()(evento);
    this.inserirAbertura.emit(evento);
    return valido;
  }

  private aplicarSelecao(): void {
    this.aparenciaSelecao.aplicarAberturas(
      this.estadoCena.paineisAberturas,
      this.aberturaSelecionada(),
    );
  }
  private cancelarGesto(): void {
    if (!this.fluxoGestoPrincipal.cancelar()) return;
    this.encaixeAtivo.set('');
    this.alturaReferenciaAtiva.set('');
    this.arrastando.set(false);
    this.runtime.habilitarControles();
    this.fluxoReconstrucaoCena.reconstruir();
  }
  private posicionarCamera(forcar = false): void {
    const modelo = this.modelo();
    this.runtime.posicionarCamera(modelo.comprimentoParede, modelo.alturaParede, forcar);
  }
  private atualizarTamanho(): void {
    if (this.runtime.redimensionar()) this.renderizar();
  }
  private renderizar(): void {
    this.runtime.solicitarRenderizacao(() =>
      this.fluxoReconstrucaoCena.atualizarGeometriaTemporaria(),
    );
  }
}
