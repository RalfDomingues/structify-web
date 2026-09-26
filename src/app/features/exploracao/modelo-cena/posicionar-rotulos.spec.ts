import { posicionarRotulosDosPaineis } from './posicionar-rotulos';
import { ElementoCena } from './modelo-cena';

describe('posicionarRotulosDosPaineis', () => {
  it('escolhe uma posição interna livre de uma abertura', () => {
    const elementos = [
      { id: 'parede', tipo: 'PAREDE', rotulo: 'Parede', posicao: { x: 8, y: 18, largura: 84, altura: 50 }, resultados: [] },
      { id: 'janela', tipo: 'ABERTURA', rotulo: 'Janela', posicao: { x: 45, y: 22, largura: 10, altura: 10 }, resultados: [] },
    ] as ElementoCena[];
    posicionarRotulosDosPaineis(elementos);
    expect(elementos[0].posicaoRotulo).toEqual(expect.objectContaining({ externo: false }));
    expect(elementos[0].posicaoRotulo).not.toEqual(expect.objectContaining({ x: 50, y: 15 }));
  });
});
