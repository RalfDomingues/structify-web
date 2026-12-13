import {
  Component,
  ElementRef,
  HostListener,
  computed,
  inject,
  input,
  output,
  signal,
} from '@angular/core';

import { TipoAbertura } from '../../../core/api/analise-geometrica.models';
import { EditorFachada3dComponent } from './editor-fachada-3d';
import type { ModeloFachadaPreview } from './projetar-fachada';
import { projetarPilaresFachada } from './projetar-fachada';
import { posicaoPilarAdicionalEditor } from './geometria-pilares-adicionais-editor';
import { faixasPilaresCompartilhadosEditor } from './preparar-pilares-compartilhados-editor';
import { moverAberturaPeloTeclado } from './comandos-teclado-editor';
import type { ParedeAdicionalProjeto } from '../../../core/api/perfis-locais.service';
import type { AnaliseParedeConjunto } from '../modelos-analise';

type MenuContextoFachada =
  | {
      alvo: 'PAREDE';
      xPixels: number;
      yPixels: number;
      centroHorizontal: number;
      centroVertical: number;
    }
  | { alvo: 'ABERTURA'; indice: number; xPixels: number; yPixels: number };

export interface PosicaoAberturaPretendida {
  indice: number;
  centro: number;
  base: number;
}
export interface DimensoesPretendidas {
  alvo: 'PAREDE' | 'ABERTURA';
  indice: number | null;
  largura: number;
  altura: number;
  relativo?: boolean;
}

@Component({
  selector: 'app-fachada-preview',
  imports: [EditorFachada3dComponent],
  templateUrl: './fachada-preview.html',
  styleUrl: './fachada-preview.scss',
})
export class FachadaPreviewComponent {
  private readonly elemento = inject(ElementRef<HTMLElement>);
  readonly modelo = input.required<ModeloFachadaPreview>();
  readonly paredesAdicionais = input<ParedeAdicionalProjeto[]>([]);
  readonly analisesConjunto = input<AnaliseParedeConjunto[]>([]);
  readonly paredesAdicionaisAlteradas = output<ParedeAdicionalProjeto[]>();
  readonly excluirParedePrincipal = output<void>();
  readonly selecionarParede = output<number | null>();
  readonly modelo3d = input<ModeloFachadaPreview | null>(null);
  readonly paredeAtivaId = input<number | null>(null);
  readonly pilaresVisuais = computed(() => {
    const modeloAtivo = this.modelo();
    const modeloBase = this.modelo3d() ?? modeloAtivo;
    const paredes = this.paredesAdicionais();
    if (!paredes.length) return modeloAtivo.pilares;
    const faixas = faixasPilaresCompartilhadosEditor(
      modeloBase,
      paredes,
      posicaoPilarAdicionalEditor,
    );
    const paredeAtivaId = this.paredeAtivaId();
    const faixasAtivas =
      paredeAtivaId === null ? faixas.principal : (faixas.adicionais.get(paredeAtivaId) ?? []);
    return projetarPilaresFachada(faixasAtivas, modeloAtivo.comprimentoParede);
  });
  readonly preverPosicaoAbertura =
    input.required<
      (indice: number, centro: number, base: number) => { centro: number; base: number } | null
    >();
  readonly podeInserirAberturaNoPonto =
    input.required<
      (evento: { tipo: TipoAbertura; centroHorizontal: number; centroVertical: number }) => boolean
    >();
  readonly modo3d = signal(false);
  readonly telaCheia = signal(false);

  readonly inserirAbertura = output<{
    tipo: TipoAbertura;
    centroHorizontal: number;
    centroVertical: number;
  }>();
  readonly excluirAbertura = output<number>();
  readonly excluirAberturaAdicional = output<{ paredeId: number; indice: number }>();
  readonly posicionarAbertura = output<PosicaoAberturaPretendida>();
  readonly alterarDimensoes = output<DimensoesPretendidas>();
  readonly menuContexto = signal<MenuContextoFachada | null>(null);
  readonly redimensionando = signal<string | null>(null);
  readonly arrastandoAbertura = signal<number | null>(null);

  private estadoArraste: {
    indice: number;
    esquerda: number;
    base: number;
    larguraPixels: number;
    alturaPixels: number;
  } | null = null;
  private estadoResize: EstadoRedimensionamento | null = null;

