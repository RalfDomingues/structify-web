import type { ParedeAdicionalProjeto } from '../../../core/api/perfis-locais.service';
import { detectarJuntasCandidatas } from './topologia-juntas-paredes';

const parede = (id: number, eixo: 'X' | 'Z', inicioX: number, inicioZ: number,
  fimX: number, fimZ: number): ParedeAdicionalProjeto => ({ id, eixo, inicioX, inicioZ, fimX, fimZ,
  espessura: .1 } as ParedeAdicionalProjeto);

describe('topologia geométrica de juntas candidatas', () => {
  it('identifica cruzamento e encontro em T sem declarar ligação estrutural', () => {
    const cruzamento = detectarJuntasCandidatas([
      parede(1, 'Z', 0, 0, 4, 0), parede(2, 'X', 2, -1, 2, 1),
    ]);
    const encontroT = detectarJuntasCandidatas([
      parede(1, 'Z', 0, 0, 4, 0), parede(2, 'X', 0, -1, 0, 1),
    ]);

    expect(cruzamento).toMatchObject([{ identificador: 'junta-1-2', tipo: 'CRUZAMENTO', estado: 'SOBREPOSICAO' }]);
    expect(encontroT).toMatchObject([{ tipo: 'T', estado: 'SOBREPOSICAO' }]);
  });

  it('distingue contato, fresta dentro da tolerância e pares fora do limite', () => {
    const contato = detectarJuntasCandidatas([
      parede(1, 'Z', 0, 0, 4, 0), parede(2, 'X', 4.05, -1, 4.05, 1),
    ]);
    const fresta = detectarJuntasCandidatas([
      parede(1, 'Z', 0, 0, 4, 0), parede(2, 'X', 4.15, -1, 4.15, 1),
    ]);
    const distante = detectarJuntasCandidatas([
      parede(1, 'Z', 0, 0, 4, 0), parede(2, 'X', 4.31, -1, 4.31, 1),
    ]);

    expect(contato[0]).toMatchObject({ tipo: 'EXTREMIDADE', estado: 'CONTATO', distanciaEntreFaces: 0 });
    expect(fresta[0]).toMatchObject({ tipo: 'EXTREMIDADE', estado: 'FRESTA' });
    expect(fresta[0].distanciaEntreFaces).toBeCloseTo(.1);
    expect(distante).toEqual([]);
  });

  it('identifica paredes paralelas sobrepostas em planta como um candidato', () => {
    const juntas = detectarJuntasCandidatas([
      parede(3, 'Z', 0, 0, 4, 0), parede(8, 'Z', 1, .05, 3, .05),
    ]);

    expect(juntas).toMatchObject([{ identificador: 'junta-3-8', tipo: 'PARALELA', estado: 'SOBREPOSICAO' }]);
  });
});
