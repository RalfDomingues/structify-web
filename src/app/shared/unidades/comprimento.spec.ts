import { converterDeMetros, converterParaMetros } from './comprimento';

describe('conversão de unidades de comprimento', () => {
  it.each([
    [4, 'm', 4],
    [400, 'cm', 4],
    [4000, 'mm', 4],
  ] as const)('deve converter %s %s para metros', (valor, unidade, esperado) =>
    expect(converterParaMetros(valor, unidade)).toBe(esperado),
  );

  it('deve converter metros para a unidade solicitada', () => {
    expect(converterDeMetros(4, 'cm')).toBe(400);
    expect(converterDeMetros(4, 'mm')).toBe(4000);
  });

  it.each([
    [1.25, 'm', 1.25],
    [125, 'cm', 1.25],
    [1250, 'mm', 1.25],
  ] as const)('converte o valor fracionário %s %s para metros', (valor, unidade, esperado) => {
    expect(converterParaMetros(valor, unidade)).toBeCloseTo(esperado, 10);
  });

  it.each([
    ['m', 1.25],
    ['cm', 125],
    ['mm', 1250],
  ] as const)('converte 1,25 m para %s sem perder precisão', (unidade, esperado) => {
    expect(converterDeMetros(1.25, unidade)).toBeCloseTo(esperado, 10);
  });
});
