import * as THREE from 'three';
import type { ParedeAdicionalProjeto } from '../../../core/api/perfis-locais.service';
import type { ModeloFachadaPreview } from './projetar-fachada';
import {
  atualizarFimGestoParedeEditor3d,
  prepararGestoInsercaoParedeEditor3d,
  type GestoParedeEditor3d,
} from './gesto-insercao-parede-editor-3d';
import { criarParedeAdicionalDoGesto } from './gestos-editor-3d';
import {
  limitarOrigemParedeNaFaceEditor3d,
  origemParedePeloCursorEditor3d,
} from './posicionar-gesto-insercao-parede-editor-3d';
import { anexarPreviaParedeEditor3d, removerPreviaParedeEditor3d } from './previa-parede-editor-3d';

export interface ContextoFluxoInsercaoParedeEditor3d {
  modelo(): ModeloFachadaPreview;
  paredes(): ParedeAdicionalProjeto[];
  cena(): THREE.Scene | undefined;
  objetosInterativos(): THREE.Object3D[];
  intersecarHit(evento: Pick<MouseEvent, 'clientX' | 'clientY'>): THREE.Intersection | null;
  profundidadeCamera(): number;
  controlesDisponiveis(): boolean;
  intersecarPlanoVertical(
    evento: MouseEvent,
    eixo: 'X' | 'Z',
    coordenada: number,
  ): THREE.Vector3 | null;
  nivelInferiorLaje(): number;
  definirAviso(mensagem: string): void;
  definirInicio(valor: boolean): void;
  definirAdicionando(valor: boolean): void;
  definirEncaixe(mensagem: string): void;
  definirNivelLaje(valor: boolean): void;
  definirParedeSelecionada(parede: ParedeAdicionalProjeto | null): void;
  emitirSelecao(id: number): void;
  emitirParedes(paredes: ParedeAdicionalProjeto[]): void;
  capturarPonteiro(evento: PointerEvent, marcarArraste?: boolean): void;
  habilitarControles(): void;
  focarEditor(): void;
  renderizar(): void;
}

/** Coordena o ciclo de vida do gesto de inserção de paredes adicionais e sua prévia. */
export class FluxoInsercaoParedeEditor3d {
  private previa?: THREE.Group;
  private arrastandoPrevia = false;
  private readonly deslocamento = new THREE.Vector3();
  private gesto: GestoParedeEditor3d | null = null;

  constructor(private readonly contexto: ContextoFluxoInsercaoParedeEditor3d) {}

  get gestoAtivo(): boolean {
    return this.gesto !== null;
  }
  get arrastandoPreviaAtiva(): boolean {
    return this.arrastandoPrevia;
  }

  iniciar(evento: Pick<MouseEvent, 'clientX' | 'clientY'>): void {
    const contexto = this.contexto;
    if (!contexto.controlesDisponiveis()) return;
    const modelo = contexto.modelo();
    const hit = contexto.intersecarHit(evento);
    if (!hit) return;
    const acao = hit.object.userData['acao'] as Parameters<
      typeof prepararGestoInsercaoParedeEditor3d
    >[1];
    const resultado = prepararGestoInsercaoParedeEditor3d(
      hit,
      acao,
      contexto.profundidadeCamera(),
      modelo,
      contexto.paredes(),
    );
    if (!resultado) return;
    if (resultado.tipo === 'SEM_ESPACO') {
      contexto.definirAviso(
        'Não há espaço nesta face fora das áreas reservadas às aberturas. Escolha outra face.',
      );
      return;
    }
    contexto.definirAviso('');
    this.gesto = resultado.gesto;
    atualizarFimGestoParedeEditor3d(this.gesto);
    contexto.definirInicio(true);
    contexto.focarEditor();
    this.desenharPrevia();
    contexto.renderizar();
  }

