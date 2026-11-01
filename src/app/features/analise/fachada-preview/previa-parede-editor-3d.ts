import * as THREE from 'three';
import { descartarRecursosMalhasEditor } from './recursos-cena-editor';

const LARGURA_INICIAL_PREVIA_PAREDE = 0.19;

interface DadosPreviaParede {
  eixo: 'X' | 'Z';
  espessura: number;
  profundidadeFace?: number;
  altura: number;
  inicio: { x: number; y: number; z: number };
  normal: THREE.Vector3;
}

export function criarPreviaParedeEditor3d(dados: DadosPreviaParede): {
  grupo: THREE.Group;
  alvosInterativos: THREE.Mesh[];
} {
  const grupo = new THREE.Group();
  // A faixa amarela comunica a largura inicial do apoio (19 cm); a profundidade
  // da face atingida continua sendo usada apenas para posicionar a parede.
  const larguraVisual = LARGURA_INICIAL_PREVIA_PAREDE;
  const geometria = new THREE.PlaneGeometry(larguraVisual, dados.altura);
  const material = new THREE.MeshBasicMaterial({
    color: 0xf0c438,
    transparent: true,
    opacity: 0.52,
    side: THREE.DoubleSide,
    depthWrite: false,
    depthTest: false,
  });
  const preenchimento = new THREE.Mesh(geometria, material);
  preenchimento.userData['previaParede'] = true;
  const alvoArraste = new THREE.Mesh(
    new THREE.PlaneGeometry(Math.max(0.5, larguraVisual * 2), dados.altura),
    new THREE.MeshBasicMaterial({
      transparent: true,
      opacity: 0,
      depthWrite: false,
      depthTest: false,
      side: THREE.DoubleSide,
    }),
  );
  alvoArraste.position.z =
    0.008 * (dados.eixo === 'X' ? Math.sign(dados.normal.x) || 1 : Math.sign(dados.normal.z) || 1);
  alvoArraste.userData['previaParede'] = true;
  const borda = new THREE.LineSegments(
    new THREE.EdgesGeometry(geometria),
    new THREE.LineBasicMaterial({ color: 0x9d7600 }),
  );
  grupo.add(preenchimento, borda, alvoArraste);
  return { grupo, alvosInterativos: [alvoArraste, preenchimento] };
}

export function posicionarPreviaParedeEditor3d(grupo: THREE.Group, dados: DadosPreviaParede): void {
  grupo.position
    .set(dados.inicio.x, dados.inicio.y + dados.altura / 2, dados.inicio.z)
    .addScaledVector(dados.normal, 0.004);
  grupo.rotation.y = dados.eixo === 'X' ? Math.PI / 2 : 0;
}

export function anexarPreviaParedeEditor3d(
  cena: THREE.Scene,
  objetosInterativos: THREE.Object3D[],
  previaAtual: THREE.Group | undefined,
  dados: DadosPreviaParede,
): THREE.Group {
  let previa = previaAtual;
  if (!previa) {
    const criada = criarPreviaParedeEditor3d(dados);
    previa = criada.grupo;
    cena.add(previa);
    objetosInterativos.unshift(...criada.alvosInterativos);
  }
  posicionarPreviaParedeEditor3d(previa, dados);
  return previa;
}

export function removerPreviaParedeEditor3d(
  cena: THREE.Scene | undefined,
  objetosInterativos: THREE.Object3D[],
  previa: THREE.Group | undefined,
): void {
  if (!previa) return;
  objetosInterativos.splice(
    0,
    objetosInterativos.length,
    ...objetosInterativos.filter((objeto) => objeto.parent !== previa),
  );
  cena?.remove(previa);
  descartarRecursosMalhasEditor([previa]);
}
