import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { map, Observable } from 'rxjs';

import { obterConfiguracaoStructify } from './configuracao-api';
import {
  AnaliseGeometricaRequest,
  AnaliseGeometricaResponse,
  AnaliseGeometricaLoteItemResponse,
  PilarCompartilhadoRequest,
  ResultadoPilar,
  MaterialDisponivel,
  SolicitacoesVigasCompartilhadasRequest,
  SolicitacoesVigasCompartilhadasResponse,
} from './analise-geometrica.models';

@Injectable({
  providedIn: 'root',
})
export class AnaliseGeometricaService {
  private readonly http = inject(HttpClient);
  private readonly apiUrl = obterConfiguracaoStructify().apiUrl;

  analisar(request: AnaliseGeometricaRequest): Observable<AnaliseGeometricaResponse> {
    return this.http.post<AnaliseGeometricaResponse>(
      `${this.apiUrl}/api/analises-geometricas`,
      request,
    );
  }

  analisarLote(
    requests: AnaliseGeometricaRequest[],
  ): Observable<AnaliseGeometricaLoteItemResponse[]> {
    return this.http
      .post<{
        resultados: AnaliseGeometricaLoteItemResponse[];
      }>(`${this.apiUrl}/api/analises-geometricas/lote`, { analises: requests })
      .pipe(map((resposta) => resposta.resultados));
  }

  calcularSolicitacoesVigasCompartilhadas(
    request: SolicitacoesVigasCompartilhadasRequest,
  ): Observable<SolicitacoesVigasCompartilhadasResponse> {
    return this.http.post<SolicitacoesVigasCompartilhadasResponse>(
      `${this.apiUrl}/api/vigas-compartilhadas/solicitacoes`,
      request,
    );
  }

  calcularPilarCompartilhado(request: PilarCompartilhadoRequest): Observable<ResultadoPilar> {
    return this.http.post<ResultadoPilar>(
      `${this.apiUrl}/api/pilares-compartilhados/predimensionamento`,
      request,
    );
  }

  calcularPilaresCompartilhadosLote(
    requests: PilarCompartilhadoRequest[],
  ): Observable<ResultadoPilar[]> {
    return this.http.post<ResultadoPilar[]>(
      `${this.apiUrl}/api/pilares-compartilhados/predimensionamento/lote`,
      { analises: requests },
    );
  }

  listarMateriais(): Observable<MaterialDisponivel[]> {
    return this.http.get<MaterialDisponivel[]>(`${this.apiUrl}/api/materiais`);
  }
}
