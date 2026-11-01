import { HttpClient } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import { Observable, of, throwError } from 'rxjs';

import { obterConfiguracaoStructify } from './configuracao-api';
import { SessaoService } from './sessao.service';
import { limparRascunhosConta } from './limpar-rascunhos-conta';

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

export type SnapshotProjeto =
  SnapshotParedeProjeto | SnapshotCasaProjeto | SnapshotParedesLivresProjeto;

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
  private readonly sessao = inject(SessaoService);
  private readonly url = `${obterConfiguracaoStructify().apiUrl}/api/perfis-locais`;
  private readonly urlConta = `${obterConfiguracaoStructify().apiUrl}/api/projetos`;
  readonly perfilAtualId = signal<string | null>(this.lerSelecao());

  listar(): Observable<PerfilLocal[]> {
    const conta = this.sessao.conta();
    if (conta) return of([{ id: conta.id, nome: conta.nome, criadoEm: '', atualizadoEm: '' }]);
    return this.http.get<PerfilLocal[]>(this.url);
  }

  criar(nome: string): Observable<PerfilLocal> {
    if (this.sessao.conta())
      return throwError(() => new Error('Conta autenticada não cria perfis locais'));
    return this.http.post<PerfilLocal>(this.url, { nome });
  }

  renomear(id: string, nome: string): Observable<PerfilLocal> {
    if (this.sessao.conta())
      return throwError(() => new Error('Conta autenticada não renomeia perfis locais'));
    return this.http.put<PerfilLocal>(`${this.url}/${id}`, { nome });
  }

  excluirPerfil(id: string): Observable<void> {
    if (this.sessao.conta())
      return throwError(() => new Error('Conta autenticada não exclui perfis locais'));
    return this.http.delete<void>(`${this.url}/${id}`);
  }

  listarProjetos(perfilId: string): Observable<ProjetoLocal[]> {
    return this.http.get<ProjetoLocal[]>(this.urlProjetos(perfilId));
  }

  criarProjeto(perfilId: string, nome: string): Observable<ProjetoLocal> {
    return this.http.post<ProjetoLocal>(this.urlProjetos(perfilId), { nome });
  }

  renomearProjeto(perfilId: string, projetoId: string, nome: string): Observable<ProjetoLocal> {
    return this.http.put<ProjetoLocal>(`${this.urlProjetos(perfilId)}/${projetoId}`, { nome });
  }

  excluirProjeto(perfilId: string, projetoId: string): Observable<void> {
    return this.http.delete<void>(`${this.urlProjetos(perfilId)}/${projetoId}`);
  }

  arquivarProjeto(perfilId: string, projetoId: string): Observable<void> {
    return this.http.post<void>(`${this.urlProjetos(perfilId)}/${projetoId}/arquivar`, {});
  }

  salvarVersao(
    projeto: ProjetoLocal,
    snapshot: SnapshotProjeto,
    versaoBaseId: string | null,
  ): Observable<VersaoProjeto> {
    return this.http.post<VersaoProjeto>(
      `${this.urlProjetos(projeto.usuarioId)}/${projeto.id}/versoes`,
      { snapshot, versaoBaseId },
    );
  }

  obterVersaoAtual(projeto: ProjetoLocal): Observable<VersaoProjeto> {
    return this.http.get<VersaoProjeto>(
      `${this.urlProjetos(projeto.usuarioId)}/${projeto.id}/versoes/atual`,
    );
  }

  selecionar(id: string | null): void {
    this.perfilAtualId.set(id);
    if (this.sessao.conta()) return;
    try {
      if (id) globalThis.localStorage?.setItem(CHAVE_PERFIL, id);
      else globalThis.localStorage?.removeItem(CHAVE_PERFIL);
    } catch {
      /* Armazenamento indisponível: a seleção continua nesta sessão. */
    }
  }

  private lerSelecao(): string | null {
    try {
      return globalThis.localStorage?.getItem(CHAVE_PERFIL) ?? null;
    } catch {
      return null;
    }
  }

  listarVersoes(projeto: ProjetoLocal): Observable<VersaoProjeto[]> {
    return this.http.get<VersaoProjeto[]>(
      `${this.urlProjetos(projeto.usuarioId)}/${projeto.id}/versoes`,
    );
  }

  selecionarVersao(projeto: ProjetoLocal, versaoId: string): Observable<VersaoProjeto> {
    return this.http.put<VersaoProjeto>(
      `${this.urlProjetos(projeto.usuarioId)}/${projeto.id}/versoes/${versaoId}/atual`,
      {},
    );
  }

  limparConta(contaId?: string): void {
    this.perfilAtualId.set(null);
    if (!contaId) return;
    limparRascunhosConta(contaId);
    try {
      globalThis.localStorage?.removeItem(`structify.projetoLocalId.${contaId}`);
    } catch {
      /* Armazenamento indisponível. */
    }
  }

  private urlProjetos(perfilId: string): string {
    return this.sessao.conta() ? this.urlConta : `${this.url}/${perfilId}/projetos`;
  }
}
