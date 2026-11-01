import { TestBed } from '@angular/core/testing';
import { MenuContextoFachada3dComponent } from './menu-contexto-fachada-3d';

describe('MenuContextoFachada3dComponent', () => {
  it('oferece inserções e exclusão da parede principal pelos outputs corretos', async () => {
    const fixture = TestBed.createComponent(MenuContextoFachada3dComponent);
    const adicionarParede = vi.fn();
    const inserirAbertura = vi.fn();
    const excluirAlvo = vi.fn();
    fixture.componentInstance.adicionarParede.subscribe(adicionarParede);
    fixture.componentInstance.inserirAbertura.subscribe(inserirAbertura);
    fixture.componentInstance.excluirAlvo.subscribe(excluirAlvo);
    fixture.componentRef.setInput('menu', {
      alvo: 'PAREDE',
      x: 20,
      y: 30,
      origemX: 20,
      origemY: 30,
      centroHorizontal: 2,
      centroVertical: 1,
    });
    await fixture.whenStable();

    const raiz = fixture.nativeElement as HTMLElement;
    const itens = [...raiz.querySelectorAll<HTMLButtonElement>('[role="menuitem"]')];
    expect(itens.map((item) => item.textContent?.trim())).toEqual([
      'Adicionar parede',
      'Inserir porta',
      'Inserir janela',
      'Excluir parede',
    ]);
    itens[0].click();
    itens[1].click();
    itens[2].click();
    itens[3].click();

    expect(adicionarParede).toHaveBeenCalledOnce();
    expect(inserirAbertura.mock.calls).toEqual([['PORTA'], ['JANELA']]);
    expect(excluirAlvo).toHaveBeenCalledOnce();
  });

  it('identifica a parede adicional e oferece as mesmas operações de edição', async () => {
    const fixture = TestBed.createComponent(MenuContextoFachada3dComponent);
    fixture.componentRef.setInput('menu', {
      alvo: 'PAREDE_ADICIONAL',
      x: 0,
      y: 0,
      origemX: 0,
      origemY: 0,
      id: 27,
      centroHorizontal: 1,
      centroVertical: 1,
    });
    await fixture.whenStable();

    const itens = [
      ...(fixture.nativeElement as HTMLElement).querySelectorAll<HTMLButtonElement>(
        '[role="menuitem"]',
      ),
    ];
    expect(itens.map((item) => item.textContent?.trim())).toEqual([
      'Adicionar parede',
      'Inserir porta',
      'Inserir janela',
      'Excluir parede 27',
    ]);
  });

  it('para apoio só permite adicionar parede, sem excluir o apoio ou inserir abertura', async () => {
    const fixture = TestBed.createComponent(MenuContextoFachada3dComponent);
    fixture.componentRef.setInput('menu', { alvo: 'APOIO', x: 0, y: 0, origemX: 0, origemY: 0 });
    await fixture.whenStable();

    const itens = [
      ...(fixture.nativeElement as HTMLElement).querySelectorAll<HTMLButtonElement>(
        '[role="menuitem"]',
      ),
    ];
    expect(itens.map((item) => item.textContent?.trim())).toEqual(['Adicionar parede']);
  });

  it.each([
    { alvo: 'ABERTURA', x: 0, y: 0, indice: 2 },
    { alvo: 'ABERTURA_ADICIONAL', x: 0, y: 0, id: 27, indice: 3 },
  ] as const)('para $alvo oferece apenas excluir abertura', async (menu) => {
    const fixture = TestBed.createComponent(MenuContextoFachada3dComponent);
    fixture.componentRef.setInput('menu', menu);
    const excluirAlvo = vi.fn();
    fixture.componentInstance.excluirAlvo.subscribe(excluirAlvo);
    await fixture.whenStable();

    const raiz = fixture.nativeElement as HTMLElement;
    const itens = [...raiz.querySelectorAll<HTMLButtonElement>('[role="menuitem"]')];
    expect(itens.map((item) => item.textContent?.trim())).toEqual(['Excluir abertura']);
    itens[0].click();
    expect(excluirAlvo).toHaveBeenCalledOnce();
    expect(raiz.querySelectorAll('[role="menuitem"]').length).toBe(1);
  });
});