  iniciarMovimentoDaPrevia(hit: THREE.Intersection, evento: PointerEvent): void {
    if (!this.gesto) return;
    const contexto = this.contexto;
    this.arrastandoPrevia = true;
    this.deslocamento.set(hit.point.x - this.gesto.inicio.x, 0, hit.point.z - this.gesto.inicio.z);
    contexto.capturarPonteiro(evento, false);
    this.moverPrevia(evento);
  }

  moverPrevia(evento: PointerEvent): void {
    const contexto = this.contexto;
    const gesto = this.gesto;
    if (!contexto.cena() || !gesto) return;
    const ponto = contexto.intersecarPlanoVertical(
      evento,
      gesto.eixo,
      gesto.eixo === 'X' ? gesto.inicio.x : gesto.inicio.z,
    );
    if (!ponto) return;
    const origem = origemParedePeloCursorEditor3d(ponto, gesto, this.deslocamento, (valor, alvo) =>
      this.limitarNaFace(valor, alvo, false),
    );
    gesto.inicio.copy(origem);
    atualizarFimGestoParedeEditor3d(gesto);
    this.desenharPrevia();
  }

  soltarPrevia(): void {
    this.arrastandoPrevia = false;
  }

  confirmar(): void {
    const contexto = this.contexto;
    const gesto = this.gesto;
    if (!gesto) return;
    const coordenada = gesto.eixo === 'X' ? gesto.inicio.z : gesto.inicio.x;
    const origem = this.limitarNaFace(coordenada, gesto, true);
    if (gesto.eixo === 'X') gesto.inicio.z = origem;
    else gesto.inicio.x = origem;
    this.gesto = null;
    contexto.definirEncaixe('');
    contexto.definirInicio(false);
    contexto.definirAdicionando(false);
    this.arrastandoPrevia = false;
    if (gesto.comprimento >= 0.5) {
      const paredes = contexto.paredes();
      const id = Math.max(0, ...paredes.map((parede) => parede.id)) + 1;
      const { parede, alturaAlinhada } = criarParedeAdicionalDoGesto(
        gesto,
        id,
        contexto.modelo().lajeConfigurada,
        contexto.nivelInferiorLaje(),
      );
      contexto.definirParedeSelecionada(parede);
      contexto.definirNivelLaje(alturaAlinhada);
      contexto.emitirParedes([...paredes, parede]);
      contexto.emitirSelecao(parede.id);
    } else {
      this.limparPrevia();
      contexto.renderizar();
    }
    contexto.habilitarControles();
  }

  cancelar(): void {
    const contexto = this.contexto;
    contexto.definirAviso('');
    contexto.definirEncaixe('');
    contexto.definirAdicionando(false);
    contexto.definirInicio(false);
    this.arrastandoPrevia = false;
    this.gesto = null;
    contexto.habilitarControles();
    this.limparPrevia();
    contexto.renderizar();
  }

  redefinirGesto(): void {
    this.arrastandoPrevia = false;
    this.gesto = null;
  }

  limparPrevia(): void {
    const contexto = this.contexto;
    removerPreviaParedeEditor3d(contexto.cena(), contexto.objetosInterativos(), this.previa);
    this.previa = undefined;
  }

  desenharPreviaAtual(): void {
    if (this.gesto) this.desenharPrevia();
  }

  private desenharPrevia(): void {
    const contexto = this.contexto;
    const cena = contexto.cena();
    if (!cena || !this.gesto) return;
    this.previa = anexarPreviaParedeEditor3d(
      cena,
      contexto.objetosInterativos(),
      this.previa,
      this.gesto,
    );
    contexto.renderizar();
  }

  limitarNaFace(valor: number, gesto: GestoParedeEditor3d, aplicarEncaixe = false): number {
    const contexto = this.contexto;
    const origem = limitarOrigemParedeNaFaceEditor3d(
      valor,
      gesto,
      contexto.modelo(),
      contexto.paredes(),
      aplicarEncaixe,
    );
    contexto.definirEncaixe(origem.guia);
    return origem.valor;
  }
}
