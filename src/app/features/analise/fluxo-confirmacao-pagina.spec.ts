import { describe, expect, it, vi } from 'vitest';
import { FluxoConfirmacaoPagina } from './fluxo-confirmacao-pagina';

describe('FluxoConfirmacaoPagina', () => {
  it('mantém apenas a confirmação solicitada mais recentemente', () => {
    const fluxo = new FluxoConfirmacaoPagina();
    const primeira = { titulo: 'Primeira', mensagem: '', confirmar: 'OK', executar: vi.fn() };
    const segunda = { titulo: 'Segunda', mensagem: '', confirmar: 'OK', executar: vi.fn() };

    fluxo.solicitar(primeira);
    fluxo.solicitar(segunda);
    fluxo.executar();

    expect(fluxo.atual()).toBeNull();
    expect(primeira.executar).not.toHaveBeenCalled();
    expect(segunda.executar).toHaveBeenCalledOnce();
  });

  it('cancelar limpa a confirmação sem executar sua ação', () => {
    const fluxo = new FluxoConfirmacaoPagina();
    const executar = vi.fn();
    fluxo.solicitar({ titulo: 'Sair', mensagem: '', confirmar: 'Sair', executar });

    fluxo.cancelar();
    fluxo.executar();

    expect(fluxo.atual()).toBeNull();
    expect(executar).not.toHaveBeenCalled();
  });

  it('limpa o pedido antes de executar a ação e não a repete', () => {
    const fluxo = new FluxoConfirmacaoPagina();
    const executar = vi.fn(() => expect(fluxo.atual()).toBeNull());
    fluxo.solicitar({ titulo: 'Excluir', mensagem: '', confirmar: 'Excluir', executar });

    fluxo.executar();
    fluxo.executar();

    expect(executar).toHaveBeenCalledOnce();
  });
});
