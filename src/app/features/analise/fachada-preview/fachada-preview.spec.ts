import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';

import { EditorFachada3dComponent } from './editor-fachada-3d';
import { FachadaPreviewComponent } from './fachada-preview';

describe('FachadaPreviewComponent', () => {
  function criarComponente() {
    const fixture = TestBed.createComponent(FachadaPreviewComponent);
    const entradas = {
      preverPosicaoAbertura: (_indice: number, centro: number, base: number) => ({ centro, base }),
      podeInserirAberturaNoPonto: () => true,
      modelo: {
        contextoProjeto: 'projeto:versao',
        avisoEdicao: '',
        visualizacaoValida: true, paredeMadeira: false, paredeConcreto: false, proporcaoParede: '2 / 1',
        aberturas: [{ tipo: 'PORTA' as const, indiceControle: 0, largura: .8, altura: 2.1,
          centroHorizontal: 2, distanciaPiso: 0, reservaElementosLocais: null, estiloZonaReserva: {}, estilo: {},
          identificacao: 'Porta 1', posicao: '1 m', distanciaPisoFormatada: '0 m' }],
        pilares: [], lajeConfigurada: false, alturaLaje: '0%', vigaConfigurada: false,
        pilarConfigurado: false, nomeMaterial: 'Bloco cerâmico', espessura: '9 cm',
        comprimentoParede: 4, alturaParede: 3, espessuraMetros: .14,
        larguraVigaMetros: .45, profundidadeLajeMetros: 2, espessuraLajeMetros: .15,
      },
    };
    Object.entries(entradas).forEach(([nome, valor]) => fixture.componentRef.setInput(nome, valor));
    fixture.detectChanges();
    return fixture;
  }

  it('deve apresentar o modelo visual recebido', () => {
    const fixture = criarComponente();
    expect(fixture.nativeElement.textContent).toContain('Bloco cerâmico');
    expect(fixture.nativeElement.querySelectorAll('.abertura-visual')).toHaveLength(1);
  });

  it('alterna a edição entre as vistas 2D e 3D', async () => {
    const fixture = criarComponente();
    const alternador = fixture.nativeElement.querySelector('[aria-label="Modo de visualização"]');
    expect(alternador.textContent).toContain('Editar em 2D');
    expect(alternador.textContent).toContain('Editar em 3D');
    alternador.querySelectorAll('button')[1].click();
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    expect(fixture.componentInstance.modo3d()).toBe(true);
    expect(fixture.nativeElement.querySelector('app-editor-fachada-3d')).not.toBeNull();
  });

  it('encaminha as operações do editor 3D para os mesmos eventos do editor 2D', async () => {
    const fixture = criarComponente();
    const emitirInsercao = vi.spyOn(fixture.componentInstance.inserirAbertura, 'emit');
    const emitirExclusao = vi.spyOn(fixture.componentInstance.excluirAbertura, 'emit');
    const emitirPosicao = vi.spyOn(fixture.componentInstance.posicionarAbertura, 'emit');
    const emitirDimensoes = vi.spyOn(fixture.componentInstance.alterarDimensoes, 'emit');
    fixture.componentInstance.modo3d.set(true);
    fixture.detectChanges();
    await fixture.whenStable();
    const editor = fixture.debugElement.query(By.directive(EditorFachada3dComponent)).componentInstance as EditorFachada3dComponent;

    editor.inserirAbertura.emit({ tipo: 'JANELA', centroHorizontal: 2, centroVertical: 1.4 });
    editor.excluirAbertura.emit(0);
    editor.posicionarAbertura.emit({ indice: 0, centro: 2.2, base: .8 });
    editor.alterarDimensoes.emit({ alvo: 'PAREDE', indice: null, largura: 4.2, altura: 3 });

    expect(emitirInsercao).toHaveBeenCalledWith({ tipo: 'JANELA', centroHorizontal: 2, centroVertical: 1.4 });
    expect(emitirExclusao).toHaveBeenCalledWith(0);
    expect(emitirPosicao).toHaveBeenCalledWith({ indice: 0, centro: 2.2, base: .8 });
    expect(emitirDimensoes).toHaveBeenCalledWith({ alvo: 'PAREDE', indice: null, largura: 4.2, altura: 3 });
  });

  it('oferece inserção e exclusão pelo menu de contexto do editor 3D', async () => {
    const fixture = criarComponente();
    const emitirInsercao = vi.spyOn(fixture.componentInstance.inserirAbertura, 'emit');
    const emitirExclusao = vi.spyOn(fixture.componentInstance.excluirAbertura, 'emit');
    fixture.componentInstance.modo3d.set(true);
    fixture.detectChanges();
    await fixture.whenStable();
    const editor = fixture.debugElement.query(By.directive(EditorFachada3dComponent)).componentInstance as any;

    editor.menuContexto.set({ alvo: 'PAREDE', x: 20, y: 30, centroHorizontal: 1.4, centroVertical: 1.6 });
    fixture.detectChanges();
    (fixture.nativeElement as HTMLElement).querySelectorAll<HTMLButtonElement>('.menu-contexto button')[1].click();
    expect(emitirInsercao).toHaveBeenCalledWith({ tipo: 'JANELA', centroHorizontal: 1.4, centroVertical: 1.6 });
    expect(editor.menuContexto()).toBeNull();

    editor.menuContexto.set({ alvo: 'ABERTURA', x: 20, y: 30, indice: 0 });
    fixture.detectChanges();
    (fixture.nativeElement as HTMLElement).querySelector<HTMLButtonElement>('.menu-contexto button')!.click();
    expect(emitirExclusao).toHaveBeenCalledWith(0);
  });

  it('permite selecionar e mover uma abertura 3D pelo teclado sem usar o canvas', async () => {
    const fixture = criarComponente();
    const emitirPosicao = vi.spyOn(fixture.componentInstance.posicionarAbertura, 'emit');
    fixture.componentInstance.modo3d.set(true);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    const botao = fixture.nativeElement.querySelector('.lista-aberturas button') as HTMLButtonElement;
    botao.click();
    fixture.detectChanges();
    expect(botao.getAttribute('aria-pressed')).toBe('true');

    botao.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    expect(emitirPosicao).toHaveBeenCalledWith({ indice: 0, centro: 2.01, base: 0 });

    botao.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    fixture.detectChanges();
    expect(botao.getAttribute('aria-pressed')).toBe('false');
  });

  it('deve emitir a intenção de mover uma abertura pelo teclado', () => {
    const fixture = criarComponente();
    const emitir = vi.spyOn(fixture.componentInstance.posicionarAbertura, 'emit');
    fixture.nativeElement.querySelector('.abertura-visual').dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight' }));
    expect(emitir).toHaveBeenCalledWith({ indice: 0, centro: 2.01, base: 0 });
  });

  it('deve manter o menu local e emitir uma inserção com a posição escolhida', () => {
    const fixture = criarComponente();
    const parede = fixture.nativeElement.querySelector('.parede-visual') as HTMLElement;
    vi.spyOn(parede, 'getBoundingClientRect').mockReturnValue({
      left: 10, top: 20, right: 410, bottom: 320, width: 400, height: 300, x: 10, y: 20, toJSON: () => ({}),
    });
    const emitir = vi.spyOn(fixture.componentInstance.inserirAbertura, 'emit');

    fixture.componentInstance.abrirMenuParede(new MouseEvent('contextmenu', { clientX: 210, clientY: 170 }), parede);
    fixture.componentInstance.solicitarInsercao('JANELA');

    expect(emitir).toHaveBeenCalledWith({ tipo: 'JANELA', centroHorizontal: 2, centroVertical: 1.5 });
    expect(fixture.componentInstance.menuContexto()).toBeNull();
  });

  it('emite movimento pelo arraste do ponteiro e encerra o estado ao soltar', () => {
    const fixture = criarComponente();
    const parede = fixture.nativeElement.querySelector('.parede-visual') as HTMLElement;
    const abertura = fixture.nativeElement.querySelector('.abertura-visual') as HTMLElement;
    Object.defineProperty(parede, 'clientWidth', { value: 400 });
    Object.defineProperty(parede, 'clientHeight', { value: 300 });
    vi.spyOn(parede, 'getBoundingClientRect').mockReturnValue({
      left: 10, top: 20, right: 410, bottom: 320, width: 400, height: 300, x: 10, y: 20, toJSON: () => ({}),
    });
    abertura.setPointerCapture = vi.fn();
    const emitir = vi.spyOn(fixture.componentInstance.posicionarAbertura, 'emit');

    abertura.dispatchEvent(Object.assign(new MouseEvent('pointerdown', { bubbles: true, button: 0, clientX: 110, clientY: 100 }), { pointerId: 7 }));
    abertura.dispatchEvent(new MouseEvent('pointermove', { bubbles: true, clientX: 260, clientY: 150 }));
    abertura.dispatchEvent(new MouseEvent('pointerup', { bubbles: true }));

    expect(emitir).toHaveBeenCalledWith({ indice: 0, centro: 2.5, base: 0 });
    expect(fixture.componentInstance.arrastandoAbertura()).toBeNull();
  });

  it('emite alteração de dimensões a partir do arraste da alça', () => {
    const fixture = criarComponente();
    const parede = fixture.nativeElement.querySelector('.parede-visual') as HTMLElement;
    const alca = fixture.nativeElement.querySelector('.alca-abertura') as HTMLElement;
    Object.defineProperty(parede, 'clientWidth', { value: 400 });
    Object.defineProperty(parede, 'clientHeight', { value: 300 });
    alca.setPointerCapture = vi.fn();
    const emitir = vi.spyOn(fixture.componentInstance.alterarDimensoes, 'emit');

    alca.dispatchEvent(Object.assign(new MouseEvent('pointerdown', { bubbles: true, clientX: 100, clientY: 100 }), { pointerId: 8 }));
    alca.dispatchEvent(new MouseEvent('pointermove', { bubbles: true, clientX: 140, clientY: 70 }));

    expect(emitir).toHaveBeenCalledTimes(1);
    const dimensoes = emitir.mock.calls[0][0];
    expect(dimensoes).toMatchObject({ alvo: 'ABERTURA', indice: 0 });
    expect(dimensoes.largura).toBeCloseTo(1.2);
    expect(dimensoes.altura).toBeCloseTo(2.4);
  });
});
