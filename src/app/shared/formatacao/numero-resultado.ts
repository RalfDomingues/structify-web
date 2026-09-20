/** Formata somente a apresentação; o número original continua disponível para os cálculos. */
export function formatarNumeroResultado(valor: number): string {
  if (!Number.isFinite(valor)) return '—';
  const centesimos = Math.ceil(valor * 100 - 1e-9);
  return (centesimos === 0 ? 0 : centesimos / 100).toLocaleString('pt-BR', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}
