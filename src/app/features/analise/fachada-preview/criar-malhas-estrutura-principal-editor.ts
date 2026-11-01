import * as THREE from 'three';
import type { ModeloFachadaPreview } from './projetar-fachada';
import type { FaixaPilarEditor } from './preparar-pilares-compartilhados-editor';

/** Cria pilares e viga da parede principal para inclusão no grupo do modelo. */
export function criarMalhasEstruturaPrincipalEditor(
  modelo: ModeloFachadaPreview,
  espessuraVisual: number,
  faixasPilares: FaixaPilarEditor[],
  indicesPilaresCompartilhados: Set<number>,
): THREE.Mesh[] {
  const malhas: THREE.Mesh[] = [];
  for (const [indice, faixa] of faixasPilares.entries()) {
    if (indicesPilaresCompartilhados.has(indice)) continue;
    const left = faixa.inicio,
      largura = faixa.fim - faixa.inicio;
    const secao = Math.max(espessuraVisual, largura);
    const pilar = new THREE.Mesh(
      new THREE.BoxGeometry(largura, modelo.alturaParede, secao),
      new THREE.MeshBasicMaterial({ color: modelo.paredeMadeira ? 0x765032 : 0x596970 }),
    );
    pilar.position.set(left + largura / 2, modelo.alturaParede / 2, 0);
    pilar.castShadow = true;
    pilar.receiveShadow = true;
    pilar.userData['acao'] = { tipo: 'PILAR' };
    malhas.push(pilar);
  }
  if (modelo.vigaConfigurada) {
    const alturaViga = Math.min(0.22, Math.max(0.12, modelo.alturaParede * 0.06));
    const larguraViga = Math.max(espessuraVisual, modelo.larguraVigaMetros);
    const viga = new THREE.Mesh(
      new THREE.BoxGeometry(modelo.comprimentoParede, alturaViga, larguraViga),
      new THREE.MeshStandardMaterial({ color: 0x68767d, roughness: 0.76 }),
    );
    viga.position.set(modelo.comprimentoParede / 2, -alturaViga / 2, 0);
    viga.castShadow = true;
    viga.receiveShadow = true;
    viga.userData['acao'] = { tipo: 'VIGA' };
    malhas.push(viga);
  }
  return malhas;
}
