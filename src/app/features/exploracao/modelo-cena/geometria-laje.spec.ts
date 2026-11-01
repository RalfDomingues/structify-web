import { criarGeometriaLajeRecortada } from './geometria-laje';

describe('geometria contínua da laje', () => {
  it('mantém somente a superfície externa e conserva as seis faces sem recortes', () => {
    const geometria = criarGeometriaLajeRecortada(
      { inicioX: 0, fimX: 8, inicioZ: 0, fimZ: 6 },
      2.7,
      0.1,
      [],
    );
    const posicoes = geometria.getAttribute('position');
    let areaTriangulada = 0;
    for (let i = 0; i < posicoes.count; i += 3) {
      const a = [posicoes.getX(i), posicoes.getY(i), posicoes.getZ(i)];
      const b = [posicoes.getX(i + 1), posicoes.getY(i + 1), posicoes.getZ(i + 1)];
      const c = [posicoes.getX(i + 2), posicoes.getY(i + 2), posicoes.getZ(i + 2)];
      const ab = b.map((valor, eixo) => valor - a[eixo]);
      const ac = c.map((valor, eixo) => valor - a[eixo]);
      const produtoVetorial = [
        ab[1] * ac[2] - ab[2] * ac[1],
        ab[2] * ac[0] - ab[0] * ac[2],
        ab[0] * ac[1] - ab[1] * ac[0],
      ];
      areaTriangulada += Math.hypot(...produtoVetorial) / 2;
    }

    // 2 × (8×6 + 8×0,1 + 6×0,1) = 98,8 m² de superfície externa.
    expect(areaTriangulada).toBeCloseTo(98.8, 5);
    geometria.dispose();
  });

  it('não deixa faces internas aparentes entre as partes recortadas', () => {
    const geometria = criarGeometriaLajeRecortada(
      { inicioX: 0, fimX: 8, inicioZ: 0, fimZ: 6 },
      2.7,
      0.1,
      [{ inicioX: 3.9, fimX: 4.1, inicioZ: 2.9, fimZ: 3.1 }],
    );
    const posicoes = geometria.getAttribute('position');
    const facesNaLinha = (z: number) => {
      for (let i = 0; i < posicoes.count; i += 3) {
        const xs = [0, 1, 2].map((j) => posicoes.getX(i + j));
        const ys = [0, 1, 2].map((j) => posicoes.getY(i + j));
        const zs = [0, 1, 2].map((j) => posicoes.getZ(i + j));
        if (
          xs.every((x) => Math.abs(x - 3.9) < 0.0001) &&
          Math.max(...ys) - Math.min(...ys) > 0.05 &&
          zs.some((valor) => Math.abs(valor - z) < 0.01)
        )
          return true;
      }
      return false;
    };
    expect(facesNaLinha(0)).toBe(false);
    expect(facesNaLinha(2.9)).toBe(true);
    geometria.dispose();
  });
});
