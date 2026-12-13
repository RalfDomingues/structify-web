import { describe, expect, it } from 'vitest';
import type { CenaAnalise } from '../../exploracao/modelo-cena/modelo-cena';
import { detectarConflitosVigasSuperioresAberturas } from './conflitos-vigas-superiores-aberturas';

describe('conflitos entre vigas superiores e aberturas', () => {
  it('detecta a interseção dos volumes depois de posicionar a viga na análise', () => {
    const abertura = {
      id: 'principal:janela-1',
      tipo: 'ABERTURA',
      rotulo: 'Janela 1',
      paredeConjuntoId: 'principal',
      geometriaEspacial: {
        x: 1,
        y: 2.1,
        z: -0.05,
        comprimento: 1,
        altura: 0.6,
        profundidade: 0.1,
        esquematica: false,
      },
    };
    const viga = {
      id: 'viga-topo-1',
      tipo: 'VIGA',
      rotulo: 'Viga superior da laje',
      geometriaEspacial: {
        x: 0,
        y: 2.4,
        z: -0.1,
        comprimento: 4,
        altura: 0.4,
        profundidade: 0.2,
        esquematica: true,
      },
    };
    const cena = {
      modeloConjunto: true,
      elementos: [abertura, viga],
      elementosVista2D: [abertura, viga],
    } as unknown as CenaAnalise;

    expect(detectarConflitosVigasSuperioresAberturas(cena)).toEqual([
      expect.objectContaining({
        aberturaId: 'principal:janela-1',
        vigaId: 'viga-topo-1',
        paredeId: 'principal',
      }),
    ]);
  });

  it('não indica conflito se a abertura fica abaixo do volume da viga', () => {
    const cena = {
      modeloConjunto: true,
      elementos: [],
      elementosVista2D: [
        {
          id: 'principal:porta-1',
          tipo: 'ABERTURA',
          paredeConjuntoId: 'principal',
          geometriaEspacial: {
            x: 1,
            y: 0,
            z: -0.05,
            comprimento: 0.8,
            altura: 2,
            profundidade: 0.1,
            esquematica: false,
          },
        },
        {
          id: 'viga-topo-1',
          tipo: 'VIGA',
          geometriaEspacial: {
            x: 0,
            y: 2.3,
            z: -0.1,
            comprimento: 4,
            altura: 0.4,
            profundidade: 0.2,
            esquematica: true,
          },
        },
      ],
    } as unknown as CenaAnalise;

    expect(detectarConflitosVigasSuperioresAberturas(cena)).toEqual([]);
  });
});
