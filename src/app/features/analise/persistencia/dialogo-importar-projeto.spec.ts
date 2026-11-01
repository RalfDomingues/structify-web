import { TestBed } from '@angular/core/testing';
import { DialogoImportarProjetoComponent } from './dialogo-importar-projeto';

describe('DialogoImportarProjetoComponent', () => {
  it('emite o nome aparado ao confirmar', async () => {
    const fixture = TestBed.createComponent(DialogoImportarProjetoComponent);
    const confirmar = vi.fn();
    fixture.componentInstance.confirmar.subscribe(confirmar);
    fixture.componentRef.setInput('aberto', true);
    fixture.componentRef.setInput('nomeProjeto', '  Projeto importado  ');
    await fixture.whenStable();
    fixture.detectChanges();

    const botao = fixture.nativeElement.querySelector(
      '.botao-confirmar-importacao',
    ) as HTMLButtonElement;
    expect(botao.disabled).toBe(false);
    botao.click();

    expect(confirmar).toHaveBeenCalledExactlyOnceWith('Projeto importado');
  });

  it('emite a alteração do nome digitado para o componente pai', async () => {
    const fixture = TestBed.createComponent(DialogoImportarProjetoComponent);
    const nomeAlterado = vi.fn();
    fixture.componentInstance.nomeProjetoChange.subscribe(nomeAlterado);
    fixture.componentRef.setInput('aberto', true);
    fixture.componentRef.setInput('nomeProjeto', 'Nome inicial');
    await fixture.whenStable();
    fixture.detectChanges();

    const campo = fixture.nativeElement.querySelector(
      '#nome-projeto-importado',
    ) as HTMLInputElement;
    campo.value = '  Nome novo  ';
    campo.dispatchEvent(new Event('input', { bubbles: true }));
    await fixture.whenStable();

    expect(nomeAlterado).toHaveBeenCalledWith('  Nome novo  ');
  });
  it('impede confirmação quando o nome está vazio ou só contém espaços', async () => {
    const fixture = TestBed.createComponent(DialogoImportarProjetoComponent);
    const confirmar = vi.fn();
    fixture.componentInstance.confirmar.subscribe(confirmar);
    fixture.componentRef.setInput('aberto', true);
    fixture.componentRef.setInput('nomeProjeto', '   ');
    await fixture.whenStable();
    fixture.detectChanges();

    const botao = fixture.nativeElement.querySelector(
      '.botao-confirmar-importacao',
    ) as HTMLButtonElement;
    expect(botao.disabled).toBe(true);
    botao.click();

    expect(confirmar).not.toHaveBeenCalled();
  });

  it('cancela pelo fundo, mas não por um clique dentro do diálogo', async () => {
    const fixture = TestBed.createComponent(DialogoImportarProjetoComponent);
    const cancelar = vi.fn();
    fixture.componentInstance.cancelar.subscribe(cancelar);
    fixture.componentRef.setInput('aberto', true);
    await fixture.whenStable();
    fixture.detectChanges();

    const dialogo = fixture.nativeElement.querySelector('.modal-importacao') as HTMLElement;
    const fundo = fixture.nativeElement.querySelector('.fundo-modal-importacao') as HTMLElement;
    dialogo.click();
    expect(cancelar).not.toHaveBeenCalled();
    fundo.click();

    expect(cancelar).toHaveBeenCalledOnce();
  });
  it('bloqueia cancelar pelo botão e pelo fundo enquanto importa', async () => {
    const fixture = TestBed.createComponent(DialogoImportarProjetoComponent);
    const cancelar = vi.fn();
    fixture.componentInstance.cancelar.subscribe(cancelar);
    fixture.componentRef.setInput('aberto', true);
    fixture.componentRef.setInput('importando', true);
    fixture.componentRef.setInput('nomeProjeto', 'Projeto');
    await fixture.whenStable();
    fixture.detectChanges();

    const botao = fixture.nativeElement.querySelector(
      '.botao-cancelar-importacao',
    ) as HTMLButtonElement;
    const fundo = fixture.nativeElement.querySelector('.fundo-modal-importacao') as HTMLDivElement;
    expect(botao.disabled).toBe(true);
    botao.click();
    fundo.click();

    expect(cancelar).not.toHaveBeenCalled();
  });
});
