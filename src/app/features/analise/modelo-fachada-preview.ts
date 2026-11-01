import type { AberturaRequest, TipoAbertura } from '../../core/api/analise-geometrica.models';

export interface AberturaPosicionada extends AberturaRequest {
  indiceControle: number;
}

export interface AberturaFachadaVisual {
  tipo: TipoAbertura;
  indiceControle: number;
  largura: number;
  altura: number;
  centroHorizontal: number;
  distanciaPiso: number;
  reservaElementosLocais: {
    esquerda: number;
    base: number;
    largura: number;
    altura: number;
  } | null;
  estiloZonaReserva: Record<string, string>;
  estilo: Record<string, string>;
}

export interface FaixaEstruturalFachada {
  inicio: number;
  fim: number;
}

export interface PilarFachadaVisual {
  indice: number;
  estilo: Record<string, string>;
}

export interface AberturaFachadaPreview extends AberturaFachadaVisual {
  identificacao: string;
  posicao: string;
  distanciaPisoFormatada: string;
}

export interface ModeloFachadaPreview {
  contextoProjeto: string;
  avisoEdicao: string;
  visualizacaoValida: boolean;
  paredeMadeira: boolean;
  paredeConcreto: boolean;
  proporcaoParede: string;
  aberturas: AberturaFachadaPreview[];
  pilares: PilarFachadaVisual[];
  lajeConfigurada: boolean;
  alturaLaje: string;
  vigaConfigurada: boolean;
  pilarConfigurado: boolean;
  nomeMaterial: string;
  espessura: string;
  comprimentoParede: number;
  alturaParede: number;
  espessuraMetros: number;
  larguraVigaMetros: number;
  profundidadeLajeMetros: number;
  espessuraLajeMetros: number;
}
