import * as THREE from 'three';
import type { TipoAbertura } from '../../../core/api/analise-geometrica.models';
import type { ParedeAdicionalProjeto } from '../../../core/api/perfis-locais.service';
import type { FluxoInsercaoParedeEditor3d } from './fluxo-insercao-parede-editor-3d';
import type { FluxoGestosParedesAdicionaisEditor3d } from './fluxo-gestos-paredes-adicionais-editor-3d';
import type { FluxoGestoPrincipalEditor3d } from './fluxo-gesto-principal-editor-3d';
import {
  decidirAcaoPointerDown3d,
  decidirPointerDownAdicaoParede3d,
  decidirPointerMove3d,
  decidirPointerUp3d,
  permiteIniciarParede3d,
} from './decisoes-pointer-editor-3d';
import type { AcaoEditor3d } from './acoes-editor-fachada-3d';
import type { AlteracaoPendente3d } from './gestos-editor-3d';
import type { ModeloFachadaPreview } from './projetar-fachada';
import type { FluxoMenuContextoEditor3d } from './fluxo-menu-contexto-editor-3d';

export interface ContextoInteracaoPonteiroEditor3d {
  rendererDisponivel(): boolean;
  cameraDisponivel(): boolean;
  adicionandoParede(): boolean;
  ferramenta(): TipoAbertura | null;
  modelo(): ModeloFachadaPreview;
  paredes(): ParedeAdicionalProjeto[];
  intersecar(evento: MouseEvent): AcaoEditor3d | null;
  intersecarHit(evento: MouseEvent): THREE.Intersection | null;
  intersecarPlano(evento: MouseEvent): THREE.Vector3 | null;
  focoEditor(): void;
  inserirNoPonto(evento: MouseEvent, tipo: TipoAbertura): boolean;
  definirFerramenta(tipo: TipoAbertura | null): void;
  selecionarParede(id: number | null): void;
  definirParedeSelecionada(parede: ParedeAdicionalProjeto | null): void;
  aplicarSelecaoParedes(): void;
  clicou(): boolean;
  definirClique(valor: boolean): void;
  definirAberturaSelecionada(indice: number | null): void;
  aplicarSelecaoAbertura(): void;
  capturar(evento: PointerEvent, marcarArraste?: boolean): void;
  soltar(evento: PointerEvent, limparArraste?: boolean): void;
  habilitarControles(): void;
  definirArrastando(valor: boolean): void;
  renderizar(): void;
  grupoModelo(): THREE.Group | undefined;
  gruposAberturas(): Map<number, THREE.Group>;
  iniciarGestoPrincipal(
    acao: AcaoEditor3d,
    hit: THREE.Vector3,
    abertura: ModeloFachadaPreview['aberturas'][number] | null | undefined,
    dimensoes: { comprimento: number; altura: number },
    grupo: THREE.Group,
  ): void;
  fluxoInsercaoParede: FluxoInsercaoParedeEditor3d;
  fluxoGestosParedes: FluxoGestosParedesAdicionaisEditor3d;
  fluxoGestoPrincipal: FluxoGestoPrincipalEditor3d;
  fluxoMenuContexto: FluxoMenuContextoEditor3d;
  preverPosicaoAbertura(): (
    indice: number,
    centro: number,
    base: number,
  ) => { centro: number; base: number } | null;
  definirEncaixe(valor: string): void;
  definirAlturaReferencia(valor: string): void;
  definirGeometriaTemporariaPendente(valor: boolean): void;
  emitirPosicaoAbertura(alteracao: Extract<AlteracaoPendente3d, { tipo: 'POSICAO' }>): void;
  emitirDimensoes(alteracao: Extract<AlteracaoPendente3d, { tipo: 'DIMENSOES' }>): void;
  agendarReconstrucao(podeReconstruir?: () => boolean): void;
  cancelarGestoPrincipal(): void;
  liberarPonteiro(evento: PointerEvent): void;
  inserirAberturaNaParedeAdicional(
    acao: Extract<AcaoEditor3d, { tipo: 'PAREDE_ADICIONAL' }>,
    tipo: TipoAbertura,
    evento: PointerEvent,
  ): void;
}

/** Encaminha o pointer down para o fluxo de edição apropriado conforme alvo e ferramenta. */
export class FluxoInteracaoPonteiroEditor3d {
  constructor(private readonly contexto: ContextoInteracaoPonteiroEditor3d) {}

