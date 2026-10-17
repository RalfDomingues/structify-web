import { ElementoCena } from './modelo-cena';
import { criarResultadoCena } from './criar-resultado-cena';

const ORDEM_RESULTADOS: Partial<Record<ElementoCena['tipo'], string[]>> = {
  PAREDE: ['Dimensões da parede', 'Dimensões do painel', 'Material estimado', 'Ação linear preliminar da parede sobre eventual viga', 'Ação linear média do peso próprio da parede de madeira', 'Peso próprio total da vedação', 'Carga solicitante', 'Limite resistente'],
  ABERTURA: ['Dimensões da abertura', 'Carga e limite resistente'],
  VERGA: ['Carga solicitante', 'Limite resistente', 'Dimensões da peça', 'Volume geométrico da peça', 'Consumo estimado da peça pré-moldada', 'Carga da alvenaria acima do vão', 'Reação lateral esquerda', 'Reação lateral direita'],
  CONTRAVERGA: ['Carga solicitante', 'Limite resistente', 'Dimensões da peça', 'Volume geométrico da peça', 'Consumo estimado da peça pré-moldada', 'Peso próprio da contraverga', 'Pressão média na base'],
  LAJE: ['Carga solicitante', 'Limite resistente', 'Dimensões da laje', 'Volume geométrico de concreto', 'Consumo estimado de concreto C25', 'Peso próprio da laje', 'Peso próprio', 'Sobrecarga da laje', 'Sobrecarga de uso'],
  VIGA: ['Carga solicitante', 'Limite resistente', 'Dimensões da viga', 'Dimensões da peça', 'Dimensões do barrote', 'Volume geométrico de concreto', 'Consumo estimado de concreto C25', 'Carga distribuída total', 'Momento máximo', 'Cortante máximo', 'Reação no apoio A', 'Reação no apoio B'],
  APOIO: ['Posição proposta', 'Carga e limite resistente'],
  PILAR: ['Carga solicitante', 'Limite resistente', 'Dimensões do pilar', 'Dimensões da peça', 'Volume geométrico de concreto', 'Consumo estimado de concreto C25', 'Carga recebida das vigas', 'Peso próprio do pilar (característico)', 'Peso próprio do pilar (majorado para cálculo)', 'Carga axial preliminar'],
};

const RESULTADO_PRINCIPAL: Partial<Record<ElementoCena['tipo'], string>> = {
  PAREDE: 'Dimensões da parede', ABERTURA: 'Dimensões da abertura', VERGA: 'Carga solicitante',
  CONTRAVERGA: 'Carga solicitante', LAJE: 'Carga solicitante', VIGA: 'Carga solicitante',
  APOIO: 'Posição proposta', PILAR: 'Carga solicitante',
};

export function aplicarMatrizApresentacao(elemento: ElementoCena): void {
  const ordem = ORDEM_RESULTADOS[elemento.tipo] ?? [];
  elemento.resultados.forEach((resultado, indice) => {
    const posicao = ordem.indexOf(resultado.rotulo);
    resultado.ordem = posicao >= 0 ? posicao : ordem.length + indice;
    resultado.destaque = resultado.rotulo === RESULTADO_PRINCIPAL[elemento.tipo] ? 'PRINCIPAL' : 'COMPLEMENTAR';
  });
}

/** Completa grupos ausentes com o motivo, sem substituir resultados individuais existentes. */
export function completarGruposResultados(elementos: ElementoCena[]): void {
  const grupos = [
    { id: 'ACOES_SOLICITACOES', natureza: 'SOLICITACAO', rotulo: 'Ações e solicitações' },
    { id: 'VERIFICACAO', natureza: 'VERIFICACAO', rotulo: 'Comparação com limite resistente' },
    { id: 'GEOMETRIA', natureza: 'GEOMETRIA', rotulo: 'Geometria' },
    { id: 'QUANTITATIVOS', natureza: 'QUANTITATIVO', rotulo: 'Quantitativos' },
  ] as const;
  for (const elemento of elementos) {
    for (const grupo of grupos) {
      if (grupo.id === 'VERIFICACAO') {
        const verificacoes = elemento.resultados.filter(resultado => resultado.grupo === grupo.id);
        const rotulos = verificacoes.map(resultado => resultado.rotulo.toLocaleLowerCase('pt-BR'));
        const resultadoCombinado = elemento.tipo !== 'APOIO'
          && rotulos.some(rotulo => rotulo.includes('carga e limite resistente'));
        if (!resultadoCombinado && !rotulos.some(rotulo => rotulo.startsWith('carga solicitante'))) {
          elemento.resultados.push(resultadoIndisponivel(elemento, 'Carga solicitante', grupo.natureza,
            'A análise disponível não calcula uma solicitação compatível para comparação neste elemento.'));
        }
        if (!resultadoCombinado && !rotulos.some(rotulo => rotulo.startsWith('limite resistente'))) {
          elemento.resultados.push(resultadoIndisponivel(elemento, 'Limite resistente', grupo.natureza,
            'Não há regra aplicável que produza um limite resistente comparável para este elemento.'));
        }
        continue;
      }
      if (elemento.resultados.some(resultado => resultado.grupo === grupo.id)) continue;
      const motivo = grupo.id === 'ACOES_SOLICITACOES'
        ? 'A análise disponível não calcula uma ação solicitante para este elemento.'
        : grupo.id === 'GEOMETRIA'
          ? 'A análise disponível não fornece dimensões ou geometria para este elemento.'
          : 'A análise disponível não fornece quantitativo para este elemento.';
      elemento.resultados.push(resultadoIndisponivel(elemento, `${grupo.rotulo} indisponíveis`,
        grupo.natureza, motivo));
    }
    aplicarMatrizApresentacao(elemento);
  }
}

function resultadoIndisponivel(elemento: ElementoCena, rotulo: string,
  natureza: 'SOLICITACAO' | 'VERIFICACAO' | 'GEOMETRIA' | 'QUANTITATIVO', motivo: string) {
  return criarResultadoCena(rotulo, 'Indisponível', natureza, 'NAO_VERIFICADO',
    elemento.rotulo, motivo, 'Contrato de apresentação dos resultados por elemento.', motivo);
}
