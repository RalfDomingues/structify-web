import type { ParedeAdicionalProjeto } from '../../../core/api/perfis-locais.service';

/** Modelo geométrico preliminar: quatro panos retangulares e vigas em cruz. */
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
  panos: Array<{ largura: number; profundidade: number; area: number;
    inicioX: number; inicioZ: number; eixoBarrotes: 'X' | 'Z' }>;
}

// Pontas desenhadas à mão dentro dessa distância são tratadas como o mesmo encontro.
// A atração do editor deve aproximá-las exatamente em novos desenhos.
const tolerancia = 0.20;
const igual = (a: number, b: number) => Math.abs(a - b) <= tolerancia;
const entre = (valor: number, a: number, b: number) => valor > a + tolerancia && valor < b - tolerancia;
const estrutural = (parede: ParedeAdicionalProjeto, madeira: boolean) => {
  const pilar = parede.valores?.['pilar'] as Record<string, unknown> | undefined;
  const viga = parede.valores?.['viga'] as Record<string, unknown> | undefined;
  return pilar?.['incluir'] === true && (madeira || typeof viga?.['largura'] === 'number');
};

/** Reconhece o contorno apoiado e, quando presentes, as duas linhas internas completas. */
export function detectarMalhaApoiosLaje(largura: number, profundidade: number,
  paredes: ParedeAdicionalProjeto[], madeira: boolean): MalhaApoiosLaje | null {
  if (!(largura > 0 && profundidade > 0)) return null;
  const apoio = paredes.filter(parede => estrutural(parede, madeira));
  const horizontal = apoio.filter(parede => parede.eixo === 'Z'
    && igual(Math.min(parede.inicioX, parede.fimX), 0)
    && igual(Math.max(parede.inicioX, parede.fimX), largura)
    && igual(parede.inicioZ, parede.fimZ));
  const vertical = apoio.filter(parede => parede.eixo === 'X'
    && igual(Math.max(parede.inicioZ, parede.fimZ), 0)
    && igual(Math.min(parede.inicioZ, parede.fimZ), -profundidade)
    && igual(parede.inicioX, parede.fimX));
  const fundos = horizontal.find(parede => igual(parede.inicioZ, -profundidade));
  const esquerda = vertical.find(parede => igual(parede.inicioX, 0));
  const direita = vertical.find(parede => igual(parede.inicioX, largura));
  const meioHorizontal = horizontal.filter(parede => entre(parede.inicioZ, -profundidade, 0));
  const meioVertical = vertical.filter(parede => entre(parede.inicioX, 0, largura));
  if (!fundos || !esquerda || !direita || meioHorizontal.length !== meioVertical.length
    || meioHorizontal.length > 1) return null;
  const tipo = meioHorizontal.length ? 'GRADE_INTERNA' : 'PERIMETRO';
  const eixoVerticalX = meioVertical[0]?.inicioX ?? null;
  const eixoHorizontalZ = meioHorizontal[0]?.inicioZ ?? null;
  const xs = eixoVerticalX === null ? [0, largura] : [0, eixoVerticalX, largura];
  const zs = eixoHorizontalZ === null ? [0, profundidade] : [0, -eixoHorizontalZ, profundidade];
  const verticais = eixoVerticalX === null
    ? [esquerda.id, direita.id] : [esquerda.id, meioVertical[0].id, direita.id];
  const horizontais = eixoHorizontalZ === null
    ? [null, fundos.id] : [null, meioHorizontal[0].id, fundos.id];
  const desvios = [
    Math.min(fundos.inicioX, fundos.fimX), Math.max(fundos.inicioX, fundos.fimX) - largura,
    fundos.inicioZ + profundidade, esquerda.inicioX,
    Math.max(esquerda.inicioZ, esquerda.fimZ), Math.min(esquerda.inicioZ, esquerda.fimZ) + profundidade,
    direita.inicioX - largura, Math.max(direita.inicioZ, direita.fimZ),
    Math.min(direita.inicioZ, direita.fimZ) + profundidade,
  ];
  if (tipo === 'GRADE_INTERNA') desvios.push(
    Math.min(meioHorizontal[0].inicioX, meioHorizontal[0].fimX),
    Math.max(meioHorizontal[0].inicioX, meioHorizontal[0].fimX) - largura,
    Math.max(meioVertical[0].inicioZ, meioVertical[0].fimZ),
    Math.min(meioVertical[0].inicioZ, meioVertical[0].fimZ) + profundidade,
  );
  const areasPorParede = new Map<number | null, number>([
    [null, 0], [fundos.id, 0], [esquerda.id, 0], [direita.id, 0],
    ...(tipo === 'GRADE_INTERNA' ? [[meioHorizontal[0].id, 0], [meioVertical[0].id, 0]] as [number, number][] : []),
  ]);
  const somar = (id: number | null, area: number) =>
    areasPorParede.set(id, (areasPorParede.get(id) ?? 0) + area);
  const areasPorParedeMadeira = new Map([...areasPorParede.keys()].map(id => [id, 0]));
  const somarMadeira = (id: number | null, area: number) =>
    areasPorParedeMadeira.set(id, (areasPorParedeMadeira.get(id) ?? 0) + area);
  const panos: MalhaApoiosLaje['panos'] = [];
  for (let ix = 0; ix < xs.length - 1; ix++) for (let iz = 0; iz < zs.length - 1; iz++) {
    const w = xs[ix + 1] - xs[ix];
    const d = zs[iz + 1] - zs[iz];
    const area = w * d;
    const eixoBarrotes: 'X' | 'Z' = w <= d ? 'X' : 'Z';
    panos.push({ largura: w, profundidade: d, area, inicioX: xs[ix],
      inicioZ: -zs[iz + 1], eixoBarrotes });
    // Hipótese unidirecional preliminar: barrotes biapoiados vencem o menor
    // lado do pano e entregam metade da carga a cada linha de apoio oposta.
    if (eixoBarrotes === 'X') {
      somarMadeira(verticais[ix], area / 2);
      somarMadeira(verticais[ix + 1], area / 2);
    } else {
      somarMadeira(horizontais[iz], area / 2);
      somarMadeira(horizontais[iz + 1], area / 2);
    }
    // NBR 6118:2023, 14.7.6.1: aproximação das áreas tributárias com
    // linhas a 45° entre bordas simplesmente apoiadas. Reação não uniforme
    // simplificada como carga média na viga para esta etapa preliminar.
    const areaBordaX = Math.min(w, d) ** 2 / 4;
    const areaBordaZ = (area - 2 * areaBordaX) / 2;
    const areaVertical = w <= d ? areaBordaZ : areaBordaX;
    const areaHorizontal = w <= d ? areaBordaX : areaBordaZ;
    somar(verticais[ix], areaVertical);
    somar(verticais[ix + 1], areaVertical);
    somar(horizontais[iz], areaHorizontal);
    somar(horizontais[iz + 1], areaHorizontal);
  }
  return { tipo, largura, profundidade, eixoVerticalX, eixoHorizontalZ,
    maiorDesvioEncontro: Math.max(...desvios.map(Math.abs)),
    vaoMaximo: Math.max(...panos.map(pano => Math.min(pano.largura, pano.profundidade))),
    areasPorParede, areasPorParedeMadeira,
    apoiosIntermediariosPorParede: tipo === 'PERIMETRO' ? new Map() : new Map([
      [null, [eixoVerticalX]], [fundos.id, [eixoVerticalX]],
      [meioHorizontal[0].id, [eixoVerticalX / 2, eixoVerticalX,
        (eixoVerticalX + largura) / 2]],
      [esquerda.id, [-eixoHorizontalZ]], [direita.id, [-eixoHorizontalZ]],
      [meioVertical[0].id, [-eixoHorizontalZ]],
    ]), panos };
}
