import { projetarAberturasFachada, projetarPilaresFachada } from './projetar-fachada';

describe('projetar fachada', () => {
  it('projeta abertura posicionada e sua reserva técnica na escala da parede', () => {
    const [abertura] = projetarAberturasFachada(
      [
        {
          tipo: 'JANELA',
          largura: 1,
          altura: 1,
          quantidade: 1,
          centroHorizontal: 2,
          distanciaPiso: 1,
          indiceControle: 0,
        },
      ],
      4,
      3,
      true,
    );

    expect(abertura.estilo['width']).toBe('25%');
    expect(abertura.estilo['left']).toBe('37.5%');
    expect(Number.parseFloat(abertura.estilo['height'])).toBeCloseTo(100 / 3);
    expect(Number.parseFloat(abertura.estilo['bottom'])).toBeCloseTo(100 / 3);
    expect(Number.parseFloat(abertura.estiloZonaReserva['width'])).toBeGreaterThan(25);
    expect(Number.parseFloat(abertura.estiloZonaReserva['height'])).toBeGreaterThan(100 / 3);
    expect(abertura.reservaElementosLocais?.esquerda).toBeCloseTo(1.1);
    expect(abertura.reservaElementosLocais?.base).toBeCloseTo(0.9);
    expect(abertura.reservaElementosLocais?.largura).toBeCloseTo(1.8);
    expect(abertura.reservaElementosLocais?.altura).toBeCloseTo(1.2);
  });

  it('não amplia a reserva local de aberturas da parede de madeira', () => {
    const [abertura] = projetarAberturasFachada(
      [
        {
          tipo: 'PORTA',
          largura: 1,
          altura: 2,
          quantidade: 1,
          centroHorizontal: 1.5,
          distanciaPiso: 0,
          indiceControle: 0,
        },
      ],
      3,
      3,
      false,
    );

    expect(abertura.estiloZonaReserva).toEqual(abertura.estilo);
    expect(abertura.reservaElementosLocais).toBeNull();
  });

  it('não desenha a reserva local quando a abertura excede o limite aplicável', () => {
    const [abertura] = projetarAberturasFachada(
      [
        {
          tipo: 'JANELA',
          largura: 1.6,
          altura: 1,
          quantidade: 1,
          centroHorizontal: 2,
          distanciaPiso: 1,
          indiceControle: 0,
        },
      ],
      4,
      3,
      true,
    );

    expect(abertura.reservaElementosLocais).toBeNull();
  });

  it('projeta faixas estruturais preservando posição e largura', () => {
    const [faixa] = projetarPilaresFachada([{ inicio: 1, fim: 1.2 }], 4);

    expect(faixa.indice).toBe(1);
    expect(Number.parseFloat(faixa.estilo['width'])).toBeCloseTo(5, 10);
    expect(faixa.estilo['left']).toBe('25%');
  });
});
