import { ElementoCena } from './modelo-cena';

const ORDEM_RESULTADOS: Partial<Record<ElementoCena['tipo'], string[]>> = {
  PAREDE: ['Dimensões da parede', 'Dimensões do painel', 'Material estimado', 'Ação linear preliminar da parede sobre eventual viga', 'Limite resistente da vedação'],
  ABERTURA: ['Dimensões da abertura', 'Carga e limite resistente'],
  VERGA: ['Dimensões da peça', 'Volume geométrico da peça', 'Consumo estimado da peça pré-moldada', 'Carga solicitante de cálculo', 'Limite de carga do perfil', 'Carga da alvenaria acima do vão', 'Reação lateral esquerda', 'Reação lateral direita'],
  CONTRAVERGA: ['Dimensões da peça', 'Volume geométrico da peça', 'Consumo estimado da peça pré-moldada', 'Peso próprio da contraverga', 'Pressão média na base', 'Limite resistente'],
  LAJE: ['Dimensões da laje', 'Dimensões do piso', 'Volume geométrico de concreto', 'Consumo estimado de concreto C25', 'Carga solicitante de cálculo', 'Limite de carga da faixa', 'Limite de carga do piso', 'Peso próprio da laje', 'Peso próprio', 'Sobrecarga da laje', 'Sobrecarga de uso'],
  VIGA: ['Dimensões da viga', 'Dimensões da peça', 'Dimensões do barrote', 'Volume geométrico de concreto', 'Consumo estimado de concreto C25', 'Carga total', 'Carga solicitante equivalente', 'Limite de carga do perfil', 'Momento máximo', 'Cortante máximo', 'Reação no apoio A', 'Reação no apoio B'],
  APOIO: ['Posição proposta', 'Carga e limite resistente'],
  PILAR: ['Dimensões do pilar', 'Dimensões da peça', 'Volume geométrico de concreto', 'Consumo estimado de concreto C25', 'Carga solicitante', 'Carga solicitante do esteio', 'Limite resistente do perfil', 'Limite da seção do perfil', 'Solicitação total de cálculo', 'Solicitação da viga', 'Peso próprio do pilar', 'Carga axial preliminar'],
};

const RESULTADO_PRINCIPAL: Partial<Record<ElementoCena['tipo'], string>> = {
  PAREDE: 'Dimensões da parede', ABERTURA: 'Dimensões da abertura', VERGA: 'Dimensões da peça',
  CONTRAVERGA: 'Dimensões da peça', LAJE: 'Peso próprio da laje', VIGA: 'Carga total',
  APOIO: 'Posição proposta', PILAR: 'Solicitação total de cálculo',
};

export function aplicarMatrizApresentacao(elemento: ElementoCena): void {
  const ordem = ORDEM_RESULTADOS[elemento.tipo] ?? [];
  elemento.resultados.forEach((resultado, indice) => {
    const posicao = ordem.indexOf(resultado.rotulo);
    resultado.ordem = posicao >= 0 ? posicao : ordem.length + indice;
    resultado.destaque = resultado.rotulo === RESULTADO_PRINCIPAL[elemento.tipo] ? 'PRINCIPAL' : 'COMPLEMENTAR';
  });
}
