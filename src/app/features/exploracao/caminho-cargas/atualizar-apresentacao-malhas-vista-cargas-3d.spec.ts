import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import {
  definirVisibilidadeLajeVistaCargas3d,
  destacarElementoSelecionadoVistaCargas3d,
} from './atualizar-apresentacao-malhas-vista-cargas-3d';

function malha(
  id: string,
  corBase: number,
  material: THREE.Material | THREE.Material[],
): THREE.Mesh {
  const resultado = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), material);
  resultado.userData['elementoCenaId'] = id;
  resultado.userData['corBase'] = corBase;
  return resultado;
}

describe('apresentação das malhas da vista de cargas', () => {
  it('destaca seleção e restaura a cor base do elemento anteriormente selecionado', () => {
    const baseSelecionado = 0xb17b4c;
    const baseOutro = 0xadb6b9;
    const primeiro = malha('primeiro', baseSelecionado, [
      new THREE.MeshBasicMaterial({ color: baseSelecionado }),
      new THREE.MeshBasicMaterial({ color: baseSelecionado }),
    ]);
    const segundo = malha('segundo', baseOutro, new THREE.MeshBasicMaterial({ color: baseOutro }));
    const [primeiroA, primeiroB] = primeiro.material as THREE.MeshBasicMaterial[];
    const segundoMaterial = segundo.material as THREE.MeshBasicMaterial;

    destacarElementoSelecionadoVistaCargas3d([primeiro, segundo], 'primeiro');
    expect([primeiroA.color.getHex(), primeiroB.color.getHex()]).toEqual([0x147d64, 0x147d64]);
    expect(segundoMaterial.color.getHex()).toBe(baseOutro);

    destacarElementoSelecionadoVistaCargas3d([primeiro, segundo], 'segundo');
    expect([primeiroA.color.getHex(), primeiroB.color.getHex()]).toEqual([
      baseSelecionado,
      baseSelecionado,
    ]);
    expect(segundoMaterial.color.getHex()).toBe(0x147d64);
  });

  it('ignora materiais sem propriedade de cor sem interromper a atualização', () => {
    const semCor = malha('sem-cor', 0, new THREE.MeshDepthMaterial());
    const comCor = malha('com-cor', 0xcdbb9d, new THREE.MeshBasicMaterial({ color: 0xcdbb9d }));

    expect(() =>
      destacarElementoSelecionadoVistaCargas3d([semCor, comCor], 'com-cor'),
    ).not.toThrow();
    expect((comCor.material as THREE.MeshBasicMaterial).color.getHex()).toBe(0x147d64);
  });

  it('altera a visibilidade apenas das malhas recebidas como laje', () => {
    const laje = malha('laje', 0, new THREE.MeshBasicMaterial());
    const parede = malha('parede', 0, new THREE.MeshBasicMaterial());

    definirVisibilidadeLajeVistaCargas3d([laje], false);
    expect(laje.visible).toBe(false);
    expect(parede.visible).toBe(true);

    definirVisibilidadeLajeVistaCargas3d([laje], true);
    expect(laje.visible).toBe(true);
    expect(parede.visible).toBe(true);
  });
});
