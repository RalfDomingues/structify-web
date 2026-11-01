import { describe, expect, it } from 'vitest';
import type { GeometriaEspacialCena } from './modelo-cena';
import { geometriaEspacialValida } from './validar-geometria-espacial-cena';

const geometriaValida: GeometriaEspacialCena = {
  x: -2,
  y: 0,
  z: 3,
  comprimento: 4,
  altura: 2.5,
  profundidade: 0.12,
  esquematica: false,
};

describe('geometriaEspacialValida', () => {
  it('aceita coordenadas finitas inclusive negativas e dimensões positivas', () => {
    expect(geometriaEspacialValida(geometriaValida)).toBe(true);
  });

  it.each(['x', 'y', 'z'] as const)(
    'rejeita coordenada %s não finita sem invalidar as outras dimensões',
    (coordenada) => {
      expect(geometriaEspacialValida({ ...geometriaValida, [coordenada]: Number.NaN })).toBe(false);
      expect(
        geometriaEspacialValida({ ...geometriaValida, [coordenada]: Number.POSITIVE_INFINITY }),
      ).toBe(false);
    },
  );

  it.each(['comprimento', 'altura', 'profundidade'] as const)(
    'rejeita dimensão %s nula, negativa ou não finita',
    (dimensao) => {
      expect(geometriaEspacialValida({ ...geometriaValida, [dimensao]: 0 })).toBe(false);
      expect(geometriaEspacialValida({ ...geometriaValida, [dimensao]: -0.01 })).toBe(false);
      expect(
        geometriaEspacialValida({ ...geometriaValida, [dimensao]: Number.POSITIVE_INFINITY }),
      ).toBe(false);
    },
  );
});
