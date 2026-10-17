import { arrastouComBotaoDireito, moverAbertura3d, redimensionarElemento3d,
  resolverMovimentoAberturaAdicional, resolverPreviaDimensoesParedePrincipal,
  resolverSolturaAberturaAdicional, resolverSolturaPrincipal } from './gestos-editor-3d';

describe('gestos do editor de fachada 3D', () => {
  it('diferencia clique direito do arraste de câmera', () => {
    expect(arrastouComBotaoDireito({ x: 100, y: 100 }, { x: 104, y: 104 })).toBe(false);
    expect(arrastouComBotaoDireito({ x: 100, y: 100 }, { x: 110, y: 100 })).toBe(true);
  });
  it('move janela nos dois eixos, preservando as cotas em metros', () => {
    expect(moverAbertura3d(2, 'JANELA', 3, 1.2, -.5, .3))
      .toEqual({ indice: 2, centro: 2.5, base: 1.5 });
  });

  it('mantém portas no piso durante o arraste vertical', () => {
    expect(moverAbertura3d(0, 'PORTA', 2, 0, .25, 2))
      .toEqual({ indice: 0, centro: 2.25, base: 0 });
  });

  it('redimensiona a parede e uma abertura usando deltas do mesmo plano', () => {
    expect(redimensionarElemento3d('PAREDE', null, 8, 3, 1, -.2))
      .toEqual({ alvo: 'PAREDE', indice: null, largura: 9, altura: 2.8 });
    expect(redimensionarElemento3d('ABERTURA', 1, 1.2, 1, .1, .2))
      .toEqual({ alvo: 'ABERTURA', indice: 1, largura: 1.3, altura: 1.2 });
  });

  it('confirma somente mudanças perceptíveis ao soltar uma abertura adicional', () => {
    const gesto = { indice: 3, centro: 2, base: .8, largura: 1, altura: 1,
      alteracao: { centro: 2.002, base: .8 }, dimensoes: { largura: 1.0005, altura: 1.2 } };
    expect(resolverSolturaAberturaAdicional(gesto)).toEqual({
      posicao: { indice: 3, centro: 2.002, base: .8 },
      dimensoes: { alvo: 'ABERTURA', indice: 3, largura: 1.0005, altura: 1.2 },
      reconstruirCena: true,
    });
    expect(resolverSolturaAberturaAdicional({ ...gesto,
      alteracao: { centro: 2.0005, base: .8 }, dimensoes: null })).toEqual({
      posicao: null, dimensoes: null, reconstruirCena: true,
    });
    expect(resolverSolturaAberturaAdicional({ ...gesto, alteracao: null, dimensoes: null }))
      .toEqual({ posicao: null, dimensoes: null, reconstruirCena: false });
  });

  it('aplica o encaixe da parede principal só à alteração de suas dimensões', () => {
    const paredes = [{ id: 1, eixo: 'X' as const, inicioX: 4.35, fimX: 4.35,
      inicioZ: 0, fimZ: -2, baseY: 0, altura: 2.38,
      espessura: .09, sentido: -1 as const }];
    expect(resolverSolturaPrincipal({ tipo: 'DIMENSOES', alvo: 'PAREDE', indice: null,
      largura: 4.468, altura: 2.364 }, paredes)).toEqual({
      tipo: 'DIMENSOES', alvo: 'PAREDE', indice: null, largura: 4.35, altura: 2.38,
    });
    const posicao = { tipo: 'POSICAO' as const, indice: 2, centro: 1.4, base: .7 };
    expect(resolverSolturaPrincipal(posicao, paredes)).toBe(posicao);
  });

  it('resolve movimento e redimensionamento de abertura adicional com a validação da parede', () => {
    const parede = { id: 1, eixo: 'Z' as const, inicioX: 0, inicioZ: 0,
      fimX: 5, fimZ: 0, baseY: 0, altura: 2.8, espessura: .15, sentido: 1 as const,
      aberturas: [{ tipo: 'JANELA', largura: 1, unidadeLargura: 'm',
        altura: 1, unidadeAltura: 'm', centroHorizontal: 2,
        distanciaPiso: .8, unidadeDistanciaPiso: 'm' }] };
    const gesto = { dadosParede: parede, indice: 0, inicioX: 0, inicioY: 0,
      centro: 2, base: .8, largura: 1, altura: 1, comprimento: 5,
      alturaParede: 2.8, modo: 'MOVER' as const, alteracao: null, dimensoes: null };
    expect(resolverMovimentoAberturaAdicional(gesto, { x: .2, y: .1 }))
      .toEqual({ modo: 'MOVER', centro: 2.2, base: .9, largura: 1, altura: 1 });
    expect(resolverMovimentoAberturaAdicional({ ...gesto, modo: 'REDIMENSIONAR' },
      { x: .2, y: .1 })).toEqual({
      modo: 'REDIMENSIONAR', centro: 2.1, base: .8, largura: 1.2, altura: 1.1,
    });
    expect(resolverMovimentoAberturaAdicional({ ...gesto, indice: 9 },
      { x: .2, y: .1 })).toBeNull();
  });

  it('mantém o guia da parede principal ligado à prévia, sem encaixar a medida durante o arraste', () => {
    const paredes = [{ id: 1, eixo: 'X' as const, inicioX: 4.35, fimX: 4.35,
      inicioZ: 0, fimZ: -2, baseY: 0, altura: 2.38,
      espessura: .09, sentido: -1 as const }];
    expect(resolverPreviaDimensoesParedePrincipal(4, 2, .468, .364, paredes)).toEqual({
      dimensoes: { alvo: 'PAREDE', indice: null, largura: 4.468, altura: 2.364 },
      guiaComprimento: 'Ponta alinhada à parede 1.',
      guiaAltura: 'Topo alinhado à parede 1.',
    });
  });
});
