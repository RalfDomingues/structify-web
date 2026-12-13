import type { ParedeAdicionalProjeto } from '../../../core/api/perfis-locais.service';
import { formatarNumeroResultado } from '../../../shared/formatacao/numero-resultado';
import { criarResultadoCena } from './criar-resultado-cena';
import type { CenaAnalise, ElementoCena } from './modelo-cena';
import type { LajeCompartilhada } from './laje-compartilhada';

const INICIO_PLANTA_PISO_2D = 5;
const EXTENSAO_PLANTA_PISO_2D = 9;

function idParedeApoioNoPonto(
  x: number,
  z: number,
  eixoBarrote: 'X' | 'Z',
  laje: LajeCompartilhada,
  paredes: ParedeAdicionalProjeto[],
): number | null | undefined {
  const linhasApoio = laje.malhaApoios?.linhasApoio;
  if (linhasApoio?.length) {
    const eixoLinha = eixoBarrote;
    const coordenada = eixoBarrote === 'Z' ? z : x;
    const coordenadaVariavel = eixoBarrote === 'Z' ? x : z;
    const linha = linhasApoio.find(
      (apoio) =>
        apoio.eixo === eixoLinha &&
        Math.abs(apoio.coordenada - coordenada) <= 0.2 &&
        coordenadaVariavel >= apoio.inicio - 0.2 &&
        coordenadaVariavel <= apoio.fim + 0.2,
    );
    return linha?.idParede;
  }
  if (eixoBarrote === 'Z' && Math.abs(z) <= 0.01 && x >= -0.01 && x <= laje.comprimento + 0.01)
    return null;
  const parede = paredes.find((item) =>
    eixoBarrote === 'Z'
      ? item.eixo === 'Z' &&
        Math.abs(item.inicioZ - z) <= 0.2 &&
        x >= Math.min(item.inicioX, item.fimX) - 0.2 &&
        x <= Math.max(item.inicioX, item.fimX) + 0.2
      : item.eixo === 'X' &&
        Math.abs(item.inicioX - x) <= 0.2 &&
        z >= Math.min(item.inicioZ, item.fimZ) - 0.2 &&
        z <= Math.max(item.inicioZ, item.fimZ) + 0.2,
  );
  return parede?.id;
}

function paredeCenaNoPonto(
  elementos: ElementoCena[],
  idParede: number | null,
  x: number,
  z: number,
): ElementoCena | undefined {
  const idConjunto = idParede === null ? 'principal' : String(idParede);
  return elementos.find((elemento) => {
    if (
      elemento.tipo !== 'PAREDE' ||
      elemento.paredeConjuntoId !== idConjunto ||
      !elemento.geometriaEspacial
    )
      return false;
    const transformacao = elemento.transformacaoConjunto ?? { x: 0, z: 0, rotacaoY: 0 };
    const dx = x - transformacao.x;
    const dz = z - transformacao.z;
    const localX = Math.cos(transformacao.rotacaoY) * dx - Math.sin(transformacao.rotacaoY) * dz;
    const geometria = elemento.geometriaEspacial;
    return localX >= geometria.x - 0.2 && localX <= geometria.x + geometria.comprimento + 0.2;
  });
}

