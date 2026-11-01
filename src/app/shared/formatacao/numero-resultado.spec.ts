import { formatarNumeroResultado } from './numero-resultado';

describe('formatarNumeroResultado', () => {
  it.each([
    [1640.42572, '1.640,43'],
    [882.4, '882,40'],
    [211.776, '211,78'],
    [477, '477,00'],
    [0.001, '0,01'],
    [0, '0,00'],
    [-1.234, '-1,23'],
  ])('formata %s apenas na exibição como %s', (valor, exibido) => {
    expect(formatarNumeroResultado(valor)).toBe(exibido);
  });

  it.each([Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY])(
    'usa traço para resultado não finito (%s)',
    (valor) => {
      expect(formatarNumeroResultado(valor)).toBe('—');
    },
  );
});
