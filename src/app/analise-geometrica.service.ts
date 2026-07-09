import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';

import { environment } from '../environments/environment';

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
}

export interface EstimativaMaterial {
  codigoMaterial: string;
  nomeMaterial: string;
  quantidade: number;
  unidade: string;
  percentualPerda: number;
  memoriaCalculo: string;
}

export interface MaterialDisponivel {
  codigo: string;
  nome: string;
  unidadeEstimativa: string;
  percentualPerda: number;
}

export type TipoAbertura = 'PORTA' | 'JANELA';

@Injectable({
  providedIn: 'root',
})
export class AnaliseGeometricaService {
  private readonly http = inject(HttpClient);
  private readonly apiUrl = environment.apiUrl;

  analisar(request: AnaliseGeometricaRequest): Observable<AnaliseGeometricaResponse> {
    return this.http.post<AnaliseGeometricaResponse>(`${this.apiUrl}/api/analises-geometricas`, request);
  }

  listarMateriais(): Observable<MaterialDisponivel[]> {
    return this.http.get<MaterialDisponivel[]>(`${this.apiUrl}/api/materiais`);
  }
}