  executar(evento: PointerEvent): void {
    const contexto = this.contexto;
    if (evento.button !== 0 || !contexto.rendererDisponivel() || !contexto.cameraDisponivel())
      return;
    if (contexto.adicionandoParede()) {
      const hit = contexto.intersecarHit(evento);
      const acao = hit?.object.userData['acao'] as AcaoEditor3d | undefined;
      const decisao = decidirPointerDownAdicaoParede3d({
        gestoAtivo: contexto.fluxoInsercaoParede.gestoAtivo,
        hitNaPrevia: hit?.object.userData['previaParede'] === true,
        hitPermiteIniciar: permiteIniciarParede3d(acao),
      });
      if (decisao.bloquearEvento) {
        evento.preventDefault();
        evento.stopImmediatePropagation();
      }
      if (decisao.tipo === 'MOVER_PREVIA' && hit)
        contexto.fluxoInsercaoParede.iniciarMovimentoDaPrevia(hit, evento);
      else if (decisao.tipo === 'INICIAR') contexto.fluxoInsercaoParede.iniciar(evento);
      return;
    }

    const decisao = decidirAcaoPointerDown3d(contexto.intersecar(evento), contexto.ferramenta());
    switch (decisao.tipo) {
      case 'SEM_ALVO':
        contexto.definirClique(false);
        return;
      case 'INSERIR_ABERTURA_PAREDE':
        contexto.focoEditor();
        contexto.selecionarParede(null);
        if (contexto.inserirNoPonto(evento, decisao.tipoAbertura)) contexto.definirFerramenta(null);
        return;
      case 'INSERIR_ABERTURA_PAREDE_ADICIONAL':
        contexto.inserirAberturaNaParedeAdicional(decisao.acao, decisao.tipoAbertura, evento);
        return;
      case 'REDIMENSIONAR_PAREDE_ADICIONAL':
        contexto.fluxoGestosParedes.iniciarRedimensionamentoParede(evento, decisao.acao.id);
        return;
      case 'MOVER_PAREDE_ADICIONAL':
        contexto.fluxoGestosParedes.iniciarMovimentoParede(evento, decisao.acao.id);
        return;
      case 'GESTO_ABERTURA_ADICIONAL':
        contexto.fluxoGestosParedes.iniciarGestoAbertura(evento, decisao.acao);
        contexto.definirClique(false);
        return;
      case 'SELECIONAR_PAREDE': {
        let parede: ParedeAdicionalProjeto | null = null;
        if (decisao.acao.tipo === 'PAREDE_ADICIONAL') {
          const id = decisao.acao.id;
          parede = contexto.paredes().find((item) => item.id === id) ?? null;
        }
        contexto.definirParedeSelecionada(parede);
        contexto.aplicarSelecaoParedes();
        contexto.selecionarParede(
          decisao.acao.tipo === 'PAREDE_ADICIONAL' ? decisao.acao.id : null,
        );
        contexto.definirClique(true);
        return;
      }
      case 'ALVO_SEM_GESTO':
        contexto.definirClique(false);
        contexto.selecionarParede(null);
        contexto.focoEditor();
        evento.preventDefault();
        contexto.habilitarControles();
        return;
      case 'GESTO_PRINCIPAL':
        break;
    }

    contexto.definirClique(false);
    contexto.selecionarParede(null);
    contexto.capturar(evento, false);
    contexto.focoEditor();
    const indice = 'indice' in decisao.acao ? decisao.acao.indice : null;
    const abertura =
      indice === null
        ? null
        : contexto.modelo().aberturas.find((item) => item.indiceControle === indice);
    const hit = contexto.intersecarPlano(evento);
    if (!hit) {
      contexto.soltar(evento, false);
      return;
    }
    if (decisao.acao.tipo === 'ABERTURA') {
      contexto.definirAberturaSelecionada(decisao.acao.indice);
      contexto.aplicarSelecaoAbertura();
    }
    const grupo =
      decisao.acao.tipo === 'REDIMENSIONAR_PAREDE'
        ? contexto.grupoModelo()
        : 'indice' in decisao.acao
          ? contexto.gruposAberturas().get(decisao.acao.indice)
          : undefined;
    if (!grupo) {
      contexto.soltar(evento, false);
      return;
    }
    contexto.iniciarGestoPrincipal(
      decisao.acao,
      hit,
      abertura,
      { comprimento: contexto.modelo().comprimentoParede, altura: contexto.modelo().alturaParede },
      grupo,
    );
    contexto.definirArrastando(true);
    contexto.renderizar();
  }

