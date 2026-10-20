import type { ParedeAdicionalProjeto } from '../../../core/api/perfis-locais.service';
import type { RequisicaoParedeConjunto } from '../formulario-analise/preparar-analise-conjunto';
import { apoiosPorEncontrosParedes } from './apoios-encontros-paredes';

describe('apoios em encontros de paredes', () => {
  const requisicao = (id: number | null, comprimento: number): RequisicaoParedeConjunto => ({
    id, rotulo: 'Parede', configuracao: { comprimento, altura: 2.8 },
    request: { pilar: { alturaLivre: 2.8, menorDimensao: null } },
  } as RequisicaoParedeConjunto);
  const parede = (id: number, x: number, z0: number, z1: number): ParedeAdicionalProjeto => ({
    id, eixo: 'X', inicioX: x, fimX: x, inicioZ: z0, fimZ: z1,
    baseY: 0, altura: 2.8,
  } as ParedeAdicionalProjeto);

  it('move o apoio da parede longa para o encontro e completa apenas o vão longo', () => {
    const lista = [requisicao(null, 16), requisicao(1, 3)];
    expect(apoiosPorEncontrosParedes(lista, [parede(1, 5, 0, -3)]).get(null))
      .toEqual([5, 10.5]);
    expect(apoiosPorEncontrosParedes(lista, [parede(1, 12, 0, -3)]).get(null))
      .toEqual([6, 12]);
  });

  it('não cria apoio num antigo encontro após afastar a parede', () => {
    const lista = [requisicao(null, 16), requisicao(1, 3)];
    expect(apoiosPorEncontrosParedes(lista, [parede(1, 5, -2, -5)]).has(null)).toBe(false);
  });
});
