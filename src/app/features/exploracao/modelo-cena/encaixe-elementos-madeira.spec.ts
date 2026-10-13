import { describe, expect, it } from 'vitest';
import type { ElementoCena, GeometriaEspacialCena } from './modelo-cena';
import { encaixarElementoMadeira } from './encaixe-elementos-madeira';

const transformacao = { x: 0, z: 0, rotacaoY: 0 };
const painel: GeometriaEspacialCena = { x: .19, y: 0, z: -.05,
  comprimento: 3.62, altura: 2.8, profundidade: .10, esquematica: false };

function esteio(x: number, z = -.095): ElementoCena {
  return { id: `esteio-${x}`, tipo: 'PILAR', rotulo: 'Esteio',
    posicao: { x: 0, y: 0, largura: 1, altura: 1 }, resultados: [],
    geometriaEspacial: { x, y: 0, z, comprimento: .19,
      altura: 2.8, profundidade: .19, esquematica: false },
    transformacaoConjunto: transformacao };
}

describe('encaixe visual da vedação de madeira', () => {
  it('alcança o esteio compartilhado deslocado na quina com 4 cm de sobreposição', () => {
    const resultado = encaixarElementoMadeira(painel, transformacao,
      [esteio(-.095), esteio(3.905)]);
    expect(resultado.x).toBeCloseTo(.055);
    expect(resultado.x + resultado.comprimento).toBeCloseTo(3.945);
    expect(painel.x).toBe(.19);
    expect(painel.comprimento).toBe(3.62);
  });

  it('não estende a parede quando não há esteio próximo no mesmo plano', () => {
    const resultado = encaixarElementoMadeira(painel, transformacao, [esteio(-.095, 2)]);
    expect(resultado).toEqual(painel);
  });

  it('alcança o esteio de quina vindo de uma parede perpendicular', () => {
    const paredeLateral = { x: 8, z: 0, rotacaoY: -Math.PI / 2 };
    const painelLateral = { ...painel, x: .19, comprimento: 5.62 };
    const esteioDaFachada = { ...esteio(7.905), transformacaoConjunto: transformacao };
    const resultado = encaixarElementoMadeira(painelLateral, paredeLateral, [esteioDaFachada]);
    expect(resultado.x).toBeLessThan(.10);
  });

  it.each([{ nome: 'baldrame', y: 0 }, { nome: 'frechal', y: 2.6 }])(
    'fecha o espaço entre $nome e esteios nas duas extremidades', ({ y }) => {
      const peca = { ...painel, y, altura: .2, profundidade: .10 };
      const resultado = encaixarElementoMadeira(peca, transformacao,
        [esteio(-.095), esteio(3.905)]);
      expect(resultado.x).toBeCloseTo(.055);
      expect(resultado.x + resultado.comprimento).toBeCloseTo(3.945);
      expect(peca.x).toBe(.19);
    });
});
