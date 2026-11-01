import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { resolverElementoSelecionadoVistaCargas3d } from './resolver-selecao-vista-cargas-3d';

function canvasComRetangulo(largura = 100, altura = 100): HTMLCanvasElement {
  return {
    getBoundingClientRect: () => ({ left: 10, top: 20, width: largura, height: altura }),
  } as HTMLCanvasElement;
}

function evento(x: number, y: number): PointerEvent {
  return { clientX: x, clientY: y } as PointerEvent;
}

function camera(): THREE.PerspectiveCamera {
  const resultado = new THREE.PerspectiveCamera(60, 1, 0.1, 100);
  resultado.lookAt(0, 0, -1);
  resultado.updateMatrixWorld();
  return resultado;
}

function malha(id: string, z: number, visivel = true): THREE.Mesh {
  const resultado = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial());
  resultado.position.z = z;
  resultado.visible = visivel;
  resultado.userData['elementoCenaId'] = id;
  resultado.updateMatrixWorld();
  return resultado;
}

describe('resolverElementoSelecionadoVistaCargas3d', () => {
  it('seleciona a malha visível mais próxima sob o ponteiro', () => {
    const ocultoMaisProximo = malha('oculto', -2, false);
    const visivelMaisProximo = malha('visivel', -4);
    const visivelMaisDistante = malha('distante', -7);

    const selecionado = resolverElementoSelecionadoVistaCargas3d(
      evento(60, 70),
      { x: 60, y: 70 },
      canvasComRetangulo(),
      camera(),
      [visivelMaisDistante, ocultoMaisProximo, visivelMaisProximo],
    );

    expect(selecionado).toBe('visivel');
  });

  it('não seleciona quando o gesto excede o limiar de arraste ou o canvas não tem área', () => {
    const alvo = [malha('alvo', -4)];
    const cam = camera();

    expect(
      resolverElementoSelecionadoVistaCargas3d(
        evento(66, 70),
        { x: 60, y: 70 },
        canvasComRetangulo(),
        cam,
        alvo,
      ),
    ).toBeNull();
    expect(
      resolverElementoSelecionadoVistaCargas3d(
        evento(60, 70),
        { x: 60, y: 70 },
        canvasComRetangulo(0, 100),
        cam,
        alvo,
      ),
    ).toBeNull();
  });
});
