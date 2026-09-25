import { TestBed } from '@angular/core/testing';

import { FachadaPreviewComponent } from './fachada-preview';

describe('FachadaPreviewComponent', () => {
  function criarComponente() {
    const fixture = TestBed.createComponent(FachadaPreviewComponent);
    const entradas = {
      visualizacaoValida: true, paredeMadeira: false, paredeConcreto: false, proporcaoParede: '2 / 1',
      aberturas: [{ tipo: 'PORTA' as const, indiceControle: 0, largura: .8, altura: 2.1,
        centroHorizontal: 2, distanciaPiso: 0, estiloZonaReserva: {}, estilo: {} }],
      pilares: [], lajeConfigurada: false, alturaLaje: '0%', vigaConfigurada: false,
      pilarConfigurado: false, nomeMaterial: 'Bloco cerâmico', espessura: '9 cm',
      comprimentoParede: 4, alturaParede: 3,
      redimensionando: null, arrastandoAbertura: null,
      identificacaoAbertura: (indice: number) => `Porta ${indice + 1}`,
      posicaoAbertura: () => '1 m', distanciaPisoAbertura: () => '0 m',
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
});
