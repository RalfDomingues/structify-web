import { HttpClient } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import { Observable } from 'rxjs';

import { obterConfiguracaoStructify } from './configuracao-api';

export interface PerfilLocal {
  id: string;
  nome: string;
  criadoEm: string;
  atualizadoEm: string;
}

export interface ProjetoLocal {
  id: string;
  usuarioId: string;
  nome: string;
  arquivado: boolean;
  criadoEm: string;
  atualizadoEm: string;
}

const CHAVE_PERFIL = 'structify.perfilLocalId';

@Injectable({ providedIn: 'root' })
export class PerfisLocaisService {
  private readonly http = inject(HttpClient);
  private readonly url = `${obterConfiguracaoStructify().apiUrl}/api/perfis-locais`;
  readonly perfilAtualId = signal<string | null>(this.lerSelecao());

  listar(): Observable<PerfilLocal[]> {
    return this.http.get<PerfilLocal[]>(this.url);
  }

  criar(nome: string): Observable<PerfilLocal> {
    return this.http.post<PerfilLocal>(this.url, { nome });
  }

  renomear(id: string, nome: string): Observable<PerfilLocal> {
    return this.http.put<PerfilLocal>(`${this.url}/${id}`, { nome });
  }

  listarProjetos(perfilId: string): Observable<ProjetoLocal[]> {
    return this.http.get<ProjetoLocal[]>(`${this.url}/${perfilId}/projetos`);
  }

  criarProjeto(perfilId: string, nome: string): Observable<ProjetoLocal> {
    return this.http.post<ProjetoLocal>(`${this.url}/${perfilId}/projetos`, { nome });
  }

  renomearProjeto(perfilId: string, projetoId: string, nome: string): Observable<ProjetoLocal> {
    return this.http.put<ProjetoLocal>(`${this.url}/${perfilId}/projetos/${projetoId}`, { nome });
  }

  arquivarProjeto(perfilId: string, projetoId: string): Observable<void> {
    return this.http.post<void>(`${this.url}/${perfilId}/projetos/${projetoId}/arquivar`, {});
  }

  selecionar(id: string | null): void {
    this.perfilAtualId.set(id);
    try {
      if (id) globalThis.localStorage?.setItem(CHAVE_PERFIL, id);
      else globalThis.localStorage?.removeItem(CHAVE_PERFIL);
    } catch { /* Armazenamento indisponível: a seleção continua nesta sessão. */ }
  }

  private lerSelecao(): string | null {
    try { return globalThis.localStorage?.getItem(CHAVE_PERFIL) ?? null; }
    catch { return null; }
  }
}
