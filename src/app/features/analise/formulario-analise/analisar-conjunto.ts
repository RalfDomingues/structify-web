import { forkJoin, from, map, of, switchMap, type Observable } from 'rxjs';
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
import { prepararPedidosPilaresConjunto } from './preparar-pedidos-pilares-conjunto';
import { analisarParedeConjunto } from './analisar-parede-conjunto';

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

      return forkJoin(
        requestsDistribuidos.map((requestParede, indice) =>
          analisarParedeConjunto(api, requestParede),
        ),
      ).pipe(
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
          return forkJoin(
            pedidos.map((pedido) =>
              api
                .calcularPilarCompartilhado(pedido.request)
                .pipe(map((resultado) => [pedido.id, resultado] as const)),
            ),
          ).pipe(map((resultados) => ({ ...dados, resultadosPilares: new Map(resultados) })));
        }),
      );
    }),
  );
}
