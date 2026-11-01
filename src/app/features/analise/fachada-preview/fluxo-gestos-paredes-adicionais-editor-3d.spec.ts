import * as THREE from 'three';
import { describe, expect, it, vi } from 'vitest';
import {
  FluxoGestosParedesAdicionaisEditor3d,
  type ContextoFluxoGestosParedesAdicionaisEditor3d,
} from './fluxo-gestos-paredes-adicionais-editor-3d';
import type { ParedeAdicionalProjeto } from '../../../core/api/perfis-locais.service';

describe('movimento de paredes adicionais no editor 3D', () => {
  it('atualiza as coordenadas do segmento e emite o conjunto ao soltar', () => {
    const dados: ParedeAdicionalProjeto = {
      id: 4,
      eixo: 'Z',
      inicioX: 2,
      inicioZ: -1,
      fimX: 6,
      fimZ: -1,
      baseY: 0,
      altura: 2.8,
      espessura: 0.14,
      sentido: 1,
    };
    const parede = new THREE.Mesh(new THREE.BoxGeometry(4, 2.8, 0.14));
    parede.position.set(dados.inicioX, dados.baseY, dados.inicioZ);
    const pontoPorX = new Map([
      [10, new THREE.Vector3(2, 0, -1)],
      [20, new THREE.Vector3(3.25, 0, 1.5)],
    ]);
    const emitirParedes = vi.fn();
    const contexto = {
      modelo: () => ({ comprimentoParede: 8, espessuraMetros: 0.14 }),
      paredes: () => [dados],
      nivelInferiorLaje: () => 0,
      hit: () => ({ object: parede }) as unknown as THREE.Intersection,
      intersectarParede: () => null,
      intersectarPlanoTransformado: (evento: MouseEvent) => pontoPorX.get(evento.clientX) ?? null,
      selecionarParede: vi.fn(),
      definirParedeSelecionada: vi.fn(),
      aplicarSelecaoParedes: vi.fn(),
      capturar: vi.fn(),
      soltar: vi.fn(),
      definirArrastando: vi.fn(),
      definirEncaixe: vi.fn(),
      definirAlturaReferencia: vi.fn(),
      definirNivelLaje: vi.fn(),
      definirProfundidadeLaje: vi.fn(),
      habilitarControles: vi.fn(),
      renderizar: vi.fn(),
      emitirPosicaoAbertura: vi.fn(),
      emitirDimensoes: vi.fn(),
      agendarReconstrucao: vi.fn(),
      emitirParedes,
    } as unknown as ContextoFluxoGestosParedesAdicionaisEditor3d;
    const fluxo = new FluxoGestosParedesAdicionaisEditor3d(contexto);
    const evento = (clientX: number) => new MouseEvent('pointer', { clientX }) as PointerEvent;

    fluxo.iniciarMovimentoParede(evento(10), dados.id);
    fluxo.mover(evento(20));
    fluxo.finalizarParede(evento(20));

    expect(emitirParedes).toHaveBeenCalledWith([
      {
        ...dados,
        inicioX: 3.25,
        fimX: 7.25,
        inicioZ: 1.5,
        fimZ: 1.5,
      },
    ]);
    expect(fluxo.paredeAtiva).toBe(false);
  });

  it('encaixa a face durante o movimento e mostra a guia até soltar', () => {
    const dados: ParedeAdicionalProjeto = {
      id: 4,
      eixo: 'Z',
      inicioX: 2,
      inicioZ: -1,
      fimX: 6,
      fimZ: -1,
      baseY: 0,
      altura: 2.8,
      espessura: 0.14,
      sentido: 1,
    };
    const vizinha: ParedeAdicionalProjeto = {
      id: 5,
      eixo: 'Z',
      inicioX: 2,
      inicioZ: 1.8,
      fimX: 6,
      fimZ: 1.8,
      baseY: 0,
      altura: 2.8,
      espessura: 0.14,
      sentido: 1,
    };
    const parede = new THREE.Mesh(new THREE.BoxGeometry(4, 2.8, 0.14));
    parede.position.set(dados.inicioX, dados.baseY, dados.inicioZ);
    const pontos = new Map([
      [10, new THREE.Vector3(2, 0, -1)],
      [20, new THREE.Vector3(3.25, 0, 1.5)],
    ]);
    const definirEncaixe = vi.fn();
    const emitirParedes = vi.fn();
    const contexto = {
      modelo: () => ({ comprimentoParede: 8, espessuraMetros: 0.14 }),
      paredes: () => [dados, vizinha],
      nivelInferiorLaje: () => 0,
      hit: () => ({ object: parede }) as unknown as THREE.Intersection,
      intersectarParede: () => null,
      intersectarPlanoTransformado: (evento: MouseEvent) => pontos.get(evento.clientX) ?? null,
      selecionarParede: vi.fn(),
      definirParedeSelecionada: vi.fn(),
      aplicarSelecaoParedes: vi.fn(),
      capturar: vi.fn(),
      soltar: vi.fn(),
      definirArrastando: vi.fn(),
      definirEncaixe,
      definirAlturaReferencia: vi.fn(),
      definirNivelLaje: vi.fn(),
      definirProfundidadeLaje: vi.fn(),
      habilitarControles: vi.fn(),
      renderizar: vi.fn(),
      emitirPosicaoAbertura: vi.fn(),
      emitirDimensoes: vi.fn(),
      agendarReconstrucao: vi.fn(),
      emitirParedes,
    } as unknown as ContextoFluxoGestosParedesAdicionaisEditor3d;
    const fluxo = new FluxoGestosParedesAdicionaisEditor3d(contexto);
    const evento = (clientX: number) => new MouseEvent('pointer', { clientX }) as PointerEvent;

    fluxo.iniciarMovimentoParede(evento(10), dados.id);
    fluxo.mover(evento(20));
    expect(parede.position.z).toBeCloseTo(1.66);
    expect(definirEncaixe).toHaveBeenLastCalledWith('Face alinhada à parede 5.');
    fluxo.finalizarParede(evento(20));

    expect(definirEncaixe).toHaveBeenLastCalledWith('');
    const paredesEmitidas = emitirParedes.mock.calls[0][0];
    expect(paredesEmitidas[0]).toMatchObject({ id: 4, inicioX: 3.25, fimX: 7.25 });
    expect(paredesEmitidas[0].inicioZ).toBeCloseTo(1.66);
    expect(paredesEmitidas[0].fimZ).toBeCloseTo(1.66);
    expect(paredesEmitidas[1]).toEqual(vizinha);
  });
});
