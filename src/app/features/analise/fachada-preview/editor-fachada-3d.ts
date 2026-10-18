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
import { ControlesEditorFachada3dComponent } from './controles-editor-fachada-3d';
import { MenuContextoFachada3dComponent } from './menu-contexto-fachada-3d';
import { AvisosPosicionamentoFachada3dComponent } from './avisos-posicionamento-fachada-3d';
import { StatusEditorFachada3dComponent } from './status-editor-fachada-3d';
import * as THREE from 'three';
import type { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { TipoAbertura } from '../../../core/api/analise-geometrica.models';
import type { ModeloFachadaPreview } from './projetar-fachada';
import type { ParedeAdicionalProjeto } from '../../../core/api/perfis-locais.service';
import { comprimentoParedeAdicional,
  contextoAberturasParedeAdicional,
  reservaAberturaParedeAdicional } from './geometria-parede-adicional';
import { prepararPilaresCompartilhadosEditor, secoesPilaresSobLajeEditor, type EncontroPilarEditor,
  type FaixaPilarEditor, type PilaresAdicionaisEditor } from './preparar-pilares-compartilhados-editor';
import { atualizarFimGestoParedeEditor3d, faixasPilaresEditorFachada,
  faixasReservadasAberturasEditorFachada, prepararGestoInsercaoParedeEditor3d,
  type GestoParedeEditor3d } from './gesto-insercao-parede-editor-3d';
import { atualizarGestoRedimensionamentoParedeAdicionalEditor3d,
  finalizarGestoRedimensionamentoParedeAdicionalEditor3d,
  iniciarGestoRedimensionamentoParedeAdicionalEditor3d,
  type GestoRedimensionamentoParedeAdicionalEditor3d } from './gesto-redimensionamento-parede-adicional-editor';
import { aplicarMovimentoAberturaAdicionalEditor3d, cancelarGestoAberturaAdicionalEditor3d,
  iniciarGestoAberturaAdicionalEditor3d, type GestoAberturaAdicionalEditor3d }
  from './gesto-abertura-adicional-editor-3d';
import { lajeParaEncaixeEditor, pilarCobreVisualmenteEditor,
  posicaoPilarAdicionalEditor } from './geometria-pilares-adicionais-editor';
import { limitarOrigemParedeNaFaceEditor3d, origemParedePeloCursorEditor3d }
  from './posicionar-gesto-insercao-parede-editor-3d';
import { criarGeometriaParedeEditor } from './geometria-parede-editor';
import { construirConteudoCenaEditorFachada } from './construir-conteudo-cena-editor-fachada';
import { atualizarGeometriaTemporariaEditor } from './atualizar-geometria-temporaria-editor';
import { criarMalhaParedeAdicionalEditor } from './criar-malha-parede-adicional-editor';
import { criarAlcaEditorFachada3d } from './criar-alca-editor-fachada-3d';
import { RuntimeEditorFachada3d } from './runtime-editor-fachada-3d';
import { descartarRecursosMalhasEditor } from './recursos-cena-editor';
import { RaycasterEditorFachada3d } from './raycaster-editor-fachada-3d';
import { aplicarMovimentoGestoPrincipalEditor3d } from './movimento-gesto-principal-editor-3d';
import { anexarPreviaParedeEditor3d, removerPreviaParedeEditor3d } from './previa-parede-editor-3d';
import { resolverMenuContexto3d, type MenuContexto3d } from './menu-contexto-editor-3d';
import { decidirCancelamentoEditor3d, moverAberturaPeloTeclado } from './comandos-teclado-editor';
import { converterParaMetros } from '../../../shared/unidades/comprimento';
import { encaixarAlturaParedeNaLaje } from './encaixe-paredes';
import {
  arrastouComBotaoDireito,
  criarParedeAdicionalDoGesto,
  decidirAcaoPointerDown3d,
  decidirPointerDownAdicaoParede3d,
  decidirPointerMove3d,
  decidirPointerUp3d,
  iniciarGestoPrincipal3d,
  permiteIniciarParede3d,
  resolverSolturaAberturaAdicional,
  resolverSolturaPrincipal,
  type AcaoEditor3d,
  type GestoPrincipal3d,
} from './gestos-editor-3d';

type Acao = AcaoEditor3d;
@Component({
  selector: 'app-editor-fachada-3d',
  imports: [ControlesEditorFachada3dComponent, MenuContextoFachada3dComponent,
    AvisosPosicionamentoFachada3dComponent, StatusEditorFachada3dComponent],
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
  /** O runtime concentra apenas os recursos e listeners próprios do Three.js. */
  private readonly runtime = new RuntimeEditorFachada3d();
  private get renderer(): THREE.WebGLRenderer | undefined { return this.runtime.renderer; }
  private get scene(): THREE.Scene | undefined { return this.runtime.scene; }
  private get camera(): THREE.PerspectiveCamera | undefined { return this.runtime.camera; }
  private get controls(): OrbitControls | undefined { return this.runtime.controls; }
  private readonly raycaster = new RaycasterEditorFachada3d();
  private readonly objetosInterativos: THREE.Object3D[] = [];
  private readonly gruposAberturas = new Map<number, THREE.Group>();
  private readonly paineisAberturas = new Map<number, THREE.Mesh>();
  private proximoIdParede = 1;
  private previaParede?: THREE.Group;
  private arrastandoPreviaParede = false;
  private deslocamentoParede = new THREE.Vector3();
  private gestoParede: GestoParedeEditor3d | null = null;
  private grupoModelo?: THREE.Group;
  private lajeMalha?: THREE.Mesh;
  private paredeMalha?: THREE.Mesh;
  private geometriaTemporariaPendente = false;
  private gesto: (GestoPrincipal3d & { grupo: THREE.Group }) | null = null;
  private gestoAberturaAdicional: GestoAberturaAdicionalEditor3d | null = null;
  private gestoParedeAdicional: GestoRedimensionamentoParedeAdicionalEditor3d | null = null;
  private botaoDireitoInicio: { x: number; y: number } | null = null;
  private botaoDireitoArrastou = false;
  private clicou = false;
  private assinaturaGeometria = '';
  private contextoAnterior: string | null = null;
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
      this.runtime.iniciar(canvas, {
        ponteiroPressionado: this.pointerDown,
        ponteiroMovido: this.pointerMove,
        ponteiroSolto: this.pointerUp,
        ponteiroCancelado: this.pointerCancel,
        menuContexto: this.contextMenu,
      }, () => this.atualizarTamanho(), this.atualizarAposMoverCamera);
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
    this.runtime.desconectar();
    this.quadrosReconstrucao.forEach(quadro => cancelAnimationFrame(quadro));
    this.quadrosReconstrucao.clear();
    if (this.scene) descartarRecursosMalhasEditor([this.scene]);
    this.runtime.liberarRenderizador();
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
        this.gestoParedeAdicional = iniciarGestoRedimensionamentoParedeAdicionalEditor3d(
          parede, dados, ponto, inversaInicial, plano);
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
            const gesto = iniciarGestoAberturaAdicionalEditor3d(dadosParede, acao.indice, ponto,
              acao.tipo === 'ABERTURA_ADICIONAL' ? 'MOVER' : 'REDIMENSIONAR', parede, grupo);
            if (gesto) {
              this.gestoAberturaAdicional = gesto;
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
        this.runtime.habilitarControles();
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
      const movimento = aplicarMovimentoAberturaAdicionalEditor3d(g, ponto);
      if (!movimento) return;
      this.renderizar();
      return;
    }
    if (decisao === 'PAREDE_ADICIONAL' && this.gestoParedeAdicional) {
      const g = this.gestoParedeAdicional;
      const ponto = this.intersectarPlanoGestoParedeAdicional(event, g.plano, g.inversaInicial);
      if (!ponto) return;
      const previa = atualizarGestoRedimensionamentoParedeAdicionalEditor3d(g, ponto,
        { comprimento: this.modelo().comprimentoParede, espessura: this.modelo().espessuraMetros },
        this.paredesAdicionais(), lajeParaEncaixeEditor(this.modelo(), this.nivelInferiorLaje()));
      this.profundidadeLajeAtiva.set(previa.bordaLajeAtiva);
      this.encaixeAtivo.set(previa.guiaComprimento);
      this.nivelLajeAtivo.set(previa.nivelLajeAtivo);
      this.renderizar();
      return;
    }
    if (decisao !== 'GESTO_PRINCIPAL' || !this.gesto) return;
    const hit = this.intersectarPlano(event);
    if (!hit) return;
    const resultado = aplicarMovimentoGestoPrincipalEditor3d(this.gesto, hit,
      this.modelo(), this.paredesAdicionais(), this.preverPosicaoAbertura());
    this.encaixeAtivo.set(resultado.guiaComprimento);
    this.alturaReferenciaAtiva.set(resultado.guiaAltura);
    if (!resultado.geometriaPendente) return;
    this.geometriaTemporariaPendente = resultado.geometriaPendente;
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
      const dimensoes = finalizarGestoRedimensionamentoParedeAdicionalEditor3d(g,
        { comprimento: this.modelo().comprimentoParede, espessura: this.modelo().espessuraMetros },
        this.paredesAdicionais(), lajeParaEncaixeEditor(this.modelo(), this.nivelInferiorLaje()));
      if (Math.abs(dimensoes.comprimento - g.comprimento) > .001
        || Math.abs(dimensoes.altura - g.altura) > .001) {
        this.alterarDimensoes.emit({ alvo: 'PAREDE', indice: null,
          largura: dimensoes.comprimento, altura: dimensoes.altura });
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
      this.runtime.habilitarControles();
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
    return this.raycaster.intersecarObjetos(event, this.renderer.domElement, this.camera,
      this.objetosInterativos);
  }
  private intersectarPlano(event: MouseEvent): THREE.Vector3 | null {
    const front = this.modelo().espessuraMetros / 2 + 0.02;
    if (!this.renderer || !this.camera) return null;
    return this.raycaster.intersecarPlano(event, this.renderer.domElement, this.camera, front);
  }
  private intersectarPlanoParedeAdicional(event: MouseEvent, parede: THREE.Mesh): THREE.Vector3 | null {
    if (!this.renderer || !this.camera) return null;
    return this.raycaster.intersecarPlanoParede(event, this.renderer.domElement, this.camera, parede);
  }
  private intersectarPlanoGestoParedeAdicional(event: MouseEvent,
    plano: THREE.Plane, inversaInicial: THREE.Matrix4): THREE.Vector3 | null {
    if (!this.renderer || !this.camera) return null;
    return this.raycaster.intersecarPlanoTransformado(event, this.renderer.domElement,
      this.camera, plano, inversaInicial);
  }
  private cancelarGestoParedeAdicional(): void {
    if (!this.gestoParedeAdicional) return;
    this.encaixeAtivo.set('');
    this.nivelLajeAtivo.set(false);
    this.profundidadeLajeAtiva.set(false);
    this.gestoParedeAdicional.parede.scale.set(1, 1, 1);
    this.gestoParedeAdicional = null;
    this.arrastando.set(false);
    this.runtime.habilitarControles();
    this.renderizar();
  }
  private cancelarGestoAberturaAdicional(): void {
    const gesto = this.gestoAberturaAdicional;
    if (!gesto) return;
    cancelarGestoAberturaAdicionalEditor3d(gesto);
    this.gestoAberturaAdicional = null;
    this.arrastando.set(false);
    this.runtime.habilitarControles();
    this.renderizar();
  }
  private intersectarPlanoVertical(event: MouseEvent, eixo: 'X' | 'Z', coordenada: number): THREE.Vector3 | null {
    if (!this.renderer || !this.camera) return null;
    return this.raycaster.intersecarPlanoVertical(event, this.renderer.domElement,
      this.camera, eixo, coordenada);
  }
  private iniciarArrasteParede(event: PointerEvent): void {
    if (!this.renderer || !this.controls) return;
    const hit = this.intersecarHit(event);
    if (!hit) return;
    const acao = hit.object.userData['acao'] as Acao | undefined;
    const resultado = prepararGestoInsercaoParedeEditor3d(hit, acao, this.camera!.position.z, this.modelo());
    if (!resultado) return;
    if (resultado.tipo === 'SEM_ESPACO') {
      this.avisoPosicionamento.set('Não há espaço nesta face fora das áreas reservadas às aberturas. Escolha outra face.');
      return;
    }
    this.avisoPosicionamento.set('');
    const gesto = resultado.gesto;
    this.gestoParede = gesto;
    this.atualizarFimParede(gesto);
    this.inicioParede.set(true);
    this.canvas().nativeElement.parentElement?.focus();
    this.desenharPreviaParede(gesto);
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
  private atualizarFimParede(gesto: GestoParedeEditor3d): void {
    atualizarFimGestoParedeEditor3d(gesto);
  }
  private atualizarOrigemPeloCursor(event: PointerEvent, gesto: NonNullable<typeof this.gestoParede>): THREE.Vector3 | null {
    const ponto = this.intersectarPlanoVertical(event, gesto.eixo,
      gesto.eixo === 'X' ? gesto.inicio.x : gesto.inicio.z);
    return ponto ? origemParedePeloCursorEditor3d(ponto, gesto, this.deslocamentoParede,
      (valor, alvo) => this.limitarNaFace(valor, alvo)) : null;
  }
  private limitarNaFace(valor: number, gesto: NonNullable<typeof this.gestoParede>,
    aplicarEncaixe = false): number {
    const origem = limitarOrigemParedeNaFaceEditor3d(valor, gesto,
      this.modelo(), this.paredesAdicionais(), aplicarEncaixe);
    this.encaixeAtivo.set(origem.guia);
    return origem.valor;
  }
  private faixasPilares(): { inicio: number; fim: number }[] {
    return faixasPilaresEditorFachada(this.modelo());
  }
  private faixasReservadasAberturas(): { inicio: number; fim: number }[] {
    return faixasReservadasAberturasEditorFachada(this.modelo());
  }
  private desenharPreviaParede(gesto: NonNullable<typeof this.gestoParede>): void {
    if (!this.scene) return;
    this.previaParede = anexarPreviaParedeEditor3d(this.scene,
      this.objetosInterativos, this.previaParede, gesto);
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
    this.runtime.habilitarControles();
  }
  private cancelarAdicaoParede(): void {
    this.avisoPosicionamento.set('');
    this.encaixeAtivo.set('');
    this.adicionandoParede.set(false);
    this.inicioParede.set(false);
    this.arrastandoPreviaParede = false;
    this.gestoParede = null;
    this.runtime.habilitarControles();
    this.limparPreviaParede();
    this.renderizar();
  }
  private limparPreviaParede(): void {
    removerPreviaParedeEditor3d(this.scene, this.objetosInterativos, this.previaParede);
    this.previaParede = undefined;
  }
  private criarMalhaParedeAdicional(parede: ParedeAdicionalProjeto): THREE.Mesh {
    return criarMalhaParedeAdicionalEditor(parede, {
      modelo: () => this.modelo(),
      paredesAdicionais: () => this.paredesAdicionais(),
      configuracoesPilaresAdicionais: this.configuracoesPilaresAdicionais,
      faixasPilares: () => this.faixasPilares(),
      posicaoPilarAdicional: posicaoPilarAdicionalEditor,
      pilarCobreVisualmente: pilarCobreVisualmenteEditor,
      anisotropiaMaxima: () => this.renderer?.capabilities.getMaxAnisotropy() ?? 1,
      registrarObjetoInterativo: objeto => this.objetosInterativos.push(objeto),
      criarAlca: criarAlcaEditorFachada3d,
    });
  }
  private configuracoesPilaresAdicionais = new Map<number, PilaresAdicionaisEditor>();
  private faixasPilaresPrincipais: FaixaPilarEditor[] = [];
  private indicesPilaresPrincipaisCompartilhados = new Set<number>();
  private encontrosPilares: EncontroPilarEditor[] = [];

  private prepararPilaresCompartilhados(paredes: ParedeAdicionalProjeto[]): void {
    const resultado = prepararPilaresCompartilhadosEditor(this.modelo(), paredes,
      posicaoPilarAdicionalEditor);
    this.faixasPilaresPrincipais = resultado.faixasPrincipais;
    this.indicesPilaresPrincipaisCompartilhados = resultado.indicesPrincipaisCompartilhados;
    this.configuracoesPilaresAdicionais = resultado.configuracoesAdicionais;
    this.encontrosPilares = resultado.encontros;
  }

  private secoesPilaresSobLaje(paredes: ParedeAdicionalProjeto[], alturaLaje: number) {
    return secoesPilaresSobLajeEditor(this.modelo(), paredes, this.faixasPilaresPrincipais,
      this.configuracoesPilaresAdicionais, alturaLaje);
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
      this.runtime.habilitarControles();
      this.paredeSelecionada.set(null);
      this.proximoIdParede = Math.max(0, ...paredes.map(parede => parede.id)) + 1;
      this.menuContexto.set(null);
      this.gesto = null;
      this.arrastando.set(false);
      this.runtime.habilitarControles();
      this.runtime.redefinirCamera();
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
    const conteudo = construirConteudoCenaEditorFachada({
      cena: this.scene,
      modelo: this.modelo(),
      paredesAdicionais: paredes,
      anisotropia: this.renderer?.capabilities.getMaxAnisotropy() ?? 1,
      faixasPilaresPrincipais: this.faixasPilaresPrincipais,
      indicesPilaresCompartilhados: this.indicesPilaresPrincipaisCompartilhados,
      encontrosPilares: this.encontrosPilares,
      lajeVisivel: this.lajeVisivel(),
      criarMalhaParedeAdicional: parede => this.criarMalhaParedeAdicional(parede),
      criarAlca: criarAlcaEditorFachada3d,
      secoesPilaresSobLaje: (alvos, alturaLaje) => this.secoesPilaresSobLaje(alvos, alturaLaje),
    });
    this.grupoModelo = conteudo.grupoModelo;
    this.paredeMalha = conteudo.paredeMalha;
    this.lajeMalha = conteudo.lajeMalha;
    this.objetosInterativos.push(...conteudo.objetosInterativos);
    conteudo.gruposAberturas.forEach((grupo, indice) => this.gruposAberturas.set(indice, grupo));
    conteudo.paineisAberturas.forEach((painel, indice) => this.paineisAberturas.set(indice, painel));
    this.aplicarSelecao();
    this.aplicarSelecaoParedes();
    this.posicionarCamera();
    this.atualizarTamanho();
    if (this.gestoParede) this.desenharPreviaParede(this.gestoParede);
  }
  private atualizarGeometriaTemporaria(): void {
    if (!this.geometriaTemporariaPendente || !this.paredeMalha || !this.gesto?.alteracao) return;
    this.geometriaTemporariaPendente = false;
    atualizarGeometriaTemporariaEditor(this.paredeMalha, this.modelo(), this.gesto.alteracao);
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
    this.runtime.habilitarControles();
    this.construirCena();
  }
  private posicionarCamera(forcar = false): void {
    const modelo = this.modelo();
    this.runtime.posicionarCamera(modelo.comprimentoParede, modelo.alturaParede, forcar);
  }
  private atualizarTamanho(): void {
    if (this.runtime.redimensionar()) this.renderizar();
  }
  private renderizar(): void {
    this.runtime.solicitarRenderizacao(() => this.atualizarGeometriaTemporaria());
  }
}
