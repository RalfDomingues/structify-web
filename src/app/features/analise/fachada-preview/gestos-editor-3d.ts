import { TipoAbertura } from '../../../core/api/analise-geometrica.models';
import type { ParedeAdicionalProjeto } from '../../../core/api/perfis-locais.service';
import { alinharAlturaParedePrincipal, alinharComprimentoParedePrincipal,
  encaixarAlturaParedeNaLaje, encaixarAlturaParedePrincipal, encaixarDimensoesParedeAdicional,
  encaixarComprimentoParedePrincipal } from './encaixe-paredes';
import { aberturasParedeAdicional, comprimentoParedeAdicional, posicaoValidaParedeAdicional,
  projetarParedePerpendicular } from '../casa/geometria-parede-adicional';

// Mantém os imports existentes enquanto as decisões de ponteiro vivem no módulo dedicado.
export {
  decidirAcaoPointerDown3d,
  decidirPointerDownAdicaoParede3d,
  decidirPointerMove3d,
  decidirPointerUp3d,
  permiteIniciarParede3d,
} from './decisoes-pointer-editor-3d';
export type {
  DecisaoAcaoPointerDown3d,
  DecisaoPointerMove3d,
  DecisaoPointerUp3d,
} from './decisoes-pointer-editor-3d';

export type AcaoEditor3d =
  | { tipo: 'PAREDE' }
  | { tipo: 'VIGA' }
  | { tipo: 'PILAR' }
  | { tipo: 'PAREDE_ADICIONAL'; id: number }
  | { tipo: 'ABERTURA_ADICIONAL'; id: number; indice: number }
  | { tipo: 'REDIMENSIONAR_ABERTURA_ADICIONAL'; id: number; indice: number }
  | { tipo: 'REDIMENSIONAR_PAREDE_ADICIONAL'; id: number }
  | { tipo: 'ABERTURA'; indice: number }
  | { tipo: 'REDIMENSIONAR_PAREDE' }
  | { tipo: 'REDIMENSIONAR_ABERTURA'; indice: number };

export interface PosicaoAbertura3d {
  indice: number;
  centro: number;
  base: number;
}

export interface Dimensoes3d {
  alvo: 'PAREDE' | 'ABERTURA';
  indice: number | null;
  largura: number;
  altura: number;
}

export type AlteracaoPendente3d =
  | { tipo: 'POSICAO'; indice: number; centro: number; base: number }
  | { tipo: 'DIMENSOES'; alvo: 'PAREDE' | 'ABERTURA'; indice: number | null;
      largura: number; altura: number };

export interface GestoPrincipal3d {
  acao: AcaoEditor3d;
  x: number;
  y: number;
  centro: number;
  base: number;
  largura: number;
  altura: number;
  alteracao: AlteracaoPendente3d | null;
}

export function iniciarGestoPrincipal3d(
  acao: AcaoEditor3d, ponto: { x: number; y: number },
  abertura: { centroHorizontal: number; distanciaPiso: number;
    largura: number; altura: number } | null | undefined,
  parede: { comprimento: number; altura: number },
): GestoPrincipal3d {
  return { acao, x: ponto.x, y: ponto.y,
    centro: abertura?.centroHorizontal ?? 0, base: abertura?.distanciaPiso ?? 0,
    largura: acao.tipo === 'REDIMENSIONAR_PAREDE'
      ? parede.comprimento : abertura?.largura ?? 0,
    altura: acao.tipo === 'REDIMENSIONAR_PAREDE'
      ? parede.altura : abertura?.altura ?? 0,
    alteracao: null };
}

interface GestoAberturaAdicionalPendente {
  indice: number;
  centro: number;
  base: number;
  largura: number;
  altura: number;
  alteracao: { centro: number; base: number } | null;
  dimensoes: { largura: number; altura: number } | null;
}

export interface GestoAberturaAdicionalEmMovimento extends GestoAberturaAdicionalPendente {
  dadosParede: ParedeAdicionalProjeto;
  inicioX: number;
  inicioY: number;
  comprimento: number;
  alturaParede: number;
  modo: 'MOVER' | 'REDIMENSIONAR';
}

