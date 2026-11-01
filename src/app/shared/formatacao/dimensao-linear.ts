export interface DimensaoLinear {
  nome: string;
  metros: number;
}

export function formatarDimensaoLinear(metros: number): string {
  if (!Number.isFinite(metros)) return '—';
  if (metros === 0) return '0 m';
  const absoluto = Math.abs(metros);
  const [fator, unidade] = absoluto >= 1 ? [1, 'm'] : absoluto >= 0.01 ? [100, 'cm'] : [1000, 'mm'];
  const convertido = metros * fator;
  return `${convertido.toLocaleString('pt-BR', { maximumFractionDigits: 2 })} ${unidade}`;
}

export function formatarDimensoes(...dimensoes: DimensaoLinear[]): string {
  return dimensoes
    .map((dimensao) => `${dimensao.nome} ${formatarDimensaoLinear(dimensao.metros)}`)
    .join(' × ');
}
