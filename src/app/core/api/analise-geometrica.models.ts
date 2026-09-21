export interface AnaliseGeometricaRequest {
  comprimento: number;
  altura: number;
  espessura: number;
  codigoMaterial: string;
  aberturas: AberturaRequest[];
  viga: VigaRequest | null;
  pilar?: PilarRequest | null;
}

export interface PilarRequest { alturaLivre: number; menorDimensao: number | null; }

export interface VigaRequest {
  largura: number;
  fck: number;
  cargaLajePorArea: number | null;
  areaInfluenciaLaje: number | null;
  espessuraLaje: number | null;
  tipoUsoLaje: string | null;
  sobrecargaPersonalizadaLaje: number | null;
  cargaAdicionalLinear: number | null;
  naturezaCargaAdicional: 'PERMANENTE' | 'VARIAVEL' | null;
}

export interface AberturaRequest {
  tipo: TipoAbertura;
  largura: number;
  altura: number;
  quantidade: number;
  centroHorizontal?: number;
  distanciaPiso?: number;
}

export interface AnaliseGeometricaResponse {
  area: number;
  volume: number;
  areaBruta: number;
  areaPortas: number;
  areaJanelas: number;
  areaAberturas: number;
  areaLiquida: number;
  memoriaCalculoAberturas: string;
  estimativaMaterial: EstimativaMaterial;
  resultadosRegrasTecnicas: ResultadoRegraTecnica[];
  distribuicaoEstrutural?: ResultadoDistribuicaoEstrutural | null;
  avaliacaoConfiguracao?: AvaliacaoConfiguracao | null;
  elementosVao?: ElementoVao[];
  consolidacaoMateriais?: ConsolidacaoMateriais;
}

export interface ConsolidacaoMateriais {
  totais: TotalMaterial[];
  volumesSemComposicao: VolumeGeometricoSemComposicao[];
  limitacao: string;
}

export interface TotalMaterial {
  material: string;
  unidade: string;
  quantidade: number;
  parcelas: ParcelaMaterial[];
}

export interface ParcelaMaterial {
  origem: string;
  quantidade: number;
  memoriaCalculo: string;
  fonte: string;
  politicaPerdas: string;
}

export interface VolumeGeometricoSemComposicao {
  elemento: string;
  volume: number;
  memoriaCalculo: string;
}

export interface ElementoVao {
  indiceAbertura: number; tipoAbertura: TipoAbertura; tipoElemento: 'VERGA' | 'CONTRAVERGA';
  inicioHorizontal: number; fimHorizontal: number; base: number; topo: number;
  comprimento: number; altura: number; espessuraAdotada: number; traspasse: number;
  aplicavel: boolean; cabeNaParede: boolean; estadoVerificacaoEstrutural: string;
  memoriaCalculo: string; fonte: string; limitacoes: string;
  solicitacao?: SolicitacaoElementoVao | null;
}

export interface SolicitacaoElementoVao {
  codigoRegra: string; aplicavel: boolean;
  areaTributaria: number | null; pesoPorArea: number | null;
  cargaCaracteristicaTotal: number | null; reacaoEsquerda: number | null; reacaoDireita: number | null;
  memoriaCalculo: string; fonte: string; hipotese: string; limitacao: string;
}

export type EstadoAvaliacao = 'CONFIGURACAO_INADEQUADA' | 'CONFIGURACAO_COM_RESSALVAS' | 'CONFIGURACAO_COERENTE';
export interface AvaliacaoConfiguracao {
  estado: EstadoAvaliacao; titulo: string; resumo: string;
  impedimentos: string[]; ressalvas: string[]; criteriosAtendidos: string[];
}

export interface ResultadoDistribuicaoEstrutural {
  codigoRegra: string;
  quantidadePaineis: number;
  quantidadePilares: number;
  comprimentoAlvo: number;
  comprimentoMinimoReferencia: number;
  comprimentoMaximoReferencia: number;
  paineis: PainelParede[];
  pilares: PilarDistribuido[];
  estadoVerificacaoEstrutural: string;
  memoriaCalculo: string;
  fonte: string;
  limitacoes: string;
}