export function iniciarGestoAberturaAdicional(
  dadosParede: ParedeAdicionalProjeto, indice: number, ponto: { x: number; y: number },
  modo: GestoAberturaAdicionalEmMovimento['modo'],
): GestoAberturaAdicionalEmMovimento | null {
  const abertura = aberturasParedeAdicional(dadosParede)
    .find(item => item.indiceControle === indice);
  if (!abertura) return null;
  const comprimento = comprimentoParedeAdicional(dadosParede);
  return { dadosParede, indice, inicioX: ponto.x, inicioY: ponto.y,
    centro: abertura.centroHorizontal, base: abertura.distanciaPiso,
    largura: abertura.largura, altura: abertura.altura,
    comprimento, alturaParede: dadosParede.altura, modo,
    alteracao: null, dimensoes: null };
}

export function criarParedeAdicionalDoGesto(
  gesto: { eixo: 'X' | 'Z'; inicio: { x: number; z: number }; comprimento: number;
    altura: number; espessura: number; sentido: -1 | 1;
    normal: { x: number; z: number } },
  id: number, lajeConfigurada: boolean, nivelInferiorLaje: number,
): { parede: ParedeAdicionalProjeto; alturaAlinhada: boolean } {
  const sentido = (gesto.sentido * (gesto.eixo === 'X'
    ? Math.sign(gesto.normal.x) || 1 : Math.sign(gesto.normal.z) || 1)) as -1 | 1;
  const projecao = projetarParedePerpendicular(gesto.eixo,
    gesto.inicio.x, gesto.inicio.z, sentido, gesto.comprimento);
  const alturaAlinhada = lajeConfigurada
    ? encaixarAlturaParedeNaLaje(gesto.altura, 0, nivelInferiorLaje) : null;
  return { parede: { id, eixo: projecao.eixo,
    inicioX: gesto.inicio.x, inicioZ: gesto.inicio.z,
    fimX: projecao.fimX, fimZ: projecao.fimZ, baseY: 0,
    altura: alturaAlinhada ?? gesto.altura, espessura: gesto.espessura, sentido },
    alturaAlinhada: alturaAlinhada !== null };
}

export type MovimentoAberturaAdicional3d =
  | { modo: 'MOVER'; centro: number; base: number; largura: number; altura: number }
  | { modo: 'REDIMENSIONAR'; centro: number; base: number; largura: number; altura: number };

export function resolverMovimentoAberturaAdicional(
  gesto: GestoAberturaAdicionalEmMovimento, ponto: { x: number; y: number },
): MovimentoAberturaAdicional3d | null {
  if (gesto.modo === 'REDIMENSIONAR') {
    const largura = Math.max(0.15, Math.min(gesto.comprimento - gesto.centro + gesto.largura / 2,
      gesto.largura + ponto.x - gesto.inicioX));
    const altura = Math.max(0.15, Math.min(gesto.alturaParede - gesto.base,
      gesto.altura + ponto.y - gesto.inicioY));
    const posicao = posicaoValidaParedeAdicional(gesto.dadosParede, gesto.indice,
      gesto.centro + (largura - gesto.largura) / 2, gesto.base, { largura, altura });
    return posicao ? { modo: 'REDIMENSIONAR', ...posicao, largura, altura } : null;
  }
  const posicao = posicaoValidaParedeAdicional(gesto.dadosParede, gesto.indice,
    gesto.centro + ponto.x - gesto.inicioX, gesto.base + ponto.y - gesto.inicioY);
  return posicao ? { modo: 'MOVER', ...posicao,
    largura: gesto.largura, altura: gesto.altura } : null;
}

export function resolverSolturaAberturaAdicional(gesto: GestoAberturaAdicionalPendente): {
  posicao: PosicaoAbertura3d | null;
  dimensoes: Dimensoes3d | null;
  reconstruirCena: boolean;
} {
  const posicao = gesto.alteracao && (Math.abs(gesto.alteracao.centro - gesto.centro) > 0.001
    || Math.abs(gesto.alteracao.base - gesto.base) > 0.001)
    ? { indice: gesto.indice, centro: gesto.alteracao.centro, base: gesto.alteracao.base } : null;
  const dimensoes = gesto.dimensoes && (Math.abs(gesto.dimensoes.largura - gesto.largura) > 0.001
    || Math.abs(gesto.dimensoes.altura - gesto.altura) > 0.001)
    ? { alvo: 'ABERTURA' as const, indice: gesto.indice,
        largura: gesto.dimensoes.largura, altura: gesto.dimensoes.altura } : null;
  return { posicao, dimensoes, reconstruirCena: !!(gesto.alteracao || gesto.dimensoes) };
}

