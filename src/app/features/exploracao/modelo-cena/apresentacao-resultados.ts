import { ElementoCena } from './modelo-cena';

const ORDEM_RESULTADOS: Partial<Record<ElementoCena['tipo'], string[]>> = {
  PAREDE: ['Dimensões da parede', 'Dimensões do painel', 'Material estimado', 'Ação linear preliminar da parede sobre eventual viga', 'Ação linear média do peso próprio da parede de madeira', 'Peso próprio total da vedação', 'Carga solicitante', 'Resistência axial de cálculo preliminar', 'Resistência axial bruta de referência', 'Limite resistente da vedação'],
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
