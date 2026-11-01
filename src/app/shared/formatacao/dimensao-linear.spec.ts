import { formatarDimensaoLinear, formatarDimensoes } from './dimensao-linear';

describe('formatação de dimensões lineares', () => {
  it.each([
    [3, '3 m'],
    [0.999, '99,9 cm'],
    [0.19, '19 cm'],
    [0.01, '1 cm'],
    [0.009, '9 mm'],
    [0.003, '3 mm'],
    [0, '0 m'],
  ])('converte %s m para %s', (metros, esperado) => {
    expect(formatarDimensaoLinear(metros)).toBe(esperado);
  });

  it('explicita a ordem e a unidade de cada dimensão', () => {
    expect(
      formatarDimensoes(
        { nome: 'Altura', metros: 3 },
        { nome: 'Largura', metros: 0.19 },
        { nome: 'Profundidade', metros: 0.003 },
      ),
    ).toBe('Altura 3 m × Largura 19 cm × Profundidade 3 mm');
  });

  it.each([Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY])(
    'usa traço para dimensão não finita (%s)',
    (valor) => {
      expect(formatarDimensaoLinear(valor)).toBe('—');
    },
  );
});
