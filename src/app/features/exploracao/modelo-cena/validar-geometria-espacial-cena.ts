import type { GeometriaEspacialCena } from './modelo-cena';

export function geometriaEspacialValida(geometria: GeometriaEspacialCena): boolean {
  return (
    [
      geometria.x,
      geometria.y,
      geometria.z,
      geometria.comprimento,
      geometria.altura,
      geometria.profundidade,
    ].every(Number.isFinite) &&
    geometria.comprimento > 0 &&
    geometria.altura > 0 &&
    geometria.profundidade > 0
  );
}
