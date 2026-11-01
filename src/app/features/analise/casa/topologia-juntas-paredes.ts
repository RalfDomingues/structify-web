import type { ParedeAdicionalProjeto } from '../../../core/api/perfis-locais.service';

export type TipoJuntaCandidata = 'T' | 'CRUZAMENTO' | 'EXTREMIDADE' | 'PARALELA';
export type EstadoJuntaGeometrica = 'CONTATO' | 'FRESTA' | 'SOBREPOSICAO';
const toleranciaNumerica = 1e-9;

export interface JuntaCandidata {
  identificador: string;
  paredeA: number;
  paredeB: number;
  tipo: TipoJuntaCandidata;
  estado: EstadoJuntaGeometrica;
  distanciaEntreFaces: number;
  ponto: { x: number; z: number };
}

type Retangulo = { minX: number; maxX: number; minZ: number; maxZ: number };
const limitesParede = (parede: ParedeAdicionalProjeto): Retangulo =>
  parede.eixo === 'X'
    ? {
        minX: parede.inicioX - parede.espessura / 2,
        maxX: parede.inicioX + parede.espessura / 2,
        minZ: Math.min(parede.inicioZ, parede.fimZ),
        maxZ: Math.max(parede.inicioZ, parede.fimZ),
      }
    : {
        minX: Math.min(parede.inicioX, parede.fimX),
        maxX: Math.max(parede.inicioX, parede.fimX),
        minZ: parede.inicioZ - parede.espessura / 2,
        maxZ: parede.inicioZ + parede.espessura / 2,
      };

function distancia(a: Retangulo, b: Retangulo): number {
  return Math.hypot(
    Math.max(0, a.minX - b.maxX, b.minX - a.maxX),
    Math.max(0, a.minZ - b.maxZ, b.minZ - a.maxZ),
  );
}

function pontoEncontro(a: Retangulo, b: Retangulo): { x: number; z: number } {
  const xA = Math.max(a.minX, Math.min((b.minX + b.maxX) / 2, a.maxX));
  const xB = Math.max(b.minX, Math.min(xA, b.maxX));
  const zA = Math.max(a.minZ, Math.min((b.minZ + b.maxZ) / 2, a.maxZ));
  const zB = Math.max(b.minZ, Math.min(zA, b.maxZ));
  return { x: (xA + xB) / 2, z: (zA + zB) / 2 };
}

function intervaloSobreposto(
  a1: number,
  a2: number,
  b1: number,
  b2: number,
  tolerancia: number,
): number {
  return (
    Math.min(Math.max(a1, a2), Math.max(b1, b2)) -
    Math.max(Math.min(a1, a2), Math.min(b1, b2)) +
    tolerancia
  );
}

function classificar(
  a: ParedeAdicionalProjeto,
  b: ParedeAdicionalProjeto,
  tolerancia: number,
): TipoJuntaCandidata {
  if (a.eixo === b.eixo) return 'PARALELA';
  const horizontal = a.eixo === 'Z' ? a : b;
  const vertical = a.eixo === 'X' ? a : b;
  const dentroX =
    vertical.inicioX >= Math.min(horizontal.inicioX, horizontal.fimX) - 1e-6 &&
    vertical.inicioX <= Math.max(horizontal.inicioX, horizontal.fimX) + 1e-6;
  const dentroZ =
    horizontal.inicioZ >= Math.min(vertical.inicioZ, vertical.fimZ) - 1e-6 &&
    horizontal.inicioZ <= Math.max(vertical.inicioZ, vertical.fimZ) + 1e-6;
  if (!dentroX || !dentroZ) return 'EXTREMIDADE';
  const xInterior =
    vertical.inicioX > Math.min(horizontal.inicioX, horizontal.fimX) + tolerancia &&
    vertical.inicioX < Math.max(horizontal.inicioX, horizontal.fimX) - tolerancia;
  const zInterior =
    horizontal.inicioZ > Math.min(vertical.inicioZ, vertical.fimZ) + tolerancia &&
    horizontal.inicioZ < Math.max(vertical.inicioZ, vertical.fimZ) - tolerancia;
  return xInterior && zInterior ? 'CRUZAMENTO' : 'T';
}

/** Detecta pares próximos como candidatos geométricos; não declara ligação nem caminho de carga. */
export function detectarJuntasCandidatas(
  paredes: ParedeAdicionalProjeto[],
  tolerancia = 0.2,
): JuntaCandidata[] {
  const juntas: JuntaCandidata[] = [];
  for (let i = 0; i < paredes.length; i++)
    for (let j = i + 1; j < paredes.length; j++) {
      const a = paredes[i];
      const b = paredes[j];
      const retanguloA = limitesParede(a);
      const retanguloB = limitesParede(b);
      const distanciaFaces = distancia(retanguloA, retanguloB);
      if (distanciaFaces - tolerancia > toleranciaNumerica) continue;
      const sobreposicaoX = intervaloSobreposto(
        retanguloA.minX,
        retanguloA.maxX,
        retanguloB.minX,
        retanguloB.maxX,
        0,
      );
      const sobreposicaoZ = intervaloSobreposto(
        retanguloA.minZ,
        retanguloA.maxZ,
        retanguloB.minZ,
        retanguloB.maxZ,
        0,
      );
      const idA = a.id < 0 ? 'principal' : String(a.id);
      const idB = b.id < 0 ? 'principal' : String(b.id);
      juntas.push({
        identificador: `junta-${[idA, idB].sort((x, y) => x.localeCompare(y, 'pt-BR', { numeric: true })).join('-')}`,
        paredeA: a.id,
        paredeB: b.id,
        tipo: classificar(a, b, tolerancia),
        estado:
          sobreposicaoX > 1e-6 && sobreposicaoZ > 1e-6
            ? 'SOBREPOSICAO'
            : distanciaFaces > 1e-6
              ? 'FRESTA'
              : 'CONTATO',
        distanciaEntreFaces: distanciaFaces,
        ponto: pontoEncontro(retanguloA, retanguloB),
      });
    }
  return juntas;
}
