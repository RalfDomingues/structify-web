import { criarGeometriaLajeRecortada } from './geometria-laje';

describe('geometria contínua da laje', () => {
  it('não deixa faces internas aparentes entre as partes recortadas', () => {
    const geometria = criarGeometriaLajeRecortada(
      { inicioX: 0, fimX: 8, inicioZ: 0, fimZ: 6 }, 2.7, .1,
      [{ inicioX: 3.9, fimX: 4.1, inicioZ: 2.9, fimZ: 3.1 }],
    );
    const posicoes = geometria.getAttribute('position');
    const facesNaLinha = (z: number) => {
      for (let i = 0; i < posicoes.count; i += 3) {
        const xs = [0, 1, 2].map(j => posicoes.getX(i + j));
        const ys = [0, 1, 2].map(j => posicoes.getY(i + j));
        const zs = [0, 1, 2].map(j => posicoes.getZ(i + j));
        if (xs.every(x => Math.abs(x - 3.9) < .0001)
          && Math.max(...ys) - Math.min(...ys) > .05
          && zs.some(valor => Math.abs(valor - z) < .01)) return true;
      }
      return false;
    };
    expect(facesNaLinha(0)).toBe(false);
    expect(facesNaLinha(2.9)).toBe(true);
    geometria.dispose();
  });
});