export function adicionarPisoMadeiraCompartilhado(
  elementos: ElementoCena[],
  vinculos: CenaAnalise['vinculos'],
  paredes: ParedeAdicionalProjeto[],
  laje: LajeCompartilhada,
  basePiso: number,
): void {
  const panos = laje.malhaApoios?.panos ?? [
    {
      largura: laje.comprimento,
      profundidade: laje.profundidade,
      area: laje.comprimento * laje.profundidade,
      inicioX: 0,
      inicioZ: -laje.profundidade,
      eixoBarrotes: laje.comprimento <= laje.profundidade ? ('X' as const) : ('Z' as const),
    },
  ];
  const pisoMadeiraReferencia = laje.resultado?.casaAraucaria?.pisoSuperior;
  const reacoesMadeiraPorParede = new Map<
    string,
    { permanente: number; variavel: number; quantidadeTrechos: number; coordenadas: Set<string> }
  >();
  let indiceBarrote = 0;
  for (const [indicePano, pano] of panos.entries()) {
    const faixasTransversais = pano.eixoBarrotes === 'X' ? pano.profundidade : pano.largura;
    const vao = pano.eixoBarrotes === 'X' ? pano.largura : pano.profundidade;
    const quantidade = Math.ceil(faixasTransversais / 0.5);
    const passo = faixasTransversais / quantidade;
    for (let indice = 0; indice < quantidade; indice++) {
      const centroTransversal = (indice + 0.5) * passo;
      const x = pano.eixoBarrotes === 'X' ? pano.inicioX : pano.inicioX + centroTransversal - 0.04;
      const z = pano.eixoBarrotes === 'X' ? pano.inicioZ + centroTransversal - 0.04 : pano.inicioZ;
      const centroX =
        pano.eixoBarrotes === 'X' ? pano.inicioX + vao / 2 : pano.inicioX + centroTransversal;
      indiceBarrote++;
      const idBarrote = `barrote-compartilhado-${indiceBarrote}`;
      const barroteReferencia =
        pano.eixoBarrotes === 'Z'
          ? pisoMadeiraReferencia?.barrotes.find(
              (barrote) => Math.abs(barrote.posicaoHorizontal - centroX) <= 0.01,
            )
          : undefined;
      const inicioTrechoReferencia = -(pano.inicioZ + pano.profundidade);
      const fimTrechoReferencia = inicioTrechoReferencia + pano.profundidade;
      const solicitacaoTrecho =
        barroteReferencia?.trechos?.find(
          (trecho) =>
            Math.abs(trecho.inicio - inicioTrechoReferencia) <= 0.01 &&
            Math.abs(trecho.fim - fimTrechoReferencia) <= 0.01,
        )?.solicitacao ??
        (barroteReferencia &&
        !barroteReferencia.trechos?.length &&
        Math.abs(barroteReferencia.solicitacao.vao - vao) <= 0.01
          ? barroteReferencia.solicitacao
          : undefined);
      const larguraSecao = solicitacaoTrecho?.largura ?? 0.08;
      const alturaSecao = solicitacaoTrecho?.altura ?? 0.2;
      const resultadosBarrote = [
        criarResultadoCena(
          'Dimensões do barrote',
          `${formatarNumeroResultado(larguraSecao)} × ${formatarNumeroResultado(alturaSecao)} m · vão geométrico ${formatarNumeroResultado(vao)} m`,
          'GEOMETRIA',
          'NAO_VERIFICADO',
          'Piso superior compartilhado.',
          `Barrotes orientados no menor lado do pano ${indicePano + 1}; faixas de até 0,50 m.`,
          pisoMadeiraReferencia?.fonte ??
            'Hipótese geométrica preliminar da análise de piso de madeira.',
          'A seção indicada vem do trecho associado da análise de referência; nos trechos sem correspondência, a seção é apenas uma hipótese inicial. Flecha, estabilidade e ligações não estão verificadas.',
        ),
        criarResultadoCena(
          'Quantidade de peças',
          '1 un',
          'QUANTITATIVO',
          'NAO_SE_APLICA',
          'Um trecho de barrote representado neste pano.',
          'Cada trecho geométrico corresponde a uma peça entre linhas de apoio.',
          'Modulação geométrica do piso compartilhado.',
          'Estimativa preliminar; não inclui emendas ou perdas.',
        ),
      ];
      if (solicitacaoTrecho && Math.abs(solicitacaoTrecho.vao - vao) <= 0.01) {
        const formatarGrandeza = (valor: number | undefined, unidade: string) =>
          valor == null ? 'não disponível' : `${formatarNumeroResultado(valor)} ${unidade}`;
        const formatarReacao = (valor: number | undefined) => formatarGrandeza(valor, 'kN');
        const resistencia = solicitacaoTrecho.resistenciaFlexao;
        const cargaSolicitanteEquivalente =
          resistencia?.cargaSolicitanteEquivalenteKN ??
          (resistencia?.estado === 'CALCULADO_COMPARAVEL' &&
          resistencia.momentoSolicitanteKNm != null
            ? (resistencia.momentoSolicitanteKNm * 8) / vao
            : null);
        if (resistencia && cargaSolicitanteEquivalente != null)
          resultadosBarrote.push(
            criarResultadoCena(
              'Carga solicitante',
              `${formatarNumeroResultado(cargaSolicitanteEquivalente)} kN`,
              'VERIFICACAO',
              'NAO_VERIFICADO',
              `Trecho biapoiado de ${formatarNumeroResultado(vao)} m.`,
              `Momento de cálculo ${formatarGrandeza(resistencia.momentoSolicitanteKNm ?? undefined, 'kN·m')}; ` +
                `momentos característicos G ${formatarGrandeza(solicitacaoTrecho.momentoPermanenteCaracteristico, 'kN·m')} + ` +
                `Q ${formatarGrandeza(solicitacaoTrecho.momentoVariavelCaracteristico, 'kN·m')}.`,
              resistencia.fonte,
              `${resistencia.limitacoes} A carga equivalente é obtida por 8M/L e só se aplica a este trecho associado por posição e vão.`,
            ),
          );
        if (resistencia?.limiteCargaEquivalenteKN != null)
          resultadosBarrote.push(
            criarResultadoCena(
              'Limite resistente',
              `${formatarNumeroResultado(resistencia.limiteCargaEquivalenteKN)} kN`,
              'VERIFICACAO',
              resistencia.secaoAtende ? 'ATENDIDO' : 'NAO_ATENDIDO',
              `Seção hipotética ${formatarNumeroResultado(solicitacaoTrecho.largura)} × ${formatarNumeroResultado(solicitacaoTrecho.altura)} m, perfil ${resistencia.perfil}.`,
              `Momento resistente ${formatarGrandeza(resistencia.momentoResistenteKNm ?? undefined, 'kN·m')}; ` +
                `a flexão simples ${resistencia.secaoAtende ? 'atende' : 'não atende'} à comparação preliminar.`,
              resistencia.fonte,
              resistencia.limitacoes,
            ),
          );
        resultadosBarrote.push(
          criarResultadoCena(
            'Reações características do trecho (G/Q)',
            `A: G ${formatarReacao(solicitacaoTrecho.reacaoPermanenteCaracteristica)} + ` +
              `Q ${formatarReacao(solicitacaoTrecho.reacaoVariavelCaracteristica)}; ` +
              `B: G ${formatarReacao(solicitacaoTrecho.reacaoPermanenteCaracteristica)} + ` +
              `Q ${formatarReacao(solicitacaoTrecho.reacaoVariavelCaracteristica)}`,
            'SOLICITACAO',
            'NAO_VERIFICADO',
            `Trecho de ${formatarNumeroResultado(vao)} m associado à posição ${formatarNumeroResultado(centroX)} m do eixo de referência.`,
            `A API retorna reações iguais nos extremos para este trecho biapoiado com carga uniforme. Momento máximo: G ${formatarGrandeza(solicitacaoTrecho.momentoPermanenteCaracteristico, 'kN·m')} + Q ${formatarGrandeza(solicitacaoTrecho.momentoVariavelCaracteristico, 'kN·m')}; cortante máximo total ${formatarReacao(solicitacaoTrecho.cortanteMaximo)}.`,
            solicitacaoTrecho.fonte,
            `${solicitacaoTrecho.limitacoes} A associação ao pano é geométrica; não identifica nem verifica o frechal/esteio físico que recebe cada reação.`,
          ),
        );
      } else {
        const motivo =
          pano.eixoBarrotes !== 'Z'
            ? 'A orientação deste pano é X, enquanto a análise de referência da API representa barrotes ao longo do eixo Z.'
            : pisoMadeiraReferencia
              ? 'Não foi encontrado barrote e trecho da API com posição e vão coincidentes com este segmento.'
              : 'A análise de referência da API não retornou resultados do piso superior de madeira.';
        resultadosBarrote.push(
          criarResultadoCena(
            'Reações características do trecho',
            'Não associadas',
            'SOLICITACAO',
            'NAO_VERIFICADO',
            'Não há correspondência geométrica comprovada com um trecho calculado.',
            motivo,
            pisoMadeiraReferencia?.fonte ?? 'API de análise do piso de madeira.',
            'Não usar reações de outro pano ou orientação como substituição; apoio físico, ligações e resistência permanecem sem verificação.',
          ),
        );
      }
      const elementoBarrote: ElementoCena = {
        id: `barrote-compartilhado-${indiceBarrote}`,
        tipo: 'VIGA',
        rotulo: `Barrote superior ${indiceBarrote} · pano ${indicePano + 1}`,
        paredesConjuntoIds: [],
        materialConjunto: 'Madeira',
        posicao:
          pano.eixoBarrotes === 'X'
            ? {
                x: 8 + (pano.inicioX / laje.comprimento) * 84,
                y:
                  INICIO_PLANTA_PISO_2D +
                  ((pano.inicioZ + centroTransversal + laje.profundidade) / laje.profundidade) *
                    EXTENSAO_PLANTA_PISO_2D,
                largura: (vao / laje.comprimento) * 84,
                altura: Math.max(0.5, (0.08 / laje.profundidade) * EXTENSAO_PLANTA_PISO_2D),
              }
            : {
                x: 8 + ((centroX - 0.04) / laje.comprimento) * 84,
                y:
                  INICIO_PLANTA_PISO_2D +
                  ((pano.inicioZ + laje.profundidade) / laje.profundidade) *
                    EXTENSAO_PLANTA_PISO_2D,
                largura: Math.max(0.5, (0.08 / laje.comprimento) * 84),
                altura: (vao / laje.profundidade) * EXTENSAO_PLANTA_PISO_2D,
              },
        geometriaEspacial: {
          x,
          y: basePiso - alturaSecao,
          z,
          comprimento: pano.eixoBarrotes === 'X' ? vao : 0.08,
          altura: alturaSecao,
          profundidade: pano.eixoBarrotes === 'X' ? 0.08 : vao,
          esquematica: false,
        },
        resultados: resultadosBarrote,
      };
      elementos.push(elementoBarrote);
      vinculos.push({
        origemId: 'laje-compartilhada',
        destinoId: idBarrote,
        rotulo: 'apoio geométrico do assoalho; transferência e reações permanecem não verificadas',
      });
      const extremosBarrote =
        pano.eixoBarrotes === 'Z'
          ? [
              { x: centroX, z: pano.inicioZ },
              { x: centroX, z: pano.inicioZ + pano.profundidade },
            ]
          : [
              { x: pano.inicioX, z: pano.inicioZ + centroTransversal },
              { x: pano.inicioX + pano.largura, z: pano.inicioZ + centroTransversal },
            ];
      for (const extremo of extremosBarrote) {
        const idApoio = idParedeApoioNoPonto(
          extremo.x,
          extremo.z,
          pano.eixoBarrotes,
          laje,
          paredes,
        );
        if (idApoio === undefined) continue;
        const idConjuntoApoio = idApoio === null ? 'principal' : String(idApoio);
        if (!elementoBarrote.paredesConjuntoIds!.includes(idConjuntoApoio))
          elementoBarrote.paredesConjuntoIds!.push(idConjuntoApoio);
        const paredeApoio = paredeCenaNoPonto(elementos, idApoio, extremo.x, extremo.z);
        if (paredeApoio) {
          vinculos.push({
            origemId: idBarrote,
            destinoId: paredeApoio.id,
            rotulo: 'reação geométrica no extremo do barrote; não incorporada ao cálculo da parede',
          });
          const permanente = solicitacaoTrecho?.reacaoPermanenteCaracteristica;
          const variavel = solicitacaoTrecho?.reacaoVariavelCaracteristica;
          if (permanente != null && variavel != null) {
            const reacao = reacoesMadeiraPorParede.get(paredeApoio.id) ?? {
              permanente: 0,
              variavel: 0,
              quantidadeTrechos: 0,
              coordenadas: new Set<string>(),
            };
            reacao.permanente += permanente;
            reacao.variavel += variavel;
            reacao.quantidadeTrechos++;
            reacao.coordenadas.add(
              `(${formatarNumeroResultado(extremo.x)}, ${formatarNumeroResultado(extremo.z)})`,
            );
            reacoesMadeiraPorParede.set(paredeApoio.id, reacao);
          }
        }
      }
    }
  }
  for (const [idParede, reacao] of reacoesMadeiraPorParede) {
    elementos
      .find((elemento) => elemento.id === idParede)
      ?.resultados.push(
        criarResultadoCena(
          'Reações características do piso associadas geometricamente',
          `G ${formatarNumeroResultado(reacao.permanente)} kN + Q ${formatarNumeroResultado(reacao.variavel)} kN = ` +
            `${formatarNumeroResultado(reacao.permanente + reacao.variavel)} kN`,
          'SOLICITACAO',
          'NAO_VERIFICADO',
          `${reacao.quantidadeTrechos} extremidade(s) de trecho de barrote mapeadas para esta parede em ${[...reacao.coordenadas].join('; ')}.`,
          'Soma das reações de extremidade dos trechos da API associados por posição e vão aos barrotes geométricos do pano.',
          pisoMadeiraReferencia?.fonte ??
            'Equilíbrio estático dos trechos biapoiados da análise de piso de madeira.',
          'A associação é geométrica. Esta soma não foi aplicada ao frechal, esteio ou análise da parede e não verifica seções, ligações, continuidade ou fundação.',
        ),
      );
  }
}
