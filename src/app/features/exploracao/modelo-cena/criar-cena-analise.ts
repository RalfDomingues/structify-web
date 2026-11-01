import type {
  AnaliseGeometricaResponse,
  ResultadoPilar,
  SolicitacoesVigasCompartilhadasResponse,
} from '../../../core/api/analise-geometrica.models';
import type { ParedeAdicionalProjeto } from '../../../core/api/perfis-locais.service';
import type { ConfiguracaoAnalisada } from '../../analise/modelos-analise';
import type { AnaliseParedeConjunto } from '../../analise/formulario-analise/analise-conjunto';
import { detectarMalhaApoiosLaje } from '../../analise/casa/apoios-laje-casa';
import { adaptarAnaliseParaCena } from './adaptar-analise-para-cena';
import { montarConjuntoCena, type LajeCompartilhada } from './montar-conjunto-cena';
import { aplicarSecoesPilaresCompartilhados } from './pilares-compartilhados';

export function criarLajeCompartilhadaAnalise(
  analises: AnaliseParedeConjunto[],
  paredesAdicionais: ParedeAdicionalProjeto[],
  resultado: AnaliseGeometricaResponse | null,
  solicitacoesVigasCompartilhadas: SolicitacoesVigasCompartilhadasResponse | null,
): LajeCompartilhada | null {
  const principalAnalise = analises.find((item) => item.id === null);
  const principal = principalAnalise?.configuracao;
  if (!principalAnalise || !principal?.larguraLaje || !principal.espessuraLaje) return null;

  const madeira = !!principalAnalise.resultado.casaAraucaria;
  return {
    comprimento: principal.comprimento,
    profundidade: principal.larguraLaje,
    espessura: principal.espessuraLaje,
    altura: principal.altura,
    espessuraParede: principal.espessura,
    madeira,
    malhaApoios: detectarMalhaApoiosLaje(
      principal.comprimento,
      principal.larguraLaje,
      paredesAdicionais,
      madeira,
      principal.espessura,
    ),
    resultado,
    solicitacoesVigasCompartilhadas,
  };
}

export function criarCenaAnalise(
  analises: AnaliseParedeConjunto[],
  paredesAdicionais: ParedeAdicionalProjeto[],
  lajeCompartilhada: LajeCompartilhada | null,
  resultadosPilares: ReadonlyMap<string, ResultadoPilar>,
  configuracao: ConfiguracaoAnalisada | null,
  resultado: AnaliseGeometricaResponse | null,
) {
  if (analises.length) {
    const cena = montarConjuntoCena(analises, paredesAdicionais, lajeCompartilhada);
    aplicarSecoesPilaresCompartilhados(cena.elementos, resultadosPilares);
    return cena;
  }

  return configuracao && resultado ? adaptarAnaliseParaCena(configuracao, resultado) : null;
}
