import { recortarPlantaLaje, secaoPilarNaPlanta } from './recortes-laje';

describe('recorte da laje no encontro com pilares', () => {
  it('retira apenas a seção do apoio e mantém a área restante da planta', () => {
    const partes = recortarPlantaLaje({ inicioX: 0, fimX: 8, inicioZ: -6, fimZ: 0 }, [
      { inicioX: 3.9, fimX: 4.1, inicioZ: -3.1, fimZ: -2.9 },
    ]);
    const area = partes.reduce((soma, parte) => soma
      + (parte.fimX - parte.inicioX) * (parte.fimZ - parte.inicioZ), 0);
    expect(area).toBeCloseTo(47.96);
    expect(partes.some(parte => parte.inicioX < 4 && parte.fimX > 4
      && parte.inicioZ < -3 && parte.fimZ > -3)).toBe(false);
  });

  it('recorta uma quina sem reduzir o comprimento ou a altura do pilar', () => {
    const secao = secaoPilarNaPlanta({ x: 8, z: -0.1, larguraX: .2, larguraZ: .2 });
    const partes = recortarPlantaLaje({ inicioX: 0, fimX: 8, inicioZ: -6, fimZ: 0 }, [secao]);
    expect(partes.every(parte => parte.fimX <= secao.inicioX
      || parte.inicioZ >= secao.fimZ || parte.fimZ <= secao.inicioZ)).toBe(true);
  });
});
