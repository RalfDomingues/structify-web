/** Composição CAIXA/SINAPI para concreto C25: 1,103 m³ de insumo por m³ geométrico. */
export const COEFICIENTE_CONCRETO_C25_LITROS_POR_M3 = 1103;

export function consumoConcretoC25Litros(volumeGeometricoM3: number): number {
  return volumeGeometricoM3 * COEFICIENTE_CONCRETO_C25_LITROS_POR_M3;
}
