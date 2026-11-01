import * as THREE from 'three';
import type { ParedeAdicionalProjeto } from '../../../core/api/perfis-locais.service';
import { criarGeometriaLajeRecortada } from '../../exploracao/modelo-cena/geometria-laje';
import type { RetanguloPlanta } from '../../exploracao/modelo-cena/recortes-laje';
import type {
  EncontroPilarEditor,
  FaixaPilarEditor,
} from './preparar-pilares-compartilhados-editor';
import type { ModeloFachadaPreview } from './projetar-fachada';
import { criarGeometriaParedeEditor } from './geometria-parede-editor';
import { criarGrupoAberturaEditor3d } from './criar-grupo-abertura-editor';
import { garantirAmbienteEditorFachada } from './garantir-ambiente-editor-fachada';
import { criarMalhasEstruturaPrincipalEditor } from './criar-malhas-estrutura-principal-editor';
import { criarTexturaParedeEditor } from './textura-parede-editor';

type AcaoMalhaEditor =
  | { tipo: 'PAREDE' }
  | { tipo: 'PILAR' }
  | { tipo: 'VIGA' }
  | { tipo: 'ABERTURA'; indice: number }
  | { tipo: 'REDIMENSIONAR_ABERTURA'; indice: number }
  | { tipo: 'REDIMENSIONAR_PAREDE' };

export interface ResultadoConteudoCenaEditorFachada {
  grupoModelo: THREE.Group;
  paredeMalha: THREE.Mesh;
  lajeMalha?: THREE.Mesh;
  objetosInterativos: THREE.Object3D[];
  gruposAberturas: Map<number, THREE.Group>;
  paineisAberturas: Map<number, THREE.Mesh>;
}

export interface OpcoesConteudoCenaEditorFachada {
  cena: THREE.Scene;
  modelo: ModeloFachadaPreview;
  paredesAdicionais: ParedeAdicionalProjeto[];
  anisotropia: number;
  faixasPilaresPrincipais: FaixaPilarEditor[];
  indicesPilaresCompartilhados: Set<number>;
  encontrosPilares: EncontroPilarEditor[];
  lajeVisivel: boolean;
  criarMalhaParedeAdicional: (parede: ParedeAdicionalProjeto) => THREE.Mesh;
  criarAlca: (x: number, y: number, z: number, acao: AcaoMalhaEditor) => THREE.Mesh;
  secoesPilaresSobLaje: (
    paredes: ParedeAdicionalProjeto[],
    alturaLaje: number,
  ) => RetanguloPlanta[];
}

