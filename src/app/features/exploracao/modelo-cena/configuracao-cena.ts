import { AberturaRequest } from '../../../core/api/analise-geometrica.models';

export interface ConfiguracaoCena {
  comprimento: number;
  altura: number;
  espessura: number;
  material: string;
  portas: number;
  janelas: number;
  aberturas?: AberturaRequest[];
  areaLaje?: number | null;
  comprimentoLaje?: number | null;
  larguraLaje?: number | null;
  espessuraLaje?: number | null;
}
