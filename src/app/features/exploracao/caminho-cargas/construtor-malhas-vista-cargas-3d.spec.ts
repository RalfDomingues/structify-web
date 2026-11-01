import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import type { ConfiguracaoCena } from '../modelo-cena/configuracao-cena';
import type { CenaAnalise, ElementoCena, GeometriaEspacialCena } from '../modelo-cena/modelo-cena';
import { ConstrutorMalhasVistaCargas3d } from './construtor-malhas-vista-cargas-3d';

function elemento(id: string, geometria: GeometriaEspacialCena): ElementoCena {
  return {
    id,
    tipo: 'APOIO',
    rotulo: id,
    posicao: { x: 0, y: 0, largura: 1, altura: 1 },
    geometriaEspacial: geometria,
    resultados: [],
  };
}

describe('ConstrutorMalhasVistaCargas3d', () => {
  it('ignora geometria espacial inválida e mantém selecionável a geometria válida', () => {
    const cena: CenaAnalise = {
      elementos: [
        elemento('apoio-invalido', {
          x: 0,
          y: 0,
          z: 0,
          comprimento: 1,
          altura: 1,
          profundidade: 0,
          esquematica: false,
        }),
        elemento('apoio-valido', {
          x: -1,
          y: 0,
          z: 2,
          comprimento: 1,
          altura: 0.2,
          profundidade: 0.1,
          esquematica: false,
        }),
      ],
      vinculos: [],
      parcelasCarga: [],
      elementoInicialSelecionadoId: 'apoio-valido',
    };
    const scene = new THREE.Scene();
    const configuracao: ConfiguracaoCena = {
      comprimento: 4,
      altura: 2.5,
      espessura: 0.12,
      material: 'concreto',
      portas: 0,
      janelas: 0,
    };

    const resultado = new ConstrutorMalhasVistaCargas3d(
      scene,
      cena,
      configuracao,
      true,
    ).construir();

    expect(resultado.malhasSelecionaveis).toHaveLength(1);
    expect(resultado.malhasSelecionaveis[0].userData['elementoCenaId']).toBe('apoio-valido');
    expect(scene.children).toHaveLength(1);
    expect(scene.children[0]).toBe(resultado.malhasSelecionaveis[0]);
  });
});
