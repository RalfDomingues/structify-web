import { formatarNumeroResultado } from '../../../shared/formatacao/numero-resultado';
import type { PreparacaoVigasSuperiores } from '../../analise/casa/vigas-superiores-conjunto';
import type { LajeCompartilhada } from './laje-compartilhada';
import { criarResultadoCena } from './criar-resultado-cena';
import { coeficientesMomentosLajes } from './coeficientes-momentos-lajes';
import type { ResultadoCena } from './modelo-cena';

const tolerancia = 0.01;
const armacoes = [6.3, 8, 10, 12.5];
const espacamentosMm = [200, 150, 125, 100];

interface ArmaduraReferencia {
  diametro: number;
  espacamento: number;
  as: number;
  d: number;
  x: number;
  mrd: number;
}

interface MomentoPainel {
  valor: number;
  tipo: 'positivo' | 'negativo';
  direcao: 'menor vão' | 'maior vão';
  painel: number;
  caso: string;
  lambda: number;
  mu: number;
}

/** Calcula momentos por painel e avalia uma armadura de referência ou proposta por metro. */
export function calcularVerificacaoLajeCompartilhada(
  laje: LajeCompartilhada,
  acoes: PreparacaoVigasSuperiores['acoesPorArea'],
): ResultadoCena[] | null {
  const panos = laje.malhaApoios?.panos;
  if (
    laje.madeira ||
    !panos?.length ||
    !acoes ||
    !Number.isInteger(acoes.fck) ||
    ![
      laje.espessura,
      acoes.permanente,
      acoes.variavel,
      ...panos.flatMap((pano) => [pano.largura, pano.profundidade, pano.inicioX, pano.inicioZ]),
    ].every(Number.isFinite) ||
    acoes.permanente < 0 ||
    acoes.variavel < 0
  )
    return null;
  const qd = 1.35 * acoes.permanente + 1.5 * acoes.variavel;
  if (!(qd > 0)) return null;
  let maior: MomentoPainel | null = null;
  for (let indice = 0; indice < panos.length; indice++) {
    const pano = panos[indice];
    const lx = Math.min(pano.largura, pano.profundidade);
    const ly = Math.max(pano.largura, pano.profundidade);
    if (!(lx > 0 && ly > 0)) return null;
    const lambda = ly / lx;
    const vinculos = identificarVinculos(pano, panos);
    const caso = classificarPainel(vinculos, pano.largura, pano.profundidade);
    if (!caso) return null;
    const coef = buscarCoeficiente(caso, lambda);
    if (!coef) return null;
    const candidatos: MomentoPainel[] = [
      {
        valor: (coef[1] * qd * lx * lx) / 100,
        tipo: 'positivo',
        direcao: 'menor vão',
        painel: indice + 1,
        caso,
        lambda,
        mu: coef[1],
      },
      {
        valor: (coef[2] * qd * lx * lx) / 100,
        tipo: 'positivo',
        direcao: 'maior vão',
        painel: indice + 1,
        caso,
        lambda,
        mu: coef[2],
      },
      ...(coef[3] > 0
        ? [
            {
              valor: (coef[3] * qd * lx * lx) / 100,
              tipo: 'negativo' as const,
              direcao: 'menor vão' as const,
              painel: indice + 1,
              caso,
              lambda,
              mu: coef[3],
            },
          ]
        : []),
      ...(coef[4] > 0
        ? [
            {
              valor: (coef[4] * qd * lx * lx) / 100,
              tipo: 'negativo' as const,
              direcao: 'maior vão' as const,
              painel: indice + 1,
              caso,
              lambda,
              mu: coef[4],
            },
          ]
        : []),
    ];
    for (const candidato of candidatos)
      if (!maior || candidato.valor > maior.valor) maior = candidato;
  }
  if (!maior) return null;
  const armaduraMinima = obterArmaduraReferencia(laje.espessura, acoes.fck);
  if (!armaduraMinima) return null;
  const armadura =
    armaduraMinima.mrd >= maior.valor
      ? armaduraMinima
      : (obterArmaduraParaMomento(laje.espessura, acoes.fck, maior.valor) ?? armaduraMinima);
  const estado = maior.valor <= armadura.mrd ? 'ATENDIDO' : 'NAO_ATENDIDO';
  const reforcoProposto = armadura !== armaduraMinima;

  const detalhe = `Painel ${maior.painel}, direção ${maior.direcao}, momento ${maior.tipo}; caso ${maior.caso}, λ=${formatarNumeroResultado(maior.lambda)}, μ=${formatarNumeroResultado(maior.mu)}.`;
  const fonte =
    'Pinheiro (2003), Tabelas 10–12 (coeficientes de Bares, 1972); USP-EESC, Projeto de lajes maciças (2010), 12.6.1; ABNT NBR 6118:2023 + Emenda 1:2026, itens 17.2 e 19.3.3 para a seção de referência.';
  const limitacao =
    'Estimativa preliminar de flexão. Painéis retangulares, carga uniforme e continuidade idealizada nas bordas comuns; não verifica cortante, punção, flecha, fissuração, detalhamento/ancoragem, aberturas nem ligações. A armadura é hipotética nas faces superior/inferior e nas duas direções; o modelo não informa a armadura executada. A capacidade real não está verificada. Não usar como laudo ou liberação de obra.';
  return [
    criarResultadoCena(
      'Carga solicitante',
      `${formatarNumeroResultado(maior.valor)} kN·m/m`,
      'VERIFICACAO',
      'NAO_VERIFICADO',
      `Gk=${formatarNumeroResultado(acoes.permanente)} kN/m²; Qk=${formatarNumeroResultado(acoes.variavel)} kN/m²; ${panos.length} painel(is); h=${formatarNumeroResultado(laje.espessura)} m.`,
      `q_d = 1,35·Gk + 1,50·Qk = ${formatarNumeroResultado(qd)} kN/m²; m_d = μ·q_d·l_x²/100. Governa o maior momento positivo ou negativo entre os painéis. ${detalhe}`,
      fonte,
      limitacao,
      {
        ordem: 1,
        destaque: 'PRINCIPAL',
        hipotese:
          'Bordas externas simplesmente apoiadas; bordas comuns entre painéis idealizadas como contínuas.',
      },
    ),
    criarResultadoCena(
      'Limite resistente',
      `${formatarMomentoResistente(armadura.mrd)} kN·m/m (${reforcoProposto ? 'armadura proposta' : 'armadura de referência'})`,
      'VERIFICACAO',
      estado,
      `Faixa de 1 m, h=${formatarNumeroResultado(laje.espessura)} m, fck=${formatarNumeroResultado(acoes.fck)} MPa, CA-50 Ø${formatarNumeroResultado(armadura.diametro)} mm a cada ${formatarEspacamento(armadura.espacamento / 10)} cm.`,
      `Armadura ${reforcoProposto ? 'preliminar proposta' : 'mínima de referência'}: As=${formatarNumeroResultado(armadura.as)} mm²/m; d=${formatarNumeroResultado(armadura.d)} mm; x/d=${formatarNumeroResultado(armadura.x / armadura.d)}. Armadura mínima de referência: ${formatarMomentoResistente(armaduraMinima.mrd)} kN·m/m (Ø${formatarNumeroResultado(armaduraMinima.diametro)} mm a cada ${formatarEspacamento(armaduraMinima.espacamento / 10)} cm). Resistência de flexão por seção retangular, com armadura pressuposta nas duas faces e direções. ${detalhe}`,
      fonte,
      limitacao,
      {
        ordem: 2,
        destaque: 'PRINCIPAL',
        hipotese: `${reforcoProposto ? 'Armadura preliminar proposta' : 'Armadura mínima de referência'} em ambas as faces e direções; não representa armadura confirmada em projeto.`,
        interpretacao:
          estado === 'NAO_ATENDIDO'
            ? 'Nenhum arranjo de referência avaliado atendeu à flexão estimada; é necessário rever a espessura ou os apoios e refazer o cálculo. A capacidade real não está verificada.'
            : reforcoProposto
              ? 'A armadura preliminar proposta atende somente à flexão estimada. Ela precisa ser detalhada e confirmada em projeto; como a armadura executada não foi informada, a capacidade real não está verificada.'
              : 'A armadura mínima de referência atende somente à flexão estimada. Como a armadura executada não foi informada, a capacidade real não está verificada.',
      },
    ),
  ];
}

