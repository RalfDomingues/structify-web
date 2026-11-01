import { catchError, forkJoin, map, of, switchMap, throwError, type Observable } from 'rxjs';
import type {
  AnaliseGeometricaRequest,
  AnaliseGeometricaResponse,
} from '../../../core/api/analise-geometrica.models';
import type { AnaliseGeometricaService } from '../../../core/api/analise-geometrica.service';

export interface ResultadoParedeComAvisos {
  resultado: AnaliseGeometricaResponse;
  request: AnaliseGeometricaRequest;
  avisos: string[];
}

/** Preserva a análise da parede e omite somente apoios rejeitados por aberturas. */
export function analisarParedeConjunto(
  api: AnaliseGeometricaService,
  request: AnaliseGeometricaRequest,
): Observable<ResultadoParedeComAvisos> {
  return api.analisar(request).pipe(
    map((resultado) => ({ resultado, request, avisos: [] })),
    catchError((erro) => {
      const mensagem =
        erro &&
        typeof erro === 'object' &&
        'error' in erro &&
        erro.error &&
        typeof erro.error === 'object' &&
        'mensagem' in erro.error
          ? String(erro.error.mensagem)
          : '';
      const apoios = request.posicoesApoiosIntermediarios ?? [];
      if (!conflitoApoio(mensagem) || apoios.length === 0) return throwError(() => erro);

      // Valida cada apoio isoladamente para retirar somente os que colidem com aberturas.
      return forkJoin(
        apoios.map((apoio) =>
          api.analisar({ ...request, posicoesApoiosIntermediarios: [apoio] }).pipe(
            map(() => apoio),
            catchError((erroApoio) => {
              const mensagemApoio =
                erroApoio &&
                typeof erroApoio === 'object' &&
                'error' in erroApoio &&
                erroApoio.error &&
                typeof erroApoio.error === 'object' &&
                'mensagem' in erroApoio.error
                  ? String(erroApoio.error.mensagem)
                  : '';
              return conflitoApoio(mensagemApoio) ? of(null) : throwError(() => erroApoio);
            }),
          ),
        ),
      ).pipe(
        switchMap((apoiosValidados) => {
          const apoiosValidos = apoiosValidados.filter((apoio): apoio is number => apoio !== null);
          const requestRevisado = { ...request, posicoesApoiosIntermediarios: apoiosValidos };
          return api.analisar(requestRevisado).pipe(
            map((resultado) => ({
              resultado,
              request: requestRevisado,
              avisos: apoiosValidados.flatMap((apoio, indice) =>
                apoio === null
                  ? [
                      `Apoio intermediário em ${apoios[indice]} m omitido após conflito com abertura; a ligação nesse ponto não foi verificada.`,
                    ]
                  : [],
              ),
            })),
          );
        }),
      );
    }),
  );
}

function conflitoApoio(mensagem: string): boolean {
  return (
    mensagem === 'Um apoio intermediário coincide com uma abertura' ||
    mensagem.includes('atravessa pilar ou junta')
  );
}