  mover(evento: PointerEvent): void {
    const contexto = this.contexto;
    const decisao = decidirPointerMove3d({
      arrastandoPreviaParede:
        contexto.fluxoInsercaoParede.gestoAtivo &&
        contexto.fluxoInsercaoParede.arrastandoPreviaAtiva,
      gestoAberturaAdicional: contexto.fluxoGestosParedes.aberturaAtiva,
      gestoParedeAdicional: contexto.fluxoGestosParedes.paredeAtiva,
      gestoPrincipal: contexto.fluxoGestoPrincipal.ativo,
    });
    contexto.fluxoMenuContexto.mover(evento);
    if (decisao === 'PREVIA_PAREDE' && contexto.fluxoInsercaoParede.gestoAtivo) {
      contexto.fluxoInsercaoParede.moverPrevia(evento);
      return;
    }
    if (decisao === 'ABERTURA_ADICIONAL' && contexto.fluxoGestosParedes.aberturaAtiva) {
      contexto.fluxoGestosParedes.mover(evento);
      return;
    }
    if (decisao === 'PAREDE_ADICIONAL' && contexto.fluxoGestosParedes.paredeAtiva) {
      contexto.fluxoGestosParedes.mover(evento);
      return;
    }
    if (decisao !== 'GESTO_PRINCIPAL' || !contexto.fluxoGestoPrincipal.ativo) return;
    const hit = contexto.intersecarPlano(evento);
    if (!hit) return;
    const resultado = contexto.fluxoGestoPrincipal.mover(
      hit,
      contexto.modelo(),
      contexto.paredes(),
      contexto.preverPosicaoAbertura(),
    );
    if (!resultado) return;
    contexto.definirEncaixe(resultado.guiaComprimento);
    contexto.definirAlturaReferencia(resultado.guiaAltura);
    contexto.definirGeometriaTemporariaPendente(resultado.geometriaPendente);
    if (!resultado.geometriaPendente) return;
    contexto.renderizar();
  }

  soltar(evento: PointerEvent): void {
    const contexto = this.contexto;
    const decisao = decidirPointerUp3d({
      botaoDireito: evento.button === 2,
      arrastandoPreviaParede: contexto.fluxoInsercaoParede.arrastandoPreviaAtiva,
      gestoAberturaAdicional: contexto.fluxoGestosParedes.aberturaAtiva,
      gestoParedeAdicional: contexto.fluxoGestosParedes.paredeAtiva,
      gestoPrincipal: contexto.fluxoGestoPrincipal.ativo,
      clicou: contexto.clicou(),
    });
    if (decisao === 'BOTAO_DIREITO') {
      contexto.fluxoMenuContexto.mover(evento);
      return;
    }
    if (decisao === 'PREVIA_PAREDE') {
      contexto.fluxoInsercaoParede.soltarPrevia();
      contexto.soltar(evento, false);
      return;
    }
    if (decisao === 'ABERTURA_ADICIONAL' && contexto.fluxoGestosParedes.aberturaAtiva) {
      contexto.fluxoGestosParedes.finalizarAbertura(evento);
      return;
    }
    if (decisao === 'PAREDE_ADICIONAL' && contexto.fluxoGestosParedes.paredeAtiva) {
      contexto.fluxoGestosParedes.finalizarParede(evento);
      return;
    }
    if (decisao === 'GESTO_PRINCIPAL' && contexto.fluxoGestoPrincipal.ativo) {
      const alteracao = contexto.fluxoGestoPrincipal.finalizar(contexto.paredes());
      contexto.definirEncaixe('');
      contexto.definirAlturaReferencia('');
      contexto.soltar(evento);
      if (alteracao?.tipo === 'POSICAO') contexto.emitirPosicaoAbertura(alteracao);
      else if (alteracao?.tipo === 'DIMENSOES') contexto.emitirDimensoes(alteracao);
      if (alteracao) contexto.agendarReconstrucao(() => !contexto.fluxoGestoPrincipal.ativo);
      return;
    }
    if (decisao === 'CLIQUE') {
      const acao = contexto.intersecar(evento);
      if (acao?.tipo === 'PAREDE' && contexto.ferramenta()) {
        if (contexto.inserirNoPonto(evento, contexto.ferramenta()!))
          contexto.definirFerramenta(null);
      } else if (acao?.tipo === 'PAREDE' || acao?.tipo === 'PAREDE_ADICIONAL') {
        contexto.definirAberturaSelecionada(null);
        contexto.aplicarSelecaoAbertura();
        contexto.renderizar();
      }
      contexto.definirClique(false);
    }
  }

  cancelar(evento: PointerEvent): void {
    const contexto = this.contexto;
    contexto.fluxoMenuContexto.cancelar();
    contexto.cancelarGestoPrincipal();
    contexto.fluxoGestosParedes.cancelarAbertura();
    contexto.fluxoGestosParedes.cancelarParede();
    contexto.liberarPonteiro(evento);
    if (contexto.fluxoInsercaoParede.gestoAtivo) {
      contexto.fluxoInsercaoParede.soltarPrevia();
      contexto.habilitarControles();
    }
  }
}