export interface PainelParede {
  indice: number; inicio: number; fim: number; comprimento: number; resultadoViga: ResultadoViga | null;
  resultadoVedacaoMadeira?: ResultadoVedacaoMadeiraPainel | null;
  inicioVedacao?: number; fimVedacao?: number; comprimentoVedacao?: number;
}
export interface ResultadoVedacaoMadeiraPainel {
  areaTabuas: number; metrosMataJuntas: number;
  volumeTabuas: number; volumeMataJuntas: number; volumeTotal: number;
  pesoProprio: number; cargaLinearMedia: number;
  memoriaCalculo: string; fonte: string; limitacoes: string;
}
export interface PilarDistribuido {
  indice: number; posicaoLongitudinal: number; classificacao: 'INTERMEDIARIO' | 'EXTREMIDADE';
  inicioHorizontal?: number; fimHorizontal?: number; dimensaoLongitudinal?: number;
  paineisConectados: number[]; resultadoPilar: ResultadoPilar | null;
}

export interface ResultadoPilar {
  codigoRegra: string; alturaLivre: number; posicao: string; menorDimensao: number; maiorDimensao: number;
  areaTeorica: number; areaAdotada: number; coeficienteCorrecaoPosicao: number; coeficienteAdicionalGammaN: number;
  solicitacaoVigaDeCalculo: number; pesoProprioPilarCaracteristico: number; solicitacaoTotalDeCalculo: number;
  parcelasSolicitacao: ParcelaSolicitacaoPilar[]; estadoVerificacaoEstrutural: string;
  memoriaCalculo: string; fonte: string; limitacoes: string;
}
export interface ParcelaSolicitacaoPilar { codigo: string; descricao: string; valorCaracteristico: number; coeficientePonderacao: number; valorDeCalculo: number; unidade: string; }

export interface ResultadoViga {
  codigoRegraGeometrica: string;
  codigoRegraCarga: string;
  vao: number;
  largura: number;
  alturaEstimadaSemArredondamento: number;
  alturaAdotada: number;
  fck: number;
  parcelasCarga: ParcelaCargaViga[];
  cargaCaracteristicaTotal: number;
  momentoFletorCaracteristicoMaximo: number;
  cortanteCaracteristicoMaximo: number;
  reacaoApoioA: number;
  reacaoApoioB: number;
  avisoCargaLaje: string | null;
  estadoVerificacaoEstrutural: string;
  memoriaCalculo: string;
  fonte: string;
  limitacoes: string;
}

export interface ParcelaCargaViga {
  codigo: string;
  descricao: string;
  valor: number;
  unidade: string;
  natureza?: 'PERMANENTE' | 'VARIAVEL';
  memoriaCalculo: string;
}

export interface ResultadoRegraTecnica {
  codigoRegra: string;
  nome: string;
  nivel: NivelResultadoRegra;
  aplicavel: boolean;
  mensagem: string;
  valor: number | null;
  unidade: string;
  memoriaCalculo: string | null;
  fonte: string;
  limitacoes: string;
  versao: string;
  interpretacao: string;
  motivoAplicabilidade: string;
  referenciaAtualRelacionada: string;
  confiabilidadeRegra: string;
  estadoVerificacaoEstrutural: string;
  grandeza: string;
  elementoAnalisado: string;
  trechoAtuacao: string;
  naturezaResultado: string;
}

export type NivelResultadoRegra = 'INFORMACAO' | 'ATENCAO' | 'ALERTA' | 'ENTRADA_INVALIDA';

export interface EstimativaMaterial {
  codigoMaterial: string;
  nomeMaterial: string;
  quantidade: number;
  unidade: string;
  percentualPerda: number;
  memoriaCalculo: string;
  componentes?: EstimativaComponente[];
  aplicavel: boolean;
  motivoNaoAplicabilidade: string;
  aviso: string;
}

export interface EstimativaComponente {
  componente: string;
  quantidade: number;
  unidade: string;
  memoriaCalculo: string;
  metodoPerda: 'PERCENTUAL_ADICIONADO_PELO_STRUCTIFY' | 'PERDA_INCORPORADA_NO_COEFICIENTE' | 'NENHUMA_PERDA_CONSIDERADA' | 'INFORMACAO_DESCONHECIDA';
  percentualPerda: number | null;
  fontePerda: string;
  incidenciaPerda: string;
}

export interface MaterialDisponivel {
  codigo: string;
  nome: string;
  sistemaConstrutivo?: 'ALVENARIA' | 'TABUA_E_MATA_JUNTA';
  unidadeEstimativa: string;
  percentualPerda: number;
  espessuraNominalMetros: number;
}

export type TipoAbertura = 'PORTA' | 'JANELA';