/** Constrói o conteúdo de domínio da cena; seleção, câmera e ciclo de vida ficam no componente. */
export function construirConteudoCenaEditorFachada(
  opcoes: OpcoesConteudoCenaEditorFachada,
): ResultadoConteudoCenaEditorFachada {
  const { cena, modelo, paredesAdicionais, faixasPilaresPrincipais, encontrosPilares } = opcoes;
  const comprimento = modelo.comprimentoParede;
  const altura = modelo.alturaParede;
  const espessura = Math.max(0.08, modelo.espessuraMetros);
  const alturaVigaVisual = modelo.vigaConfigurada
    ? Math.min(0.22, Math.max(0.12, altura * 0.06))
    : 0;
  const nivelPiso = -alturaVigaVisual - 0.025;
  garantirAmbienteEditorFachada(cena, comprimento, nivelPiso);

  const grupoModelo = new THREE.Group();
  cena.add(grupoModelo);
  const textura = modelo.paredeConcreto
    ? undefined
    : criarTexturaParedeEditor(modelo.paredeMadeira, comprimento, altura, opcoes.anisotropia);
  const parede = new THREE.Mesh(
    criarGeometriaParedeEditor(
      modelo.aberturas,
      faixasPilaresPrincipais.map((faixa, indice) => ({
        indice: indice + 1,
        estilo: {
          left: `${(faixa.inicio / comprimento) * 100}%`,
          width: `${((faixa.fim - faixa.inicio) / comprimento) * 100}%`,
        },
      })),
      modelo,
    ),
    new THREE.MeshStandardMaterial({
      map: textura,
      color: modelo.paredeConcreto ? 0xadb6b9 : 0xffffff,
      roughness: 0.88,
      side: THREE.DoubleSide,
    }),
  );
  parede.position.z = -espessura / 2;
  parede.castShadow = true;
  parede.receiveShadow = true;
  parede.userData['acao'] = { tipo: 'PAREDE' } satisfies AcaoMalhaEditor;
  grupoModelo.add(parede);
  const objetosInterativos: THREE.Object3D[] = [parede];

  for (const paredeAdicional of paredesAdicionais) {
    const malha = opcoes.criarMalhaParedeAdicional(paredeAdicional);
    cena.add(malha);
    objetosInterativos.push(malha);
  }
  for (const encontro of encontrosPilares) {
    const pilar = new THREE.Mesh(
      new THREE.BoxGeometry(encontro.secao, encontro.altura, encontro.secao),
      new THREE.MeshBasicMaterial({ color: modelo.paredeMadeira ? 0x765032 : 0x596970 }),
    );
    pilar.position.set(encontro.x, encontro.base + encontro.altura / 2, encontro.z);
    pilar.castShadow = true;
    pilar.receiveShadow = true;
    pilar.userData['acao'] = { tipo: 'PILAR' } satisfies AcaoMalhaEditor;
    cena.add(pilar);
    objetosInterativos.push(pilar);
  }

  const frente = espessura / 2 + 0.025;
  const gruposAberturas = new Map<number, THREE.Group>();
  const paineisAberturas = new Map<number, THREE.Mesh>();
  for (const abertura of modelo.aberturas) {
    const visual = criarGrupoAberturaEditor3d(
      abertura,
      frente,
      espessura,
      modelo.paredeMadeira,
      (x, y, z) =>
        opcoes.criarAlca(x, y, z, {
          tipo: 'REDIMENSIONAR_ABERTURA',
          indice: abertura.indiceControle,
        }),
    );
    grupoModelo.add(visual.grupo);
    gruposAberturas.set(abertura.indiceControle, visual.grupo);
    objetosInterativos.push(visual.painel, visual.alca);
    paineisAberturas.set(abertura.indiceControle, visual.painel);
  }

  for (const malha of criarMalhasEstruturaPrincipalEditor(
    modelo,
    espessura,
    faixasPilaresPrincipais,
    opcoes.indicesPilaresCompartilhados,
  )) {
    grupoModelo.add(malha);
    objetosInterativos.push(malha);
  }
  let lajeMalha: THREE.Mesh | undefined;
  if (modelo.lajeConfigurada) {
    const espessuraLaje = Math.max(0.03, modelo.espessuraLajeMetros);
    const profundidadeLaje = Math.max(0.1, modelo.profundidadeLajeMetros);
    lajeMalha = new THREE.Mesh(
      criarGeometriaLajeRecortada(
        {
          inicioX: -espessura / 2,
          fimX: comprimento + espessura / 2,
          inicioZ: espessura / 2 - profundidadeLaje,
          fimZ: espessura / 2,
        },
        altura - 0.005,
        espessuraLaje,
        opcoes.secoesPilaresSobLaje(paredesAdicionais, altura - 0.005),
      ),
      new THREE.MeshStandardMaterial({
        color: modelo.paredeMadeira ? 0xc89a64 : 0x9aaba6,
        roughness: 0.82,
      }),
    );
    lajeMalha.castShadow = true;
    lajeMalha.receiveShadow = true;
    lajeMalha.visible = opcoes.lajeVisivel;
    grupoModelo.add(lajeMalha);
  }

  const alcaParede = opcoes.criarAlca(comprimento, altura, frente, {
    tipo: 'REDIMENSIONAR_PAREDE',
  });
  grupoModelo.add(alcaParede);
  objetosInterativos.push(alcaParede);
  return {
    grupoModelo,
    paredeMalha: parede,
    lajeMalha,
    objetosInterativos,
    gruposAberturas,
    paineisAberturas,
  };
}
