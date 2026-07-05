import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';

import { environment } from '../environments/environment';

export interface AnaliseGeometricaRequest {
  comprimento: number;
  altura: number;
  espessura: number;
}

export interface AnaliseGeometricaResponse {
  area: number;
  volume: number;
}

@Injectable({
  providedIn: 'root',
})
export class AnaliseGeometricaService {
  private readonly http = inject(HttpClient);
  private readonly apiUrl = environment.apiUrl;

  analisar(request: AnaliseGeometricaRequest): Observable<AnaliseGeometricaResponse> {
    return this.http.post<AnaliseGeometricaResponse>(`${this.apiUrl}/api/analises-geometricas`, request);
  }
}
