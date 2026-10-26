import { formatarNumeroResultado } from '../../../shared/formatacao/numero-resultado';
import { criarResultadoCena } from './criar-resultado-cena';
import type { ResultadoCena } from './modelo-cena';
import type { LajeCompartilhada } from './laje-compartilhada';

/** Acrescenta aos resultados compartilhados as referências específicas do modelo de piso de madeira. */
export function adicionarResultadosPisoMadeira(
  resultados: ResultadoCena[],
  laje: LajeCompartilhada,
): void {
  if (!laje.madeira) return;

  if (laje.malhaApoios)
    resultados.push(
      criarResultadoCena(
        'Orientação dos barrotes por pano',
        laje.malhaApoios.panos
          .map(
            (pano, indice) =>
              `Pano ${indice + 1}: ${formatarNumeroResultado(pano.largura)} × ${formatarNumeroResultado(pano.profundidade)} m · ` +
              `vão ${pano.eixoBarrotes === 'X' ? 'longitudinal' : 'transversal'} de ` +
              `${formatarNumeroResultado(pano.eixoBarrotes === 'X' ? pano.largura : pano.profundidade)} m`,
          )
          .join('; '),
        'GEOMETRIA',
        'NAO_VERIFICADO',
        'Piso dividido pelos apoios físicos reconhecidos na planta.',
        'Os barrotes vencem o menor lado de cada pano; metade da área tributária vai para cada linha oposta.',
        'Hipótese estática preliminar do projeto, adaptada do modelo de barrote biapoiado da Casa de Araucária.',
        'A comparação resistente só aparece nos trechos associados; os demais vãos, as flechas, ligações e reações nos esteios seguem sem verificação.',
      ),
    );

  const pisoMadeiraReferencia = laje.resultado?.casaAraucaria?.pisoSuperior;
  if (pisoMadeiraReferencia?.reacoesPorApoio?.length) {
    const posicoes = pisoMadeiraReferencia.posicoesApoios ?? [];
    const permanentes = pisoMadeiraReferencia.reacoesPermanentesPorApoio ?? [];
    const variaveis = pisoMadeiraReferencia.reacoesVariaveisPorApoio ?? [];
    const reacoes = pisoMadeiraReferencia.reacoesPorApoio;
    resultados.push(
      criarResultadoCena(
        'Reações dos barrotes por posição no eixo de referência',
        reacoes
          .map(
            (reacao, indice) =>
              `s=${formatarNumeroResultado(posicoes[indice] ?? indice)} m: ` +
              `G ${formatarNumeroResultado(permanentes[indice] ?? 0)} kN + ` +
              `Q ${formatarNumeroResultado(variaveis[indice] ?? 0)} kN = ` +
              `${formatarNumeroResultado(reacao)} kN`,
          )
          .join('; '),
        'SOLICITACAO',
        'NAO_VERIFICADO',
        'Reações características das faixas de barrotes somadas em cada apoio do eixo intermediário informado à análise de madeira.',
        'Em cada apoio interno, soma a reação direita do trecho anterior e a reação esquerda do trecho seguinte; depois soma as faixas de barrote do modelo de referência.',
        'CalculadoraPisoMadeira e CalculadoraVigaMadeira do projeto.',
        'Eixo e posições descrevem apenas a análise de referência da API; não identificam qual pano real recebe cada apoio, não somam frechais/esteios compartilhados e não verificam ligações ou resistência.',
      ),
    );
  }

  const trechosBarrote =
    pisoMadeiraReferencia?.barrotes.flatMap((barrote) => barrote.trechos ?? []) ?? [];
  if (trechosBarrote.length) {
    const vaos = [...new Set(trechosBarrote.map((trecho) => trecho.fim - trecho.inicio))].sort(
      (a, b) => a - b,
    );
    const momentoMaximo = Math.max(
      ...trechosBarrote.map((trecho) => trecho.solicitacao.momentoFletorMaximo),
    );
    resultados.push(
      criarResultadoCena(
        'Solicitações dos trechos de barrote',
        `${trechosBarrote.length} trechos · vãos ${vaos.map(formatarNumeroResultado).join(', ')} m · ` +
          `M máx. ${formatarNumeroResultado(momentoMaximo)} kN·m`,
        'SOLICITACAO',
        'NAO_VERIFICADO',
        'Modelo preliminar de barrotes biapoiados entre a parede analisada e os apoios intermediários enviados.',
        'Cada vão entre apoios é calculado separadamente; o momento exibido é o maior entre os trechos retornados.',
        'CalculadoraPisoMadeira e CalculadoraVigaMadeira do projeto.',
        'Não verifica continuidade sobre apoios, flecha, ligações, instabilidade ou reações combinadas nos esteios.',
      ),
    );
  }
}
