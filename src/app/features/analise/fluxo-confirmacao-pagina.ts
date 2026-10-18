import { signal } from '@angular/core';
import type { ConfirmacaoPagina } from './confirmacao-pagina';

export type { ConfirmacaoPagina } from './confirmacao-pagina';

/** Mantém o pedido atual de confirmação e executa a ação confirmada uma única vez. */
export class FluxoConfirmacaoPagina {
  readonly atual = signal<ConfirmacaoPagina | null>(null);

  solicitar(confirmacao: ConfirmacaoPagina): void {
    this.atual.set(confirmacao);
  }

  executar(): void {
    const confirmacao = this.atual();
    if (!confirmacao) return;
    this.atual.set(null);
    confirmacao.executar();
  }

  cancelar(): void {
    this.atual.set(null);
  }
}
