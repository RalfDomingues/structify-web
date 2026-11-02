import { concatMap, from, map, of, switchMap, toArray, type Observable } from 'rxjs';
import type {
  AnaliseGeometricaRequest,
  AnaliseGeometricaResponse,
  ResultadoPilar,
  SolicitacoesVigasCompartilhadasResponse,
} from '../../../core/api/analise-geometrica.models';
import type { AnaliseGeometricaService } from '../../../core/api/analise-geometrica.service';
import type { ParedeAdicionalProjeto } from '../../../core/api/perfis-locais.service';
import { prepararVigasSuperioresConjunto } from '../casa/vigas-superiores-conjunto';
import { apoiosPorEncontrosParedes } from '../casa/apoios-encontros-paredes';
import type { MalhaApoiosLaje } from '../casa/apoios-laje-casa';
import type { LajeCompartilhada } from '../../exploracao/modelo-cena/montar-conjunto-cena';
import {
  correlacionarParedesAnalisadas,
  distribuirCargaDaLaje,
  semDistribuirCargaDaLaje,
} from './analise-conjunto';
import type { RequisicaoParedeConjunto } from './preparar-analise-conjunto';
import {
  prepararPedidosPilaresConjunto,
  type PedidoPilarConjunto,
} from './preparar-pedidos-pilares-conjunto';
import { analisarParedesConjunto } from './analisar-parede-conjunto';

export interface ResultadoAnaliseConjunto {
  resultadoLaje: AnaliseGeometricaResponse | null;
  resultados: AnaliseGeometricaResponse[];
  requestsDistribuidos: AnaliseGeometricaRequest[];
  solicitacoesVigas: SolicitacoesVigasCompartilhadasResponse | null;
  resultadosPilares: Map<string, ResultadoPilar>;
  avisosApoiosOmitidos: string[][];
}

