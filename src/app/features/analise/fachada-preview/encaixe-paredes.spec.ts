import type { ParedeAdicionalProjeto } from '../../../core/api/perfis-locais.service';
import { encaixarExtremidadeParede, encaixarOrigemParede } from './encaixe-paredes';

function parede(id: number, eixo: 'X' | 'Z', inicioX: number, inicioZ: number,
  fimX: number, fimZ: number): ParedeAdicionalProjeto {
  return { id, eixo, inicioX, inicioZ, fimX, fimZ, baseY: 0, altura: 2.8,
    espessura: .14, sentido: Math.sign(eixo === 'X' ? fimZ - inicioZ : fimX - inicioX) as -1 | 1 };
}

describe('encaixe de paredes no editor', () => {
  const principal = { comprimento: 8, espessura: .14 };

  it('alinha o início ao eixo de outra parede próxima durante a criação', () => {
    const interna = parede(5, 'X', 4, 0, 4, -6);
    expect(encaixarOrigemParede(3.83, 'Z', -3, [interna])).toEqual({ valor: 4, alvo: 5 });
    expect(encaixarOrigemParede(3.6, 'Z', -3, [interna])).toBeNull();
    expect(encaixarOrigemParede(3.83, 'Z', -8, [interna])).toBeNull();
  });

  it('atravessa a folga curta para unir a parede interna à parede dos fundos', () => {
    const interna = parede(5, 'X', 4, 0, 4, -5.83);
    const fundos = parede(2, 'Z', 0, -6, 8, -6);
    expect(encaixarExtremidadeParede(interna, 5.83, principal, [interna, fundos]))
      .toEqual({ comprimento: 6, alvo: 2 });
  });

  it('encaixa na principal e em extremidades colineares', () => {
    const interna = parede(5, 'X', 4, -6, 4, -.16);
    expect(encaixarExtremidadeParede(interna, 5.84, principal, [interna]))
      .toEqual({ comprimento: 6, alvo: 'principal' });
    const trecho = parede(6, 'Z', 4, -3, 5.86, -3);
    const vizinha = parede(7, 'Z', 6, -3, 8, -3);
    expect(encaixarExtremidadeParede(trecho, 1.86, principal, [trecho, vizinha]))
      .toEqual({ comprimento: 2, alvo: 7 });
  });

  it('mantém extremidade distante e ignora parede que não cruza sua linha', () => {
    const interna = parede(5, 'X', 4, 0, 4, -5.5);
    const fundos = parede(2, 'Z', 0, -6, 8, -6);
    expect(encaixarExtremidadeParede(interna, 5.5, principal, [interna, fundos])).toBeNull();
    const deslocada = parede(8, 'Z', 6, -5.6, 8, -5.6);
    expect(encaixarExtremidadeParede(interna, 5.6, principal, [interna, deslocada])).toBeNull();
  });
});
