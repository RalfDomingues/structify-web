import { catchError, forkJoin, from, map, of, switchMap, throwError, type Observable } from 'rxjs';
import type {
  AnaliseGeometricaRequest,
  AnaliseGeometricaResponse,
  PilarCompartilhadoRequest,
  ResultadoPilar,
  SolicitacoesVigasCompartilhadasResponse,
} from '../../../core/api/analise-geometrica.models';
import type { AnaliseGeometricaService } from '../../../core/api/analise-geometrica.service';
import type { ParedeAdicionalProjeto } from '../../../core/api/perfis-locais.service';
import { prepararVigasSuperioresConjunto } from '../casa/vigas-superiores-conjunto';
import type { MalhaApoiosLaje } from '../casa/apoios-laje-casa';
import type { LajeCompartilhada } from '../../exploracao/modelo-cena/montar-conjunto-cena';
import {
  distribuirCargaDaLaje,
  semDistribuirCargaDaLaje,
  type AnaliseParedeConjunto,
} from './analise-conjunto';
import type { RequisicaoParedeConjunto } from './preparar-analise-conjunto';

export interface ResultadoAnaliseConjunto {
  resultadoLaje: AnaliseGeometricaResponse | null;
  resultados: AnaliseGeometricaResponse[];
  requestsDistribuidos: AnaliseGeometricaRequest[];
  solicitacoesVigas: SolicitacoesVigasCompartilhadasResponse | null;
  resultadosPilares: Map<string, ResultadoPilar>;
  avisosApoiosOmitidos: string[][];
}

interface ResultadoParedeComAvisos {
  resultado: AnaliseGeometricaResponse;
  request: AnaliseGeometricaRequest;
  avisos: string[];
}

