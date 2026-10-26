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

export interface SnapshotParedeProjeto {
  schemaVersion: 1;
  valores: Record<string, unknown>;
  aberturas: Array<Record<string, unknown>>;
}

export interface ParedeCasaProjeto {
  id: string;
  origemX: number;
  origemZ: number;
  orientacao: 0 | 90 | 180 | 270;
  valores: Record<string, unknown>;
  aberturas: Array<Record<string, unknown>>;
}

export interface SnapshotCasaProjeto {
  schemaVersion: 2;
  paredeAtivaId: string;
  paredes: ParedeCasaProjeto[];
}

export interface ParedeAdicionalProjeto {
  id: number;
  eixo: 'X' | 'Z';
  inicioX: number;
  inicioZ: number;
  fimX: number;
  fimZ: number;
  baseY: number;
  altura: number;
  espessura: number;
  sentido: -1 | 1;
  valores?: Record<string, unknown>;
  aberturas?: Array<Record<string, unknown>>;
}

export interface SnapshotParedesLivresProjeto {
  schemaVersion: 3;
  valores: Record<string, unknown>;
  aberturas: Array<Record<string, unknown>>;
  paredesAdicionais: ParedeAdicionalProjeto[];
}

export type SnapshotProjeto = SnapshotParedeProjeto | SnapshotCasaProjeto | SnapshotParedesLivresProjeto;

export interface VersaoProjeto {
  id: string;
  cenarioId: string;
  numeroVersao: number;
  versaoPaiId: string | null;
  autorId: string;
  formatoVersao: number;
  snapshot: SnapshotProjeto;
  criadoEm: string;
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

  excluirPerfil(id: string): Observable<void> {
    return this.http.delete<void>(`${this.url}/${id}`);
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

  excluirProjeto(perfilId: string, projetoId: string): Observable<void> {
    return this.http.delete<void>(`${this.url}/${perfilId}/projetos/${projetoId}`);
  }

  arquivarProjeto(perfilId: string, projetoId: string): Observable<void> {
    return this.http.post<void>(`${this.url}/${perfilId}/projetos/${projetoId}/arquivar`, {});
  }

  salvarVersao(projeto: ProjetoLocal, snapshot: SnapshotProjeto, versaoBaseId: string | null): Observable<VersaoProjeto> {
    return this.http.post<VersaoProjeto>(
      `${this.url}/${projeto.usuarioId}/projetos/${projeto.id}/versoes`, { snapshot, versaoBaseId },
    );
  }

  obterVersaoAtual(projeto: ProjetoLocal): Observable<VersaoProjeto> {
    return this.http.get<VersaoProjeto>(
      `${this.url}/${projeto.usuarioId}/projetos/${projeto.id}/versoes/atual`,
    );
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

  listarVersoes(projeto: ProjetoLocal): Observable<VersaoProjeto[]> {
    return this.http.get<VersaoProjeto[]>(`${this.url}/${projeto.usuarioId}/projetos/${projeto.id}/versoes`);
  }

  selecionarVersao(projeto: ProjetoLocal, versaoId: string): Observable<VersaoProjeto> {
    return this.http.put<VersaoProjeto>(
      `${this.url}/${projeto.usuarioId}/projetos/${projeto.id}/versoes/${versaoId}/atual`, {},
    );
  }
}
