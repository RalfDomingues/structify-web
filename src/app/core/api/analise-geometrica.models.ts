export interface AnaliseGeometricaRequest {
  comprimento: number;
  altura: number;
  espessura: number;
  codigoMaterial: string;
  aberturas: AberturaRequest[];
  viga: VigaRequest | null;
  pilar?: PilarRequest | null;
  posicoesApoiosIntermediarios?: number[];
  estruturaMadeira?: EstruturaMadeiraRequest | null;
}

export interface SolicitacoesVigasCompartilhadasRequest {
  tramos: Array<{
    identificador: string;
    comprimento: number;
    largura: number;
    altura: number;
    fck: number;
    trechos: Array<{
      inicio: number;
      fim: number;
      permanenteInicio: number;
      permanenteFim: number;
      variavelInicio: number;
      variavelFim: number;
    }>;
  }>;
}

export interface SolicitacoesVigasCompartilhadasResponse {
  tramos: Array<{
    identificador: string;
    permanente: SolicitacaoVigaCompartilhada;
    variavel: SolicitacaoVigaCompartilhada;
    total: SolicitacaoVigaCompartilhada;
    resistenciaFlexao: ResistenciaFlexaoConcreto;
  }>;
}

export interface ResistenciaFlexaoConcreto {
  versaoMetodo?: string;
  estado: string;
  perfil: string;
  momentoSolicitanteKNm: number | null;
  momentoResistenteKNm: number | null;
  areaAcoMm2: number | null;
  diametroBarrasMm: number | null;
  quantidadeBarras: number | null;
  camadas: number | null;
  profundidadeEfetivaMm: number | null;
  fcdMPa: number | null;
  fydMPa: number | null;
  areaMinimaMm2: number | null;
  profundidadeLinhaNeutraMm: number | null;
  secaoAtende: boolean;
  cargaSolicitanteEquivalenteKN: number | null;
  limiteCargaEquivalenteKN: number | null;
  fonte: string;
  limitacoes: string;
}

export interface SolicitacaoVigaCompartilhada {
  cargaTotal: number;
  reacaoA: number;
  reacaoB: number;
  momentoMaximo: number;
  cortanteMaximo: number;
}

export interface EstruturaMadeiraRequest {
  larguraPilar?: number | null;
  pisoSuperior: {
    profundidade: number;
    espessura: number;
    tipoUso: string | null;
    sobrecargaPersonalizada: number | null;
    apoiosIntermediarios?: number[];
  } | null;
  cargaPisoCompartilhadoPermanente?: number | null;
  cargaPisoCompartilhadoVariavel?: number | null;
}

export interface PilarRequest {
  alturaLivre: number;
  menorDimensao: number | null;
}

export interface AcaoPilarCompartilhadoRequest {
  codigo: string;
  descricao: string;
  valorCaracteristico: number;
  natureza: 'PERMANENTE' | 'VARIAVEL' | 'NAO_INFORMADA';
}
export interface PilarCompartilhadoRequest {
  alturaLivre: number;
  fck: number;
  posicao: 'INTERMEDIARIO' | 'EXTREMIDADE' | 'CANTO';
  acoes: AcaoPilarCompartilhadoRequest[];
}

export interface VigaRequest {
  largura: number | null;
  fck: number;
  cargaLajePorArea: number | null;
  areaInfluenciaLaje: number | null;
  vaoLaje: number | null;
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
  casaAraucaria?: ResultadoCasaAraucaria | null;
}

export interface AnaliseGeometricaLoteItemResponse {
  status: number;
  mensagem: string | null;
  resultado: AnaliseGeometricaResponse | null;
  campos: Array<{ campo: string; mensagem: string }>;
}