function analisarParede(api: AnaliseGeometricaService,
  request: AnaliseGeometricaRequest): Observable<ResultadoParedeComAvisos> {
  return api.analisar(request).pipe(
    map(resultado => ({ resultado, request, avisos: [] })),
    catchError(erro => {
      const mensagem = erro && typeof erro === 'object' && 'error' in erro
        && erro.error && typeof erro.error === 'object' && 'mensagem' in erro.error
        ? String(erro.error.mensagem) : '';
      const apoios = request.posicoesApoiosIntermediarios ?? [];
      if (mensagem !== 'Um apoio intermediário coincide com uma abertura' || apoios.length === 0) {
        return throwError(() => erro);
      }
      // Valida cada apoio isoladamente para retirar somente os que colidem com aberturas.
      return forkJoin(apoios.map(apoio => api.analisar({ ...request,
        posicoesApoiosIntermediarios: [apoio] }).pipe(
        map(() => apoio),
        catchError(erroApoio => {
          const conflito = erroApoio && typeof erroApoio === 'object' && 'error' in erroApoio
            && erroApoio.error && typeof erroApoio.error === 'object'
            && 'mensagem' in erroApoio.error
            && erroApoio.error.mensagem === 'Um apoio intermediário coincide com uma abertura';
          return conflito ? of(null) : throwError(() => erroApoio);
        }),
      ))).pipe(switchMap(apoiosValidados => {
        const apoiosValidos = apoiosValidados.filter((apoio): apoio is number => apoio !== null);
        const requestRevisado = { ...request, posicoesApoiosIntermediarios: apoiosValidos };
        return api.analisar(requestRevisado).pipe(map(resultado => ({ resultado,
          request: requestRevisado,
          avisos: apoiosValidados.flatMap((apoio, indice) => apoio === null ? [
            `Apoio intermediário em ${apoios[indice]} m omitido após conflito com abertura; a ligação nesse ponto não foi verificada.`,
          ] : []),
        })));
      }));
    }),
  );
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
    switchMap(resultadoLaje => {
      const requestsDistribuidos = requisicoes
        .map(item => resultadoLaje
          ? malhaApoios && principalRequest.viga?.fck != null
            ? semDistribuirCargaDaLaje(item.request)
            : distribuirCargaDaLaje(
              item.request,
              referenciaRequest,
              resultadoLaje,
              requisicoes.length,
              malhaApoios ? malhaApoios.areasPorParedeMadeira.get(item.id) ?? 0 : undefined,
            )
          : item.request)
        .map((requestParede, indice) => malhaApoios && requestParede.viga
          ? {
            ...requestParede,
            posicoesApoiosIntermediarios:
              malhaApoios.apoiosIntermediariosPorParede.get(requisicoes[indice].id),
          }
          : requestParede);

      return forkJoin(requestsDistribuidos.map((requestParede, indice) =>
        analisarParede(api, requestParede)))
        .pipe(switchMap(paredesAnalisadas => {
          const resultados = paredesAnalisadas.map(item => item.resultado);
          const requestsEfetivos = paredesAnalisadas.map(item => item.request);
          const avisosApoiosOmitidos = paredesAnalisadas.map(item => item.avisos);
          if (!resultadoLaje || principalRequest.codigoMaterial === 'TABUA_E_MATA_JUNTA' || !malhaApoios) {
            return of({
              resultadoLaje,
              resultados,
              requestsDistribuidos: requestsEfetivos,
              avisosApoiosOmitidos,
              solicitacoesVigas: null as SolicitacoesVigasCompartilhadasResponse | null,
            });
          }

          const analisesPreparacao = requisicoes.map((item, indice) => ({
            id: item.id,
            rotulo: item.rotulo,
            configuracao: item.configuracao,
            resultado: resultados[indice],
          }));
          const preparacao = prepararVigasSuperioresConjunto(analisesPreparacao, paredesAdicionais, {
            comprimento: requisicoes[0].configuracao.comprimento,
            profundidade: requisicoes[0].configuracao.larguraLaje ?? 0,
            malhaApoios,
            resultado: resultadoLaje,
          });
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
            map(solicitacoesVigas => ({
              resultadoLaje, resultados, requestsDistribuidos: requestsEfetivos,
              avisosApoiosOmitidos, solicitacoesVigas,
            })),
          );
        }));
    }),
    switchMap(dados => {
      return from(import('../../exploracao/modelo-cena/montar-conjunto-cena')).pipe(
        switchMap(({ montarConjuntoCena }) => {
      const analisesParaCena: AnaliseParedeConjunto[] = requisicoes.map((item, indice) => ({
        id: item.id,
        rotulo: item.rotulo,
        configuracao: item.configuracao,
        resultado: dados.resultados[indice],
      }));
      const configuracao = requisicoes[0].configuracao;
      const lajeParaCena: LajeCompartilhada | null = dados.resultadoLaje && malhaApoios
        && principalRequest.viga?.fck != null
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
      const pedidos: Array<{ id: string; request: PilarCompartilhadoRequest }> = cena.elementos
        .filter(elemento => elemento.tipo === 'PILAR'
          && elemento.apoioCompartilhado
          && elemento.geometriaEspacial
          && elemento.resultadoPilar
          && elemento.fckPilar
          && ((elemento.acoesVigasPilar?.length ?? 0) + (elemento.acoesLajePilar?.length ?? 0) > 0))
        .map(elemento => {
          const acoes = [
            ...(elemento.acoesVigasPilar ?? [])
              .filter(acao => !acao.codigo.startsWith('PESO_PROPRIO_PILAR'))
              .map(acao => ({
                codigo: acao.codigo,
                descricao: acao.descricao,
                valorCaracteristico: acao.valorCaracteristico,
                natureza: acao.natureza,
              })),
            ...(elemento.acoesLajePilar ?? []).map(acao => ({
              codigo: acao.codigo,
              descricao: acao.descricao,
              valorCaracteristico: acao.valorCaracteristico,
              natureza: acao.natureza,
            })),
          ];
          return {
            id: elemento.id,
            request: {
              alturaLivre: elemento.geometriaEspacial!.altura,
              fck: elemento.fckPilar!,
              posicao: 'CANTO',
              acoes,
            } satisfies PilarCompartilhadoRequest,
          };
        });

      if (!pedidos.length) return of({ ...dados, resultadosPilares: new Map<string, ResultadoPilar>() });
      return forkJoin(pedidos.map(pedido => api.calcularPilarCompartilhado(pedido.request).pipe(
        map(resultado => [pedido.id, resultado] as const),
      ))).pipe(map(resultados => ({ ...dados, resultadosPilares: new Map(resultados) })));
        }),
      );
    }),
  );
}