  @HostListener('document:fullscreenchange')
  atualizarEstadoTelaCheia(): void {
    const ferramenta = this.elemento.nativeElement.closest('app-ferramenta');
    const ativa = document.fullscreenElement === ferramenta;
    this.telaCheia.set(ativa);
    this.elemento.nativeElement
      .closest('.fluxo-analise')
      ?.classList.toggle('visualizacao-expandida', ativa);
  }

  alternarTelaCheia(): void {
    const ferramenta = this.elemento.nativeElement.closest('app-ferramenta') as HTMLElement | null;
    if (!ferramenta) return;
    if (document.fullscreenElement === ferramenta) {
      void document.exitFullscreen();
    } else if (ferramenta.requestFullscreen) {
      void ferramenta.requestFullscreen();
    }
  }

  identificacaoDaAbertura(indice: number): string {
    return (
      this.modelo().aberturas.find((abertura) => abertura.indiceControle === indice)
        ?.identificacao ?? `Abertura ${indice + 1}`
    );
  }

  abrirMenuParede(evento: MouseEvent | KeyboardEvent, parede: HTMLElement): void {
    evento.preventDefault();
    const limites = parede.getBoundingClientRect();
    const teclado = evento instanceof KeyboardEvent;
    const x = teclado ? limites.width / 2 : (evento as MouseEvent).clientX - limites.left;
    const y = teclado ? limites.height / 2 : (evento as MouseEvent).clientY - limites.top;
    this.menuContexto.set({
      alvo: 'PAREDE',
      xPixels: Math.min(limites.width, Math.max(0, x)),
      yPixels: Math.min(limites.height, Math.max(0, y)),
      centroHorizontal: (x / Math.max(1, limites.width)) * this.modelo().comprimentoParede,
      centroVertical:
        ((limites.height - y) / Math.max(1, limites.height)) * this.modelo().alturaParede,
    });
  }

  abrirMenuAbertura(indice: number, evento: MouseEvent | KeyboardEvent, parede: HTMLElement): void {
    evento.preventDefault();
    evento.stopPropagation();
    const limites = parede.getBoundingClientRect();
    const elemento = evento.currentTarget as HTMLElement;
    const retangulo = elemento.getBoundingClientRect();
    const teclado = evento instanceof KeyboardEvent;
    this.menuContexto.set({
      alvo: 'ABERTURA',
      indice,
      xPixels: teclado
        ? retangulo.left - limites.left + retangulo.width / 2
        : (evento as MouseEvent).clientX - limites.left,
      yPixels: teclado
        ? retangulo.top - limites.top + retangulo.height / 2
        : (evento as MouseEvent).clientY - limites.top,
    });
    elemento.focus();
  }

  acionarMenuPeloTeclado(
    evento: KeyboardEvent,
    alvo: 'PAREDE' | 'ABERTURA',
    parede: HTMLElement,
    indice?: number,
  ): void {
    if (!(evento.key === 'ContextMenu' || (evento.shiftKey && evento.key === 'F10'))) return;
    if (alvo === 'ABERTURA' && indice != null) this.abrirMenuAbertura(indice, evento, parede);
    else this.abrirMenuParede(evento, parede);
  }

  solicitarInsercao(tipo: TipoAbertura): void {
    const menu = this.menuContexto();
    if (menu?.alvo !== 'PAREDE') return;
    this.inserirAbertura.emit({
      tipo,
      centroHorizontal: menu.centroHorizontal,
      centroVertical: menu.centroVertical,
    });
    this.menuContexto.set(null);
  }

  solicitarExclusao(indice: number): void {
    this.excluirAbertura.emit(indice);
    this.menuContexto.set(null);
  }

  iniciarArrasteAbertura(indice: number, evento: PointerEvent, parede: HTMLElement): void {
    if (evento.button !== 0) return;
    evento.preventDefault();
    (evento.currentTarget as HTMLElement).setPointerCapture(evento.pointerId);
    const limites = parede.getBoundingClientRect();
    this.estadoArraste = {
      indice,
      esquerda: limites.left,
      base: limites.bottom,
      larguraPixels: parede.clientWidth,
      alturaPixels: parede.clientHeight,
    };
    this.arrastandoAbertura.set(indice);
    this.arrastarAbertura(evento);
  }