export interface ResultadoCasaAraucaria {
  paineis: Array<{
    indice: number;
    inicio: number;
    fim: number;
    inicioVedacao: number;
    fimVedacao: number;
    vedacao: ResultadoVedacaoMadeiraPainel;
  }>;
  inventarioEstrutura: {
    pecas: Array<{
      tipo: 'BALDRAME' | 'FRECHAL' | 'PILAR';
      indice: number;
      inicioHorizontal: number;
      fimHorizontal: number;
      comprimento: number;
      altura: number;
      larguraSecao: number;
      alturaOuProfundidadeSecao: number;
      volume: number;
      pesoProprio: number;
    }>;
    volumeTotal: number;
    pesoProprioTotal: number;
    memoriaCalculo: string;
    fonte: string;
    limitacoes: string;
  };
  solicitacoes: {
    baldrames: ResultadoVigaMadeira[];
    frechais: ResultadoVigaMadeira[];
    cargasAxiaisPilares: number[];
    limitesCargaPilares?: LimiteCarga[];
    estadoVerificacaoEstrutural: string;
    memoriaCalculo: string;
    limitacoes: string;
  };
  pisoSuperior: ResultadoPisoMadeira | null;
  volumeVedacao: number;
  volumeTotalMadeira: number;
  fonte: string;
  hipotese: string;
  limitacoes: string;
}

export interface ResultadoVigaMadeira {
  vao: number;
  vaoAcoes?: number;
  largura: number;
  altura: number;
  cargaLinearPesoProprio: number;
  parcelasCarga: Array<{
    codigo: string;
    descricao: string;
    valorLinear: number;
    natureza: string;
    memoriaCalculo: string;
  }>;
  cargaLinearTotal: number;
  cargaTotal: number;
  momentoFletorMaximo: number;
  cortanteMaximo: number;
  reacaoApoioA: number;
  reacaoApoioB: number;
  momentoPermanenteCaracteristico?: number;
  momentoVariavelCaracteristico?: number;
  reacaoPermanenteCaracteristica?: number;
  reacaoVariavelCaracteristica?: number;
  resistenciaFlexao?: {
    estado: string;
    perfil: string;
    moduloResistenteM3: number | null;
    resistenciaCalculoMPa: number | null;
    momentoSolicitanteKNm: number | null;
    momentoResistenteKNm: number | null;
    indiceUtilizacao: number | null;
    cargaSolicitanteEquivalenteKN: number | null;
    limiteCargaEquivalenteKN: number | null;
    secaoAtende: boolean;
    fonte: string;
    limitacoes: string;
  };
  estadoVerificacaoEstrutural: string;
  memoriaCalculo: string;
  fonte: string;
  limitacoes: string;
}

export interface ResultadoPisoMadeira {
  area: number;
  espessuraAssoalho: number;
  profundidade: number;
  volumeAssoalho: number;
  volumeBarrotes: number;
  volumeTotal: number;
  pesoBarrotesTotal?: number;
  pesoAssoalhoPorArea: number;
  sobrecargaUsoPorArea: number;
  solicitacaoAssoalho?: ResultadoVigaMadeira;
  barrotes: Array<{
    indice: number;
    posicaoHorizontal: number;
    larguraTributaria: number;
    indicePainel: number;
    volume: number;
    solicitacao: ResultadoVigaMadeira;
    reacaoApoioExterno: number;
    trechos?: Array<{ inicio: number; fim: number; solicitacao: ResultadoVigaMadeira }>;
  }>;
  reacoesNoFrechalPorPainel: number[];
  estadoVerificacaoEstrutural: string;
  reacoesPermanentesNoFrechalPorPainel?: number[];
  reacoesVariaveisNoFrechalPorPainel?: number[];
  posicoesApoios?: number[];
  reacoesPorApoio?: number[];
  reacoesPermanentesPorApoio?: number[];
  reacoesVariaveisPorApoio?: number[];
  memoriaCalculo: string;
  fonte: string;
  limitacoes: string;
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
  indiceAbertura: number;
  tipoAbertura: TipoAbertura;
  tipoElemento: 'VERGA' | 'CONTRAVERGA';
  inicioHorizontal: number;
  fimHorizontal: number;
  base: number;
  topo: number;
  comprimento: number;
  altura: number;
  espessuraAdotada: number;
  traspasse: number;
  quantidadePecas?: number;
  aplicavel: boolean;
  cabeNaParede: boolean;
  estadoVerificacaoEstrutural: string;
  memoriaCalculo: string;
  fonte: string;
  limitacoes: string;
  solicitacao?: SolicitacaoElementoVao | null;
}

export interface SolicitacaoElementoVao {
  codigoRegra: string;
  aplicavel: boolean;
  areaTributaria: number | null;
  pesoPorArea: number | null;
  cargaCaracteristicaTotal: number | null;
  reacaoEsquerda: number | null;
  reacaoDireita: number | null;
  limiteCarga?: LimiteCarga | null;
  memoriaCalculo: string;
  fonte: string;
  hipotese: string;
  limitacao: string;
}

