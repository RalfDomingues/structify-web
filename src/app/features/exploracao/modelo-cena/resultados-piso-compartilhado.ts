import type { ParedeAdicionalProjeto } from '../../../core/api/perfis-locais.service';
import type { AnaliseParedeConjunto } from '../../analise/formulario-analise/analise-conjunto';
import { formatarNumeroResultado } from '../../../shared/formatacao/numero-resultado';
import { criarResultadoCena } from './criar-resultado-cena';
import type { ElementoCena } from './modelo-cena';
import type { PreparacaoVigasSuperiores } from '../../analise/casa/vigas-superiores-conjunto';
import type { LajeCompartilhada } from './laje-compartilhada';
import type { ResultadoVigasCompartilhadas } from './montar-vigas-superiores-compartilhadas';
import { recomporResultadosLajeCompartilhada } from './recompor-resultados-laje-compartilhada';
import { adicionarResultadosPisoMadeira } from './adicionar-resultados-piso-madeira';
import { adicionarResultadoDivisoriasSemApoio } from './adicionar-resultados-divisorias-internas';
import {
  adicionarResultadoAreaTributaria,
  adicionarResultadoJuntasGeometricas,
  adicionarResultadosGeometriaPanos,
} from './adicionar-resultados-geometria-piso';

export function adicionarResultadosPisoCompartilhado(
  pisoCompartilhado: ElementoCena,
  laje: LajeCompartilhada,
  analises: AnaliseParedeConjunto[],
  paredes: ParedeAdicionalProjeto[],
  area: number,
  cenaReferencia: { elementos: ElementoCena[] } | null,
  atribuicaoVigas: ResultadoVigasCompartilhadas,
  acoesPorArea: PreparacaoVigasSuperiores['acoesPorArea'],
): void {
  const {
    areaAtribuidaPorVaos,
    permanenteAtribuidaPorVaos,
    variavelAtribuidaPorVaos,
    descricaoReacoesAgrupadas,
  } = atribuicaoVigas;
  adicionarResultadoJuntasGeometricas(pisoCompartilhado.resultados, analises, paredes);
  if (laje.madeira)
    pisoCompartilhado.resultados.push(
      criarResultadoCena(
        'Tábuas de assoalho',
        `${Math.ceil(laje.profundidade / 0.3)} un`,
        'QUANTITATIVO',
        'NAO_SE_APLICA',
        'Profundidade do piso e módulo preliminar de 0,30 m.',
        'Quantidade = teto(profundidade / 0,30 m).',
        'Hipótese geométrica do piso de madeira.',
        'Estimativa preliminar de faixas; não inclui emendas ou perdas.',
      ),
    );
  else
    pisoCompartilhado.resultados.push(
      criarResultadoCena(
        'Consumo estimado de concreto C25',
        'Não calculado',
        'QUANTITATIVO',
        'NAO_SE_APLICA',
        'Laje única do conjunto.',
        'A análise das paredes exclui a laje compartilhada.',
        'Quantitativos recebidos das análises independentes das paredes.',
        'O volume geométrico acima não inclui a política de perdas nem uma composição de consumo para a laje compartilhada.',
      ),
    );
  const lajeReferencia = cenaReferencia?.elementos.find((elemento) => elemento.tipo === 'LAJE');
  if (lajeReferencia)
    pisoCompartilhado.resultados = recomporResultadosLajeCompartilhada(
      lajeReferencia.resultados.map((resultado) => ({ ...resultado })),
      pisoCompartilhado.resultados,
    );
  if (descricaoReacoesAgrupadas)
    pisoCompartilhado.resultados.push(
      criarResultadoCena(
        'Reações características agrupadas por coordenada de apoio',
        descricaoReacoesAgrupadas,
        'SOLICITACAO',
        'NAO_VERIFICADO',
        'Soma característica das reações de tramos de vigas superiores que chegam à mesma coordenada geométrica.',
        'Agrupamento por coordenada arredondada ao milímetro; G inclui o peso próprio das seções ilustrativas e a parcela permanente da laje, Q contém a parcela variável da laje.',
        'Equilíbrio estático dos tramos biapoiados e geometria das linhas de apoio do projeto.',
        'Coincidência de coordenadas não confirma pilar/esteio físico, ligação, continuidade até a fundação, seção resistente ou combinação de cálculo. Não inclui divisórias superiores.',
      ),
    );
  if (laje.malhaApoios) {
    adicionarResultadoAreaTributaria(pisoCompartilhado.resultados, laje, analises, area);
    adicionarResultadoDivisoriasSemApoio(pisoCompartilhado.resultados, laje, paredes, analises);
  }
  adicionarResultadosPisoMadeira(pisoCompartilhado.resultados, laje);
  if (!laje.madeira && laje.malhaApoios && acoesPorArea) {
    const areaFecha = Math.abs(areaAtribuidaPorVaos - area) <= Math.max(1e-6, area * 1e-9);
    const permanenteEsperada = acoesPorArea.permanente * area;
    const variavelEsperada = acoesPorArea.variavel * area;
    const acoesFecham =
      Math.abs(permanenteAtribuidaPorVaos - permanenteEsperada) +
        Math.abs(variavelAtribuidaPorVaos - variavelEsperada) <=
      Math.max(1e-6, (permanenteEsperada + variavelEsperada) * 1e-9);
    pisoCompartilhado.resultados.push(
      criarResultadoCena(
        'Conservação geométrica das ações nos vãos superiores',
        `Área ${formatarNumeroResultado(areaAtribuidaPorVaos)} / ${formatarNumeroResultado(area)} m² · ` +
          `G ${formatarNumeroResultado(permanenteAtribuidaPorVaos)} / ${formatarNumeroResultado(permanenteEsperada)} kN · ` +
          `Q ${formatarNumeroResultado(variavelAtribuidaPorVaos)} / ${formatarNumeroResultado(variavelEsperada)} kN · ` +
          `${areaFecha && acoesFecham ? 'resultantes conservadas' : 'divergência na atribuição'}`,
        'SOLICITACAO',
        'NAO_VERIFICADO',
        'Comparação entre as resultantes atribuídas aos vãos de apoio e as ações características da laje inteira.',
        'As ações por vão vêm da área integrada de cada pano multiplicada pelas intensidades G/Q retornadas pela API de referência.',
        laje.resultado?.distribuicaoEstrutural?.fonte ??
          'Parcelas de carga da laje fornecidas pela análise de referência do projeto.',
        'A conservação da resultante não verifica distribuição local, reações, esforços, vigas, ligações ou pilares.',
      ),
    );
  }
  adicionarResultadosGeometriaPanos(pisoCompartilhado.resultados, laje);
}
