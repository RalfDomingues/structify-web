import type {
  AnaliseGeometricaRequest,
  AnaliseGeometricaResponse,
  ResultadoPilar,
} from '../../../core/api/analise-geometrica.models';

export type TipoElementoCena =
  'PAREDE' | 'ABERTURA' | 'VERGA' | 'CONTRAVERGA' | 'LAJE' | 'VIGA' | 'APOIO' | 'PILAR';
export type NaturezaResultadoCena = 'GEOMETRIA' | 'QUANTITATIVO' | 'SOLICITACAO' | 'VERIFICACAO';
export type GrupoResultadoCena =
  'GEOMETRIA' | 'QUANTITATIVOS' | 'ACOES_SOLICITACOES' | 'VERIFICACAO';

export interface PosicaoLogicaCena {
  x: number;
  y: number;
  largura: number;
  altura: number;
}

export interface RastreabilidadeCena {
  entrada: string;
  regra: string;
  fonte: string;
  hipotese: string;
  limitacao: string;
}

export interface CorrelacaoAnaliseParedeCena {
  idParede: number | null;
  rotuloParede: string;
  requestEfetivo: AnaliseGeometricaRequest;
  resposta: AnaliseGeometricaResponse;
  avisos: string[];
  apoioCorrespondente?: {
    indice: number;
    posicaoLocal: number;
    classificacao: string;
    paineisConectados: number[];
    coordenadaGlobal: { x: string; z: string };
  };
}

export interface ResultadoCena {
  rotulo: string;
  valor: string;
  natureza: NaturezaResultadoCena;
  grupo: GrupoResultadoCena;
  estadoVerificacao: string;
  ordem: number;
  destaque: 'PRINCIPAL' | 'COMPLEMENTAR';
  rastreabilidade: RastreabilidadeCena;
  aplicabilidade?: string;
  confiabilidade?: string;
  interpretacao?: string;
}

export interface GeometriaEspacialCena {
  x: number;
  y: number;
  z: number;
  comprimento: number;
  altura: number;
  profundidade: number;
  esquematica: boolean;
}

export interface ElementoCena {
  id: string;
  tipo: TipoElementoCena;
  rotulo: string;
  rotuloCurto?: string;
  posicao: PosicaoLogicaCena;
  geometriaEspacial?: GeometriaEspacialCena;
  volumesCompartilhados?: Array<{
    geometria: GeometriaEspacialCena;
    transformacao: { x: number; z: number; rotacaoY: number };
  }>;
  recortesPlanta?: import('./recortes-laje').RetanguloPlanta[];
  posicaoRotulo?: { x: number; y: number; externo: boolean };
  resultados: ResultadoCena[];
  /** Parcelas de vigas que chegam ao pilar; preservadas para consolidar encontros no modelo fechado. */
  acoesVigasPilar?: Array<{
    codigo: string;
    descricao: string;
    valorCaracteristico: number;
    coeficientePonderacao: number;
    valorDeCalculo: number;
    unidade: string;
    natureza: 'PERMANENTE' | 'VARIAVEL' | 'NAO_INFORMADA';
    origem?: string;
  }>;
  acoesLajePilar?: Array<{
    codigo: string;
    descricao: string;
    valorCaracteristico: number;
    natureza: 'PERMANENTE' | 'VARIAVEL';
  }>;
  resultadoPilar?: ResultadoPilar;
  quantitativoLajeCompartilhada?: {
    comprimento: number;
    profundidade: number;
    espessura: number;
    materialMadeira: boolean;
  };
  fckPilar?: number;
  apoioCompartilhado?: boolean;
  paredeConjuntoId?: string;
  /** Paredes nas extremidades que recebem este elemento compartilhado. */
  paredesConjuntoIds?: string[];
  /** Divide apenas a marca 2D quando dois extremos ocupam o mesmo apoio visual. */
  secaoApoioCoincidente2D?: boolean;
  ladoApoioCoincidente2D?: number;
  correlacoesAnaliseParede?: CorrelacaoAnaliseParedeCena[];
  materialConjunto?: string;
  transformacaoConjunto?: { x: number; z: number; rotacaoY: number };
}

export interface VinculoCena {
  origemId: string;
  destinoId: string;
  rotulo: string;
}

export interface ParcelaCargaCena {
  id: string;
  origemId: string;
  destinoId: string;
  rotulo: string;
  valor: string;
  natureza: 'PERMANENTE' | 'VARIAVEL' | 'NAO_INFORMADA';
}

export interface CenaAnalise {
  elementos: ElementoCena[];
  /** Projeção por parede antes da deduplicação visual dos apoios compartilhados no 3D. */
  elementosVista2D?: ElementoCena[];
  vinculos: VinculoCena[];
  parcelasCarga: ParcelaCargaCena[];
  elementoInicialSelecionadoId: string;
  modeloConjunto?: boolean;
}
