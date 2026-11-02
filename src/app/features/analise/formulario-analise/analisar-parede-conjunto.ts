import { concatMap, from, map, of, switchMap, throwError, toArray, type Observable } from 'rxjs';
import type {
  AnaliseGeometricaLoteItemResponse,
  AnaliseGeometricaRequest,
  AnaliseGeometricaResponse,
} from '../../../core/api/analise-geometrica.models';
import type { AnaliseGeometricaService } from '../../../core/api/analise-geometrica.service';

export interface ResultadoParedeComAvisos {
  resultado: AnaliseGeometricaResponse;
  request: AnaliseGeometricaRequest;
  avisos: string[];
}

/** Agrupa análise e validações de apoio do conjunto em operações de lote. */
export function analisarParedesConjunto(
  api: AnaliseGeometricaService,
  requests: AnaliseGeometricaRequest[],
): Observable<ResultadoParedeComAvisos[]> {
  return analisarLoteEmPartes(api, requests).pipe(
    switchMap((itensIniciais) => {
      const estados = requests.map((request) => ({
        request,
        resultado: null as AnaliseGeometricaResponse | null,
        avisos: [] as string[],
      }));
      const sondagens: Array<{ parede: number; apoio: number; request: AnaliseGeometricaRequest }> =
        [];

      for (const [indice, item] of itensIniciais.entries()) {
        const resultado = resultadoDoLote(item);
        if (resultado.resultado) {
          estados[indice].resultado = resultado.resultado;
          continue;
        }
        const apoios = requests[indice].posicoesApoiosIntermediarios ?? [];
        if (!conflitoApoio(resultado.erro.error.mensagem) || apoios.length === 0)
          return throwError(() => resultado.erro);
        for (const apoio of apoios)
          sondagens.push({
            parede: indice,
            apoio,
            request: { ...requests[indice], posicoesApoiosIntermediarios: [apoio] },
          });
      }

      if (sondagens.length === 0)
        return of(
          estados.map((estado) => ({
            resultado: estado.resultado!,
            request: estado.request,
            avisos: estado.avisos,
          })),
        );

      return analisarLoteEmPartes(
        api,
        sondagens.map((item) => item.request),
      ).pipe(
        switchMap((resultadosSondagem) => {
          const apoiosPorParede = new Map<number, Array<number | null>>();
          for (const [indice, item] of resultadosSondagem.entries()) {
            const sondagem = sondagens[indice];
            const resultado = resultadoDoLote(item);
            let valido: number | null;
            if (resultado.resultado) valido = sondagem.apoio;
            else if (conflitoApoio(resultado.erro.error.mensagem)) valido = null;
            else return throwError(() => resultado.erro);
            const apoios = apoiosPorParede.get(sondagem.parede) ?? [];
            apoios.push(valido);
            apoiosPorParede.set(sondagem.parede, apoios);
          }

          const paredesRevisadas: number[] = [];
          const requestsRevisados = estados.map((estado, indice) => {
            const apoios = apoiosPorParede.get(indice);
            if (!apoios) return estado.request;
            paredesRevisadas.push(indice);
            const originais = requests[indice].posicoesApoiosIntermediarios ?? [];
            const validos = apoios.filter((apoio): apoio is number => apoio !== null);
            estado.request = { ...estado.request, posicoesApoiosIntermediarios: validos };
            estado.avisos = apoios.flatMap((apoio, apoioIndice) =>
              apoio === null
                ? [
                    `Apoio intermediário em ${originais[apoioIndice]} m omitido após conflito com abertura; a ligação nesse ponto não foi verificada.`,
                  ]
                : [],
            );
            return estado.request;
          });

          return analisarLoteEmPartes(
            api,
            paredesRevisadas.map((indice) => requestsRevisados[indice]),
          ).pipe(
            map((resultadosRevisados) => {
              for (const [indice, item] of resultadosRevisados.entries()) {
                const resultado = resultadoDoLote(item);
                if (resultado.erro) throw resultado.erro;
                estados[paredesRevisadas[indice]].resultado = resultado.resultado;
              }
              return estados.map((estado) => ({
                resultado: estado.resultado!,
                request: estado.request,
                avisos: estado.avisos,
              }));
            }),
          );
        }),
      );
    }),
  );
}

function resultadoDoLote(item: AnaliseGeometricaLoteItemResponse):
  | { resultado: AnaliseGeometricaResponse; erro?: never }
  | {
      resultado?: never;
      erro: { status: number; error: { mensagem: string; campos: typeof item.campos } };
    } {
  if (item.status >= 200 && item.status < 300 && item.resultado)
    return { resultado: item.resultado };
  return {
    erro: {
      status: item.status,
      error: {
        mensagem: item.mensagem ?? 'Não foi possível analisar uma das paredes.',
        campos: item.campos,
      },
    },
  };
}

function analisarLoteEmPartes(
  api: AnaliseGeometricaService,
  requests: AnaliseGeometricaRequest[],
): Observable<AnaliseGeometricaLoteItemResponse[]> {
  const lotes: AnaliseGeometricaRequest[][] = [];
  for (let indice = 0; indice < requests.length; indice += 500)
    lotes.push(requests.slice(indice, indice + 500));
  if (lotes.length === 0) return of([]);
  return from(lotes).pipe(
    concatMap((lote) => api.analisarLote(lote)),
    toArray(),
    map((lotesResposta) => lotesResposta.flat()),
  );
}

function conflitoApoio(mensagem: string): boolean {
  return (
    mensagem === 'Um apoio intermediário coincide com uma abertura' ||
    mensagem.includes('atravessa pilar ou junta')
  );
}
