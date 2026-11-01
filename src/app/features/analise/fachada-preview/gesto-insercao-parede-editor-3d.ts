import * as THREE from 'three';
import type { ModeloFachadaPreview } from './projetar-fachada';
import type { AcaoEditor3d } from './acoes-editor-fachada-3d';
import { permiteIniciarParede3d } from './decisoes-pointer-editor-3d';
import type { ParedeAdicionalProjeto } from '../../../core/api/perfis-locais.service';
import { AFASTAMENTO_OPERACIONAL_ABERTURAS } from '../geometria-aberturas/geometria-aberturas';
import {
  aberturasParedeAdicional,
  contextoAberturasParedeAdicional,
  coordenadaFaceParede,
  reservaAberturaParedeAdicional,
  posicionarRetanguloForaDasReservas,
  projetarParedePerpendicular,
} from '../casa/geometria-parede-adicional';
import { centralizarNoPilarEstreito } from './encaixe-paredes';

export interface GestoParedeEditor3d {
  eixo: 'X' | 'Z';
  inicio: THREE.Vector3;
  fim: THREE.Vector3;
  comprimento: number;
  altura: number;
  espessura: number;
  normal: THREE.Vector3;
  sentido: -1 | 1;
  limiteMin: number;
  limiteMax: number;
  reservas: { inicio: number; fim: number }[];
  pilares: { inicio: number; fim: number }[];
  profundidadeFace: number;
  sobreParedeOriginal: boolean;
}

export type ResultadoPreparacaoGestoParede3d =
  { tipo: 'PRONTO'; gesto: GestoParedeEditor3d } | { tipo: 'SEM_ESPACO' };

export function faixasPilaresEditorFachada(
  modelo: ModeloFachadaPreview,
): { inicio: number; fim: number }[] {
  return modelo.pilares.map((pilar) => {
    const inicio = (parseFloat(pilar.estilo['left']) / 100) * modelo.comprimentoParede;
    const largura = (parseFloat(pilar.estilo['width']) / 100) * modelo.comprimentoParede;
    return { inicio, fim: inicio + largura };
  });
}

export function faixasReservadasAberturasEditorFachada(
  modelo: ModeloFachadaPreview,
): { inicio: number; fim: number }[] {
  return modelo.aberturas.map((abertura) => {
    const reserva = abertura.reservaElementosLocais;
    const margem = reserva ? 0 : AFASTAMENTO_OPERACIONAL_ABERTURAS;
    const inicio = reserva?.esquerda ?? abertura.centroHorizontal - abertura.largura / 2;
    const fim = reserva
      ? reserva.esquerda + reserva.largura
      : abertura.centroHorizontal + abertura.largura / 2;
    return { inicio: inicio - margem, fim: fim + margem };
  });
}

function reservasDaParedeHospedeira(
  eixoFace: 'X' | 'Z',
  acao: AcaoEditor3d | undefined,
  modelo: ModeloFachadaPreview,
  paredes: ParedeAdicionalProjeto[],
): { inicio: number; fim: number }[] {
  if (acao?.tipo !== 'PAREDE_ADICIONAL') {
    return eixoFace === 'Z' ? faixasReservadasAberturasEditorFachada(modelo) : [];
  }
  const parede = paredes.find((item) => item.id === acao.id);
  if (!parede || parede.eixo !== eixoFace) return [];
  const aberturas = aberturasParedeAdicional(parede);
  const contexto = contextoAberturasParedeAdicional(parede);
  const inicio = parede.eixo === 'X' ? parede.inicioZ : parede.inicioX;
  const fim = parede.eixo === 'X' ? parede.fimZ : parede.fimX;
  const sentido = Math.sign(fim - inicio) || 1;
  return aberturas
    .map((abertura) => reservaAberturaParedeAdicional(abertura, contexto))
    .map((reserva) => {
      const a = inicio + sentido * reserva.esquerda;
      const b = inicio + sentido * (reserva.esquerda + reserva.largura);
      return { inicio: Math.min(a, b), fim: Math.max(a, b) };
    });
}

