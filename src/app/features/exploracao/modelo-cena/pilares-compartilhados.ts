import type { CenaAnalise, ElementoCena, GeometriaEspacialCena } from './modelo-cena';

export interface PilarNoPlano {
  x: number;
  z: number;
  larguraX: number;
  larguraZ: number;
  base: number;
  topo: number;
}

export function pilarNoPlano(
  geometria: GeometriaEspacialCena,
  transformacao = { x: 0, z: 0, rotacaoY: 0 },
): PilarNoPlano {
  const cosseno = Math.cos(transformacao.rotacaoY);
  const seno = Math.sin(transformacao.rotacaoY);
  const localX = geometria.x + geometria.comprimento / 2;
  const localZ = geometria.z + geometria.profundidade / 2;
  return { x: transformacao.x + cosseno * localX + seno * localZ,
    z: transformacao.z - seno * localX + cosseno * localZ,
    larguraX: Math.abs(cosseno) * geometria.comprimento + Math.abs(seno) * geometria.profundidade,
    larguraZ: Math.abs(seno) * geometria.comprimento + Math.abs(cosseno) * geometria.profundidade,
    base: geometria.y, topo: geometria.y + geometria.altura };
}

export function pilaresCoincidentes(a: PilarNoPlano, b: PilarNoPlano): boolean {
  const tolerancia = 0.015;
  return Math.abs(a.x - b.x) <= (a.larguraX + b.larguraX) / 2 + tolerancia
    && Math.abs(a.z - b.z) <= (a.larguraZ + b.larguraZ) / 2 + tolerancia
    && Math.min(a.topo, b.topo) > Math.max(a.base, b.base) + tolerancia;
}

export function deduplicarPilaresCena(
  elementos: ElementoCena[], vinculos: CenaAnalise['vinculos'],
  parcelasCarga: CenaAnalise['parcelasCarga'],
): void {
  const representantes: ElementoCena[] = [];
  const idsCompartilhados = new Map<string, string>();
  const volumes = (elemento: ElementoCena) => [
    ...(elemento.geometriaEspacial ? [{ geometria: elemento.geometriaEspacial,
      transformacao: elemento.transformacaoConjunto }] : []),
    ...(elemento.volumesCompartilhados ?? []),
  ];
  for (const elemento of elementos) {
    if (elemento.tipo !== 'PILAR' || !elemento.geometriaEspacial) continue;
    const planoNovo = pilarNoPlano(elemento.geometriaEspacial, elemento.transformacaoConjunto);
    const encontrado = representantes.find(outro => volumes(outro).some(volume => pilaresCoincidentes(
      pilarNoPlano(volume.geometria, volume.transformacao), planoNovo)));
    if (!encontrado) { representantes.push(elemento); continue; }
    idsCompartilhados.set(elemento.id, encontrado.id);
    const mesmaSecao = volumes(encontrado).some(volume => {
      const planoExistente = pilarNoPlano(volume.geometria, volume.transformacao);
      return Math.abs(planoExistente.x - planoNovo.x) < .002
        && Math.abs(planoExistente.z - planoNovo.z) < .002
        && Math.abs(planoExistente.larguraX - planoNovo.larguraX) < .002
        && Math.abs(planoExistente.larguraZ - planoNovo.larguraZ) < .002
        && Math.abs(planoExistente.base - planoNovo.base) < .002
        && Math.abs(planoExistente.topo - planoNovo.topo) < .002;
    });
    if (!mesmaSecao) (encontrado.volumesCompartilhados ??= []).push({
      geometria: elemento.geometriaEspacial,
      transformacao: elemento.transformacaoConjunto ?? { x: 0, z: 0, rotacaoY: 0 },
    });
    encontrado.rotulo += ` + ${elemento.rotulo}`;
    encontrado.resultados.push(...elemento.resultados.map(resultado => ({ ...resultado,
      rotulo: `${elemento.rotulo} · ${resultado.rotulo}` })));
  }
  for (const vinculo of vinculos) {
    vinculo.origemId = idsCompartilhados.get(vinculo.origemId) ?? vinculo.origemId;
    vinculo.destinoId = idsCompartilhados.get(vinculo.destinoId) ?? vinculo.destinoId;
  }
  for (const parcela of parcelasCarga) {
    parcela.origemId = idsCompartilhados.get(parcela.origemId) ?? parcela.origemId;
    parcela.destinoId = idsCompartilhados.get(parcela.destinoId) ?? parcela.destinoId;
  }
  for (const id of idsCompartilhados.keys()) {
    const indice = elementos.findIndex(elemento => elemento.id === id);
    if (indice >= 0) elementos.splice(indice, 1);
  }
}
