import type { ParedeAdicionalProjeto } from '../../../core/api/perfis-locais.service';
import { converterParaMetros, type UnidadeComprimento } from '../../../shared/unidades/comprimento';

export interface LinhaApoioLaje {
  idParede: number | null;
  eixo: 'X' | 'Z';
  coordenada: number;
  inicio: number;
  fim: number;
  largura: number;
}

export interface MalhaApoiosLaje {
  tipo: 'PERIMETRO' | 'GRADE_INTERNA';
  largura: number;
  profundidade: number;
  eixoVerticalX: number | null;
  eixoHorizontalZ: number | null;
  vaoMaximo: number;
  maiorDesvioEncontro: number;
  areasPorParede: Map<number | null, number>;
  apoiosIntermediariosPorParede: Map<number | null, number[]>;
  areasPorParedeMadeira: Map<number | null, number>;
  linhasApoio?: LinhaApoioLaje[];
  apoiosParciais?: Array<{
    idParede: number;
    eixo: 'X' | 'Z';
    x: number;
    z: number;
    comprimento: number;
    largura: number;
  }>;
  panos: Array<{
    largura: number;
    profundidade: number;
    area: number;
    inicioX: number;
    inicioZ: number;
    eixoBarrotes: 'X' | 'Z';
  }>;
}

// Pontas desenhadas à mão dentro dessa distância são tratadas como o mesmo encontro.
const tolerancia = 0.2;
const igual = (a: number, b: number) => Math.abs(a - b) <= tolerancia;
const entre = (valor: number, a: number, b: number) =>
  valor > a + tolerancia && valor < b - tolerancia;
type RetanguloParede = { minX: number; maxX: number; minZ: number; maxZ: number };
const facesParede = (parede: ParedeAdicionalProjeto): RetanguloParede =>
  parede.eixo === 'X'
    ? {
        minX: parede.inicioX - parede.espessura / 2,
        maxX: parede.inicioX + parede.espessura / 2,
        minZ: Math.min(parede.inicioZ, parede.fimZ),
        maxZ: Math.max(parede.inicioZ, parede.fimZ),
      }
    : {
        minX: Math.min(parede.inicioX, parede.fimX),
        maxX: Math.max(parede.inicioX, parede.fimX),
        minZ: parede.inicioZ - parede.espessura / 2,
        maxZ: parede.inicioZ + parede.espessura / 2,
      };
const distanciaEntreFaces = (a: RetanguloParede, b: RetanguloParede): number =>
  Math.hypot(
    Math.max(0, a.minX - b.maxX, b.minX - a.maxX),
    Math.max(0, a.minZ - b.maxZ, b.minZ - a.maxZ),
  );
const estrutural = (parede: ParedeAdicionalProjeto) => {
  const pilar = parede.valores?.['pilar'] as Record<string, unknown> | undefined;
  return pilar?.['incluir'] === true;
};
const larguraVigaEmMetros = (parede: ParedeAdicionalProjeto): number => {
  const viga = parede.valores?.['viga'] as Record<string, unknown> | undefined;
  const largura = typeof viga?.['largura'] === 'number' ? (viga['largura'] as number) : 12;
  return viga?.['unidadeLargura'] === 'm' ? largura : largura / 100;
};
const dimensaoPilarParaValidacao = (parede?: ParedeAdicionalProjeto): number => {
  const pilar = parede?.valores?.['pilar'] as Record<string, unknown> | undefined;
  const valor = typeof pilar?.['menorDimensao'] === 'number' ? pilar['menorDimensao'] : 19;
  const unidadeInformada = pilar?.['unidadeMenorDimensao'];
  const unidade: UnidadeComprimento =
    unidadeInformada === 'm' || unidadeInformada === 'mm' ? unidadeInformada : 'cm';
  // A API usa 19 cm quando o request não declara a dimensão longitudinal do pilar.
  return Math.max(0.19, converterParaMetros(valor, unidade));
};

interface Celula {
  inicioX: number;
  fimX: number;
  frenteZ: number;
  fundosZ: number;
}

/**
 * Constrói painéis retangulares a partir das linhas portantes ortogonais que
 * efetivamente cruzam a laje. Linhas internas completas e parciais podem ser
 * combinadas em qualquer quantidade; trechos que não fecham uma subdivisão
 * apoiada são recusados em vez de receberem uma distribuição inventada.
 */
