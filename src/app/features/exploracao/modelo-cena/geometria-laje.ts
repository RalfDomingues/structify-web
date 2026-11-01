import * as THREE from 'three';
import { recortarPlantaLaje, type RetanguloPlanta } from './recortes-laje';

/** Mantém só faces externas: faces internas de caixas semitransparentes
 * apareciam como riscos entre pilares na laje. */
export function criarGeometriaLajeRecortada(
  planta: RetanguloPlanta,
  baseY: number,
  espessura: number,
  apoios: RetanguloPlanta[],
): THREE.BufferGeometry {
  const partes = recortarPlantaLaje(planta, apoios);
  const vertices: number[] = [];
  const triangulo = (a: number[], b: number[], c: number[]) => vertices.push(...a, ...b, ...c);
  const quadra = (a: number[], b: number[], c: number[], d: number[]) => {
    triangulo(a, b, c);
    triangulo(a, c, d);
  };
  const intervalosExpostos = (inicio: number, fim: number, cobertos: Array<[number, number]>) => {
    let intervalos: Array<[number, number]> = [[inicio, fim]];
    for (const [cobertoInicio, cobertoFim] of cobertos) {
      intervalos = intervalos.flatMap(([a, b]) => {
        if (cobertoFim <= a || cobertoInicio >= b) return [[a, b]];
        const restantes: Array<[number, number]> = [];
        if (cobertoInicio > a) restantes.push([a, cobertoInicio]);
        if (cobertoFim < b) restantes.push([cobertoFim, b]);
        return restantes;
      });
    }
    return intervalos.filter(([a, b]) => b - a > 0.000001);
  };
  const encosta = (a: number, b: number) => Math.abs(a - b) < 0.000001;
  for (const parte of partes) {
    const { inicioX: x0, fimX: x1, inicioZ: z0, fimZ: z1 } = parte;
    const y0 = baseY;
    const y1 = baseY + espessura;
    quadra([x0, y1, z0], [x0, y1, z1], [x1, y1, z1], [x1, y1, z0]);
    quadra([x1, y0, z0], [x1, y0, z1], [x0, y0, z1], [x0, y0, z0]);
    for (const [x, outros] of [
      [x0, partes.filter((item) => item !== parte && encosta(item.fimX, x0))],
      [x1, partes.filter((item) => item !== parte && encosta(item.inicioX, x1))],
    ] as const) {
      const cobertos = outros.map((item) => [item.inicioZ, item.fimZ] as [number, number]);
      for (const [a, b] of intervalosExpostos(z0, z1, cobertos)) {
        if (encosta(x, x0)) quadra([x, y0, b], [x, y1, b], [x, y1, a], [x, y0, a]);
        else quadra([x, y0, a], [x, y1, a], [x, y1, b], [x, y0, b]);
      }
    }
    for (const [z, outros] of [
      [z0, partes.filter((item) => item !== parte && encosta(item.fimZ, z0))],
      [z1, partes.filter((item) => item !== parte && encosta(item.inicioZ, z1))],
    ] as const) {
      const cobertos = outros.map((item) => [item.inicioX, item.fimX] as [number, number]);
      for (const [a, b] of intervalosExpostos(x0, x1, cobertos)) {
        if (encosta(z, z1)) quadra([b, y0, z], [b, y1, z], [a, y1, z], [a, y0, z]);
        else quadra([a, y0, z], [a, y1, z], [b, y1, z], [b, y0, z]);
      }
    }
  }
  const geometria = new THREE.BufferGeometry();
  geometria.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  geometria.computeVertexNormals();
  return geometria;
}
