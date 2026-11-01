import type { ParedeAdicionalProjeto } from '../../../core/api/perfis-locais.service';
import type { AnaliseParedeConjunto } from '../../analise/formulario-analise/analise-conjunto';
import { adaptarAnaliseParaCena } from './adaptar-analise-para-cena';
import { aplicarMatrizApresentacao, completarGruposResultados } from './apresentacao-resultados';
import { adicionarPisoCompartilhado, type LajeCompartilhada } from './montar-piso-compartilhado';
export {
  recomporResultadosLajeCompartilhada,
  type LajeCompartilhada,
} from './montar-piso-compartilhado';
import type { CenaAnalise, CorrelacaoAnaliseParedeCena, ElementoCena } from './modelo-cena';
import { deduplicarPilaresCena, pilarNoPlano } from './pilares-compartilhados';
import { formatarNumeroResultado } from '../../../shared/formatacao/numero-resultado';

function transformacaoParede(parede: ParedeAdicionalProjeto | undefined) {
  if (!parede) return { x: 0, z: 0, rotacaoY: 0 };
  const sentido =
    parede.eixo === 'X'
      ? Math.sign(parede.fimZ - parede.inicioZ)
      : Math.sign(parede.fimX - parede.inicioX);
  return {
    x: parede.inicioX,
    z: parede.inicioZ,
    rotacaoY: parede.eixo === 'X' ? (-sentido * Math.PI) / 2 : sentido < 0 ? Math.PI : 0,
  };
}

export function montarConjuntoCena(
  analises: AnaliseParedeConjunto[],
  paredes: ParedeAdicionalProjeto[],
  laje: LajeCompartilhada | null,
): CenaAnalise {
  const elementos: ElementoCena[] = [];
  const vinculos: CenaAnalise['vinculos'] = [];
  const parcelasCarga: CenaAnalise['parcelasCarga'] = [];
  for (const analise of analises) {
    const idParede = analise.id === null ? 'principal' : String(analise.id);
    const parede = paredes.find((item) => item.id === analise.id);
    const transformacao = transformacaoParede(parede);
    const cena = adaptarAnaliseParaCena(analise.configuracao, analise.resultado);
    elementos.push(
      ...cena.elementos
        .filter((elemento) => elemento.tipo !== 'LAJE')
        .map((elemento) => {
          const indicePilar = elemento.id.match(/^pilar-(\d+)$/)?.[1];
          const apoio = indicePilar
            ? analise.resultado.distribuicaoEstrutural?.pilares.find(
                (pilar) => String(pilar.indice) === indicePilar,
              )
            : undefined;
          const plano =
            apoio && elemento.geometriaEspacial
              ? pilarNoPlano(elemento.geometriaEspacial, transformacao)
              : undefined;
          const correlacao: CorrelacaoAnaliseParedeCena | undefined = analise.requestEfetivo
            ? {
                idParede: analise.id,
                rotuloParede: analise.rotulo,
                requestEfetivo: analise.requestEfetivo,
                resposta: analise.resultado,
                avisos: [...(analise.avisos ?? [])],
                ...(apoio && plano
                  ? {
                      apoioCorrespondente: {
                        indice: apoio.indice,
                        posicaoLocal: apoio.posicaoLongitudinal,
                        classificacao: apoio.classificacao,
                        paineisConectados: [...apoio.paineisConectados],
                        coordenadaGlobal: {
                          x: formatarNumeroResultado(plano.x),
                          z: formatarNumeroResultado(plano.z),
                        },
                      },
                    }
                  : {}),
              }
            : undefined;
          return {
            ...elemento,
            id: `${idParede}:${elemento.id}`,
            rotulo: rotuloConjunto(analise.rotulo, elemento, analise.configuracao.material),
            rotuloCurto:
              elemento.tipo === 'PAREDE' && analise.configuracao.material.includes('Araucária')
                ? analise.rotulo
                : elemento.rotuloCurto,
            paredeConjuntoId: idParede,
            materialConjunto: analise.configuracao.material,
            transformacaoConjunto: transformacao,
            ...(correlacao ? { correlacoesAnaliseParede: [correlacao] } : {}),
          };
        }),
    );
    vinculos.push(
      ...cena.vinculos.map((vinculo) => ({
        ...vinculo,
        origemId:
          vinculo.origemId === 'laje' || vinculo.origemId === 'piso-superior'
            ? 'laje-compartilhada'
            : `${idParede}:${vinculo.origemId}`,
        destinoId: `${idParede}:${vinculo.destinoId}`,
      })),
    );
    parcelasCarga.push(
      ...cena.parcelasCarga.map((parcela) => ({
        ...parcela,
        id: `${idParede}:${parcela.id}`,
        origemId:
          parcela.origemId === 'laje' || parcela.origemId === 'piso-superior'
            ? 'laje-compartilhada'
            : `${idParede}:${parcela.origemId}`,
        destinoId: `${idParede}:${parcela.destinoId}`,
      })),
    );
  }
  // O 3D reúne pilares coincidentes para representar um único apoio no encontro.
  // Na vista 2D, cada parede é analisada isoladamente e precisa manter seus apoios.
  const elementosVista2D = elementos.map((elemento) => ({
    ...elemento,
    posicao: { ...elemento.posicao },
    resultados: [...elemento.resultados],
  }));
  const comprimentoReferencia2D = Math.max(
    ...analises.map((analise) => analise.configuracao.comprimento),
  );
  for (const analise of analises) {
    const idParede = analise.id === null ? 'principal' : String(analise.id);
    const fator = analise.configuracao.comprimento / comprimentoReferencia2D;
    for (const elemento of elementosVista2D.filter((item) => item.paredeConjuntoId === idParede)) {
      elemento.posicao.x = 8 + (elemento.posicao.x - 8) * fator;
      elemento.posicao.largura *= fator;
    }
  }
  deduplicarPilaresCena(elementos, vinculos, parcelasCarga, !!laje?.malhaApoios);
  adicionarPisoCompartilhado(elementos, vinculos, analises, paredes, laje);
  elementos.filter((elemento) => !elemento.paredeConjuntoId).forEach(aplicarMatrizApresentacao);
  completarGruposResultados(elementos);
  elementosVista2D.push(
    ...elementos.filter(
      (elemento) =>
        elemento.tipo === 'VIGA' &&
        elemento.id.startsWith('viga-topo-') &&
        elemento.paredeConjuntoId,
    ),
  );
  elementosVista2D.push(
    ...elementos.filter(
      (elemento) =>
        elemento.id === 'laje-compartilhada' || elemento.id.startsWith('barrote-compartilhado-'),
    ),
  );
  return {
    elementos,
    elementosVista2D,
    vinculos,
    parcelasCarga,
    modeloConjunto: true,
    elementoInicialSelecionadoId:
      elementos.find((elemento) => elemento.tipo === 'PAREDE')?.id ?? elementos[0]?.id ?? '',
  };
}

function rotuloConjunto(parede: string, elemento: ElementoCena, material: string): string {
  if (elemento.tipo === 'PAREDE') {
    const painel = elemento.id.match(/:painel-(\d+)$/);
    return `${parede} · ${painel ? `Painel ${painel[1]}` : material}`;
  }
  const trechoVigaInferior = elemento.tipo === 'VIGA' ? elemento.id.match(/^viga-(\d+)$/) : null;
  if (trechoVigaInferior) return `${parede} · Viga inferior · trecho ${trechoVigaInferior[1]}`;
  const nome = elemento.rotulo.split(' · ')[0];
  return `${parede} · ${nome}`;
}
