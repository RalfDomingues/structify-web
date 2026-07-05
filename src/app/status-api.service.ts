import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';

import { environment } from '../environments/environment';

export interface RespostaHealth {
  status: string;
  aplicacao: string;
}

@Injectable({
  providedIn: 'root',
})
export class StatusApiService {
  private readonly http = inject(HttpClient);
  private readonly apiUrl = environment.apiUrl;

  verificar(): Observable<RespostaHealth> {
    return this.http.get<RespostaHealth>(`${this.apiUrl}/api/health`);
  }
}
