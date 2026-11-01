export interface RetanguloPlanta {
  inicioX: number;
  fimX: number;
  inicioZ: number;
  fimZ: number;
}

export function recortarPlantaLaje(
  planta: RetanguloPlanta,
  apoios: RetanguloPlanta[],
): RetanguloPlanta[] {
  let partes = [planta];
  for (const apoio of apoios) {
    partes = partes.flatMap((parte) => {
      const inicioX = Math.max(parte.inicioX, apoio.inicioX);
      const fimX = Math.min(parte.fimX, apoio.fimX);
      const inicioZ = Math.max(parte.inicioZ, apoio.inicioZ);
      const fimZ = Math.min(parte.fimZ, apoio.fimZ);
      if (inicioX >= fimX || inicioZ >= fimZ) return [parte];
      return [
        { ...parte, fimX: inicioX },
        { ...parte, inicioX: fimX },
        { inicioX, fimX, inicioZ: parte.inicioZ, fimZ: inicioZ },
        { inicioX, fimX, inicioZ: fimZ, fimZ: parte.fimZ },
      ].filter(
        (retangulo) =>
          retangulo.fimX - retangulo.inicioX > 0.0001 &&
          retangulo.fimZ - retangulo.inicioZ > 0.0001,
      );
    });
  }
  return partes;
}

export function secaoPilarNaPlanta(
  pilar: {
    x: number;
    z: number;
    larguraX: number;
    larguraZ: number;
  },
  folga = 0.002,
): RetanguloPlanta {
  return {
    inicioX: pilar.x - pilar.larguraX / 2 - folga,
    fimX: pilar.x + pilar.larguraX / 2 + folga,
    inicioZ: pilar.z - pilar.larguraZ / 2 - folga,
    fimZ: pilar.z + pilar.larguraZ / 2 + folga,
  };
}
