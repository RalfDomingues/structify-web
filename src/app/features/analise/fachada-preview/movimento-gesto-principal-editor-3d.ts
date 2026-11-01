import * as THREE from 'three';
import type { ParedeAdicionalProjeto } from '../../../core/api/perfis-locais.service';
import type { ModeloFachadaPreview } from './projetar-fachada';
import {
  moverAbertura3d,
  redimensionarElemento3d,
  resolverPreviaDimensoesParedePrincipal,
  type GestoPrincipal3d,
} from './gestos-editor-3d';

export interface ResultadoMovimentoGestoPrincipal3d {
  guiaComprimento: string;
  guiaAltura: string;
  geometriaPendente: boolean;
}

/** Aplica apenas a prévia geométrica do gesto principal; emissão/persistência fica no componente. */
export function aplicarMovimentoGestoPrincipalEditor3d(
  gesto: GestoPrincipal3d & { grupo: THREE.Group },
  ponto: { x: number; y: number },
  modelo: ModeloFachadaPreview,
  paredesAdicionais: ParedeAdicionalProjeto[],
  preverPosicaoAbertura: (
    indice: number,
    centro: number,
    base: number,
  ) => { centro: number; base: number } | null,
): ResultadoMovimentoGestoPrincipal3d {
  const dx = ponto.x - gesto.x;
  const dy = ponto.y - gesto.y;
  const acao = gesto.acao;
  let guiaComprimento = '';
  let guiaAltura = '';

  if (acao.tipo === 'ABERTURA') {
    const abertura = modelo.aberturas.find((item) => item.indiceControle === acao.indice);
    if (!abertura) return { guiaComprimento, guiaAltura, geometriaPendente: false };
    const nova = moverAbertura3d(
      abertura.indiceControle,
      abertura.tipo,
      gesto.centro,
      gesto.base,
      dx,
      dy,
    );
    const posicao = preverPosicaoAbertura(abertura.indiceControle, nova.centro, nova.base);
    if (!posicao) return { guiaComprimento, guiaAltura, geometriaPendente: false };
    gesto.grupo.position.x = posicao.centro - abertura.largura / 2;
    gesto.grupo.position.y = posicao.base;
    gesto.alteracao = { tipo: 'POSICAO', indice: abertura.indiceControle, ...posicao };
  } else if (acao.tipo === 'REDIMENSIONAR_PAREDE') {
    const previa = resolverPreviaDimensoesParedePrincipal(
      gesto.largura,
      gesto.altura,
      dx,
      dy,
      paredesAdicionais,
    );
    guiaComprimento = previa.guiaComprimento;
    guiaAltura = previa.guiaAltura;
    gesto.grupo.scale.set(
      Math.max(0.015, previa.dimensoes.largura) / gesto.largura,
      Math.max(0.015, previa.dimensoes.altura) / gesto.altura,
      1,
    );
    gesto.alteracao = { tipo: 'DIMENSOES', ...previa.dimensoes };
  } else if (acao.tipo === 'REDIMENSIONAR_ABERTURA') {
    const nova = redimensionarElemento3d(
      'ABERTURA',
      acao.indice,
      gesto.largura,
      gesto.altura,
      dx,
      dy,
    );
    gesto.grupo.scale.set(
      Math.max(0.015, nova.largura) / gesto.largura,
      Math.max(0.015, nova.altura) / gesto.altura,
      1,
    );
    gesto.alteracao = { tipo: 'DIMENSOES', ...nova };
  }

  return { guiaComprimento, guiaAltura, geometriaPendente: true };
}
