import type {
  AberturaRequest,
  AnaliseGeometricaResponse,
} from '../../core/api/analise-geometrica.models';

/** Resultado de mapeamento usado entre análise, apresentação e visualização. */
export interface ConfiguracaoAnalisada {
  comprimento: number;
  altura: number;
  espessura: number;
  material: string;
  portas: number;
  janelas: number;
  aberturas: AberturaRequest[];
  areaLaje?: number | null;
  comprimentoLaje?: number | null;
  larguraLaje?: number | null;
  espessuraLaje?: number | null;
}

/** Análise resultante de uma parede pertencente ao conjunto. */
export interface AnaliseParedeConjunto {
  id: number | null;
  rotulo: string;
  funcao?: 'APOIO' | 'VEDACAO';
  configuracao: ConfiguracaoAnalisada;
  resultado: AnaliseGeometricaResponse;
  avisos?: string[];
}
