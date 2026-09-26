import { TestBed } from '@angular/core/testing';

import { FachadaPreviewComponent } from './fachada-preview';

describe('FachadaPreviewComponent', () => {
  function criarComponente() {
    const fixture = TestBed.createComponent(FachadaPreviewComponent);
    const entradas = {
      modelo: {
        visualizacaoValida: true, paredeMadeira: false, paredeConcreto: false, proporcaoParede: '2 / 1',
        aberturas: [{ tipo: 'PORTA' as const, indiceControle: 0, largura: .8, altura: 2.1,
          centroHorizontal: 2, distanciaPiso: 0, estiloZonaReserva: {}, estilo: {},
          identificacao: 'Porta 1', posicao: '1 m', distanciaPisoFormatada: '0 m' }],
        pilares: [], lajeConfigurada: false, alturaLaje: '0%', vigaConfigurada: false,
        pilarConfigurado: false, nomeMaterial: 'Bloco cerâmico', espessura: '9 cm',
        comprimentoParede: 4, alturaParede: 3,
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
