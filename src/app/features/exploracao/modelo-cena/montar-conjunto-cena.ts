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
  alinharExtremosVigasMadeira2D(elementosVista2D);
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
    ...elementos.filter((elemento) => elemento.id === 'laje-compartilhada'),
  );
  const barrotesCompartilhados = elementos.filter((elemento) =>
    elemento.id.startsWith('barrote-compartilhado-'),
  );
  for (const barrote of barrotesCompartilhados) {
    for (const idParede of barrote.paredesConjuntoIds ?? []) {
      const parede = elementos.find(
        (elemento) => elemento.tipo === 'PAREDE' && elemento.paredeConjuntoId === idParede,
      );
      if (!parede) continue;
      const painelParede = elementosVista2D.filter(
        (elemento) => elemento.tipo === 'PAREDE' && elemento.paredeConjuntoId === idParede,
      );
      if (painelParede.length === 0) continue;
      const frechaisParede = elementosVista2D.filter(
        (elemento) => elemento.paredeConjuntoId === idParede &&
          elemento.id.includes(':frechal-'),
      );
      elementosVista2D.push(
        projetarBarroteNaVistaDaParede(
          barrote,
          parede,
          painelParede,
          elementos.find((elemento) => elemento.id === 'laje-compartilhada'),
          frechaisParede,
        ),
      );
    }
  }
  distinguirExtremidadesCoincidentes2D(elementosVista2D);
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

/** Seções de panos opostos têm a mesma projeção na elevação de um apoio interno. */
export function distinguirExtremidadesCoincidentes2D(elementos: ElementoCena[]): void {
  const secoesPorPosicao = new Map<string, ElementoCena[]>();
  for (const elemento of elementos) {
    if (!elemento.id.startsWith('barrote-compartilhado-')) continue;
    const paredeId = elemento.paredesConjuntoIds?.[0];
    if (!paredeId) continue;
    const { x, y } = elemento.posicao;
    const chave = `${paredeId}:${x.toFixed(4)}:${y.toFixed(4)}`;
    const secoes = secoesPorPosicao.get(chave) ?? [];
    secoes.push(elemento);
    secoesPorPosicao.set(chave, secoes);
  }
  for (const secoes of secoesPorPosicao.values()) {
    if (secoes.length < 2) continue;
    secoes.sort((a, b) => a.id.localeCompare(b.id, undefined, { numeric: true }));
    const xOriginal = secoes[0].posicao.x;
    const larguraOriginal = Math.max(...secoes.map((secao) => secao.posicao.largura));
    const largura = Math.max(larguraOriginal, 1.6);
    const inicio = xOriginal + (larguraOriginal - largura) / 2;
    for (const [indice, secao] of secoes.entries()) {
      secao.posicao = {
        ...secao.posicao,
        x: inicio + (indice * largura) / secoes.length,
        largura: largura / secoes.length,
      };
      secao.secaoApoioCoincidente2D = true;
      secao.ladoApoioCoincidente2D = indice;
      secao.rotulo = `${secao.rotulo} · apoio ${indice + 1} de ${secoes.length} nesta posição`;
    }
  }
}

