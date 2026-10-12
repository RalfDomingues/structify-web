import { deduplicarPilaresCena, pilarNoPlano, pilaresCoincidentes } from './pilares-compartilhados';
import type { CenaAnalise } from './modelo-cena';

describe('pilares compartilhados no modelo', () => {
  it('reconhece um pilar único no canto de duas paredes perpendiculares', () => {
    const principal = pilarNoPlano({ x: 7.81, y: 0, z: -.095,
      comprimento: .19, altura: 2.8, profundidade: .19, esquematica: false });
    const lateral = pilarNoPlano({ x: -.19, y: 0, z: -.095,
      comprimento: .19, altura: 2.8, profundidade: .19, esquematica: false },
    { x: 8, z: 0, rotacaoY: Math.PI / 2 });
    expect(pilaresCoincidentes(principal, lateral)).toBe(true);
  });

  it('reconhece encontro em T e preserva pilares distantes', () => {
    const meio = pilarNoPlano({ x: 1.905, y: 0, z: -.095,
      comprimento: .19, altura: 2.8, profundidade: .19, esquematica: false });
    const divisoria = pilarNoPlano({ x: 0, y: 0, z: -.095,
      comprimento: .19, altura: 2.8, profundidade: .19, esquematica: false },
    { x: 2, z: 0, rotacaoY: Math.PI / 2 });
    expect(pilaresCoincidentes(meio, divisoria)).toBe(true);
    expect(pilaresCoincidentes(meio, { ...divisoria, x: 4 })).toBe(false);
  });

  it('mantém uma peça no encontro e redireciona vínculos de ambas as paredes', () => {
    const geometria = { x: 1.905, y: 0, z: -.095,
      comprimento: .19, altura: 2.7, profundidade: .19, esquematica: false };
    const elementos = [
      { id: 'principal:pilar-2', tipo: 'PILAR', rotulo: 'Parede principal · Pilar 2',
        geometriaEspacial: geometria, resultados: [{ rotulo: 'Reação', valor: '2 kN' }] },
      { id: '1:pilar-1', tipo: 'PILAR', rotulo: 'Parede 1 · Pilar 1',
        geometriaEspacial: { ...geometria, x: 0 },
        transformacaoConjunto: { x: 2, z: 0, rotacaoY: Math.PI / 2 },
        resultados: [{ rotulo: 'Reação', valor: '3 kN' }] },
    ] as unknown as CenaAnalise['elementos'];
    const vinculos = [{ origemId: '1:viga-1', destinoId: '1:pilar-1', rotulo: 'reação' }];
    const parcelasCarga = [{ id: 'carga-1', origemId: '1:viga-1',
      destinoId: '1:pilar-1', rotulo: 'reação', valor: '3 kN', natureza: 'PERMANENTE' as const }];
    deduplicarPilaresCena(elementos, vinculos, parcelasCarga);
    expect(elementos).toHaveLength(1);
    expect(elementos[0].volumesCompartilhados).toHaveLength(1);
    expect(pilarNoPlano(elementos[0].volumesCompartilhados![0].geometria,
      elementos[0].volumesCompartilhados![0].transformacao).z).toBeCloseTo(-.095);
    expect(elementos[0].resultados.map(resultado => resultado.valor)).toEqual(['2 kN', '3 kN']);
    expect(vinculos[0].destinoId).toBe('principal:pilar-2');
    expect(parcelasCarga[0].destinoId).toBe('principal:pilar-2');
  });
});