export function prepararGestoInsercaoParedeEditor3d(
  hit: THREE.Intersection,
  acao: AcaoEditor3d | undefined,
  cameraZ: number,
  modelo: ModeloFachadaPreview,
  paredesAdicionais: ParedeAdicionalProjeto[] = [],
): ResultadoPreparacaoGestoParede3d | null {
  if (!hit.face || !permiteIniciarParede3d(acao)) return null;
  hit.object.updateWorldMatrix(true, false);
  const normal = hit.face.normal
    .clone()
    .applyMatrix3(new THREE.Matrix3().getNormalMatrix(hit.object.matrixWorld))
    .normalize();
  const inicio = hit.point.clone();
  if (Math.abs(normal.y) > 0.7) normal.set(0, 0, Math.sign(cameraZ - inicio.z) || 1);
  const eixo: 'X' | 'Z' = Math.abs(normal.x) > Math.abs(normal.z) ? 'X' : 'Z';
  const limites = new THREE.Box3().setFromObject(hit.object);
  const espessura = Math.max(0.05, modelo.espessuraMetros);
  let limiteMin = eixo === 'X' ? limites.min.z : limites.min.x;
  let limiteMax = eixo === 'X' ? limites.max.z : limites.max.x;
  const sobreParedeOriginal = eixo === 'Z' && acao.tipo !== 'PAREDE_ADICIONAL';
  const profundidadeFace =
    acao.tipo === 'VIGA'
      ? Math.max(0.08, modelo.espessuraMetros, modelo.larguraVigaMetros)
      : acao.tipo === 'PAREDE_ADICIONAL'
        ? Math.max(
            0.08,
            modelo.espessuraMetros,
            eixo === 'Z' ? limites.max.z - limites.min.z : limites.max.x - limites.min.x,
          )
        : Math.max(0.08, modelo.espessuraMetros);
  const pilares = sobreParedeOriginal ? faixasPilaresEditorFachada(modelo) : [];
  if (sobreParedeOriginal) {
    // A malha da parede tem furos nos pilares; o trilho inclui a parede inteira.
    limiteMin = 0;
    limiteMax = modelo.comprimentoParede;
    for (const faixa of pilares) {
      if (faixa.fim - faixa.inicio >= espessura) continue;
      const centroPilar = (faixa.inicio + faixa.fim) / 2;
      if (faixa.inicio <= 0.001) limiteMin = Math.min(limiteMin, centroPilar - espessura / 2);
      if (faixa.fim >= limiteMax - 0.001)
        limiteMax = Math.max(limiteMax, centroPilar + espessura / 2);
    }
  } else if (acao.tipo === 'PILAR' && limiteMax - limiteMin < espessura) {
    const centroPilar = (limiteMin + limiteMax) / 2;
    limiteMin = centroPilar - espessura / 2;
    limiteMax = centroPilar + espessura / 2;
  }
  const reservas = reservasDaParedeHospedeira(eixo, acao, modelo, paredesAdicionais);
  inicio.y = 0;
  const posicaoInicial =
    eixo === 'X' ? inicio.z : centralizarNoPilarEstreito(inicio.x, espessura, pilares);
  const centro = reservas.length
    ? posicionarRetanguloForaDasReservas(posicaoInicial, espessura, limiteMin, limiteMax, reservas)
    : sobreParedeOriginal
      ? posicionarRetanguloForaDasReservas(
          posicaoInicial,
          espessura,
          limiteMin,
          limiteMax,
          reservas,
        )
      : Math.max(limiteMin + espessura / 2, Math.min(limiteMax - espessura / 2, posicaoInicial));
  if (centro === null) return { tipo: 'SEM_ESPACO' };
  if (eixo === 'X') inicio.z = centro;
  else {
    inicio.x = centro;
    if (sobreParedeOriginal) inicio.z = coordenadaFaceParede(profundidadeFace, normal.z);
  }
  const gesto: GestoParedeEditor3d = {
    eixo,
    inicio,
    fim: inicio.clone(),
    comprimento: 0.5,
    altura: modelo.alturaParede,
    espessura,
    normal,
    sentido: 1,
    limiteMin,
    limiteMax,
    reservas,
    pilares,
    profundidadeFace,
    sobreParedeOriginal,
  };
  return { tipo: 'PRONTO', gesto };
}

export function atualizarFimGestoParedeEditor3d(gesto: GestoParedeEditor3d): void {
  const direcao = (gesto.sentido *
    (gesto.eixo === 'X' ? Math.sign(gesto.normal.x) || 1 : Math.sign(gesto.normal.z) || 1)) as
    -1 | 1;
  const projecao = projetarParedePerpendicular(
    gesto.eixo,
    gesto.inicio.x,
    gesto.inicio.z,
    direcao,
    gesto.comprimento,
  );
  gesto.fim.set(projecao.fimX, gesto.inicio.y, projecao.fimZ);
}