export function detectarMalhaApoiosLaje(
  largura: number,
  profundidade: number,
  paredes: ParedeAdicionalProjeto[],
  _madeira: boolean,
  espessuraPrincipal: number,
): MalhaApoiosLaje | null {
  if (!(largura > 0 && profundidade > 0)) return null;
  const apoios = paredes.filter(estrutural);
  const horizontais = apoios.filter(
    (parede) =>
      parede.eixo === 'Z' &&
      igual(parede.inicioZ, parede.fimZ) &&
      Math.min(parede.inicioX, parede.fimX) >= -tolerancia &&
      Math.max(parede.inicioX, parede.fimX) <= largura + tolerancia,
  );
  const verticais = apoios.filter(
    (parede) =>
      parede.eixo === 'X' &&
      igual(parede.inicioX, parede.fimX) &&
      Math.min(parede.inicioZ, parede.fimZ) >= -profundidade - tolerancia &&
      Math.max(parede.inicioZ, parede.fimZ) <= tolerancia,
  );
  const frente: LinhaApoioLaje = {
    idParede: null,
    eixo: 'Z',
    coordenada: 0,
    inicio: 0,
    fim: largura,
    largura: 0.35,
  };
  const cobreHorizontal = (parede: ParedeAdicionalProjeto, x0: number, x1: number) =>
    igual(parede.inicioZ, parede.fimZ) &&
    Math.min(parede.inicioX, parede.fimX) <= x0 + tolerancia &&
    Math.max(parede.inicioX, parede.fimX) >= x1 - tolerancia;
  const cobreVertical = (parede: ParedeAdicionalProjeto, z0: number, z1: number) =>
    igual(parede.inicioX, parede.fimX) &&
    Math.min(parede.inicioZ, parede.fimZ) <= z1 + tolerancia &&
    Math.max(parede.inicioZ, parede.fimZ) >= z0 - tolerancia;
  const suportaHorizontal = (z: number, x0: number, x1: number): number | null | undefined => {
    if (igual(z, 0)) return null;
    return horizontais.find((parede) => igual(parede.inicioZ, z) && cobreHorizontal(parede, x0, x1))
      ?.id;
  };
  const suportaVertical = (x: number, z0: number, z1: number): number | undefined =>
    verticais.find((parede) => igual(parede.inicioX, x) && cobreVertical(parede, z0, z1))?.id;

  const linhasVerticaisCompletas = verticais.filter(
    (parede) =>
      igual(Math.min(parede.inicioZ, parede.fimZ), -profundidade) &&
      igual(Math.max(parede.inicioZ, parede.fimZ), 0),
  );
  const linhasHorizontaisCompletas = horizontais.filter(
    (parede) =>
      igual(Math.min(parede.inicioX, parede.fimX), 0) &&
      igual(Math.max(parede.inicioX, parede.fimX), largura),
  );
  const esquerda = linhasVerticaisCompletas.find((parede) => igual(parede.inicioX, 0));
  const direita = linhasVerticaisCompletas.find((parede) => igual(parede.inicioX, largura));
  const fundos = linhasHorizontaisCompletas.find((parede) => igual(parede.inicioZ, -profundidade));
  if (!esquerda || !direita || !fundos) return null;

  const cortesXBase = [0, largura, ...linhasVerticaisCompletas.map((parede) => parede.inicioX)]
    .filter((x) => x >= -tolerancia && x <= largura + tolerancia)
    .map((x) => (Math.abs(x) <= tolerancia ? 0 : Math.abs(x - largura) <= tolerancia ? largura : x))
    .sort((a, b) => a - b)
    .filter((x, indice, valores) => !indice || !igual(x, valores[indice - 1]));
  const cortesZBase = [
    0,
    -profundidade,
    ...linhasHorizontaisCompletas.map((parede) => parede.inicioZ),
  ]
    .filter((z) => z >= -profundidade - tolerancia && z <= tolerancia)
    .map((z) =>
      Math.abs(z) <= tolerancia ? 0 : Math.abs(z + profundidade) <= tolerancia ? -profundidade : z,
    )
    .sort((a, b) => b - a)
    .filter((z, indice, valores) => !indice || !igual(z, valores[indice - 1]));
  let celulas: Celula[] = [];
  for (let iz = 0; iz < cortesZBase.length - 1; iz++)
    for (let ix = 0; ix < cortesXBase.length - 1; ix++)
      celulas.push({
        inicioX: cortesXBase[ix],
        fimX: cortesXBase[ix + 1],
        frenteZ: cortesZBase[iz],
        fundosZ: cortesZBase[iz + 1],
      });

  const apoiosParciais: Array<{ parede: ParedeAdicionalProjeto; eixo: 'X' | 'Z' }> = [];
  for (const parede of apoios) {
    if (
      parede.eixo === 'X' &&
      entre(parede.inicioX, 0, largura) &&
      (!igual(Math.min(parede.inicioZ, parede.fimZ), -profundidade) ||
        !igual(Math.max(parede.inicioZ, parede.fimZ), 0)) &&
      Math.min(parede.inicioZ, parede.fimZ) > -profundidade - tolerancia &&
      Math.max(parede.inicioZ, parede.fimZ) < tolerancia
    )
      apoiosParciais.push({ parede, eixo: 'X' });
    if (
      parede.eixo === 'Z' &&
      entre(parede.inicioZ, -profundidade, 0) &&
      (!igual(Math.min(parede.inicioX, parede.fimX), 0) ||
        !igual(Math.max(parede.inicioX, parede.fimX), largura)) &&
      Math.min(parede.inicioX, parede.fimX) > -tolerancia &&
      Math.max(parede.inicioX, parede.fimX) < largura + tolerancia
    )
      apoiosParciais.push({ parede, eixo: 'Z' });
  }
  for (const apoio of apoiosParciais) {
    const proxima: Celula[] = [];
    for (const celula of celulas) {
      const parede = apoio.parede;
      if (
        apoio.eixo === 'X' &&
        entre(parede.inicioX, celula.inicioX, celula.fimX) &&
        Math.min(parede.inicioZ, parede.fimZ) <= celula.fundosZ + tolerancia &&
        Math.max(parede.inicioZ, parede.fimZ) >= celula.frenteZ - tolerancia
      ) {
        proxima.push({ ...celula, fimX: parede.inicioX }, { ...celula, inicioX: parede.inicioX });
      } else if (
        apoio.eixo === 'Z' &&
        entre(parede.inicioZ, celula.fundosZ, celula.frenteZ) &&
        Math.min(parede.inicioX, parede.fimX) <= celula.inicioX + tolerancia &&
        Math.max(parede.inicioX, parede.fimX) >= celula.fimX - tolerancia
      ) {
        proxima.push(
          { ...celula, fundosZ: parede.inicioZ },
          { ...celula, frenteZ: parede.inicioZ },
        );
      } else proxima.push(celula);
    }
    celulas = proxima;
  }

  const panos: MalhaApoiosLaje['panos'] = [];
  const areasPorParede = new Map<number | null, number>([[null, 0]]);
  const areasPorParedeMadeira = new Map<number | null, number>([[null, 0]]);
  const somar = (mapa: Map<number | null, number>, id: number | null, area: number) =>
    mapa.set(id, (mapa.get(id) ?? 0) + area);
  const linhasUsadas = new Map<string, LinhaApoioLaje>();
  const adicionarLinha = (
    idParede: number | null,
    eixo: 'X' | 'Z',
    coordenada: number,
    inicio: number,
    fim: number,
  ) => {
    const chave = `${idParede}:${eixo}:${coordenada.toFixed(5)}`;
    const larguraViga =
      idParede === null
        ? 0.35
        : larguraVigaEmMetros(apoios.find((parede) => parede.id === idParede)!);
    const existente = linhasUsadas.get(chave);
    if (existente) {
      existente.inicio = Math.min(existente.inicio, inicio);
      existente.fim = Math.max(existente.fim, fim);
    } else
      linhasUsadas.set(chave, { idParede, eixo, coordenada, inicio, fim, largura: larguraViga });
  };
  const celulasComApoios = celulas.map((celula) => {
    const z0 = celula.frenteZ;
    const z1 = celula.fundosZ;
    const esquerdo = suportaVertical(celula.inicioX, z1, z0);
    const direito = suportaVertical(celula.fimX, z1, z0);
    const superior = suportaHorizontal(z0, celula.inicioX, celula.fimX);
    const inferior = suportaHorizontal(z1, celula.inicioX, celula.fimX);
    if (
      esquerdo === undefined ||
      direito === undefined ||
      superior === undefined ||
      inferior === undefined
    )
      return null;
    return { celula, esquerdo, direito, superior, inferior };
  });
  if (celulasComApoios.some((celula) => celula === null)) return null;
  for (const item of celulasComApoios) {
    const { celula, esquerdo, direito, superior, inferior } = item!;
    const w = celula.fimX - celula.inicioX;
    const d = celula.frenteZ - celula.fundosZ;
    const area = w * d;
    const eixoBarrotes: 'X' | 'Z' = w <= d ? 'X' : 'Z';
    panos.push({
      largura: w,
      profundidade: d,
      area,
      inicioX: celula.inicioX,
      inicioZ: celula.fundosZ,
      eixoBarrotes,
    });
    const areaBordaX = Math.min(w, d) ** 2 / 4;
    const areaBordaZ = (area - 2 * areaBordaX) / 2;
    const areaVertical = w <= d ? areaBordaZ : areaBordaX;
    const areaHorizontal = w <= d ? areaBordaX : areaBordaZ;
    somar(areasPorParede, esquerdo, areaVertical);
    somar(areasPorParede, direito, areaVertical);
    somar(areasPorParede, superior, areaHorizontal);
    somar(areasPorParede, inferior, areaHorizontal);
    if (eixoBarrotes === 'X') {
      somar(areasPorParedeMadeira, esquerdo, area / 2);
      somar(areasPorParedeMadeira, direito, area / 2);
    } else {
      somar(areasPorParedeMadeira, superior, area / 2);
      somar(areasPorParedeMadeira, inferior, area / 2);
    }
    adicionarLinha(esquerdo, 'X', celula.inicioX, celula.fundosZ, celula.frenteZ);
    adicionarLinha(direito, 'X', celula.fimX, celula.fundosZ, celula.frenteZ);
    adicionarLinha(superior, 'Z', celula.frenteZ, celula.inicioX, celula.fimX);
    adicionarLinha(inferior, 'Z', celula.fundosZ, celula.inicioX, celula.fimX);
  }

  // Se uma parede estrutural entra no pano mas não consegue formar uma borda
  // apoiada, não se declara uma malha válida nem se distribui carga fictícia.
  for (const apoio of apoiosParciais) {
    const comprimentoParede =
      apoio.eixo === 'X'
        ? Math.abs(apoio.parede.fimZ - apoio.parede.inicioZ)
        : Math.abs(apoio.parede.fimX - apoio.parede.inicioX);
    const comprimentoRepresentado = [...linhasUsadas.values()]
      .filter((linha) => linha.idParede === apoio.parede.id)
      .reduce((soma, linha) => soma + linha.fim - linha.inicio, 0);
    if (Math.abs(comprimentoRepresentado - comprimentoParede) > tolerancia) return null;
  }

  // O exemplo admite uma parede frontal principal sem ID na lista adicional.
  if (!linhasUsadas.has('null:Z:0.00000')) return null;
  const linhasApoio = [...linhasUsadas.values()];
  const verticaisInteriores = linhasApoio.filter(
    (linha) => linha.eixo === 'X' && entre(linha.coordenada, 0, largura),
  );
  const horizontaisInteriores = linhasApoio.filter(
    (linha) => linha.eixo === 'Z' && entre(linha.coordenada, -profundidade, 0),
  );
  const apoiosIntermediariosPorParede = new Map<number | null, number[]>();
  for (const linha of linhasApoio) {
    const parede =
      linha.idParede === null ? undefined : paredes.find((item) => item.id === linha.idParede);
    const inicioLongitudinal = linha.eixo === 'X' ? (parede?.inicioZ ?? 0) : (parede?.inicioX ?? 0);
    const fimLongitudinal =
      linha.eixo === 'X' ? (parede?.fimZ ?? inicioLongitudinal) : (parede?.fimX ?? largura);
    const sentidoLongitudinal = Math.sign(fimLongitudinal - inicioLongitudinal) || 1;
    const posicoes = linhasApoio.flatMap((outra) => {
      if (linha.eixo === outra.eixo) return [];
      if (
        outra.coordenada < linha.inicio - tolerancia ||
        outra.coordenada > linha.fim + tolerancia ||
        linha.coordenada < outra.inicio - tolerancia ||
        linha.coordenada > outra.fim + tolerancia
      )
        return [];
      const posicao = (outra.coordenada - inicioLongitudinal) * sentidoLongitudinal;
      return posicao > 0.001 && posicao < Math.abs(fimLongitudinal - inicioLongitudinal) - 0.001
        ? [posicao]
        : [];
    });
    const comprimento = Math.abs(fimLongitudinal - inicioLongitudinal);
    const dimensaoPilar = dimensaoPilarParaValidacao(parede);
    const afastamentoExtremo = dimensaoPilar * 1.5;
    let apoioAnterior: number | null = null;
    const apoiosValidos = [...new Set(posicoes.map((posicao) => Math.round(posicao * 1e6) / 1e6))]
      .sort((a, b) => a - b)
      .filter((posicao) => {
        if (
          posicao <= afastamentoExtremo ||
          comprimento - posicao <= afastamentoExtremo ||
          (apoioAnterior !== null && posicao - apoioAnterior <= dimensaoPilar)
        )
          return false;
        apoioAnterior = posicao;
        return true;
      });
    apoiosIntermediariosPorParede.set(
      linha.idParede,
      apoiosValidos,
    );
  }
  const apoiosParciaisSaida = apoiosParciais.map((apoio) => ({
    idParede: apoio.parede.id,
    eixo: apoio.eixo,
    x:
      apoio.eixo === 'X' ? apoio.parede.inicioX : Math.min(apoio.parede.inicioX, apoio.parede.fimX),
    z:
      apoio.eixo === 'X' ? Math.min(apoio.parede.inicioZ, apoio.parede.fimZ) : apoio.parede.inicioZ,
    comprimento:
      apoio.eixo === 'X'
        ? Math.abs(apoio.parede.fimZ - apoio.parede.inicioZ)
        : Math.abs(apoio.parede.fimX - apoio.parede.inicioX),
    largura: larguraVigaEmMetros(apoio.parede),
  }));
  const frenteFaces: RetanguloParede = {
    minX: 0,
    maxX: largura,
    minZ: -espessuraPrincipal / 2,
    maxZ: espessuraPrincipal / 2,
  };
  const desviosContorno = [
    distanciaEntreFaces(facesParede(fundos), facesParede(esquerda)),
    distanciaEntreFaces(facesParede(fundos), facesParede(direita)),
    distanciaEntreFaces(frenteFaces, facesParede(esquerda)),
    distanciaEntreFaces(frenteFaces, facesParede(direita)),
  ];
  const maiorDesvioEncontro = Math.max(
    ...desviosContorno,
    ...apoiosParciais.flatMap((apoio) => {
      const parede = apoio.parede;
      const ends =
        apoio.eixo === 'X' ? [parede.inicioZ, parede.fimZ] : [parede.inicioX, parede.fimX];
      return ends.map((extremo) => {
        const coordenadaFixa = apoio.eixo === 'X' ? parede.inicioX : parede.inicioZ;
        const encontraLinha = linhasApoio.some(
          (linha) =>
            linha.eixo !== apoio.eixo &&
            (apoio.eixo === 'X'
              ? igual(linha.coordenada, extremo) &&
                coordenadaFixa >= linha.inicio - tolerancia &&
                coordenadaFixa <= linha.fim + tolerancia
              : igual(linha.coordenada, extremo) &&
                coordenadaFixa >= linha.inicio - tolerancia &&
                coordenadaFixa <= linha.fim + tolerancia),
        );
        return encontraLinha ? 0 : Infinity;
      });
    }),
  );
  if (!Number.isFinite(maiorDesvioEncontro)) return null;
  const primeiroVertical = verticaisInteriores[0]?.coordenada ?? null;
  const primeiroHorizontal = horizontaisInteriores[0]?.coordenada ?? null;
  const possuiApoioInterno = verticaisInteriores.length > 0 || horizontaisInteriores.length > 0;
  return {
    tipo: possuiApoioInterno ? 'GRADE_INTERNA' : 'PERIMETRO',
    largura,
    profundidade,
    eixoVerticalX: primeiroVertical,
    eixoHorizontalZ: primeiroHorizontal,
    maiorDesvioEncontro,
    vaoMaximo: Math.max(...panos.map((pano) => Math.min(pano.largura, pano.profundidade))),
    areasPorParede,
    areasPorParedeMadeira,
    linhasApoio,
    apoiosParciais: apoiosParciaisSaida,
    apoiosIntermediariosPorParede,
    panos,
  };
}
