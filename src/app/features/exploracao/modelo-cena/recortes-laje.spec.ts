import { recortarPlantaLaje, secaoPilarNaPlanta } from './recortes-laje';

describe('recorte da laje no encontro com pilares', () => {
  it('retira apenas a seção do apoio e mantém a área restante da planta', () => {
    const partes = recortarPlantaLaje({ inicioX: 0, fimX: 8, inicioZ: -6, fimZ: 0 }, [
      { inicioX: 3.9, fimX: 4.1, inicioZ: -3.1, fimZ: -2.9 },
    ]);
    const area = partes.reduce(
      (soma, parte) => soma + (parte.fimX - parte.inicioX) * (parte.fimZ - parte.inicioZ),
      0,
    );
    expect(area).toBeCloseTo(47.96);
    expect(
      partes.some(
        (parte) => parte.inicioX < 4 && parte.fimX > 4 && parte.inicioZ < -3 && parte.fimZ > -3,
      ),
    ).toBe(false);
  });

  it('remove somente a sobreposição da laje com a seção de pilar no canto', () => {
    const secao = secaoPilarNaPlanta({ x: 8, z: -0.1, larguraX: 0.2, larguraZ: 0.2 });
    const partes = recortarPlantaLaje({ inicioX: 0, fimX: 8, inicioZ: -6, fimZ: 0 }, [secao]);
    const area = partes.reduce(
      (soma, parte) => soma + (parte.fimX - parte.inicioX) * (parte.fimZ - parte.inicioZ),
      0,
    );

    // Planta: 48 m². A seção de 0,2 × 0,2 m mais 2 mm de folga,
    // truncada nas duas bordas externas, remove 0,102 × 0,202 m.
    expect(area).toBeCloseTo(48 - 0.102 * 0.202, 10);
    expect(
      partes.every(
        (parte) =>
          parte.fimX <= secao.inicioX || parte.inicioZ >= secao.fimZ || parte.fimZ <= secao.inicioZ,
      ),
    ).toBe(true);
  });

  it('desconta a união de apoios sobrepostos sem contar duas vezes a área comum', () => {
    const partes = recortarPlantaLaje({ inicioX: 0, fimX: 4, inicioZ: -4, fimZ: 0 }, [
      { inicioX: 1, fimX: 2, inicioZ: -3, fimZ: -2 },
      { inicioX: 1.5, fimX: 2.5, inicioZ: -3, fimZ: -2 },
    ]);
    const area = partes.reduce(
      (soma, parte) => soma + (parte.fimX - parte.inicioX) * (parte.fimZ - parte.inicioZ),
      0,
    );

    // A união ocupa (2,5 − 1) × 1 = 1,5 m² dentro da planta de 16 m².
    expect(area).toBeCloseTo(16 - 1.5, 10);
  });

  it('preserva a planta quando o apoio está completamente fora dela', () => {
    const planta = { inicioX: 0, fimX: 4, inicioZ: -4, fimZ: 0 };
    const partes = recortarPlantaLaje(planta, [{ inicioX: 4, fimX: 4.2, inicioZ: -3, fimZ: -2 }]);

    expect(partes).toEqual([planta]);
  });
});
