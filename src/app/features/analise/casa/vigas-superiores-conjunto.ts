import type {
  AnaliseGeometricaResponse,
  SolicitacoesVigasCompartilhadasRequest,
} from '../../../core/api/analise-geometrica.models';
import type { ParedeAdicionalProjeto } from '../../../core/api/perfis-locais.service';
import type { AnaliseParedeConjunto } from '../modelos-analise';
import type { MalhaApoiosLaje } from './apoios-laje-casa';

export interface LajeParaVigasConjunto {
  comprimento: number;
  profundidade: number;
  fck?: number | null;
  malhaApoios?: MalhaApoiosLaje | null;
  resultado?: AnaliseGeometricaResponse | null;
  madeira?: boolean;
}

export interface VaoVigaSuperiorPreparado {
  identificador: string;
  inicio: number;
  fim: number;
  area: number;
  trechos?: TrechoPerfil[];
}

export interface VigaSuperiorPreparada {
  identificador: string;
  nome: string;
  x: number;
  z: number;
  comprimento: number;
  eixo: 'X' | 'Z';
  largura: number;
  altura: number;
  idParedeApoio: number | null | undefined;
  areaAtribuida: number;
  vaos: VaoVigaSuperiorPreparado[];
}

export interface PreparacaoVigasSuperiores {
  vigas: VigaSuperiorPreparada[];
  request: SolicitacoesVigasCompartilhadasRequest | null;
  acoesPorArea: { permanente: number; variavel: number; fck: number } | null;
}

interface LinhaApoio {
  nome: string;
  x: number;
  z: number;
  comprimento: number;
  eixo: 'X' | 'Z';
  largura?: number;
  idParedeApoio?: number | null;
}
interface FaixaTributaria {
  inicio: number;
  comprimento: number;
  larguraTransversal: number;
}
interface TrechoPerfil {
  inicio: number;
  fim: number;
  permanenteInicio: number;
  permanenteFim: number;
  variavelInicio: number;
  variavelFim: number;
}
interface VaoComPerfil extends VaoVigaSuperiorPreparado {
  trechos: TrechoPerfil[];
}
interface VigaComPerfis extends VigaSuperiorPreparada {
  perfis: VaoComPerfil[];
}

function primitivaFaixaTributaria(
  x: number,
  comprimento: number,
  larguraTransversal: number,
): number {
  const limite = Math.min(larguraTransversal / 2, comprimento / 2);
  const posicao = Math.max(0, Math.min(comprimento, x));
  if (posicao <= limite) return posicao ** 2 / 2;
  if (posicao <= comprimento - limite) return limite ** 2 / 2 + limite * (posicao - limite);
  const inicioTrianguloFinal = comprimento - limite;
  return (
    limite ** 2 / 2 +
    limite * (comprimento - 2 * limite) +
    comprimento * (posicao - inicioTrianguloFinal) -
    (posicao ** 2 - inicioTrianguloFinal ** 2) / 2
  );
}

function faixasTributariasDaLinha(
  laje: LajeParaVigasConjunto,
  linha: LinhaApoio,
): FaixaTributaria[] {
  return (laje.malhaApoios?.panos ?? []).flatMap((pano) => {
    if (linha.eixo === 'Z') {
      const coincide =
        Math.abs(linha.z - pano.inicioZ) <= 0.01 ||
        Math.abs(linha.z - (pano.inicioZ + pano.profundidade)) <= 0.01;
      return coincide
        ? [
            {
              inicio: pano.inicioX - linha.x,
              comprimento: pano.largura,
              larguraTransversal: pano.profundidade,
            },
          ]
        : [];
    }
    const coincide =
      Math.abs(linha.x - pano.inicioX) <= 0.01 ||
      Math.abs(linha.x - (pano.inicioX + pano.largura)) <= 0.01;
    return coincide
      ? [
          {
            inicio: pano.inicioZ - linha.z,
            comprimento: pano.profundidade,
            larguraTransversal: pano.largura,
          },
        ]
      : [];
  });
}

function larguraTributariaNaPosicao(posicao: number, faixa: FaixaTributaria): number {
  const local = posicao - faixa.inicio;
  if (local < -1e-9 || local > faixa.comprimento + 1e-9) return 0;
  return Math.max(0, Math.min(local, faixa.comprimento - local, faixa.larguraTransversal / 2));
}

