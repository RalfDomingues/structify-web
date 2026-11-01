import type { CenaAnalise } from '../../exploracao/modelo-cena/modelo-cena';
import { prepararPedidosPilaresConjunto } from './preparar-pedidos-pilares-conjunto';

describe('pedidos de pilares compartilhados', () => {
  it('mantém ID e coordenada global e envia cada ação sem duplicar o peso próprio do pilar', () => {
    const pilar = {
      id: '2:pilar-2',
      tipo: 'PILAR',
      apoioCompartilhado: true,
      transformacaoConjunto: { x: 8, z: -6, rotacaoY: Math.PI },
      geometriaEspacial: {
        x: 3.905,
        y: 0,
        z: -0.095,
        comprimento: 0.19,
        profundidade: 0.19,
        altura: 2.8,
        esquematica: false,
      },
      resultadoPilar: { menorDimensao: 0.19 },
      fckPilar: 25,
      acoesVigasPilar: [
        {
          codigo: 'PAREDE',
          descricao: 'Parede conectada',
          valorCaracteristico: 12,
          natureza: 'PERMANENTE',
        },
        {
          codigo: 'PESO_PROPRIO_PILAR',
          descricao: 'Peso próprio do pilar',
          valorCaracteristico: 2.5,
          natureza: 'PERMANENTE',
        },
      ],
      acoesLajePilar: [
        {
          codigo: 'LAJE_REACAO_VARIAVEL',
          descricao: 'Reação da laje',
          valorCaracteristico: 3,
          natureza: 'VARIAVEL',
        },
      ],
    };
    const cena = {
      elementos: [pilar, { ...pilar, id: '2:pilar-3', apoioCompartilhado: false }],
    } as unknown as CenaAnalise;

    const pedidos = prepararPedidosPilaresConjunto(cena);

    expect(pedidos).toHaveLength(1);
    expect(pedidos[0].x).toBeCloseTo(4);
    expect(pedidos[0].z).toBeCloseTo(-6);
    expect(pedidos[0]).toMatchObject({
      id: '2:pilar-2',
      request: {
        alturaLivre: 2.8,
        fck: 25,
        posicao: 'CANTO',
        acoes: [
          { codigo: 'PAREDE', valorCaracteristico: 12, natureza: 'PERMANENTE' },
          { codigo: 'LAJE_REACAO_VARIAVEL', valorCaracteristico: 3, natureza: 'VARIAVEL' },
        ],
      },
    });
  });

  it('distingue parcelas de paredes diferentes sem mudar as cargas enviadas ao apoio', () => {
    const pilar = {
      id: '1:pilar-2',
      tipo: 'PILAR',
      apoioCompartilhado: true,
      geometriaEspacial: {
        x: 1.905,
        y: 0,
        z: -0.095,
        comprimento: 0.19,
        profundidade: 0.19,
        altura: 2.8,
        esquematica: false,
      },
      resultadoPilar: { menorDimensao: 0.19 },
      fckPilar: 25,
      acoesVigasPilar: [
        {
          codigo: 'PESO_PROPRIO_VIGA',
          descricao: 'Peso próprio da viga',
          valorCaracteristico: 2.4,
          natureza: 'PERMANENTE',
          origem: 'Parede 1 · Pilar 2',
        },
        {
          codigo: 'PAREDE',
          descricao: 'Peso próprio da vedação',
          valorCaracteristico: 2.75,
          natureza: 'PERMANENTE',
          origem: 'Parede 1 · Pilar 2',
        },
        {
          codigo: 'PESO_PROPRIO_VIGA',
          descricao: 'Peso próprio da viga',
          valorCaracteristico: 1.35,
          natureza: 'PERMANENTE',
          origem: 'Parede 4 · Pilar 4',
        },
        {
          codigo: 'PAREDE',
          descricao: 'Peso próprio da vedação',
          valorCaracteristico: 2.43,
          natureza: 'PERMANENTE',
          origem: 'Parede 4 · Pilar 4',
        },
      ],
      acoesLajePilar: [
        {
          codigo: 'LAJE_REACAO_VARIAVEL',
          descricao: 'Reação variável da laje',
          valorCaracteristico: 4.5,
          natureza: 'VARIAVEL',
        },
      ],
    } as unknown as CenaAnalise['elementos'][number];

    const [pedido] = prepararPedidosPilaresConjunto({ elementos: [pilar] } as CenaAnalise);
    const acoes = pedido.request.acoes;

    expect(acoes.map((acao) => acao.codigo)).toEqual([
      'PESO_PROPRIO_VIGA_PAREDE_1_PILAR_2_1',
      'PAREDE_PAREDE_1_PILAR_2_1',
      'PESO_PROPRIO_VIGA_PAREDE_4_PILAR_4_2',
      'PAREDE_PAREDE_4_PILAR_4_2',
      'LAJE_REACAO_VARIAVEL',
    ]);
    expect(new Set(acoes.map((acao) => acao.codigo)).size).toBe(acoes.length);
    expect(acoes.map((acao) => acao.valorCaracteristico)).toEqual([2.4, 2.75, 1.35, 2.43, 4.5]);
    expect(acoes[0].descricao).toContain('Parede 1 · Pilar 2');
    expect(acoes[2].descricao).toContain('Parede 4 · Pilar 4');
  });
});
