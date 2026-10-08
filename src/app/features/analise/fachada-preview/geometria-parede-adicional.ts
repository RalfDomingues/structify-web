export function projetarParedePerpendicular(
  eixoDaFace: 'X' | 'Z', inicioX: number, inicioZ: number,
  sentido: -1 | 1, comprimento: number,
): { eixo: 'X' | 'Z'; fimX: number; fimZ: number } {
  return eixoDaFace === 'X'
    ? { eixo: 'Z', fimX: inicioX + sentido * comprimento, fimZ: inicioZ }
    : { eixo: 'X', fimX: inicioX, fimZ: inicioZ + sentido * comprimento };
}

export function limitarRetanguloNaFace(
  centro: number, espessura: number, minimo: number, maximo: number,
): number {
  if (maximo - minimo <= espessura) return (minimo + maximo) / 2;
  return Math.max(minimo + espessura / 2, Math.min(maximo - espessura / 2, centro));
}
