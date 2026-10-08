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

export function posicionarRetanguloForaDasReservas(
  centro: number, espessura: number, minimo: number, maximo: number,
  reservas: { inicio: number; fim: number }[],
): number | null {
  const metade = espessura / 2;
  const primeiroCentro = minimo + metade;
  const ultimoCentro = maximo - metade;
  if (primeiroCentro > ultimoCentro) return null;
  const proibidas = reservas
    .map(({ inicio, fim }) => ({ inicio: inicio - metade, fim: fim + metade }))
    .filter(({ inicio, fim }) => fim > primeiroCentro && inicio < ultimoCentro)
    .sort((a, b) => a.inicio - b.inicio);
  const livres: { inicio: number; fim: number }[] = [];
  let cursor = primeiroCentro;
  for (const faixa of proibidas) {
    if (faixa.inicio >= cursor) livres.push({ inicio: cursor, fim: Math.min(faixa.inicio, ultimoCentro) });
    cursor = Math.max(cursor, faixa.fim);
    if (cursor > ultimoCentro) break;
  }
  if (cursor <= ultimoCentro)
    livres.push({ inicio: cursor, fim: ultimoCentro });
  if (!livres.length) return null;
  return livres.reduce((melhor, faixa) => {
    const candidato = Math.max(faixa.inicio, Math.min(faixa.fim, centro));
    return Math.abs(candidato - centro) < Math.abs(melhor - centro) ? candidato : melhor;
  }, Math.max(livres[0].inicio, Math.min(livres[0].fim, centro)));
}

export function coordenadaFaceParede(espessuraParede: number, normalZ: number): number {
  return (normalZ >= 0 ? 1 : -1) * espessuraParede / 2;
}