function areasTributariasPorVao(
  laje: LajeParaVigasConjunto,
  linha: LinhaApoio,
  idParede: number | null | undefined,
  analise: AnaliseParedeConjunto | undefined,
  parede: ParedeAdicionalProjeto | undefined,
): VaoVigaSuperiorPreparado[] {
  const malha = laje.malhaApoios;
  if (!malha) return [];
  const apoiosDeclarados =
    idParede === undefined ? [] : (malha.apoiosIntermediariosPorParede.get(idParede) ?? []);
  const apoiosDistribuidos = analise?.resultado.distribuicaoEstrutural?.pilares;
  // A resposta efetiva prevalece sobre a malha: um apoio planejado pode ter sido
  // omitido pela API por coincidir com uma abertura. As extremidades não criam vãos.
  const apoiosLocais = apoiosDistribuidos
    ? apoiosDistribuidos
        .filter((pilar) => pilar.classificacao === 'INTERMEDIARIO')
        .map((pilar) => pilar.posicaoLongitudinal)
    : apoiosDeclarados;
  const inicioParede = linha.eixo === 'Z' ? parede?.inicioX : parede?.inicioZ;
  const fimParede = linha.eixo === 'Z' ? parede?.fimX : parede?.fimZ;
  const inicioLinha = linha.eixo === 'Z' ? linha.x : linha.z;
  const apoiosNaLinha =
    inicioParede === undefined || fimParede === undefined
      ? apoiosLocais
      : apoiosLocais.map(
          (posicao) => inicioParede + Math.sign(fimParede - inicioParede) * posicao - inicioLinha,
        );
  const limites = [
    0,
    ...new Set(
      apoiosNaLinha
        .filter((posicao) => posicao > 0.001 && posicao < linha.comprimento - 0.001)
        .map((posicao) => Math.round(posicao * 1e6) / 1e6),
    ),
    linha.comprimento,
  ].sort((a, b) => a - b);
  const vaos = limites.slice(1).map((fim, indice) => ({
    identificador: '',
    inicio: limites[indice],
    fim,
    area: 0,
  }));
  for (const faixa of faixasTributariasDaLinha(laje, linha)) {
    const inicioBorda = faixa.inicio;
    const comprimentoBorda = faixa.comprimento;
    const fimBorda = inicioBorda + comprimentoBorda;
    for (const vao of vaos) {
      const inicio = Math.max(inicioBorda, vao.inicio);
      const fim = Math.min(fimBorda, vao.fim);
      if (fim <= inicio) continue;
      vao.area +=
        primitivaFaixaTributaria(fim - inicioBorda, comprimentoBorda, faixa.larguraTransversal) -
        primitivaFaixaTributaria(inicio - inicioBorda, comprimentoBorda, faixa.larguraTransversal);
    }
  }
  return vaos;
}

function acoesLajePorArea(
  laje: LajeParaVigasConjunto,
): { permanente: number; variavel: number; fck: number } | null {
  const paineis = laje.resultado?.distribuicaoEstrutural?.paineis ?? [];
  const area = laje.comprimento * laje.profundidade;
  if (!paineis.length || !(area > 0)) return null;
  const fck = laje.fck ?? paineis.find((painel) => painel.resultadoViga?.fck)?.resultadoViga?.fck;
  if (fck == null) return null;
  let permanente = 0;
  let variavel = 0;
  let encontrouAcao = false;
  for (const painel of paineis)
    for (const parcela of painel.resultadoViga?.parcelasCarga ?? []) {
      if (!parcela.codigo.startsWith('LAJE_')) continue;
      encontrouAcao = true;
      const totalPainel = parcela.valor * painel.comprimento;
      if (parcela.natureza === 'PERMANENTE') permanente += totalPainel;
      if (parcela.natureza === 'VARIAVEL') variavel += totalPainel;
    }
  return encontrouAcao ? { permanente: permanente / area, variavel: variavel / area, fck } : null;
}

function construirPerfil(
  vao: VaoVigaSuperiorPreparado,
  faixas: FaixaTributaria[],
  permanentePorArea: number,
  variavelPorArea: number,
  pesoProprio: number,
): TrechoPerfil[] {
  const pontos = new Set([vao.inicio, vao.fim]);
  for (const faixa of faixas) {
    const rampa = Math.min(faixa.larguraTransversal / 2, faixa.comprimento / 2);
    for (const ponto of [
      faixa.inicio,
      faixa.inicio + rampa,
      faixa.inicio + faixa.comprimento - rampa,
      faixa.inicio + faixa.comprimento,
    ]) {
      if (ponto > vao.inicio + 1e-9 && ponto < vao.fim - 1e-9) pontos.add(ponto);
    }
  }
  const ordenados = [...pontos].sort((a, b) => a - b);
  const largura = (posicao: number) =>
    faixas.reduce((total, faixa) => total + larguraTributariaNaPosicao(posicao, faixa), 0);
  return ordenados.slice(1).map((fim, indice) => {
    const inicio = ordenados[indice];
    const larguraInicio = largura(inicio);
    const larguraFim = largura(fim);
    return {
      inicio: inicio - vao.inicio,
      fim: fim - vao.inicio,
      permanenteInicio: permanentePorArea * larguraInicio + pesoProprio,
      permanenteFim: permanentePorArea * larguraFim + pesoProprio,
      variavelInicio: variavelPorArea * larguraInicio,
      variavelFim: variavelPorArea * larguraFim,
    };
  });
}

