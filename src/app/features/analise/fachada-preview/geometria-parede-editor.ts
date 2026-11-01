import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { ModeloFachadaPreview } from './projetar-fachada';

type AberturaGeometrica = Pick<
  ModeloFachadaPreview['aberturas'][number],
  'centroHorizontal' | 'distanciaPiso' | 'largura' | 'altura'
>;

/** Cria a malha da parede em trechos, preservando furos nas aberturas e pilares. */
export function criarGeometriaParedeEditor(
  aberturas: AberturaGeometrica[],
  pilares: ModeloFachadaPreview['pilares'],
  dimensoes: Pick<ModeloFachadaPreview, 'comprimentoParede' | 'alturaParede' | 'espessuraMetros'>,
): THREE.BufferGeometry {
  const { comprimentoParede, alturaParede, espessuraMetros } = dimensoes;
  const faixasPilares = pilares
    .map((pilar) => {
      const inicio = (parseFloat(pilar.estilo['left']) / 100) * comprimentoParede;
      const largura = (parseFloat(pilar.estilo['width']) / 100) * comprimentoParede;
      return {
        // Sobrepõe o painel discretamente ao pilar para evitar frestas visuais
        // nas junções sem reduzir a dimensão da parede.
        inicio: Math.max(0, inicio + 0.01),
        fim: Math.min(comprimentoParede, inicio + largura - 0.01),
      };
    })
    .sort((a, b) => a.inicio - b.inicio);
  const trechosParede: { inicio: number; fim: number }[] = [];
  let cursor = 0;
  for (const faixa of faixasPilares) {
    if (faixa.inicio > cursor) trechosParede.push({ inicio: cursor, fim: faixa.inicio });
    cursor = Math.max(cursor, faixa.fim);
  }
  if (cursor < comprimentoParede) trechosParede.push({ inicio: cursor, fim: comprimentoParede });

  const geometrias = trechosParede.map(({ inicio, fim }) => {
    const forma = new THREE.Shape();
    const larguraTrecho = fim - inicio;
    forma.moveTo(0, 0);
    forma.lineTo(larguraTrecho, 0);
    forma.lineTo(larguraTrecho, alturaParede);
    forma.lineTo(0, alturaParede);
    forma.closePath();
    for (const abertura of aberturas) {
      const largura = Math.min(Math.max(0.015, abertura.largura), comprimentoParede);
      const altura = Math.min(Math.max(0.015, abertura.altura), alturaParede);
      const x = Math.min(
        Math.max(0, abertura.centroHorizontal - largura / 2),
        comprimentoParede - largura,
      );
      if (x < inicio || x + largura > fim) continue;
      const y = Math.min(Math.max(0, abertura.distanciaPiso), alturaParede - altura);
      const furo = new THREE.Path();
      furo.moveTo(x - inicio, y);
      furo.lineTo(x - inicio, y + altura);
      furo.lineTo(x - inicio + largura, y + altura);
      furo.lineTo(x - inicio + largura, y);
      furo.closePath();
      forma.holes.push(furo);
    }
    return new THREE.ExtrudeGeometry(forma, {
      depth: Math.max(0.08, espessuraMetros),
      bevelEnabled: false,
    }).translate(inicio, 0, 0);
  });
  if (geometrias.length === 0) return new THREE.BufferGeometry();
  if (geometrias.length === 1) return geometrias[0];
  const geometriaParede = mergeGeometries(geometrias);
  geometrias.forEach((geometria) => geometria.dispose());
  return geometriaParede ?? new THREE.BufferGeometry();
}
