import { describe, expect, it } from 'vitest';
import type { CenaAnalise, ElementoCena, GeometriaEspacialCena } from '../modelo-cena/modelo-cena';
import {
  elementosEspaciaisVistaCargas,
  vistaCargasTemLaje,
} from './apresentacao-elementos-vista-cargas-3d';

function elemento(
  id: string,
  rotulo: string,
  geometria?: GeometriaEspacialCena,
  tipo: ElementoCena['tipo'] = 'APOIO',
): ElementoCena {
  return {
    id,
    tipo,
    rotulo,
    posicao: { x: 0, y: 0, largura: 1, altura: 1 },
    geometriaEspacial: geometria,
    resultados: [],
  };
}

const geometriaValida: GeometriaEspacialCena = {
  x: 0,
  y: 0,
  z: 0,
  comprimento: 1,
  altura: 1,
  profundidade: 0.1,
  esquematica: false,
};

function cena(elementos: ElementoCena[]): CenaAnalise {
  return { elementos, vinculos: [], parcelasCarga: [], elementoInicialSelecionadoId: '' };
}

describe('apresentação dos elementos espaciais da vista de cargas', () => {
  it('filtra elementos sem geometria válida e ordena rótulos numericamente', () => {
    const resultado = elementosEspaciaisVistaCargas(
      cena([
        elemento('p10', 'Parede 10', geometriaValida),
        elemento('sem-geometria', 'Parede 2'),
        elemento('invalido', 'Parede 1', { ...geometriaValida, comprimento: 0 }),
        elemento('p2', 'Parede 2', geometriaValida),
      ]),
    );

    expect(resultado.map((item) => item.id)).toEqual(['p2', 'p10']);
  });

  it('indica laje pela presença do elemento mesmo sem geometria espacial', () => {
    expect(vistaCargasTemLaje(cena([elemento('laje', 'Laje', undefined, 'LAJE')]))).toBe(true);
    expect(vistaCargasTemLaje(cena([elemento('apoio', 'Apoio', geometriaValida)]))).toBe(false);
  });
});