export type EstadoAvaliacao =
  'CONFIGURACAO_INADEQUADA' | 'CONFIGURACAO_COM_RESSALVAS' | 'CONFIGURACAO_COERENTE';
export interface AvaliacaoConfiguracao {
  estado: EstadoAvaliacao;
  titulo: string;
  resumo: string;
  impedimentos: string[];
  ressalvas: string[];
  criteriosAtendidos: string[];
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
  indice: number;
  inicio: number;
  fim: number;
  comprimento: number;
  resultadoViga: ResultadoViga | null;
  resultadoVedacaoMadeira?: ResultadoVedacaoMadeiraPainel | null;
  inicioVedacao?: number;
  fimVedacao?: number;
  comprimentoVedacao?: number;
}
export interface ResultadoVedacaoMadeiraPainel {
  areaTabuas: number;
  metrosMataJuntas: number;
  quantidadeTabuas?: number;
  quantidadeMataJuntas?: number;
  volumeTabuas: number;
  volumeMataJuntas: number;
  volumeTotal: number;
  pesoProprio: number;
  cargaLinearMedia: number;
  memoriaCalculo: string;
  fonte: string;
  limitacoes: string;
}
export interface PilarDistribuido {
  indice: number;
  posicaoLongitudinal: number;
  classificacao: 'INTERMEDIARIO' | 'EXTREMIDADE';
  inicioHorizontal?: number;
  fimHorizontal?: number;
  dimensaoLongitudinal?: number;
  paineisConectados: number[];
  resultadoPilar: ResultadoPilar | null;
}

export interface ResultadoPilar {
  codigoRegra: string;
  alturaLivre: number;
  posicao: string;
  menorDimensao: number;
  maiorDimensao: number;
  areaTeorica: number;
  areaAdotada: number;
  coeficienteCorrecaoPosicao: number;
  coeficienteAdicionalGammaN: number;
  solicitacaoVigaDeCalculo: number;
  pesoProprioPilarCaracteristico: number;
  solicitacaoTotalDeCalculo: number;
  parcelasSolicitacao: ParcelaSolicitacaoPilar[];
  limiteCarga?: LimiteCarga | null;
  estadoVerificacaoEstrutural: string;
  memoriaCalculo: string;
  fonte: string;
  limitacoes: string;
}
export interface LimiteCarga {
  estado: string;
  cargaSolicitanteKN: number | null;
  limiteResistenteKN: number | null;
  capacidadeSuficiente: boolean;
  perfil: string;
  fonte: string;
  limitacoes: string;
}
export interface ParcelaSolicitacaoPilar {
  codigo: string;
  descricao: string;
  valorCaracteristico: number;
  coeficientePonderacao: number;
  valorDeCalculo: number;
  unidade: string;
  naturezaConsiderada?: 'PERMANENTE' | 'VARIAVEL';
  naturezaAssumida?: boolean;
}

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
  resistenciaFlexao?: {
    estado: string;
    perfil: string;
    momentoSolicitanteKNm: number | null;
    momentoResistenteKNm: number | null;
    cargaSolicitanteEquivalenteKN: number | null;
    limiteCargaEquivalenteKN: number | null;
    areaAcoMm2: number | null;
    diametroBarrasMm: number | null;
    quantidadeBarras: number | null;
    camadas: number | null;
    profundidadeEfetivaMm: number | null;
    fcdMPa: number | null;
    fydMPa: number | null;
    areaMinimaMm2: number | null;
    profundidadeLinhaNeutraMm: number | null;
    secaoAtende: boolean;
    fonte: string;
    limitacoes: string;
  };
  limiteCargaLaje?: LimiteCarga | null;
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
  espessuraReferenciaMetros?: number | null;
}

export interface EstimativaComponente {
  componente: string;
  quantidade: number;
  unidade: string;
  memoriaCalculo: string;
  metodoPerda:
    | 'PERCENTUAL_ADICIONADO_PELO_STRUCTIFY'
    | 'PERDA_INCORPORADA_NO_COEFICIENTE'
    | 'NENHUMA_PERDA_CONSIDERADA'
    | 'INFORMACAO_DESCONHECIDA';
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
  espessurasReferenciaMetros?: number[];
}

export type TipoAbertura = 'PORTA' | 'JANELA';
