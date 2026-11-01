import type { ParedeAdicionalProjeto } from '../../../core/api/perfis-locais.service';
import {
  alinharAlturaParedePrincipal,
  alinharComprimentoParedePrincipal,
  alinharExtremidadeParalela,
  alinharExtremidadeProjetada,
  alinharOrigemProjetada,
  alinharOrigemParedeNaLaje,
  alinharProfundidadeParedeNaLaje,
  encaixarDeslocamentoParedeAdicional,
  encaixarAlturaParedeNaLaje,
  encaixarAlturaParedePrincipal,
  encaixarComprimentoParedePrincipal,
  encaixarDimensoesParedeAdicional,
  encaixarExtremidadeParede,
  encaixarOrigemParede,
} from './encaixe-paredes';

function parede(
  id: number,
  eixo: 'X' | 'Z',
  inicioX: number,
  inicioZ: number,
  fimX: number,
  fimZ: number,
): ParedeAdicionalProjeto {
  return {
    id,
    eixo,
    inicioX,
    inicioZ,
    fimX,
    fimZ,
    baseY: 0,
    altura: 2.8,
    espessura: 0.14,
    sentido: Math.sign(eixo === 'X' ? fimZ - inicioZ : fimX - inicioX) as -1 | 1,
  };
}

describe('encaixe de paredes no editor', () => {
  const principal = { comprimento: 8, espessura: 0.14 };

  it('alinha o início ao eixo de outra parede próxima durante a criação', () => {
    const interna = parede(5, 'X', 4, 0, 4, -6);
    expect(encaixarOrigemParede(3.83, 'Z', -3, [interna])).toEqual({ valor: 4, alvo: 5 });
    expect(encaixarOrigemParede(3.6, 'Z', -3, [interna])).toBeNull();
    expect(encaixarOrigemParede(3.83, 'Z', -8, [interna])).toBeNull();
  });

  it('alinha as faces de paredes paralelas ao mover sem alterar o comprimento', () => {
    const movida = parede(1, 'Z', 0, -1.8, 8, -1.8);
    const vizinha = { ...parede(2, 'Z', 2, -2, 6, -2), espessura: 0.2 };

    const encaixe = encaixarDeslocamentoParedeAdicional(movida, 0, 0, [movida, vizinha]);
    expect(encaixe).toMatchObject({ deltaX: 0, guia: 'Face alinhada à parede 2.' });
    expect(encaixe.deltaZ).toBeCloseTo(-0.03);
    expect(encaixarDeslocamentoParedeAdicional(movida, 0, 0.5, [movida, vizinha])).toEqual({
      deltaX: 0,
      deltaZ: 0.5,
      guia: '',
    });
    expect(
      encaixarDeslocamentoParedeAdicional(movida, 0, 0, [movida, parede(3, 'X', 4, -2, 4, 0)]).guia,
    ).toBe('');
    const transversal = parede(3, 'X', 4, 0, 4, -6);
    const paralela = parede(4, 'X', 3.83, -1, 3.83, -5);
    const encaixeTransversal = encaixarDeslocamentoParedeAdicional(transversal, 0, 0, [
      transversal,
      paralela,
    ]);
    expect(encaixeTransversal.deltaX).toBeCloseTo(-0.03);
    expect(encaixeTransversal.deltaZ).toBe(0);
    expect(encaixeTransversal.guia).toBe('Face alinhada à parede 4.');
  });

  it('recupera o encaixe de uma ponta transversal depois de afastar a parede', () => {
    const movida = parede(1, 'X', 4, 0, 4, -2);
    const hospedeira = parede(2, 'Z', 0, -2, 8, -2);

    const encaixe = encaixarDeslocamentoParedeAdicional(movida, 0.15, 0.25, [movida, hospedeira]);

    expect(encaixe.deltaX).toBeCloseTo(0.15);
    expect(encaixe.deltaZ).toBeCloseTo(0.07);
    expect(encaixe.guia).toBe('Encaixe com a parede 2.');
  });

  it('reconhece a parede principal como alvo ao reconectar uma transversal', () => {
    const movida = parede(1, 'X', 4, -2.2, 4, -0.2);

    const encaixe = encaixarDeslocamentoParedeAdicional(movida, 0, 0.1, [], {
      comprimento: 8,
      espessura: 0.14,
    });

    expect(encaixe.deltaZ).toBeCloseTo(0.13);
    expect(encaixe.guia).toBe('Encaixe com a parede principal.');
  });

  it('atravessa a folga curta para unir a parede interna à parede dos fundos', () => {
    const interna = parede(5, 'X', 4, 0, 4, -5.83);
    const fundos = parede(2, 'Z', 0, -6, 8, -6);
    expect(encaixarExtremidadeParede(interna, 5.83, principal, [interna, fundos])).toEqual({
      comprimento: 5.93,
      alvo: 2,
    });
  });

  it('encaixa na principal e em extremidades colineares', () => {
    const interna = parede(5, 'X', 4, -6, 4, -0.16);
    expect(encaixarExtremidadeParede(interna, 5.84, principal, [interna])).toEqual({
      comprimento: 5.93,
      alvo: 'principal',
    });
    const trecho = parede(6, 'Z', 4, -3, 5.86, -3);
    const vizinha = parede(7, 'Z', 6, -3, 8, -3);
    expect(encaixarExtremidadeParede(trecho, 1.86, principal, [trecho, vizinha])).toEqual({
      comprimento: 2,
      alvo: 7,
    });
  });

  it('mantém extremidade distante e ignora parede que não cruza sua linha', () => {
    const interna = parede(5, 'X', 4, 0, 4, -5.5);
    const fundos = parede(2, 'Z', 0, -6, 8, -6);
    expect(encaixarExtremidadeParede(interna, 5.5, principal, [interna, fundos])).toBeNull();
    const deslocada = parede(8, 'Z', 6, -5.6, 8, -5.6);
    expect(encaixarExtremidadeParede(interna, 5.6, principal, [interna, deslocada])).toBeNull();
  });

  it('mede a folga pela face mesmo com espessuras diferentes', () => {
    const interna = parede(5, 'X', 4, 0, 4, -5.7);
    const fundos = { ...parede(2, 'Z', 0, -6, 8, -6), espessura: 0.3 };
    expect(encaixarExtremidadeParede(interna, 5.7, principal, [interna, fundos])).toEqual({
      comprimento: 5.85,
      alvo: 2,
    });
    expect(encaixarExtremidadeParede(interna, 5.5, principal, [interna, fundos])).toBeNull();
  });

  it('não encaixa uma parede que passa perto do fim de outra sem contato entre faces', () => {
    const interna = parede(5, 'X', 4, 0, 4, -5.83);
    const curta = parede(2, 'Z', 4.2, -6, 8, -6);
    expect(encaixarExtremidadeParede(interna, 5.83, principal, [interna, curta])).toBeNull();
  });

  it('alinha o topo à face inferior efetiva da laje', () => {
    expect(encaixarAlturaParedeNaLaje(2.85, 0, 2.795)).toBe(2.795);
    expect(encaixarAlturaParedeNaLaje(2.5, 0, 2.795)).toBeNull();
  });

  it('alinha a ponta da parede à borda da profundidade da laje v18', () => {
    const laje = { inicioX: -0.045, fimX: 4.513, inicioZ: -1.955, fimZ: 0.045 };
    const lateral = { ...parede(1, 'X', 4.346, -0.045, 4.346, -1.9), espessura: 0.09 };
    expect(alinharProfundidadeParedeNaLaje(lateral, 1.855, laje)).toBeCloseTo(1.91);
    expect(alinharProfundidadeParedeNaLaje(lateral, 1.4, laje)).toBeNull();
    expect(alinharProfundidadeParedeNaLaje({ ...lateral, inicioX: 5 }, 1.855, laje)).toBeNull();
    expect(alinharProfundidadeParedeNaLaje(parede(3, 'Z', 4, -2, 0, -2), 4, laje)).toBeNull();
  });

  it('usa o mesmo encaixe da laje no guia e na dimensão confirmada', () => {
    const lateral = { ...parede(1, 'X', 4, -0.045, 4, -1.9), espessura: 0.09 };
    const fundos = { ...parede(2, 'Z', 0, -1.955, 8, -1.955), espessura: 0.09 };
    const dimensoes = encaixarDimensoesParedeAdicional(
      lateral,
      1.855,
      2.7,
      principal,
      [lateral, fundos],
      {
        inicioX: -0.045,
        fimX: 8.045,
        inicioZ: -1.955,
        fimZ: 0.045,
        nivelInferior: 2.795,
      },
    );
    expect(dimensoes.comprimento).toBeCloseTo(1.91);
    expect(dimensoes).toMatchObject({
      altura: 2.795,
      guiaComprimento: '',
      bordaLajeAtiva: true,
      nivelLajeAtivo: true,
    });
  });

  it('explica o contato com outra parede quando não há borda de laje próxima', () => {
    const lateral = parede(1, 'X', 4, 0, 4, -1.83);
    const fundos = parede(2, 'Z', 0, -2, 8, -2);
    const dimensoes = encaixarDimensoesParedeAdicional(
      lateral,
      1.83,
      2.8,
      principal,
      [lateral, fundos],
      null,
    );
    expect(dimensoes).toEqual({
      comprimento: 1.93,
      altura: 2.8,
      guiaComprimento: 'Encaixe com a parede 2 ao soltar.',
      guiaAltura: 'Topo alinhado à parede 2.',
      bordaLajeAtiva: false,
      nivelLajeAtivo: false,
    });
  });

  it('alinha o topo de uma parede adicional à cota de outra parede próxima', () => {
    const movida = { ...parede(1, 'X', 4, 0, 4, -3), altura: 2.65 };
    const vizinha = { ...parede(2, 'X', 6, 0, 6, -3), altura: 2.8 };

    const resultado = encaixarDimensoesParedeAdicional(
      movida,
      3,
      2.7,
      principal,
      [movida, vizinha],
      null,
    );

    expect(resultado.altura).toBeCloseTo(2.8);
    expect(resultado.guiaAltura).toBe('Topo alinhado à parede 2.');
  });

  it('alinha a origem da parede dos fundos à borda distante da laje', () => {
    const laje = { inicioX: -0.045, fimX: 4.513, inicioZ: -1.955 };
    expect(alinharOrigemParedeNaLaje(-1.82, 0.048, 0.09, laje)).toBeCloseTo(-1.91);
    expect(alinharOrigemParedeNaLaje(-1.6, 0.048, 0.09, laje)).toBeNull();
    expect(alinharOrigemParedeNaLaje(-1.82, 5, 0.09, laje)).toBeNull();
    expect(alinharOrigemParedeNaLaje(-1.82, 0.048, 0.2, laje)).toBeCloseTo(-1.855);
  });

  it('encaixa a parede 2 à face da parede 3 no snapshot v18', () => {
    const esquerda = {
      ...parede(2, 'X', 0.0481137573, -0.045, 0.0481137573, -2.129),
      espessura: 0.09,
    };
    const fundos = {
      ...parede(3, 'Z', 4.3012902283, -1.9547191361, 0.0302902283, -1.9547191361),
      espessura: 0.09,
    };

    const encaixe = encaixarExtremidadeParede(
      esquerda,
      2.084,
      { comprimento: 4.468, espessura: 0.09 },
      [esquerda, fundos],
      0.28,
    );
    expect(encaixe?.alvo).toBe(3);
    expect(encaixe?.comprimento).toBeCloseTo(1.8647191361, 9);
  });

  it('alinha pontas paralelas antes de a parede dos fundos ser colocada', () => {
    const direita = parede(1, 'X', 4, 0, 4, -2);
    const esquerda = parede(2, 'X', 0, 0, 0, -1.85);

    expect(alinharExtremidadeParalela(esquerda, 1.85, [direita, esquerda])).toEqual({
      comprimento: 2,
      alvo: 1,
    });
    expect(alinharExtremidadeParalela(esquerda, 1.5, [direita, esquerda])).toBeNull();
  });

  it('alinha a parede 3 ao eixo da parede 1 mesmo antes do encontro', () => {
    const direita = parede(1, 'X', 4.35, 0, 4.35, -1);
    const fundos = parede(3, 'Z', 4.3, -2, 0.3, -2);

    expect(encaixarOrigemParede(4.32, 'Z', -2, [direita])).toBeNull();
    expect(alinharOrigemProjetada(4.32, 'Z', [direita])).toEqual({ valor: 4.35, alvo: 1 });
    expect(alinharExtremidadeProjetada(fundos, 4, [direita])).toBeNull();
    expect(alinharExtremidadeProjetada(parede(4, 'Z', 0, -2, 4.32, -2), 4.32, [direita])).toEqual({
      comprimento: 4.35,
      alvo: 1,
    });
  });

  it('avisa alinhamento do comprimento e topo da parede principal com as demais', () => {
    const lateral = { ...parede(1, 'X', 4.35, 0, 4.35, -2), altura: 2.38 };

    expect(alinharComprimentoParedePrincipal(4.468, [lateral])).toBe(1);
    expect(alinharAlturaParedePrincipal(2.364, [lateral])).toBe(1);
    expect(alinharComprimentoParedePrincipal(3.9, [lateral])).toBeNull();
    expect(alinharAlturaParedePrincipal(2, [lateral])).toBeNull();
  });

  it('encaixa comprimento e topo da parede principal somente ao soltar perto de outra parede', () => {
    const lateral = { ...parede(1, 'X', 4.35, 0, 4.35, -2), altura: 2.38 };
    expect(encaixarComprimentoParedePrincipal(4.468, [lateral])).toEqual({
      comprimento: 4.35,
      alvo: 1,
    });
    expect(encaixarAlturaParedePrincipal(2.364, [lateral])).toEqual({ altura: 2.38, alvo: 1 });
    expect(encaixarComprimentoParedePrincipal(3.9, [lateral])).toBeNull();
    expect(encaixarAlturaParedePrincipal(2, [lateral])).toBeNull();
  });
});
