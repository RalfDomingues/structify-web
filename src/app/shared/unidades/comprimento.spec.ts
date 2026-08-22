import { converterDeMetros, converterParaMetros } from './comprimento';

describe('conversão de unidades de comprimento', () => {
  it.each([[4, 'm', 4], [400, 'cm', 4], [4000, 'mm', 4]] as const)(
    'deve converter %s %s para metros',
    (valor, unidade, esperado) => expect(converterParaMetros(valor, unidade)).toBe(esperado),
  );

  it('deve converter metros para a unidade solicitada', () => {
    expect(converterDeMetros(4, 'cm')).toBe(400);
    expect(converterDeMetros(4, 'mm')).toBe(4000);
  });
});
