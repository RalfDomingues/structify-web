import type { AberturaRequest, TipoAbertura } from '../../../core/api/analise-geometrica.models';

const TOLERANCIA = 0.000001;
export const AFASTAMENTO_OPERACIONAL_ABERTURAS = 0.05;
/** Reserva geométrica mínima de parede acima do vão para acomodar o apoio superior. */
export const ALTURA_MINIMA_PAREDE_ACIMA_ABERTURAS = 0.2;

export interface RetanguloAbertura {
  indice: number;
  tipo: TipoAbertura;
  largura: number;
  altura: number;
  esquerda: number;
  direita: number;
  base: number;
  topo: number;
}

export interface MargensReserva {
  esquerda: number;
  direita: number;
  base: number;
  topo: number;
}

export interface FaixaOcupada {
  inicio: number;
  fim: number;
}

export interface ContextoGeometriaAberturas {
  comprimentoParede: number;
  alturaUtil: number;
  alvenaria: boolean;
  faixasPilares: FaixaOcupada[];
}

export interface PosicaoAbertura {
  centro: number;
  base: number;
}
export interface PosicaoAberturaLimitada extends PosicaoAbertura {
  centroMinimo: number;
  centroMaximo: number;
  baseMinima: number;
  baseMaxima: number;
}

export function criarRetanguloAbertura(
  indice: number,
  abertura: Pick<AberturaRequest, 'tipo' | 'largura' | 'altura'>,
  centro: number,
  base: number,
): RetanguloAbertura {
  return {
    indice,
    tipo: abertura.tipo,
    largura: abertura.largura,
    altura: abertura.altura,
    esquerda: centro - abertura.largura / 2,
    direita: centro + abertura.largura / 2,
    base,
    topo: base + abertura.altura,
  };
}

export function elementosLocaisAplicaveis(
  abertura: Pick<RetanguloAbertura, 'largura'>,
  alvenaria: boolean,
): boolean {
  return alvenaria && abertura.largura <= 1.5;
}

export function afastamentoOperacionalAplicavel(
  abertura: Pick<RetanguloAbertura, 'largura'>,
  alvenaria: boolean,
): number {
  return elementosLocaisAplicaveis(abertura, alvenaria) ? 0 : AFASTAMENTO_OPERACIONAL_ABERTURAS;
}

export function margensElementosLocais(
  abertura: Pick<RetanguloAbertura, 'tipo' | 'largura'>,
  alvenaria: boolean,
): MargensReserva {
  if (!elementosLocaisAplicaveis(abertura, alvenaria)) {
    return { esquerda: 0, direita: 0, base: 0, topo: 0 };
  }
  return abertura.tipo === 'PORTA'
    ? { esquerda: 0.1, direita: 0.1, base: 0, topo: 0.1 }
    : { esquerda: 0.4, direita: 0.4, base: 0.1, topo: 0.1 };
}

export function reservarElementosLocais(
  abertura: RetanguloAbertura,
  alvenaria: boolean,
): RetanguloAbertura {
  const margens = margensElementosLocais(abertura, alvenaria);
  return {
    ...abertura,
    largura: abertura.largura + margens.esquerda + margens.direita,
    altura: abertura.altura + margens.base + margens.topo,
    esquerda: abertura.esquerda - margens.esquerda,
    direita: abertura.direita + margens.direita,
    base: abertura.base - margens.base,
    topo: abertura.topo + margens.topo,
  };
}

export function retangulosSeInterceptam(
  primeiro: RetanguloAbertura,
  segundo: RetanguloAbertura,
  afastamento = 0,
): boolean {
  const metadeAfastamento = afastamento / 2;
  return (
    primeiro.esquerda - metadeAfastamento < segundo.direita + metadeAfastamento - TOLERANCIA &&
    primeiro.direita + metadeAfastamento > segundo.esquerda - metadeAfastamento + TOLERANCIA &&
    primeiro.base - metadeAfastamento < segundo.topo + metadeAfastamento - TOLERANCIA &&
    primeiro.topo + metadeAfastamento > segundo.base - metadeAfastamento + TOLERANCIA
  );
}

export function aberturasEntramEmConflito(
  primeira: RetanguloAbertura,
  segunda: RetanguloAbertura,
  alvenaria: boolean,
): boolean {
  const reservaPrimeira = reservarElementosLocais(primeira, alvenaria);
  const reservaSegunda = reservarElementosLocais(segunda, alvenaria);
  const afastamento =
    elementosLocaisAplicaveis(reservaPrimeira, alvenaria) &&
    elementosLocaisAplicaveis(reservaSegunda, alvenaria)
      ? 0
      : AFASTAMENTO_OPERACIONAL_ABERTURAS;
  return retangulosSeInterceptam(reservaPrimeira, reservaSegunda, afastamento);
}

