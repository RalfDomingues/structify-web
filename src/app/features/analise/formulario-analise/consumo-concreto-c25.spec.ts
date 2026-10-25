import { consumoConcretoC25Litros } from './consumo-concreto-c25';

describe('consumo de concreto C25', () => {
  it('converte volume geométrico em consumo de insumo conforme a composição SINAPI', () => {
    expect(consumoConcretoC25Litros(1)).toBe(1103);
    expect(consumoConcretoC25Litros(0.25)).toBe(275.75);
    expect(consumoConcretoC25Litros(0)).toBe(0);
  });
});
