import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, throwError } from 'rxjs';
import { obterConfiguracaoStructify } from './configuracao-api';
import { SessaoService } from './sessao.service';

export const credenciaisInterceptor: HttpInterceptorFn = (request, next) => {
  const origemApi = obterConfiguracaoStructify().apiUrl;
  if (!request.url.startsWith(`${origemApi}/api/`)) return next(request);
  const sessao = inject(SessaoService);
  const usaSessao =
    request.url.startsWith(`${origemApi}/api/autenticacao/`) ||
    request.url.startsWith(`${origemApi}/api/projetos`) ||
    request.url.startsWith(`${origemApi}/api/analises-geometricas`) ||
    request.url.startsWith(`${origemApi}/api/vigas-compartilhadas/`) ||
    request.url.startsWith(`${origemApi}/api/pilares-compartilhados/`);
  const mutacao = !['GET', 'HEAD', 'OPTIONS'].includes(request.method);
  const csrf = usaSessao && mutacao ? sessao.csrfToken() : null;
  const autorizada = request.clone({
    withCredentials: usaSessao,
    setHeaders: csrf ? { 'X-XSRF-TOKEN': csrf } : {},
  });
  return next(autorizada).pipe(
    catchError((erro) => {
      if (
        erro instanceof HttpErrorResponse &&
        (erro.status === 401 || erro.status === 403) &&
        !request.url.includes('/api/autenticacao/')
      )
        sessao.expirar();
      return throwError(() => erro);
    }),
  );
};