export function resolverSolturaPrincipal(
  alteracao: AlteracaoPendente3d | null, paredes: ParedeAdicionalProjeto[],
): AlteracaoPendente3d | null {
  if (alteracao?.tipo !== 'DIMENSOES' || alteracao.alvo !== 'PAREDE') return alteracao;
  const comprimento = encaixarComprimentoParedePrincipal(alteracao.largura, paredes);
  const altura = encaixarAlturaParedePrincipal(alteracao.altura, paredes);
  return { ...alteracao, largura: comprimento?.comprimento ?? alteracao.largura,
    altura: altura?.altura ?? alteracao.altura };
}

export function resolverPreviaDimensoesParedePrincipal(
  larguraInicial: number, alturaInicial: number, deltaX: number, deltaY: number,
  paredes: ParedeAdicionalProjeto[],
): { dimensoes: Dimensoes3d; guiaComprimento: string; guiaAltura: string } {
  const dimensoes = redimensionarElemento3d('PAREDE', null,
    larguraInicial, alturaInicial, deltaX, deltaY);
  const paredeAlinhada = alinharComprimentoParedePrincipal(dimensoes.largura, paredes);
  const alturaAlinhada = alinharAlturaParedePrincipal(dimensoes.altura, paredes);
  return { dimensoes,
    guiaComprimento: paredeAlinhada !== null
      ? `Ponta alinhada à parede ${paredeAlinhada}.` : '',
    guiaAltura: alturaAlinhada !== null
      ? `Topo alinhado à parede ${alturaAlinhada}.` : '' };
}

export function resolverPreviaDimensoesParedeAdicional(
  gesto: { dados: ParedeAdicionalProjeto; comprimento: number; altura: number;
    inicioX: number; inicioY: number },
  ponto: { x: number; y: number },
  principal: { comprimento: number; espessura: number },
  paredes: ParedeAdicionalProjeto[],
  laje: Parameters<typeof encaixarDimensoesParedeAdicional>[5],
): { largura: number; altura: number; guiaComprimento: string;
  bordaLajeAtiva: boolean; nivelLajeAtivo: boolean } {
  const largura = Math.max(.5, gesto.comprimento + ponto.x - gesto.inicioX);
  const altura = Math.max(.5, gesto.altura + ponto.y - gesto.inicioY);
  const encaixe = encaixarDimensoesParedeAdicional(gesto.dados, largura, altura,
    principal, paredes, laje);
  return { largura, altura, guiaComprimento: encaixe.guiaComprimento,
    bordaLajeAtiva: encaixe.bordaLajeAtiva, nivelLajeAtivo: encaixe.nivelLajeAtivo };
}

export function arrastouComBotaoDireito(
  inicio: { x: number; y: number } | null,
  atual: { x: number; y: number },
): boolean {
  return inicio !== null && Math.hypot(atual.x - inicio.x, atual.y - inicio.y) > 6;
}

/** Converte o deslocamento no plano XY do editor nos mesmos metros usados pelo editor 2D. */
export function moverAbertura3d(
  indice: number,
  tipo: TipoAbertura,
  centroInicial: number,
  baseInicial: number,
  deltaX: number,
  deltaY: number,
): PosicaoAbertura3d {
  return {
    indice,
    centro: centroInicial + deltaX,
    base: tipo === 'PORTA' ? 0 : baseInicial + deltaY,
  };
}

export function redimensionarElemento3d(
  alvo: 'PAREDE' | 'ABERTURA',
  indice: number | null,
  larguraInicial: number,
  alturaInicial: number,
  deltaX: number,
  deltaY: number,
): Dimensoes3d {
  return { alvo, indice, largura: larguraInicial + deltaX, altura: alturaInicial + deltaY };
}
