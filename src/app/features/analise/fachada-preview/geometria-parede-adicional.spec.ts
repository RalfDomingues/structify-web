import { coordenadaFaceParede, limitarRetanguloNaFace, posicionarRetanguloForaDasReservas,
  projetarParedePerpendicular } from './geometria-parede-adicional';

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

  it('impede que a seção atravesse as reservas laterais das aberturas', () => {
    const reservas = [{ inicio: 1.1, fim: 2.9 }, { inicio: 4, fim: 5 }];
    expect(posicionarRetanguloForaDasReservas(2, 0.1, 0, 8, reservas)).toBeCloseTo(2.95);
    expect(posicionarRetanguloForaDasReservas(3.5, 0.1, 0, 8, reservas)).toBe(3.5);
    expect(posicionarRetanguloForaDasReservas(4.5, 0.1, 0, 8, reservas)).toBeCloseTo(3.95);
  });

  it('permite sair de um trecho e chegar ao pilar sem ocupar a abertura', () => {
    const reservas = [{ inicio: 1.1, fim: 2.9 }, { inicio: 4, fim: 5 }];
    expect(posicionarRetanguloForaDasReservas(1.5, 0.1, 0, 8, reservas)).toBeCloseTo(1.05);
    expect(posicionarRetanguloForaDasReservas(3.5, 0.1, 0, 8, reservas)).toBe(3.5);
    expect(posicionarRetanguloForaDasReservas(7.9, 0.1, 0, 8, reservas)).toBe(7.9);
  });

  it('alinha a seção às duas faces reais da parede e dos pilares', () => {
    expect(coordenadaFaceParede(0.09, 1)).toBeCloseTo(0.045);
    expect(coordenadaFaceParede(0.09, -1)).toBeCloseTo(-0.045);
    expect(coordenadaFaceParede(0.19, 1)).toBeCloseTo(0.095);
    expect(coordenadaFaceParede(0.19, -1)).toBeCloseTo(-0.095);
  });

  it('aceita uma face estreita de pilar e rejeita a face ocupada por reserva', () => {
    expect(posicionarRetanguloForaDasReservas(0.1, 0.09, 0, 0.14, []))
      .toBeCloseTo(0.095);
    expect(posicionarRetanguloForaDasReservas(1.5, 0.1, 1.4, 1.6,
      [{ inicio: 1.35, fim: 1.65 }])).toBeNull();
  });
});
