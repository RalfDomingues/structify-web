import type { TipoAbertura } from '../../../core/api/analise-geometrica.models';
import type { ParedeAdicionalProjeto } from '../../../core/api/perfis-locais.service';
import { comprimentoParedeAdicional } from '../casa/geometria-parede-adicional';
import { encaixarAlturaParedeNaLaje } from './encaixe-paredes';
import type { ModeloFachadaPreview } from './projetar-fachada';
import type { MenuContexto3d } from './menu-contexto-editor-3d';
import {
  decidirCancelamentoEditor3d,
  moverAberturaPeloTeclado,
  type EstadoCancelamentoEditor3d,
} from './comandos-teclado-editor';

interface ContextoComandosEditor3d {
  obterModelo(): ModeloFachadaPreview;
  obterParedes(): ParedeAdicionalProjeto[];
  obterFerramenta(): TipoAbertura | null;
  definirFerramenta(tipo: TipoAbertura | null): void;
  obterAdicionandoParede(): boolean;
  definirAdicionandoParede(valor: boolean): void;
  definirAvisoPosicionamento(mensagem: string): void;
  cancelarAdicaoParede(): void;
  obterParedeSelecionada(): ParedeAdicionalProjeto | null;
  definirParedeSelecionada(parede: ParedeAdicionalProjeto | null): void;
  atualizarParedes(paredes: ParedeAdicionalProjeto[]): void;
  nivelInferiorLaje(): number;
  emitirDimensoes(evento: {
    alvo: 'PAREDE' | 'ABERTURA';
    indice: number | null;
    largura: number;
    altura: number;
  }): void;
  emitirPosicaoAbertura(posicao: { indice: number; centro: number; base: number }): void;
  obterAberturaSelecionada(): number | null;
  obterParedeAtivaId(): number | null;
  definirAberturaSelecionada(indice: number | null): void;
  definirMenuContexto(menu: MenuContexto3d | null): void;
  obterMenuContexto(): MenuContexto3d | null;
  emitirSelecaoParede(id: number | null): void;
  emitirExclusaoAbertura(indice: number): void;
  emitirExclusaoAberturaAdicional(evento: { paredeId: number; indice: number }): void;
  emitirInsercaoAbertura(evento: {
    tipo: TipoAbertura;
    centroHorizontal: number;
    centroVertical: number;
  }): void;
  emitirExclusaoParedePrincipal(): void;
  aplicarSelecaoAberturas(): void;
  renderizar(): void;
  reenquadrarCamera(): void;
  estadoCancelamento(): EstadoCancelamentoEditor3d;
  cancelarGestoPrincipal(): void;
  cancelarGestoAberturaAdicional(): void;
  cancelarGestoParedeAdicional(): void;
}

/** Reúne comandos de edição e teclado, deixando o componente focado no runtime gráfico. */
export class ComandosEditorFachada3d {
  constructor(private readonly contexto: ContextoComandosEditor3d) {}

  escolherFerramenta(tipo: TipoAbertura): void {
    this.contexto.cancelarAdicaoParede();
    this.contexto.definirFerramenta(this.contexto.obterFerramenta() === tipo ? null : tipo);
  }

  iniciarAdicionarParede(): void {
    this.contexto.definirAvisoPosicionamento('');
    if (this.contexto.obterAdicionandoParede()) return;
    this.contexto.definirFerramenta(null);
    this.contexto.definirAdicionandoParede(true);
  }

  descartarPreviaParede(): void {
    this.contexto.cancelarAdicaoParede();
  }

  desfazerUltimaParede(): void {
    const paredes = this.contexto.obterParedes();
    if (!paredes.length) return;
    if (this.contexto.obterParedeSelecionada()?.id === paredes.at(-1)?.id)
      this.contexto.definirParedeSelecionada(null);
    this.contexto.atualizarParedes(paredes.slice(0, -1));
  }

  alturaAlvoParedeSelecionada(): number | null {
    const parede = this.contexto.obterParedeSelecionada();
    const modelo = this.contexto.obterModelo();
    if (!parede || !modelo.lajeConfigurada) return null;
    const altura = encaixarAlturaParedeNaLaje(
      parede.altura,
      parede.baseY,
      this.contexto.nivelInferiorLaje(),
    );
    return altura !== null && Math.abs(altura - parede.altura) > 0.001 ? altura : null;
  }

  alinharParedeSelecionadaNaLaje(): void {
    const parede = this.contexto.obterParedeSelecionada();
    const altura = this.alturaAlvoParedeSelecionada();
    if (!parede || altura === null) return;
    this.contexto.emitirDimensoes({
      alvo: 'PAREDE',
      indice: null,
      largura: comprimentoParedeAdicional(parede),
      altura,
    });
  }

