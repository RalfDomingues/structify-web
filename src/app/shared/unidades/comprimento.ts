export type UnidadeComprimento = 'm' | 'cm' | 'mm';

const FATORES_POR_UNIDADE: Record<UnidadeComprimento, number> = { m: 1, cm: 100, mm: 1000 };

export function converterParaMetros(valor: number, unidade: UnidadeComprimento): number {
  return valor / FATORES_POR_UNIDADE[unidade];
}

export function converterDeMetros(valor: number, unidade: UnidadeComprimento): number {
  return valor * FATORES_POR_UNIDADE[unidade];
}
