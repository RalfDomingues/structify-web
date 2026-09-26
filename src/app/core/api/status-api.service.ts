import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';

import { obterConfiguracaoStructify } from './configuracao-api';

export interface RespostaHealth {
  status: string;
  aplicacao: string;
}

@Injectable({
  providedIn: 'root',
})
export class StatusApiService {
  private readonly http = inject(HttpClient);
  private readonly apiUrl = obterConfiguracaoStructify().apiUrl;

  verificar(): Observable<RespostaHealth> {
    return this.http.get<RespostaHealth>(`${this.apiUrl}/api/health`);
  }
}
