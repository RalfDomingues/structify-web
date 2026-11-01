import * as THREE from 'three';
import type { ModeloFachadaPreview } from './projetar-fachada';
import type { AlteracaoPendente3d } from './gestos-editor-3d';
import { criarGeometriaParedeEditor } from './geometria-parede-editor';

/** Atualiza a malha durante o gesto e libera a geometria substituída. */
export function atualizarGeometriaTemporariaEditor(
  parede: THREE.Mesh,
  modelo: ModeloFachadaPreview,
  alteracao: AlteracaoPendente3d,
): boolean {
  if (alteracao.tipo === 'DIMENSOES' && alteracao.alvo === 'PAREDE') return false;
  const aberturas = modelo.aberturas.map((abertura) => {
    if (abertura.indiceControle !== alteracao.indice) return abertura;
    if (alteracao.tipo === 'POSICAO')
      return { ...abertura, centroHorizontal: alteracao.centro, distanciaPiso: alteracao.base };
    return { ...abertura, largura: alteracao.largura, altura: alteracao.altura };
  });
  const anterior = parede.geometry;
  parede.geometry = criarGeometriaParedeEditor(aberturas, modelo.pilares, modelo);
  anterior.dispose();
  return true;
}
