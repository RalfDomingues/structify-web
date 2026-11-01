import { HttpClient } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import { Observable, catchError, map, of, switchMap, tap } from 'rxjs';
import { obterConfiguracaoStructify } from './configuracao-api';
import { limparRascunhosConta } from './limpar-rascunhos-conta';

export interface ContaAtual {
  id: string;
  nome: string;
  email: string;
}

@Injectable({ providedIn: 'root' })
export class SessaoService {
  private readonly http = inject(HttpClient);
  private readonly url = `${obterConfiguracaoStructify().apiUrl}/api/autenticacao`;
  readonly conta = signal<ContaAtual | null>(null);
  readonly carregando = signal(true);
  readonly csrfToken = signal<string | null>(null);
  readonly logoutPendente = signal(false);

  restaurar(): Observable<ContaAtual | null> {
    return this.prepararCsrf().pipe(
      switchMap(() => this.http.get<ContaAtual>(`${this.url}/sessao`)),
      tap((conta) => this.conta.set(conta)),
      catchError(() => {
        this.conta.set(null);
        return of(null);
      }),
      tap(() => this.carregando.set(false)),
    );
  }

  cadastrar(nome: string, email: string, senha: string): Observable<ContaAtual> {
    return this.prepararCsrf().pipe(
      switchMap(() => this.http.post<ContaAtual>(`${this.url}/cadastro`, { nome, email, senha })),
      tap((conta) => {
        this.logoutPendente.set(false);
        this.conta.set(conta);
      }),
    );
  }

  entrar(email: string, senha: string): Observable<ContaAtual> {
    return this.prepararCsrf().pipe(
      switchMap(() => this.http.post<ContaAtual>(`${this.url}/login`, { email, senha })),
      tap((conta) => {
        this.logoutPendente.set(false);
        this.conta.set(conta);
      }),
    );
  }

  sair(): Observable<void> {
    const contaId = this.conta()?.id;
    return this.http.post<void>(`${this.url}/logout`, {}).pipe(
      tap(() => {
        if (contaId) limparRascunhosConta(contaId);
        this.logoutPendente.set(false);
        this.conta.set(null);
      }),
      catchError((erro) => {
        if (contaId) limparRascunhosConta(contaId);
        this.logoutPendente.set(true);
        this.conta.set(null);
        throw erro;
      }),
    );
  }

  trocarSenha(senhaAtual: string, novaSenha: string): Observable<void> {
    return this.http.put<void>(`${this.url}/senha`, { senhaAtual, novaSenha });
  }

  expirar(): void {
    const contaId = this.conta()?.id;
    if (contaId) limparRascunhosConta(contaId);
    this.conta.set(null);
  }

  private prepararCsrf(): Observable<void> {
    return this.http.get<{ token: string }>(`${this.url}/csrf`).pipe(
      tap((resposta) => this.csrfToken.set(resposta.token)),
      map(() => undefined),
    );
  }
}
