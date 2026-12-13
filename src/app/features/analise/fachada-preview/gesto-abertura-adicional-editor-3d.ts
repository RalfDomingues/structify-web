import * as THREE from 'three';
import type { ParedeAdicionalProjeto } from '../../../core/api/perfis-locais.service';
import { aberturasParedeAdicional } from '../casa/geometria-parede-adicional';
import { criarGeometriaParedeEditor } from './geometria-parede-editor';
import {
  iniciarGestoAberturaAdicional,
  resolverMovimentoAberturaAdicional,
  type GestoAberturaAdicionalEmMovimento,
  type MovimentoAberturaAdicional3d,
} from './gestos-editor-3d';

export interface GestoAberturaAdicionalEditor3d extends GestoAberturaAdicionalEmMovimento {
  parede: THREE.Mesh;
  grupo: THREE.Group;
}

export function iniciarGestoAberturaAdicionalEditor3d(
  dadosParede: ParedeAdicionalProjeto,
  indice: number,
  ponto: { x: number; y: number },
  modo: GestoAberturaAdicionalEmMovimento['modo'],
  parede: THREE.Mesh,
  grupo: THREE.Group,
): GestoAberturaAdicionalEditor3d | null {
  const gesto = iniciarGestoAberturaAdicional(dadosParede, indice, ponto, modo);
  return gesto ? { ...gesto, parede, grupo } : null;
}

export function aplicarMovimentoAberturaAdicionalEditor3d(
  gesto: GestoAberturaAdicionalEditor3d,
  ponto: { x: number; y: number },
  faixasPilaresCompartilhados: Array<{ inicio: number; fim: number }> = [],
): MovimentoAberturaAdicional3d | null {
  const movimento = resolverMovimentoAberturaAdicional(gesto, ponto, faixasPilaresCompartilhados);
  if (!movimento) return null;
  if (movimento.modo === 'REDIMENSIONAR') {
    gesto.grupo.scale.set(movimento.largura / gesto.largura, movimento.altura / gesto.altura, 1);
    gesto.grupo.position.x = movimento.centro - movimento.largura / 2;
    gesto.grupo.position.y = movimento.base;
    gesto.dimensoes = { largura: movimento.largura, altura: movimento.altura };
  } else {
    gesto.grupo.position.set(
      movimento.centro - gesto.largura / 2,
      movimento.base,
      gesto.grupo.position.z,
    );
    gesto.alteracao = { centro: movimento.centro, base: movimento.base };
  }
  atualizarMalhaParedeAdicionalComAberturaEditor3d(gesto, movimento);
  return movimento;
}

export function cancelarGestoAberturaAdicionalEditor3d(
  gesto: GestoAberturaAdicionalEditor3d,
): void {
  gesto.grupo.position.set(gesto.centro - gesto.largura / 2, gesto.base, gesto.grupo.position.z);
  gesto.grupo.scale.set(1, 1, 1);
  atualizarMalhaParedeAdicionalComAberturaEditor3d(gesto, {
    centro: gesto.centro,
    base: gesto.base,
    largura: gesto.largura,
    altura: gesto.altura,
  });
}

function atualizarMalhaParedeAdicionalComAberturaEditor3d(
  gesto: GestoAberturaAdicionalEditor3d,
  alvo: { centro: number; base: number; largura: number; altura: number },
): void {
  const aberturas = aberturasParedeAdicional(gesto.dadosParede).map((abertura) =>
    abertura.indiceControle === gesto.indice
      ? {
          ...abertura,
          centroHorizontal: alvo.centro,
          distanciaPiso: alvo.base,
          largura: alvo.largura,
          altura: alvo.altura,
        }
      : abertura,
  );
  const pilares = gesto.parede.userData['pilaresVisuais'] as Array<{
    indice: number;
    estilo: Record<string, string>;
  }>;
  const anterior = gesto.parede.geometry;
  gesto.parede.geometry = criarGeometriaParedeEditor(aberturas, pilares, {
    comprimentoParede: gesto.comprimento,
    alturaParede: gesto.alturaParede,
    espessuraMetros: gesto.dadosParede.espessura,
  }).translate(0, 0, -gesto.dadosParede.espessura / 2);
  anterior.dispose();
}