export function projetarBarroteNaVistaDaParede(
  barrote: ElementoCena,
  parede: ElementoCena,
  paineisParede: ElementoCena[],
  laje: ElementoCena | undefined,
  frechaisParede: ElementoCena[] = [],
): ElementoCena {
  const copiaRestrita: ElementoCena = {
    ...barrote,
    paredesConjuntoIds: [parede.paredeConjuntoId!],
  };
  const geometria = barrote.geometriaEspacial;
  const geometriaLaje = laje?.geometriaEspacial;
  const transformacao = parede.transformacaoConjunto ?? { x: 0, z: 0, rotacaoY: 0 };
  if (!geometria || !geometriaLaje) return copiaRestrita;
  const local = (x: number, z: number) => {
    const dx = x - transformacao.x;
    const dz = z - transformacao.z;
    return {
      x: Math.cos(transformacao.rotacaoY) * dx - Math.sin(transformacao.rotacaoY) * dz,
      z: Math.sin(transformacao.rotacaoY) * dx + Math.cos(transformacao.rotacaoY) * dz,
    };
  };
  const limitesLocais = (
    origemX: number,
    origemZ: number,
    largura: number,
    profundidade: number,
  ) => {
    const cantos = [
      local(origemX, origemZ),
      local(origemX + largura, origemZ),
      local(origemX, origemZ + profundidade),
      local(origemX + largura, origemZ + profundidade),
    ];
    return {
      minX: Math.min(...cantos.map((ponto) => ponto.x)),
      maxX: Math.max(...cantos.map((ponto) => ponto.x)),
      minZ: Math.min(...cantos.map((ponto) => ponto.z)),
      maxZ: Math.max(...cantos.map((ponto) => ponto.z)),
    };
  };
  const limitesBarrote = limitesLocais(
    geometria.x,
    geometria.z,
    geometria.comprimento,
    geometria.profundidade,
  );
  const geometriasPaineis = paineisParede.flatMap((painel) =>
    painel.geometriaEspacial ? [painel.geometriaEspacial] : [],
  );
  const inicioLocalParede = Math.min(...geometriasPaineis.map((painel) => painel.x));
  const fimLocalParede = Math.max(
    ...geometriasPaineis.map((painel) => painel.x + painel.comprimento),
  );
  const inicioTelaParede = Math.min(...paineisParede.map((painel) => painel.posicao.x));
  const fimTelaParede = Math.max(
    ...paineisParede.map((painel) => painel.posicao.x + painel.posicao.largura),
  );
  const escalaX =
    (fimTelaParede - inicioTelaParede) / Math.max(0.001, fimLocalParede - inicioLocalParede);
  // Esta vista é a elevação da parede: um barrote perpendicular a ela mostra
  // sua seção no apoio, não todo o vão projetado na direção da profundidade.
  const topoParede = Math.min(...paineisParede.map((painel) => painel.posicao.y));
  const alturaParede = Math.max(...paineisParede.map((painel) => painel.posicao.altura));
  const alturaFisicaParede = Math.max(...geometriasPaineis.map((painel) => painel.altura));
  const alturaBarrote =
    (geometria.altura / Math.max(0.001, alturaFisicaParede)) * alturaParede;
  const topoApoio = frechaisParede.length
    ? Math.min(...frechaisParede.map((frechal) => frechal.posicao.y))
    : topoParede - Math.max(0, geometriaLaje.y - geometria.y) /
      Math.max(0.001, alturaFisicaParede) * alturaParede;
  return {
    ...copiaRestrita,
    posicao: {
      x: inicioTelaParede + (limitesBarrote.minX - inicioLocalParede) * escalaX,
      y: topoApoio - alturaBarrote,
      largura: Math.max(0.35, (limitesBarrote.maxX - limitesBarrote.minX) * escalaX),
      altura: Math.max(0.16, alturaBarrote),
    },
  };
}

function alinharExtremosVigasMadeira2D(elementos: ElementoCena[]): void {
  const paredes = new Set(
    elementos
      .filter((elemento) => elemento.tipo === 'PAREDE' && elemento.paredeConjuntoId)
      .map((elemento) => elemento.paredeConjuntoId!),
  );
  for (const idParede of paredes) {
    const elementosParede = elementos.filter((elemento) => elemento.paredeConjuntoId === idParede);
    const limites = elementosParede.filter((elemento) => elemento.tipo === 'PAREDE');
    if (limites.length === 0) continue;
    const inicioParede = Math.min(...limites.map((elemento) => elemento.posicao.x));
    const fimParede = Math.max(
      ...limites.map((elemento) => elemento.posicao.x + elemento.posicao.largura),
    );
    for (const tipoViga of ['baldrame', 'frechal'] as const) {
      const vigas = elementosParede
        .filter((elemento) => elemento.tipo === 'VIGA' && elemento.id.includes(`:${tipoViga}-`))
        .sort((a, b) => a.posicao.x - b.posicao.x);
      if (vigas.length === 0) continue;
      if (vigas.length === 1) {
        vigas[0].posicao.x = inicioParede;
        vigas[0].posicao.largura = fimParede - inicioParede;
        continue;
      }
      const ultima = vigas[vigas.length - 1];
      const fimTrechoInicial = vigas[0].posicao.x + vigas[0].posicao.largura;
      vigas[0].posicao.x = inicioParede;
      vigas[0].posicao.largura = fimTrechoInicial - inicioParede;
      ultima.posicao.largura = fimParede - ultima.posicao.x;
    }
  }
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
