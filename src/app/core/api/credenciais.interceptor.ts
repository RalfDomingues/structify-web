import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, finalize, retry, tap, throwError, timer } from 'rxjs';
import { obterConfiguracaoStructify } from './configuracao-api';
import { EstadoLimiteCalculosService } from './estado-limite-calculos.service';
import { SessaoService } from './sessao.service';

export const credenciaisInterceptor: HttpInterceptorFn = (request, next) => {
  const origemApi = obterConfiguracaoStructify().apiUrl;
  if (!request.url.startsWith(`${origemApi}/api/`)) return next(request);
  const sessao = inject(SessaoService);
  const estadoLimiteCalculos = inject(EstadoLimiteCalculosService);
  let aguardandoLimite = false;
  const finalizarEsperaLimite = () => {
    if (!aguardandoLimite) return;
    estadoLimiteCalculos.finalizarEspera();
    aguardandoLimite = false;
  };
  const usaSessao =
    request.url.startsWith(`${origemApi}/api/autenticacao/`) ||
    request.url.startsWith(`${origemApi}/api/projetos`) ||
    request.url.startsWith(`${origemApi}/api/analises-geometricas`) ||
    request.url.startsWith(`${origemApi}/api/vigas-compartilhadas/`) ||
    request.url.startsWith(`${origemApi}/api/pilares-compartilhados/`);
  const ehCalculo = [
    `${origemApi}/api/analises-geometricas`,
    `${origemApi}/api/vigas-compartilhadas/`,
    `${origemApi}/api/pilares-compartilhados/`,
  ].some((prefixo) => request.url.startsWith(prefixo));
  const mutacao = !['GET', 'HEAD', 'OPTIONS'].includes(request.method);
  const csrf = usaSessao && mutacao ? sessao.csrfToken() : null;
  const autorizada = request.clone({
    withCredentials: usaSessao,
    setHeaders: csrf ? { 'X-XSRF-TOKEN': csrf } : {},
  });
  return next(autorizada).pipe(
    retry({
      delay: (erro) => {
        if (!ehCalculo || !(erro instanceof HttpErrorResponse) || erro.status !== 429)
          return throwError(() => erro);
        const retryAfter = erro.headers.get('Retry-After');
        if (retryAfter === null) return throwError(() => erro);
        const segundosAguardar = Number(retryAfter);
        if (!Number.isFinite(segundosAguardar) || segundosAguardar < 0)
          return throwError(() => erro);
        if (!aguardandoLimite) {
          estadoLimiteCalculos.iniciarEspera();
          aguardandoLimite = true;
        }
        return timer(Math.max(1, segundosAguardar) * 1000 + Math.floor(Math.random() * 1000));
      },
    }),
    tap({ next: finalizarEsperaLimite }),
    catchError((erro) => {
      if (
        erro instanceof HttpErrorResponse &&
        (erro.status === 401 || erro.status === 403) &&
        !request.url.includes('/api/autenticacao/')
      )
        sessao.expirar();
      return throwError(() => erro);
    }),
    finalize(finalizarEsperaLimite),
  );
};