function formatarMomentoResistente(valor: number): string {
  // A capacidade mostrada não pode exceder a calculada; as comparações usam precisão integral.
  return (Math.floor(valor * 100 + 1e-9) / 100).toLocaleString('pt-BR', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

function formatarEspacamento(valorCm: number): string {
  return valorCm.toLocaleString('pt-BR', { maximumFractionDigits: 1 });
}

function obterArmaduraReferencia(hM: number, fck: number): ArmaduraReferencia | null {
  for (const espacamento of espacamentosMm)
    for (const diametro of armacoes) {
      const armadura = avaliarArmadura(hM, fck, diametro, espacamento);
      if (armadura) return armadura;
    }
  return null;
}

function obterArmaduraParaMomento(
  hM: number,
  fck: number,
  momento: number,
): ArmaduraReferencia | null {
  const candidatos = espacamentosMm.flatMap((espacamento) =>
    armacoes
      .map((diametro) => avaliarArmadura(hM, fck, diametro, espacamento))
      .filter((item): item is ArmaduraReferencia => item !== null),
  );
  return (
    candidatos
      .filter((item) => item.mrd >= momento)
      .sort((a, b) => a.as - b.as || b.espacamento - a.espacamento)[0] ?? null
  );
}

function avaliarArmadura(
  hM: number,
  fck: number,
  diametro: number,
  espacamento: number,
): ArmaduraReferencia | null {
  const rhoMin = new Map([
    [20, 0.0015],
    [25, 0.0015],
    [30, 0.0015],
    [35, 0.00164],
    [40, 0.00179],
    [45, 0.00194],
    [50, 0.00208],
  ]).get(fck);
  if (!rhoMin || !(hM > 0)) return null;
  const h = hM * 1000;
  if (diametro > h / 8 || espacamento > Math.min(2 * h, 200) || espacamento < 100) return null;
  // Duas direções em cada face: há duas camadas superiores e duas inferiores.
  if (h < 2 * 20 + 4 * diametro + Math.max(20, diametro)) return null;
  const asMin = 1000 * h * rhoMin;
  const fyd = 500 / 1.15;
  const fcd = fck / 1.4;
  const as = (((Math.PI * diametro * diametro) / 4) * 1000) / espacamento;
  if (as < asMin) return null;
  // Conserva a profundidade da segunda camada, após o cruzamento das duas direções.
  const d = h - 20 - 1.5 * diametro;
  if (d <= 0) return null;
  const x = (as * fyd) / (0.85 * fcd * 0.8 * 1000);
  if (x / d > 0.45) return null;
  const mrd = (as * fyd * (d - 0.4 * x)) / 1_000_000;
  return { diametro, espacamento, as, d, x, mrd };
}

type Arestas = { esquerda: boolean; direita: boolean; frente: boolean; fundos: boolean };
type Pano = NonNullable<LajeCompartilhada['malhaApoios']>['panos'][number];

function identificarVinculos(pano: Pano, panos: Pano[]): Arestas {
  const x0 = pano.inicioX;
  const x1 = x0 + pano.largura;
  const z0 = pano.inicioZ;
  const z1 = z0 + pano.profundidade;
  const adjacente = (outro: Pano, aresta: keyof Arestas): boolean => {
    if (outro === pano) return false;
    const ox0 = outro.inicioX;
    const ox1 = ox0 + outro.largura;
    const oz0 = outro.inicioZ;
    const oz1 = oz0 + outro.profundidade;
    if (aresta === 'esquerda' && Math.abs(ox1 - x0) <= tolerancia)
      return (
        Math.abs(Math.max(oz0, z0) - z0) <= tolerancia &&
        Math.abs(Math.min(oz1, z1) - z1) <= tolerancia
      );
    if (aresta === 'direita' && Math.abs(ox0 - x1) <= tolerancia)
      return (
        Math.abs(Math.max(oz0, z0) - z0) <= tolerancia &&
        Math.abs(Math.min(oz1, z1) - z1) <= tolerancia
      );
    if (aresta === 'frente' && Math.abs(oz1 - z0) <= tolerancia)
      return (
        Math.abs(Math.max(ox0, x0) - x0) <= tolerancia &&
        Math.abs(Math.min(ox1, x1) - x1) <= tolerancia
      );
    if (aresta === 'fundos' && Math.abs(oz0 - z1) <= tolerancia)
      return (
        Math.abs(Math.max(ox0, x0) - x0) <= tolerancia &&
        Math.abs(Math.min(ox1, x1) - x1) <= tolerancia
      );
    return false;
  };
  return {
    esquerda: panos.some((outro) => adjacente(outro, 'esquerda')),
    direita: panos.some((outro) => adjacente(outro, 'direita')),
    frente: panos.some((outro) => adjacente(outro, 'frente')),
    fundos: panos.some((outro) => adjacente(outro, 'fundos')),
  };
}

function classificarPainel(a: Arestas, largura: number, profundidade: number): string | null {
  const comprimentoAresta = (aresta: keyof Arestas) =>
    aresta === 'frente' || aresta === 'fundos' ? largura : profundidade;
  const fixas = Object.values(a).filter(Boolean).length;
  if (fixas === 0) return '1';
  if (fixas === 1) {
    const arestaFixa = (Object.keys(a) as Array<keyof Arestas>).find((aresta) => a[aresta]);
    if (!arestaFixa) return null;
    const arestaCurta = comprimentoAresta(arestaFixa) <= Math.min(largura, profundidade);
    return arestaCurta ? '2A' : '2B';
  }
  if (fixas === 2) {
    if (a.esquerda && a.direita) return profundidade <= largura ? '4A' : '4B';
    if (a.frente && a.fundos) return largura <= profundidade ? '4A' : '4B';
    return '3';
  }
  if (fixas === 3) {
    const arestaLivre = (Object.keys(a) as Array<keyof Arestas>).find((aresta) => !a[aresta]);
    if (!arestaLivre) return null;
    const arestaLivreLonga = comprimentoAresta(arestaLivre) > Math.min(largura, profundidade);
    return arestaLivreLonga ? '5A' : '5B';
  }
  return fixas === 4 ? '6' : null;
}

function buscarCoeficiente(caso: string, lambda: number): number[] | null {
  const tabela = coeficientesMomentosLajes[caso];
  if (!tabela?.length) return null;
  const faixaMaiorQueDois = tabela[tabela.length - 1];
  if (lambda > 2) return faixaMaiorQueDois;
  const linhas = tabela.slice(0, -1);
  for (let i = 1; i < linhas.length; i++) {
    if (lambda <= linhas[i][0]) {
      const inferior = linhas[i - 1];
      const superior = linhas[i];
      const proporcao = (lambda - inferior[0]) / (superior[0] - inferior[0]);
      return inferior.map((valor, coluna) =>
        coluna === 0 ? lambda : valor + proporcao * (superior[coluna] - valor),
      );
    }
  }
  return linhas[linhas.length - 1];
}
