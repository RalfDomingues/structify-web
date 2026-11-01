import { TestBed } from '@angular/core/testing';
import { DialogoConfirmacaoPaginaComponent } from './dialogo-confirmacao-pagina';

describe('DialogoConfirmacaoPaginaComponent', () => {
  it('mostra o conteúdo e emite a confirmação solicitada', async () => {
    const fixture = TestBed.createComponent(DialogoConfirmacaoPaginaComponent);
    const confirmar = vi.fn();
    fixture.componentInstance.confirmar.subscribe(confirmar);
    fixture.componentRef.setInput('confirmacao', {
      titulo: 'Excluir projeto?',
      mensagem: 'Esta ação não pode ser desfeita.',
      confirmar: 'Excluir',
      perigosa: true,
    });
    await fixture.whenStable();

    expect(fixture.nativeElement.querySelector('[role="alertdialog"]')).not.toBeNull();
    expect(fixture.nativeElement.textContent).toContain('Excluir projeto?');
    expect(fixture.nativeElement.querySelector('.botao-perigo-confirmacao')).not.toBeNull();

    fixture.nativeElement.querySelector('.botao-perigo-confirmacao').click();
    expect(confirmar).toHaveBeenCalledOnce();
  });

  it('emite cancelamento pelo botão e ao pressionar Escape enquanto está aberto', async () => {
    const fixture = TestBed.createComponent(DialogoConfirmacaoPaginaComponent);
    const cancelar = vi.fn();
    fixture.componentInstance.cancelar.subscribe(cancelar);
    fixture.componentRef.setInput('confirmacao', {
      titulo: 'Sair?',
      mensagem: 'Descartar alterações?',
      confirmar: 'Sair',
    });
    await fixture.whenStable();

    fixture.nativeElement.querySelector('.botao-cancelar-confirmacao').click();
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));

    expect(cancelar).toHaveBeenCalledTimes(2);
  });

  it('fecha pelo fundo, mas não pelo conteúdo do diálogo', async () => {
    const fixture = TestBed.createComponent(DialogoConfirmacaoPaginaComponent);
    const cancelar = vi.fn();
    fixture.componentInstance.cancelar.subscribe(cancelar);
    fixture.componentRef.setInput('confirmacao', {
      titulo: 'Continuar?',
      mensagem: 'Confirme para prosseguir.',
      confirmar: 'Continuar',
    });
    await fixture.whenStable();

    fixture.nativeElement.querySelector('.modal-confirmacao-pagina').click();
    expect(cancelar).not.toHaveBeenCalled();

    fixture.nativeElement.querySelector('.fundo-confirmacao-pagina').click();
    expect(cancelar).toHaveBeenCalledOnce();
  });
});
