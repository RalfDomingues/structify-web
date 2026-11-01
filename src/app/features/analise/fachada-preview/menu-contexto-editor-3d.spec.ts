import { resolverMenuContexto3d } from './menu-contexto-editor-3d';

describe('menu de contexto do editor 3D', () => {
  const cursor = { x: 295, y: 205 };
  const retangulo = { left: 10, top: 20, width: 300, height: 200 };

  it('posiciona o menu dentro do canvas e preserva o ponto real de inserção', () => {
    expect(
      resolverMenuContexto3d({
        acao: { tipo: 'PAREDE' },
        cursor,
        retangulo,
        pontoParede: { x: 4, y: 1.4 },
        dimensoesParedePrincipal: { comprimento: 8, altura: 3 },
      }),
    ).toEqual({
      alvo: 'PAREDE',
      x: 140,
      y: 30,
      origemX: 285,
      origemY: 185,
      centroHorizontal: 4,
      centroVertical: 1.4,
    });
    expect(
      resolverMenuContexto3d({
        acao: { tipo: 'PAREDE_ADICIONAL', id: 3 },
        cursor,
        retangulo,
        pontoParede: { x: 1.2, y: 0.9 },
      }),
    ).toMatchObject({
      alvo: 'PAREDE_ADICIONAL',
      id: 3,
      x: 140,
      y: 30,
      centroHorizontal: 1.2,
      centroVertical: 0.9,
    });
  });

  it('distingue abertura, apoio e clique sem alvo sem inventar ponto de parede', () => {
    expect(
      resolverMenuContexto3d({
        acao: { tipo: 'ABERTURA_ADICIONAL', id: 2, indice: 4 },
        cursor,
        retangulo,
      }),
    ).toEqual({ alvo: 'ABERTURA_ADICIONAL', x: 140, y: 145, id: 2, indice: 4 });
    expect(resolverMenuContexto3d({ acao: { tipo: 'PILAR' }, cursor, retangulo })).toMatchObject({
      alvo: 'APOIO',
      x: 140,
      y: 145,
    });
    expect(resolverMenuContexto3d({ acao: null, cursor, retangulo })).toBeNull();
    expect(
      resolverMenuContexto3d({
        acao: { tipo: 'PAREDE' },
        cursor,
        retangulo,
        pontoParede: { x: 9, y: 1 },
        dimensoesParedePrincipal: { comprimento: 8, altura: 3 },
      }),
    ).toBeUndefined();
    expect(
      resolverMenuContexto3d({ acao: { tipo: 'PAREDE_ADICIONAL', id: 3 }, cursor, retangulo }),
    ).toBeUndefined();
  });
});
