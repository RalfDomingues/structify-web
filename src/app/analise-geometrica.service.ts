import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';

import { obterConfiguracaoStructify } from './configuracao-api';

export interface AnaliseGeometricaRequest {
  comprimento: number;
  altura: number;
  espessura: number;
  codigoMaterial: string;
  aberturas: AberturaRequest[];
}

export interface AberturaRequest {
  tipo: TipoAbertura;
  largura: number;
  altura: number;
  quantidade: number;
}

export interface AnaliseGeometricaResponse {
  area: number;
  volume: number;
  areaBruta: number;
  areaPortas: number;
  areaJanelas: number;
  areaAberturas: number;
  areaLiquida: number;
  memoriaCalculoAberturas: string;
  estimativaMaterial: EstimativaMaterial;
  resultadosRegrasTecnicas: ResultadoRegraTecnica[];
}

export interface ResultadoRegraTecnica {
  codigoRegra: string;
  nome: string;
  nivel: NivelResultadoRegra;
  aplicavel: boolean;
  mensagem: string;
  valor: number | null;
  unidade: string;
  memoriaCalculo: string | null;
  fonte: string;
  limitacoes: string;
  versao: string;
  interpretacao: string;
  motivoAplicabilidade: string;
  referenciaAtualRelacionada: string;
}

export type NivelResultadoRegra = 'INFORMACAO' | 'ATENCAO' | 'ALERTA' | 'ENTRADA_INVALIDA';

export interface EstimativaMaterial {
  codigoMaterial: string;
  nomeMaterial: string;
  quantidade: number;
  unidade: string;
  percentualPerda: number;
  memoriaCalculo: string;
  componentes?: EstimativaComponente[];
  aplicavel: boolean;
  motivoNaoAplicabilidade: string;
	aviso: string;
}

export interface EstimativaComponente {
  componente: string;
  quantidade: number;
  unidade: string;
  memoriaCalculo: string;
}

export interface MaterialDisponivel {
  codigo: string;
  nome: string;
  sistemaConstrutivo?: 'ALVENARIA' | 'TABUA_E_MATA_JUNTA';
  unidadeEstimativa: string;
  percentualPerda: number;
  espessuraNominalMetros: number;
}

export type TipoAbertura = 'PORTA' | 'JANELA';

@Injectable({
  providedIn: 'root',
})
export class AnaliseGeometricaService {
  private readonly http = inject(HttpClient);
  private readonly apiUrl = obterConfiguracaoStructify().apiUrl;

  analisar(request: AnaliseGeometricaRequest): Observable<AnaliseGeometricaResponse> {
    return this.http.post<AnaliseGeometricaResponse>(`${this.apiUrl}/api/analises-geometricas`, request);
  }

  listarMateriais(): Observable<MaterialDisponivel[]> {
    return this.http.get<MaterialDisponivel[]>(`${this.apiUrl}/api/materiais`);
  }
}
