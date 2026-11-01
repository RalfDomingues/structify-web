import { TestBed } from '@angular/core/testing';
import { ControlesEditorFachada3dComponent } from './controles-editor-fachada-3d';

describe('ControlesEditorFachada3dComponent', () => {
  it('emite ferramenta escolhida e reflete aria-pressed da ferramenta ativa', async () => {
    const fixture = TestBed.createComponent(ControlesEditorFachada3dComponent);
    const ferramentaEscolhida = vi.fn();
    fixture.componentInstance.ferramentaEscolhida.subscribe(ferramentaEscolhida);
    fixture.componentRef.setInput('ferramenta', 'JANELA');
    await fixture.whenStable();

    const raiz = fixture.nativeElement as HTMLElement;
    const janela = raiz.querySelector<HTMLButtonElement>('button[aria-pressed="true"]')!;
    expect(janela.textContent?.trim()).toBe('Inserir janela');
    const porta = [...raiz.querySelectorAll<HTMLButtonElement>('button')].find(
      (botao) => botao.textContent?.trim() === 'Inserir porta',
    )!;
    expect(porta.getAttribute('aria-pressed')).toBe('false');
    porta.click();
    expect(ferramentaEscolhida).toHaveBeenCalledExactlyOnceWith('PORTA');
  });

  it('desabilita adicionar parede durante prévia e anuncia o toggle da laje', async () => {
    const fixture = TestBed.createComponent(ControlesEditorFachada3dComponent);
    const adicionarParede = vi.fn();
    const alternarLaje = vi.fn();
    fixture.componentInstance.adicionarParede.subscribe(adicionarParede);
    fixture.componentInstance.alternarLaje.subscribe(alternarLaje);
    fixture.componentRef.setInput('adicionandoParede', true);
    fixture.componentRef.setInput('lajeConfigurada', true);
    fixture.componentRef.setInput('lajeVisivel', false);
    await fixture.whenStable();

    const raiz = fixture.nativeElement as HTMLElement;
    const adicionar = [...raiz.querySelectorAll<HTMLButtonElement>('button')].find(
      (botao) => botao.textContent?.trim() === 'Adicionar parede',
    )!;
    const laje = raiz.querySelector<HTMLButtonElement>('[aria-label="Mostrar laje na vista 3D"]')!;
    expect(adicionar.disabled).toBe(true);
    expect(laje.getAttribute('aria-pressed')).toBe('false');
    expect(laje.textContent).toContain('Mostrar laje');
    adicionar.click();
    laje.click();
    expect(adicionarParede).not.toHaveBeenCalled();
    expect(alternarLaje).toHaveBeenCalledOnce();
  });

  it('apresenta confirmar e descartar durante início de parede e emite ambos comandos', async () => {
    const fixture = TestBed.createComponent(ControlesEditorFachada3dComponent);
    const confirmarParede = vi.fn();
    const descartarPrevia = vi.fn();
    fixture.componentInstance.confirmarParede.subscribe(confirmarParede);
    fixture.componentInstance.descartarPrevia.subscribe(descartarPrevia);
    fixture.componentRef.setInput('adicionandoParede', true);
    fixture.componentRef.setInput('inicioParede', true);
    await fixture.whenStable();

    const raiz = fixture.nativeElement as HTMLElement;
    const confirmar = [...raiz.querySelectorAll<HTMLButtonElement>('button')].find(
      (botao) => botao.textContent?.trim() === 'Confirmar parede',
    )!;
    const descartar = [...raiz.querySelectorAll<HTMLButtonElement>('button')].find(
      (botao) => botao.textContent?.trim() === 'Descartar prévia',
    )!;
    confirmar.click();
    descartar.click();
    expect(confirmarParede).toHaveBeenCalledOnce();
    expect(descartarPrevia).toHaveBeenCalledOnce();
  });

  it('oferece alinhamento apenas quando possível e separa exclusão de parede e abertura', async () => {
    const fixture = TestBed.createComponent(ControlesEditorFachada3dComponent);
    const alinharParede = vi.fn();
    const excluirParedeSelecionada = vi.fn();
    const excluirAbertura = vi.fn();
    fixture.componentInstance.alinharParede.subscribe(alinharParede);
    fixture.componentInstance.excluirParedeSelecionada.subscribe(excluirParedeSelecionada);
    fixture.componentInstance.excluirAbertura.subscribe(excluirAbertura);
    fixture.componentRef.setInput('paredeSelecionada', true);
    fixture.componentRef.setInput('podeAlinharParede', true);
    fixture.componentRef.setInput('aberturaSelecionada', true);
    await fixture.whenStable();

    const raiz = fixture.nativeElement as HTMLElement;
    const rotulo = (nome: string) =>
      [...raiz.querySelectorAll<HTMLButtonElement>('button')].find(
        (botao) => botao.textContent?.trim() === nome,
      )!;
    expect(rotulo('Excluir parede selecionada')).toBeTruthy();
    expect(raiz.querySelector('button.excluir')?.textContent).toContain(
      'Excluir parede selecionada',
    );
    expect(
      [...raiz.querySelectorAll<HTMLButtonElement>('button')].some(
        (botao) => botao.textContent?.trim() === 'Excluir parede',
      ),
    ).toBe(false);
    rotulo('Alinhar topo à laje').click();
    rotulo('Excluir parede selecionada').click();
    rotulo('Excluir abertura').click();
    expect(alinharParede).toHaveBeenCalledOnce();
    expect(excluirParedeSelecionada).toHaveBeenCalledOnce();
    expect(excluirAbertura).toHaveBeenCalledOnce();
  });

  it('permite excluir a parede principal somente sem paredes adicionais ou prévia', async () => {
    const fixture = TestBed.createComponent(ControlesEditorFachada3dComponent);
    const excluirParedePrincipal = vi.fn();
    fixture.componentInstance.excluirParedePrincipal.subscribe(excluirParedePrincipal);
    await fixture.whenStable();

    const raiz = fixture.nativeElement as HTMLElement;
    const excluir = [...raiz.querySelectorAll<HTMLButtonElement>('button')].find(
      (botao) => botao.textContent?.trim() === 'Excluir parede',
    )!;
    excluir.click();
    expect(excluirParedePrincipal).toHaveBeenCalledOnce();

    fixture.componentRef.setInput('quantidadeParedes', 1);
    await fixture.whenStable();
    expect(
      [...raiz.querySelectorAll<HTMLButtonElement>('button')].some(
        (botao) => botao.textContent?.trim() === 'Excluir parede',
      ),
    ).toBe(false);
  });
});
