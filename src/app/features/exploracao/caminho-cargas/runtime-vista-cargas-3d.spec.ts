import * as THREE from 'three';
import { describe, expect, it, vi } from 'vitest';
import type { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import type { ConfiguracaoCena } from '../modelo-cena/configuracao-cena';
import { RuntimeVistaCargas3d } from './runtime-vista-cargas-3d';

describe('RuntimeVistaCargas3d.redimensionar', () => {
  it('não tenta dimensionar renderer ausente ou canvas sem área', () => {
    const runtime = new RuntimeVistaCargas3d();
    expect(runtime.redimensionar()).toBe(false);

    const setSize = vi.fn();
    runtime.renderer = {
      domElement: { clientWidth: 0, clientHeight: 240 },
      setSize,
    } as unknown as THREE.WebGLRenderer;
    runtime.camera = new THREE.PerspectiveCamera();

    expect(runtime.redimensionar()).toBe(false);
    expect(setSize).not.toHaveBeenCalled();
  });

  it('aplica as dimensões do canvas e atualiza a projeção da câmera', () => {
    const runtime = new RuntimeVistaCargas3d();
    const setSize = vi.fn();
    const camera = new THREE.PerspectiveCamera();
    const atualizarProjecao = vi.spyOn(camera, 'updateProjectionMatrix');
    runtime.renderer = {
      domElement: { clientWidth: 640, clientHeight: 320 },
      setSize,
    } as unknown as THREE.WebGLRenderer;
    runtime.camera = camera;

    expect(runtime.redimensionar()).toBe(true);

    expect(setSize).toHaveBeenCalledWith(640, 320, false);
    expect(camera.aspect).toBe(2);
    expect(atualizarProjecao).toHaveBeenCalledOnce();
  });

  it('centraliza nos limites das malhas e só reposiciona novamente quando forçado', () => {
    const runtime = new RuntimeVistaCargas3d();
    const camera = new THREE.PerspectiveCamera();
    const alvo = new THREE.Vector3();
    const atualizarControles = vi.fn();
    runtime.camera = camera;
    runtime.controls = { target: alvo, update: atualizarControles } as unknown as OrbitControls;
    const cena = new THREE.Scene();
    const malha = new THREE.Mesh(new THREE.BoxGeometry(2, 4, 6));
    malha.position.set(10, 20, 30);
    cena.add(malha);
    runtime.scene = cena;
    const configuracao: ConfiguracaoCena = {
      comprimento: 4,
      altura: 3,
      espessura: 0.12,
      material: 'concreto',
      portas: 0,
      janelas: 0,
    };

    expect(runtime.posicionarCamera(configuracao, true, [malha])).toBe(true);
    expect(alvo.toArray()).toEqual([10, 20, 30]);
    expect(camera.position.toArray()).toEqual([14.8, 23.6, 37.2]);

    malha.position.x = 20;
    cena.updateMatrixWorld(true);
    expect(runtime.posicionarCamera(configuracao, true, [malha])).toBe(false);
    expect(alvo.toArray()).toEqual([10, 20, 30]);
    expect(runtime.posicionarCamera(configuracao, true, [malha], true)).toBe(true);
    expect(alvo.toArray()).toEqual([20, 20, 30]);
    expect(atualizarControles).toHaveBeenCalledTimes(2);
  });
});
