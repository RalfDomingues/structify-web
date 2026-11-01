import type {
  AnaliseGeometricaResponse,
  SolicitacoesVigasCompartilhadasResponse,
} from '../../../core/api/analise-geometrica.models';
import type { MalhaApoiosLaje } from '../../analise/casa/apoios-laje-casa';

export interface LajeCompartilhada {
  comprimento: number;
  profundidade: number;
  espessura: number;
  altura: number;
  espessuraParede: number;
  madeira: boolean;
  malhaApoios?: MalhaApoiosLaje | null;
  resultado?: AnaliseGeometricaResponse | null;
  solicitacoesVigasCompartilhadas?: SolicitacoesVigasCompartilhadasResponse | null;
}
