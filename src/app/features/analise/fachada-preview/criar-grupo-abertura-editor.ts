import * as THREE from 'three';
import { AFASTAMENTO_OPERACIONAL_ABERTURAS } from '../geometria-aberturas/geometria-aberturas';
import type { AberturaFachadaVisual } from './projetar-fachada';

export interface GrupoAberturaEditor3d {
  grupo: THREE.Group;
  painel: THREE.Mesh;
  alca: THREE.Mesh;
}

/** Monta a representação visual e os elementos interativos de uma abertura. */
export function criarGrupoAberturaEditor3d(
  abertura: AberturaFachadaVisual,
  frente: number,
  espessuraParede: number,
  paredeMadeira: boolean,
  criarAlca: (x: number, y: number, z: number) => THREE.Mesh,
): GrupoAberturaEditor3d {
  const grupo = new THREE.Group();
  grupo.position.set(
    abertura.centroHorizontal - abertura.largura / 2,
    abertura.distanciaPiso,
    frente,
  );
  const janela = abertura.tipo === 'JANELA';
  const corpo = new THREE.Mesh(
    new THREE.BoxGeometry(abertura.largura, abertura.altura, janela ? 0.018 : 0.055),
    new THREE.MeshStandardMaterial({
      color: janela ? 0x9bd3e1 : 0x79533f,
      roughness: janela ? 0.2 : 0.72,
      metalness: janela ? 0.08 : 0,
      transparent: janela,
      opacity: janela ? 0.72 : 1,
    }),
  );
  corpo.position.set(abertura.largura / 2, abertura.altura / 2, 0);
  corpo.castShadow = true;
  corpo.userData['acao'] = { tipo: 'ABERTURA', indice: abertura.indiceControle };
  corpo.userData['corBase'] = janela ? 0x9bd3e1 : 0x79533f;
  grupo.add(corpo);

  const margem = AFASTAMENTO_OPERACIONAL_ABERTURAS;
  const reserva = abertura.reservaElementosLocais ?? {
    esquerda: abertura.centroHorizontal - abertura.largura / 2 - margem,
    base: Math.max(0, abertura.distanciaPiso - (janela ? margem : 0)),
    largura: abertura.largura + 2 * margem,
    altura: abertura.altura + margem + (janela ? margem : 0),
  };
  const x = reserva.esquerda - (abertura.centroHorizontal - abertura.largura / 2);
  const y = reserva.base - abertura.distanciaPiso;
  const x2 = x + reserva.largura;
  const y2 = y + reserva.altura;
  for (const z of [0.012, -frente - espessuraParede / 2 - 0.012]) {
    const contorno = new THREE.LineSegments(
      new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(x, y, z),
        new THREE.Vector3(x2, y, z),
        new THREE.Vector3(x2, y, z),
        new THREE.Vector3(x2, y2, z),
        new THREE.Vector3(x2, y2, z),
        new THREE.Vector3(x, y2, z),
        new THREE.Vector3(x, y2, z),
        new THREE.Vector3(x, y, z),
      ]),
      new THREE.LineDashedMaterial({ color: 0x176b5b, dashSize: 0.08, gapSize: 0.045 }),
    );
    contorno.computeLineDistances();
    grupo.add(contorno);
  }

  const larguraAro = Math.max(0.035, Math.min(0.075, espessuraParede * 0.38));
  const corAro = paredeMadeira ? 0x67472e : 0xf0e4d0;
  const criarAro = (w: number, h: number, x: number, y: number, z: number) => {
    const aro = new THREE.Mesh(
      new THREE.BoxGeometry(w, h, 0.07),
      new THREE.MeshStandardMaterial({ color: corAro, roughness: 0.68 }),
    );
    aro.position.set(x, y, z);
    aro.castShadow = true;
    grupo.add(aro);
  };
  criarAro(larguraAro, abertura.altura + larguraAro * 2, -larguraAro / 2, abertura.altura / 2, 0);
  criarAro(
    larguraAro,
    abertura.altura + larguraAro * 2,
    abertura.largura + larguraAro / 2,
    abertura.altura / 2,
    0,
  );
  criarAro(
    abertura.largura + larguraAro * 2,
    larguraAro,
    abertura.largura / 2,
    abertura.altura + larguraAro / 2,
    0,
  );
  if (janela) {
    criarAro(
      abertura.largura + larguraAro * 2,
      larguraAro,
      abertura.largura / 2,
      -larguraAro / 2,
      0,
    );
    criarAro(larguraAro * 0.55, abertura.altura, abertura.largura / 2, abertura.altura / 2, 0.025);
    criarAro(abertura.largura, larguraAro * 0.55, abertura.largura / 2, abertura.altura / 2, 0.025);
  } else {
    const puxador = new THREE.Mesh(
      new THREE.SphereGeometry(0.035, 12, 8),
      new THREE.MeshStandardMaterial({ color: 0xd7c18b, metalness: 0.75, roughness: 0.25 }),
    );
    puxador.position.set(abertura.largura * 0.82, abertura.altura * 0.48, 0.05);
    grupo.add(puxador);
  }

  const alca = criarAlca(abertura.largura, abertura.altura, 0.09);
  grupo.add(alca);
  return { grupo, painel: corpo, alca };
}
