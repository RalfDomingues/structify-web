import { AberturaRequest, TipoAbertura } from '../../../core/api/analise-geometrica.models';
import { criarRetanguloAbertura, elementosLocaisAplicaveis, reservarElementosLocais } from '../geometria-aberturas/geometria-aberturas';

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
  reservaElementosLocais: { esquerda: number; base: number; largura: number; altura: number } | null;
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

export function projetarAberturasFachada(
  aberturas: AberturaPosicionada[], comprimentoParede: number, alturaParede: number, alvenaria: boolean,
): AberturaFachadaVisual[] {
  if (comprimentoParede <= 0 || alturaParede <= 0) return [];

  const larguraOcupadaPercentual = aberturas.reduce(
    (total, abertura) => total + percentual(abertura.largura, comprimentoParede), 0,
  );
  const espacamentoPercentual = Math.max(0, 100 - larguraOcupadaPercentual) / (aberturas.length + 1);
  let esquerdaAcumulada = espacamentoPercentual;

  return aberturas.map((abertura) => {
    const centroHorizontal = abertura.centroHorizontal ?? comprimentoParede / 2;
    const distanciaPiso = abertura.distanciaPiso ?? 0;
    const larguraVisual = abertura.largura > 0 ? abertura.largura : Math.min(0.4, comprimentoParede);
    const alturaVisual = abertura.altura > 0 ? abertura.altura : Math.min(0.4, alturaParede);
    const larguraPercentual = percentual(larguraVisual, comprimentoParede);
    const alturaPercentual = percentual(alturaVisual, alturaParede);
    const esquerda = abertura.centroHorizontal == null
      ? esquerdaAcumulada
      : Math.min(100 - larguraPercentual, Math.max(0,
        (centroHorizontal - larguraVisual / 2) / comprimentoParede * 100,
      ));
    esquerdaAcumulada += larguraPercentual + espacamentoPercentual;
    const base = Math.min(100 - alturaPercentual, Math.max(0, distanciaPiso / alturaParede * 100));
    const retangulo = criarRetanguloAbertura(
      abertura.indiceControle, abertura, centroHorizontal, distanciaPiso,
    );
    const reserva = reservarElementosLocais(retangulo, alvenaria);

    return {
      tipo: abertura.tipo,
      indiceControle: abertura.indiceControle,
      largura: abertura.largura,
      altura: abertura.altura,
      centroHorizontal,
      distanciaPiso,
      reservaElementosLocais: elementosLocaisAplicaveis(retangulo, alvenaria)
        ? { esquerda: reserva.esquerda, base: reserva.base, largura: reserva.largura, altura: reserva.altura }
        : null,
      estiloZonaReserva: {
        width: `${reserva.largura / comprimentoParede * 100}%`,
        height: `${reserva.altura / alturaParede * 100}%`,
        left: `${reserva.esquerda / comprimentoParede * 100}%`,
        bottom: `${reserva.base / alturaParede * 100}%`,
      },
      estilo: {
        width: `${larguraPercentual}%`, height: `${alturaPercentual}%`,
        left: `${esquerda}%`, bottom: `${base}%`,
      },
    };
  });
}

export function projetarPilaresFachada(
  faixas: FaixaEstruturalFachada[], comprimentoParede: number,
): PilarFachadaVisual[] {
  if (comprimentoParede <= 0) return [];
  return faixas.map((faixa, indice) => ({
    indice: indice + 1,
    estilo: {
      width: `${(faixa.fim - faixa.inicio) / comprimentoParede * 100}%`,
      left: `${faixa.inicio / comprimentoParede * 100}%`,
    },
  }));
}

function percentual(medida: number, total: number): number {
  return Math.min(100, Math.max(0, medida / total * 100));
}