  arrastarAbertura(evento: PointerEvent): void {
    const estado = this.estadoArraste;
    if (!estado) return;
    evento.preventDefault();
    const abertura = this.modelo().aberturas.find((item) => item.indiceControle === estado.indice);
    if (!abertura) return;
    const centro =
      ((evento.clientX - estado.esquerda) / Math.max(1, estado.larguraPixels)) *
      this.modelo().comprimentoParede;
    const base =
      abertura.tipo === 'JANELA'
        ? ((estado.base - evento.clientY) / Math.max(1, estado.alturaPixels)) *
            this.modelo().alturaParede -
          abertura.altura / 2
        : 0;
    this.posicionarAbertura.emit({ indice: estado.indice, centro, base });
  }

  finalizarArrasteAbertura(): void {
    this.estadoArraste = null;
    this.arrastandoAbertura.set(null);
  }

  moverAberturaPeloTeclado(indice: number, evento: KeyboardEvent): void {
    const abertura = this.modelo().aberturas.find((item) => item.indiceControle === indice);
    const posicao = moverAberturaPeloTeclado(abertura, evento.key, evento.shiftKey);
    if (!posicao) return;
    evento.preventDefault();
    this.posicionarAbertura.emit(posicao);
  }

  iniciarResize(
    alvo: 'PAREDE' | 'ABERTURA',
    indice: number | null,
    evento: PointerEvent,
    parede: HTMLElement,
  ): void {
    evento.preventDefault();
    evento.stopPropagation();
    (evento.currentTarget as HTMLElement).setPointerCapture(evento.pointerId);
    const abertura =
      indice == null
        ? null
        : this.modelo().aberturas.find((item) => item.indiceControle === indice);
    this.estadoResize = {
      alvo,
      indice,
      xInicial: evento.clientX,
      yInicial: evento.clientY,
      larguraInicial:
        alvo === 'PAREDE' ? this.modelo().comprimentoParede : (abertura?.largura ?? 0),
      alturaInicial: alvo === 'PAREDE' ? this.modelo().alturaParede : (abertura?.altura ?? 0),
      larguraPixels: parede.clientWidth,
      alturaPixels: parede.clientHeight,
    };
    this.redimensionando.set(alvo === 'PAREDE' ? 'parede' : `abertura-${indice}`);
  }

  redimensionar(evento: PointerEvent): void {
    const estado = this.estadoResize;
    if (!estado) return;
    evento.preventDefault();
    this.alterarDimensoes.emit({
      alvo: estado.alvo,
      indice: estado.indice,
      largura:
        estado.larguraInicial +
        ((evento.clientX - estado.xInicial) / Math.max(1, estado.larguraPixels)) *
          this.modelo().comprimentoParede,
      altura:
        estado.alturaInicial +
        ((estado.yInicial - evento.clientY) / Math.max(1, estado.alturaPixels)) *
          this.modelo().alturaParede,
    });
  }

  finalizarResize(): void {
    this.estadoResize = null;
    this.redimensionando.set(null);
  }

  ajustarDimensaoPeloTeclado(
    alvo: 'PAREDE' | 'ABERTURA',
    indice: number | null,
    evento: KeyboardEvent,
  ): void {
    if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(evento.key)) return;
    evento.preventDefault();
    evento.stopPropagation();
    const passo = evento.shiftKey ? 0.1 : 0.01;
    this.alterarDimensoes.emit({
      alvo,
      indice,
      relativo: true,
      largura: evento.key === 'ArrowRight' ? passo : evento.key === 'ArrowLeft' ? -passo : 0,
      altura: evento.key === 'ArrowUp' ? passo : evento.key === 'ArrowDown' ? -passo : 0,
    });
  }

  protegidaSelecionada(indice: number): boolean {
    const menu = this.menuContexto();
    return menu?.alvo === 'ABERTURA' && menu.indice === indice;
  }
}

interface EstadoRedimensionamento {
  alvo: 'PAREDE' | 'ABERTURA';
  indice: number | null;
  xInicial: number;
  yInicial: number;
  larguraInicial: number;
  alturaInicial: number;
  larguraPixels: number;
  alturaPixels: number;
}