function idDaParedeDaLinha(
  linha: LinhaApoio,
  paredes: ParedeAdicionalProjeto[],
): number | null | undefined {
  if (linha.nome === 'frente') return null;
  const parede = paredes.find((item) => {
    if (item.eixo !== linha.eixo) return false;
    if (linha.eixo === 'Z')
      return (
        Math.abs(item.inicioZ - linha.z) <= 0.2 &&
        Math.abs(Math.min(item.inicioX, item.fimX) - linha.x) <= 0.2 &&
        Math.abs(Math.max(item.inicioX, item.fimX) - (linha.x + linha.comprimento)) <= 0.2
      );
    return (
      Math.abs(item.inicioX - linha.x) <= 0.2 &&
      Math.abs(Math.min(item.inicioZ, item.fimZ) - linha.z) <= 0.2 &&
      Math.abs(Math.max(item.inicioZ, item.fimZ) - (linha.z + linha.comprimento)) <= 0.2
    );
  });
  return parede?.id;
}

export function prepararVigasSuperioresConjunto(
  analises: AnaliseParedeConjunto[],
  paredes: ParedeAdicionalProjeto[],
  laje: LajeParaVigasConjunto,
): PreparacaoVigasSuperiores | null {
  const malha = laje.malhaApoios;
  if (!malha || laje.madeira) return null;
  const linhasLegadas: LinhaApoio[] = [
    { nome: 'frente', x: 0, z: 0, comprimento: laje.comprimento, eixo: 'Z' },
    { nome: 'fundos', x: 0, z: -laje.profundidade, comprimento: laje.comprimento, eixo: 'Z' },
    { nome: 'esquerda', x: 0, z: -laje.profundidade, comprimento: laje.profundidade, eixo: 'X' },
    {
      nome: 'direita',
      x: laje.comprimento,
      z: -laje.profundidade,
      comprimento: laje.profundidade,
      eixo: 'X',
    },
  ];
  if (malha.eixoVerticalX !== null && malha.eixoHorizontalZ !== null) {
    linhasLegadas.push(
      {
        nome: 'divisória longitudinal',
        x: malha.eixoVerticalX,
        z: -laje.profundidade,
        comprimento: laje.profundidade,
        eixo: 'X',
      },
      {
        nome: 'divisória transversal',
        x: 0,
        z: malha.eixoHorizontalZ,
        comprimento: laje.comprimento,
        eixo: 'Z',
      },
    );
  }
  const linhas: LinhaApoio[] =
    malha.linhasApoio?.map((apoio) => ({
      nome: apoio.idParede === null ? 'frente' : `parede ${apoio.idParede}`,
      x: apoio.eixo === 'X' ? apoio.coordenada : apoio.inicio,
      z: apoio.eixo === 'X' ? apoio.inicio : apoio.coordenada,
      comprimento: apoio.fim - apoio.inicio,
      eixo: apoio.eixo,
      largura: apoio.largura,
      idParedeApoio: apoio.idParede,
    })) ?? linhasLegadas;
  const intensidades = acoesLajePorArea(laje);
  const vigas: VigaComPerfis[] = linhas.map((linha, indice) => {
    const idParedeApoio =
      linha.idParedeApoio !== undefined ? linha.idParedeApoio : idDaParedeDaLinha(linha, paredes);
    const analiseApoio = analises.find((analise) => analise.id === idParedeApoio);
    const areasVao = areasTributariasPorVao(
      laje,
      linha,
      idParedeApoio,
      analiseApoio,
      paredes.find((parede) => parede.id === idParedeApoio),
    );
    // A viga superior é proposta separadamente da viga da parede; 19 cm é a
    // largura inicial do projeto para esse apoio, preservando larguras maiores.
    const largura = Math.max(0.19, linha.largura ?? (indice >= 4 ? 0.6 : 0.35));
    const maiorVao = Math.max(0, ...areasVao.map((vao) => vao.fim - vao.inicio));
    // Pré-dimensionamento de tramo biapoiado: h ≈ L/10, em módulos de 5 cm.
    const altura = Math.max(0.4, Math.ceil(maiorVao * 2 - 1e-9) / 20);
    const faixas = faixasTributariasDaLinha(laje, linha);
    const vaosComPerfil: VaoComPerfil[] = areasVao.map((vao, indiceVao) => ({
      ...vao,
      identificador: `viga-topo-${indice + 1}:vao-${indiceVao + 1}`,
      trechos: intensidades
        ? construirPerfil(
            vao,
            faixas,
            intensidades.permanente,
            intensidades.variavel,
            largura * altura * 25,
          )
        : [],
    }));
    return {
      identificador: `viga-topo-${indice + 1}`,
      nome: linha.nome,
      x: linha.x,
      z: linha.z,
      comprimento: linha.comprimento,
      eixo: linha.eixo,
      largura,
      altura,
      idParedeApoio,
      areaAtribuida:
        idParedeApoio === undefined ? 0 : (malha.areasPorParede.get(idParedeApoio) ?? 0),
      vaos: vaosComPerfil,
      perfis: vaosComPerfil,
    };
  });
  const request = intensidades
    ? {
        tramos: vigas.flatMap((viga) =>
          viga.perfis.map((vao) => ({
            identificador: vao.identificador,
            comprimento: vao.fim - vao.inicio,
            largura: viga.largura,
            altura: viga.altura,
            fck: intensidades.fck,
            trechos: vao.trechos,
          })),
        ),
      }
    : null;
  return { vigas, request, acoesPorArea: intensidades };
}
