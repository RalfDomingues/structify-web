import { limitarRetanguloNaFace, projetarParedePerpendicular } from './geometria-parede-adicional';

describe('geometria da parede adicional', () => {
  it('projeta a parede perpendicular à face clicada nos dois sentidos', () => {
    expect(projetarParedePerpendicular('Z', 2, 0.075, 1, 3)).toEqual({
      eixo: 'X', fimX: 2, fimZ: 3.075,
    });
    expect(projetarParedePerpendicular('X', 8, 0, -1, 4)).toEqual({
      eixo: 'Z', fimX: 4, fimZ: 0,
    });
  });

  it('prende toda a seção do retângulo aos limites da face', () => {
    expect(limitarRetanguloNaFace(-1, 0.15, 0, 8)).toBe(0.075);
    expect(limitarRetanguloNaFace(9, 0.15, 0, 8)).toBe(7.925);
    expect(limitarRetanguloNaFace(4, 0.15, 0, 8)).toBe(4);
  });
});