  excluirParedeSelecionada(): void {
    const id = this.contexto.obterParedeSelecionada()?.id;
    if (id == null) return;
    this.contexto.definirParedeSelecionada(null);
    this.contexto.atualizarParedes(
      this.contexto.obterParedes().filter((parede) => parede.id !== id),
    );
  }

  aberturaAtiva(): ModeloFachadaPreview['aberturas'][number] | null {
    const indice = this.contexto.obterAberturaSelecionada();
    return indice === null
      ? null
      : (this.contexto
          .obterModelo()
          .aberturas.find((abertura) => abertura.indiceControle === indice) ?? null);
  }

  excluirSelecionada(): void {
    const indice = this.contexto.obterAberturaSelecionada();
    this.contexto.definirAberturaSelecionada(null);
    this.contexto.aplicarSelecaoAberturas();
    if (indice !== null) {
      const paredeId = this.contexto.obterParedeAtivaId();
      if (paredeId === null) this.contexto.emitirExclusaoAbertura(indice);
      else this.contexto.emitirExclusaoAberturaAdicional({ paredeId, indice });
    }
    this.contexto.renderizar();
  }

  reenquadrar(): void {
    this.contexto.reenquadrarCamera();
    this.contexto.renderizar();
  }

  inserirPeloMenu(tipo: TipoAbertura): void {
    const menu = this.contexto.obterMenuContexto();
    this.contexto.definirMenuContexto(null);
    if (menu?.alvo !== 'PAREDE' && menu?.alvo !== 'PAREDE_ADICIONAL') return;
    this.contexto.definirFerramenta(null);
    this.contexto.emitirSelecaoParede(menu.alvo === 'PAREDE_ADICIONAL' ? menu.id : null);
    this.contexto.emitirInsercaoAbertura({
      tipo,
      centroHorizontal: menu.centroHorizontal,
      centroVertical: menu.centroVertical,
    });
  }

  excluirPeloMenu(): void {
    const menu = this.contexto.obterMenuContexto();
    this.contexto.definirMenuContexto(null);
    if (menu?.alvo === 'ABERTURA') {
      this.contexto.emitirSelecaoParede(null);
      this.contexto.definirAberturaSelecionada(null);
      this.contexto.aplicarSelecaoAberturas();
      this.contexto.emitirExclusaoAbertura(menu.indice);
    } else if (menu?.alvo === 'ABERTURA_ADICIONAL') {
      this.contexto.emitirExclusaoAberturaAdicional({ paredeId: menu.id, indice: menu.indice });
    } else if (menu?.alvo === 'PAREDE_ADICIONAL') {
      this.contexto.definirParedeSelecionada(null);
      this.contexto.atualizarParedes(
        this.contexto.obterParedes().filter((parede) => parede.id !== menu.id),
      );
    } else if (menu?.alvo === 'PAREDE') {
      this.contexto.cancelarAdicaoParede();
      this.contexto.emitirExclusaoParedePrincipal();
    }
  }

  teclado(event: KeyboardEvent): void {
    if (event.key === 'Escape') {
      const cancelamento = decidirCancelamentoEditor3d(this.contexto.estadoCancelamento());
      if (!cancelamento) return;
      event.preventDefault();
      switch (cancelamento) {
        case 'MENU':
          this.contexto.definirMenuContexto(null);
          break;
        case 'ADICAO_PAREDE':
          this.contexto.cancelarAdicaoParede();
          break;
        case 'FERRAMENTA':
          this.contexto.definirFerramenta(null);
          break;
        case 'GESTO_ABERTURA':
          this.contexto.cancelarGestoPrincipal();
          break;
        case 'GESTO_ABERTURA_ADICIONAL':
          this.contexto.cancelarGestoAberturaAdicional();
          break;
        case 'GESTO_PAREDE_ADICIONAL':
          this.contexto.cancelarGestoParedeAdicional();
          break;
        case 'SELECAO_ABERTURA':
          this.contexto.definirAberturaSelecionada(null);
          this.contexto.aplicarSelecaoAberturas();
          this.contexto.renderizar();
          break;
      }
      return;
    }
    const indice = this.contexto.obterAberturaSelecionada();
    if (indice === null) return;
    if (event.key === 'Delete' || event.key === 'Backspace') {
      event.preventDefault();
      this.excluirSelecionada();
      return;
    }
    const abertura = this.contexto
      .obterModelo()
      .aberturas.find((item) => item.indiceControle === indice);
    const posicao = moverAberturaPeloTeclado(abertura, event.key, event.shiftKey);
    if (!posicao) return;
    event.preventDefault();
    this.contexto.emitirPosicaoAbertura(posicao);
  }
}
