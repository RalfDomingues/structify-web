import type { AberturaRequest } from '../../../core/api/analise-geometrica.models';
import { converterParaMetros, type UnidadeComprimento } from '../../../shared/unidades/comprimento';
import {
  aberturaDentroDaParede,
  aberturasEntramEmConflito,
  limitarPosicaoAbertura,
  procurarRegiaoLivre,
  reservaConflitaComFaixas,
  criarRetanguloAbertura,
  type ContextoGeometriaAberturas,
  type PosicaoAberturaLimitada,
  type RetanguloAbertura,
} from './geometria-aberturas';

export interface ValoresFormularioAberturas {
  comprimento: number | null;
  unidadeComprimento: UnidadeComprimento | null;
  altura: number | null;
  unidadeAltura: UnidadeComprimento | null;
  lajeConfigurada: boolean;
  espessuraLaje: number | null;
  unidadeEspessuraLaje: UnidadeComprimento | null;
  madeira: boolean;
  pilarConfigurado: boolean;
  menorDimensaoPilar: number | null;
  unidadeMenorDimensaoPilar: UnidadeComprimento | null;
}

export interface ContextoAberturasCompleto extends ContextoGeometriaAberturas {
  alturaParede: number;
}

export function criarContextoGeometriaAberturas(
  valores: ValoresFormularioAberturas,
): ContextoAberturasCompleto {
  const comprimentoParede = converterParaMetros(
    valores.comprimento ?? 0.01,
    valores.unidadeComprimento ?? 'm',
  );
  const alturaParede = converterParaMetros(valores.altura ?? 0.01, valores.unidadeAltura ?? 'm');
  const alturaLaje =
    valores.espessuraLaje == null
      ? 0
      : converterParaMetros(valores.espessuraLaje, valores.unidadeEspessuraLaje ?? 'cm');
  const alturaUtil = Math.max(
    0,
    alturaParede - (valores.lajeConfigurada && !valores.madeira ? alturaLaje : 0),
  );
  const unidadePilar = valores.unidadeMenorDimensaoPilar ?? 'cm';
  const dimensaoPadrao = unidadePilar === 'm' ? 0.19 : unidadePilar === 'mm' ? 190 : 19;
  const dimensaoPilar = valores.madeira
    ? 0.1
    : converterParaMetros(valores.menorDimensaoPilar ?? dimensaoPadrao, unidadePilar);
  const faixasPilares: Array<{ inicio: number; fim: number }> = [];

  if (valores.pilarConfigurado && dimensaoPilar > 0 && dimensaoPilar <= comprimentoParede) {
    const quantidadePaineis =
      comprimentoParede <= 7 ? 1 : Math.max(2, Math.round(comprimentoParede / 4.5));
    const modulo = comprimentoParede / quantidadePaineis;
    for (let indice = 0; indice <= quantidadePaineis; indice++) {
      if (indice === 0) faixasPilares.push({ inicio: 0, fim: dimensaoPilar });
      else if (indice === quantidadePaineis) {
        faixasPilares.push({ inicio: comprimentoParede - dimensaoPilar, fim: comprimentoParede });
      } else {
        const centro = modulo * indice;
        faixasPilares.push({ inicio: centro - dimensaoPilar / 2, fim: centro + dimensaoPilar / 2 });
      }
    }
  }

  return {
    comprimentoParede,
    alturaParede,
    alturaUtil,
    alvenaria: !valores.madeira,
    faixasPilares,
  };
}

export function mapearAberturasDoFormulario(
  valores: Array<{
    tipo: AberturaRequest['tipo'] | null;
    largura: number | null;
    unidadeLargura: UnidadeComprimento | null;
    altura: number | null;
    unidadeAltura: UnidadeComprimento | null;
  }>,
): AberturaRequest[] {
  return valores.map((abertura) => ({
    tipo: abertura.tipo ?? 'PORTA',
    largura: converterParaMetros(abertura.largura ?? 0, abertura.unidadeLargura ?? 'm'),
    altura: converterParaMetros(abertura.altura ?? 0, abertura.unidadeAltura ?? 'm'),
    quantidade: 1,
    centroHorizontal: 0,
    distanciaPiso: 0,
  }));
}

export function dimensoesReservaAbertura(
  abertura: Pick<AberturaRequest, 'tipo' | 'largura' | 'altura'>,
  comprimentoParede: number,
  alturaParede: number,
): { largura: number; altura: number } {
  const alturaProvisoria = abertura.tipo === 'PORTA' ? 2.1 : 1.2;
  return {
    largura: abertura.largura > 0 ? abertura.largura : Math.min(0.4, comprimentoParede),
    altura: abertura.altura > 0 ? abertura.altura : Math.min(alturaProvisoria, alturaParede),
  };
}

export function proporPosicaoAbertura(
  indice: number,
  abertura: Pick<AberturaRequest, 'tipo' | 'largura' | 'altura'>,
  centroPretendido: number,
  basePretendida: number,
  outras: RetanguloAbertura[],
  contexto: ContextoGeometriaAberturas,
): PosicaoAberturaLimitada | null {
  const posicao = limitarPosicaoAbertura(abertura, centroPretendido, basePretendida, contexto);
  if (posicao.baseMaxima < posicao.baseMinima) return null;
  const candidato = criarRetanguloAbertura(indice, abertura, posicao.centro, posicao.base);
  const conflita =
    reservaConflitaComFaixas(candidato, contexto) ||
    outras.some(
      (outra) =>
        outra.indice !== indice && aberturasEntramEmConflito(candidato, outra, contexto.alvenaria),
    );
  return conflita ? null : posicao;
}

export function validarInsercaoAbertura(
  abertura: RetanguloAbertura,
  outras: RetanguloAbertura[],
  contexto: ContextoGeometriaAberturas,
): boolean {
  return (
    aberturaDentroDaParede(abertura, contexto) &&
    !reservaConflitaComFaixas(abertura, contexto) &&
    !outras.some((outra) => aberturasEntramEmConflito(abertura, outra, contexto.alvenaria))
  );
}

export function proporRevalidacaoAbertura(
  indice: number,
  abertura: Pick<AberturaRequest, 'tipo' | 'largura' | 'altura'>,
  posicaoAtual: { centro: number; base: number },
  outras: RetanguloAbertura[],
  contexto: ContextoGeometriaAberturas,
): { centro: number; base: number } | null {
  const atual = criarRetanguloAbertura(indice, abertura, posicaoAtual.centro, posicaoAtual.base);
  const atualValido =
    aberturaDentroDaParede(atual, contexto) &&
    !reservaConflitaComFaixas(atual, contexto) &&
    !outras.some((outra) => aberturasEntramEmConflito(atual, outra, contexto.alvenaria));
  return atualValido ? posicaoAtual : procurarRegiaoLivre(indice, abertura, outras, contexto);
}

export function proporDimensoesRelativas(
  atual: { largura: number; altura: number },
  variacao: { largura: number; altura: number },
): { largura: number; altura: number } {
  return { largura: atual.largura + variacao.largura, altura: atual.altura + variacao.altura };
}