export function analisarConjunto(
  api: AnaliseGeometricaService,
  requisicoes: RequisicaoParedeConjunto[],
  paredesAdicionais: ParedeAdicionalProjeto[],
  malhaApoios: MalhaApoiosLaje | null,
  principalRequest: AnaliseGeometricaRequest,
  referenciaRequest: AnaliseGeometricaRequest,
  haLaje: boolean,
): Observable<ResultadoAnaliseConjunto> {
  const referenciaLaje: Observable<AnaliseGeometricaResponse | null> = haLaje
    ? api.analisar(referenciaRequest)
    : of(null);

  return referenciaLaje.pipe(
    switchMap((resultadoLaje) => {
      const apoiosEncontros = apoiosPorEncontrosParedes(requisicoes, paredesAdicionais);
      const requestsDistribuidos = requisicoes
        .map((item) =>
          resultadoLaje
            ? malhaApoios && principalRequest.viga?.fck != null
              ? semDistribuirCargaDaLaje(item.request)
              : distribuirCargaDaLaje(
                  item.request,
                  referenciaRequest,
                  resultadoLaje,
                  requisicoes.length,
                  malhaApoios ? (malhaApoios.areasPorParedeMadeira.get(item.id) ?? 0) : undefined,
                )
            : item.request,
        )
        .map((requestParede, indice) =>
          requestParede.viga || requestParede.estruturaMadeira
            ? {
                ...requestParede,
                posicoesApoiosIntermediarios:
                  (requestParede.viga
                    ? malhaApoios?.apoiosIntermediariosPorParede.get(requisicoes[indice].id)
                    : undefined) ?? apoiosEncontros.get(requisicoes[indice].id),
              }
            : requestParede,
        );

      return analisarParedesConjunto(api, requestsDistribuidos).pipe(
        switchMap((paredesAnalisadas) => {
          const resultados = paredesAnalisadas.map((item) => item.resultado);
          const requestsEfetivos = paredesAnalisadas.map((item) => item.request);
          const avisosApoiosOmitidos = paredesAnalisadas.map((item) => item.avisos);
          if (
            !resultadoLaje ||
            principalRequest.codigoMaterial === 'TABUA_E_MATA_JUNTA' ||
            !malhaApoios
          ) {
            return of({
              resultadoLaje,
              resultados,
              requestsDistribuidos: requestsEfetivos,
              avisosApoiosOmitidos,
              solicitacoesVigas: null as SolicitacoesVigasCompartilhadasResponse | null,
            });
          }

          const analisesPreparacao = correlacionarParedesAnalisadas(
            requisicoes,
            requestsEfetivos,
            resultados,
            avisosApoiosOmitidos,
          );
          const preparacao = prepararVigasSuperioresConjunto(
            analisesPreparacao,
            paredesAdicionais,
            {
              comprimento: requisicoes[0].configuracao.comprimento,
              profundidade: requisicoes[0].configuracao.larguraLaje ?? 0,
              fck: principalRequest.viga?.fck,
              malhaApoios,
              resultado: resultadoLaje,
            },
          );
          if (!preparacao?.request?.tramos.length) {
            return of({
              resultadoLaje,
              resultados,
              requestsDistribuidos: requestsEfetivos,
              avisosApoiosOmitidos,
              solicitacoesVigas: null as SolicitacoesVigasCompartilhadasResponse | null,
            });
          }
          return api.calcularSolicitacoesVigasCompartilhadas(preparacao.request).pipe(
            map((solicitacoesVigas) => ({
              resultadoLaje,
              resultados,
              requestsDistribuidos: requestsEfetivos,
              avisosApoiosOmitidos,
              solicitacoesVigas,
            })),
          );
        }),
      );
    }),
    switchMap((dados) => {
      return from(import('../../exploracao/modelo-cena/montar-conjunto-cena')).pipe(
        switchMap(({ montarConjuntoCena }) => {
          const analisesParaCena = correlacionarParedesAnalisadas(
            requisicoes,
            dados.requestsDistribuidos,
            dados.resultados,
            dados.avisosApoiosOmitidos,
          );
          const configuracao = requisicoes[0].configuracao;
          const lajeParaCena: LajeCompartilhada | null =
            dados.resultadoLaje && malhaApoios && principalRequest.viga?.fck != null
              ? {
                  comprimento: configuracao.comprimento,
                  profundidade: configuracao.larguraLaje ?? 0,
                  espessura: configuracao.espessuraLaje ?? 0,
                  altura: configuracao.altura,
                  espessuraParede: configuracao.espessura,
                  madeira: false,
                  malhaApoios,
                  resultado: dados.resultadoLaje,
                  solicitacoesVigasCompartilhadas: dados.solicitacoesVigas,
                }
              : null;
          const cena = montarConjuntoCena(analisesParaCena, paredesAdicionais, lajeParaCena);
          const pedidos = prepararPedidosPilaresConjunto(cena);

          if (!pedidos.length)
            return of({ ...dados, resultadosPilares: new Map<string, ResultadoPilar>() });
          return calcularPilaresEmLotes(api, pedidos).pipe(
            map((resultadosPilares) => ({ ...dados, resultadosPilares })),
          );
        }),
      );
    }),
  );
}

function calcularPilaresEmLotes(
  api: AnaliseGeometricaService,
  pedidos: PedidoPilarConjunto[],
): Observable<Map<string, ResultadoPilar>> {
  const lotes: PedidoPilarConjunto[][] = [];
  for (let indice = 0; indice < pedidos.length; indice += 500)
    lotes.push(pedidos.slice(indice, indice + 500));

  return from(lotes).pipe(
    concatMap((lote) =>
      api
        .calcularPilaresCompartilhadosLote(lote.map((pedido) => pedido.request))
        .pipe(
          map((resultados) => {
            if (resultados.length !== lote.length)
              throw new Error('A API devolveu uma quantidade inesperada de resultados de pilares.');
            return lote.map((pedido, indice) => [pedido.id, resultados[indice]] as const);
          }),
        ),
    ),
    toArray(),
    map((resultados) => new Map(resultados.flat())),
  );
}