export function aberturaDentroDaParede(
  abertura: RetanguloAbertura,
  contexto: ContextoGeometriaAberturas,
): boolean {
  const afastamento = afastamentoOperacionalAplicavel(abertura, contexto.alvenaria);
  const reserva = reservarElementosLocais(abertura, contexto.alvenaria);
  const baseMinima = abertura.tipo === 'PORTA' ? 0 : afastamento;
  return (
    reserva.esquerda >= afastamento - TOLERANCIA &&
    reserva.direita <= contexto.comprimentoParede - afastamento + TOLERANCIA &&
    reserva.base >= baseMinima - TOLERANCIA &&
    abertura.topo <= contexto.alturaUtil - ALTURA_MINIMA_PAREDE_ACIMA_ABERTURAS + TOLERANCIA &&
    reserva.topo <= contexto.alturaUtil - afastamento + TOLERANCIA
  );
}

export function limitarPosicaoAbertura(
  abertura: Pick<AberturaRequest, 'tipo' | 'largura' | 'altura'>,
  centroPretendido: number,
  basePretendida: number,
  contexto: Pick<ContextoGeometriaAberturas, 'comprimentoParede' | 'alturaUtil' | 'alvenaria'>,
): PosicaoAberturaLimitada {
  const afastamento = afastamentoOperacionalAplicavel(abertura, contexto.alvenaria);
  const margens = margensElementosLocais(abertura, contexto.alvenaria);
  const metade = abertura.largura / 2;
  const centroMinimo = afastamento + margens.esquerda + metade;
  const centroMaximo = contexto.comprimentoParede - afastamento - margens.direita - metade;
  const baseMinima = abertura.tipo === 'PORTA' ? 0 : afastamento + margens.base;
  const baseMaxima =
    abertura.tipo === 'PORTA'
      ? Math.min(0, contexto.alturaUtil - ALTURA_MINIMA_PAREDE_ACIMA_ABERTURAS - abertura.altura)
      : Math.min(
          contexto.alturaUtil - afastamento - margens.topo - abertura.altura,
          contexto.alturaUtil - ALTURA_MINIMA_PAREDE_ACIMA_ABERTURAS - abertura.altura,
        );
  return {
    centro: Math.min(centroMaximo, Math.max(centroMinimo, centroPretendido)),
    base:
      abertura.tipo === 'PORTA' ? 0 : Math.min(baseMaxima, Math.max(baseMinima, basePretendida)),
    centroMinimo,
    centroMaximo,
    baseMinima,
    baseMaxima,
  };
}

export function reservaConflitaComFaixas(
  abertura: RetanguloAbertura,
  contexto: Pick<ContextoGeometriaAberturas, 'alvenaria' | 'faixasPilares'>,
): boolean {
  const reserva = reservarElementosLocais(abertura, contexto.alvenaria);
  return contexto.faixasPilares.some(
    (faixa) =>
      reserva.esquerda < faixa.fim + AFASTAMENTO_OPERACIONAL_ABERTURAS - TOLERANCIA &&
      reserva.direita > faixa.inicio - AFASTAMENTO_OPERACIONAL_ABERTURAS + TOLERANCIA,
  );
}

export function procurarRegiaoLivre(
  indice: number,
  abertura: Pick<AberturaRequest, 'tipo' | 'largura' | 'altura'>,
  outras: RetanguloAbertura[],
  contexto: ContextoGeometriaAberturas,
): PosicaoAbertura | null {
  const afastamento = afastamentoOperacionalAplicavel(abertura, contexto.alvenaria);
  const margens = margensElementosLocais(abertura, contexto.alvenaria);
  if (
    abertura.largura + margens.esquerda + margens.direita + 2 * afastamento >
      contexto.comprimentoParede + TOLERANCIA ||
    abertura.altura +
      margens.base +
      Math.max(margens.topo, ALTURA_MINIMA_PAREDE_ACIMA_ABERTURAS) +
      afastamento >
      contexto.alturaUtil + TOLERANCIA
  )
    return null;
  const passo = 0.05;
  const bases: Iterable<number> =
    abertura.tipo === 'PORTA'
      ? [0]
      : valoresBusca(
          afastamento + margens.base,
          Math.min(
            contexto.alturaUtil - afastamento - margens.topo - abertura.altura,
            contexto.alturaUtil - ALTURA_MINIMA_PAREDE_ACIMA_ABERTURAS - abertura.altura,
          ),
          passo,
        );
  const procurarCentros = () =>
    valoresBusca(
      afastamento + margens.esquerda + abertura.largura / 2,
      contexto.comprimentoParede - afastamento - margens.direita - abertura.largura / 2,
      passo,
    );

  for (const base of bases) {
    for (const centro of procurarCentros()) {
      const candidato = criarRetanguloAbertura(indice, abertura, centro, base);
      if (
        !reservaConflitaComFaixas(candidato, contexto) &&
        !outras.some((outra) => aberturasEntramEmConflito(candidato, outra, contexto.alvenaria))
      ) {
        return { centro, base };
      }
    }
  }
  return null;
}

function* valoresBusca(inicio: number, fim: number, passo: number): IterableIterator<number> {
  let ultimo: number | null = null;
  for (let valor = inicio; valor <= fim + TOLERANCIA; valor += passo) {
    ultimo = arredondarMedida(valor);
    yield ultimo;
  }
  if (ultimo === null || Math.abs(ultimo - fim) > TOLERANCIA) yield fim;
}

function arredondarMedida(valor: number): number {
  return Number(valor.toFixed(3));
}
