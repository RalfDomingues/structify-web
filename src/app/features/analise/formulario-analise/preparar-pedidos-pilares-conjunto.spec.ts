import type { CenaAnalise } from '../../exploracao/modelo-cena/modelo-cena';
import { prepararPedidosPilaresConjunto } from './preparar-pedidos-pilares-conjunto';

describe('pedidos de pilares compartilhados', () => {
  it('mantém ID e coordenada global e envia cada ação sem duplicar o peso próprio do pilar', () => {
    const pilar = { id: '2:pilar-2', tipo: 'PILAR', apoioCompartilhado: true,
      transformacaoConjunto: { x: 8, z: -6, rotacaoY: Math.PI },
      geometriaEspacial: { x: 3.905, y: 0, z: -.095, comprimento: .19,
        profundidade: .19, altura: 2.8, esquematica: false },
      resultadoPilar: { menorDimensao: .19 }, fckPilar: 25,
      acoesVigasPilar: [
        { codigo: 'PAREDE', descricao: 'Parede conectada', valorCaracteristico: 12,
          natureza: 'PERMANENTE' },
        { codigo: 'PESO_PROPRIO_PILAR', descricao: 'Peso próprio do pilar',
          valorCaracteristico: 2.5, natureza: 'PERMANENTE' },
      ],
      acoesLajePilar: [{ codigo: 'LAJE_REACAO_VARIAVEL', descricao: 'Reação da laje',
        valorCaracteristico: 3, natureza: 'VARIAVEL' }],
    };
    const cena = { elementos: [pilar, { ...pilar, id: '2:pilar-3', apoioCompartilhado: false }] } as unknown as CenaAnalise;

    const pedidos = prepararPedidosPilaresConjunto(cena);

    expect(pedidos).toHaveLength(1);
    expect(pedidos[0].x).toBeCloseTo(4);
    expect(pedidos[0].z).toBeCloseTo(-6);
    expect(pedidos[0]).toMatchObject({ id: '2:pilar-2',
      request: { alturaLivre: 2.8, fck: 25, posicao: 'CANTO', acoes: [
        { codigo: 'PAREDE', valorCaracteristico: 12, natureza: 'PERMANENTE' },
        { codigo: 'LAJE_REACAO_VARIAVEL', valorCaracteristico: 3, natureza: 'VARIAVEL' },
      ] } });
  });
});
