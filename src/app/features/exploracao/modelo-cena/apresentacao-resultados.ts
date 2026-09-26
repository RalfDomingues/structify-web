import { ElementoCena } from './modelo-cena';

const ORDEM_RESULTADOS: Partial<Record<ElementoCena['tipo'], string[]>> = {
  PAREDE: ['Dimensões da parede', 'Dimensões do painel', 'Material estimado', 'Ação linear preliminar da parede sobre eventual viga'],
  ABERTURA: ['Dimensões da abertura'],
  VERGA: ['Dimensões da peça', 'Volume geométrico da peça', 'Consumo estimado da peça pré-moldada', 'Carga da alvenaria acima do vão', 'Reação lateral esquerda', 'Reação lateral direita'],
  CONTRAVERGA: ['Dimensões da peça', 'Volume geométrico da peça', 'Consumo estimado da peça pré-moldada'],
  LAJE: ['Dimensões da laje', 'Dimensões do piso', 'Volume geométrico de concreto', 'Consumo estimado de concreto C25', 'Peso próprio da laje', 'Sobrecarga da laje'],
  VIGA: ['Dimensões da viga', 'Dimensões da peça', 'Dimensões do barrote', 'Volume geométrico de concreto', 'Consumo estimado de concreto C25', 'Carga total', 'Momento máximo', 'Cortante máximo', 'Reação no apoio A', 'Reação no apoio B'],
  APOIO: ['Posição proposta'],
  PILAR: ['Dimensões do pilar', 'Dimensões da peça', 'Volume geométrico de concreto', 'Consumo estimado de concreto C25', 'Solicitação total de cálculo', 'Solicitação da viga', 'Peso próprio do pilar'],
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
