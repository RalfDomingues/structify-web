import { arrastouComBotaoDireito, moverAbertura3d, redimensionarElemento3d } from './gestos-editor-3d';

describe('gestos do editor de fachada 3D', () => {
  it('diferencia clique direito do arraste de câmera', () => {
    expect(arrastouComBotaoDireito({ x: 100, y: 100 }, { x: 104, y: 104 })).toBe(false);
    expect(arrastouComBotaoDireito({ x: 100, y: 100 }, { x: 110, y: 100 })).toBe(true);
  });
  it('move janela nos dois eixos, preservando as cotas em metros', () => {
    expect(moverAbertura3d(2, 'JANELA', 3, 1.2, -.5, .3))
      .toEqual({ indice: 2, centro: 2.5, base: 1.5 });
  });

  it('mantém portas no piso durante o arraste vertical', () => {
    expect(moverAbertura3d(0, 'PORTA', 2, 0, .25, 2))
      .toEqual({ indice: 0, centro: 2.25, base: 0 });
  });

  it('redimensiona a parede e uma abertura usando deltas do mesmo plano', () => {
    expect(redimensionarElemento3d('PAREDE', null, 8, 3, 1, -.2))
      .toEqual({ alvo: 'PAREDE', indice: null, largura: 9, altura: 2.8 });
    expect(redimensionarElemento3d('ABERTURA', 1, 1.2, 1, .1, .2))
      .toEqual({ alvo: 'ABERTURA', indice: 1, largura: 1.3, altura: 1.2 });
  });
});
