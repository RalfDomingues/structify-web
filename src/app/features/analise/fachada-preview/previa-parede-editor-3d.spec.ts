import * as THREE from 'three';
import type { ModeloFachadaPreview } from './projetar-fachada';
import { criarPreviaParedeEditor3d } from './previa-parede-editor-3d';
import { prepararGestoInsercaoParedeEditor3d } from './gesto-insercao-parede-editor-3d';
import type { ParedeAdicionalProjeto } from '../../../core/api/perfis-locais.service';

describe('criarPreviaParedeEditor3d', () => {
  it('inicia a faixa visual com 19 cm e mantém a prévia interativa à frente', () => {
    const previa = criarPreviaParedeEditor3d({
      eixo: 'Z',
      espessura: 0.09,
      profundidadeFace: 0.3,
      altura: 2.8,
      inicio: { x: 0, y: 0, z: 0 },
      normal: new THREE.Vector3(0, 0, 1),
    });
    const preenchimento = previa.grupo.children[0] as THREE.Mesh;
    const arraste = previa.grupo.children[2] as THREE.Mesh;

    expect((preenchimento.geometry as THREE.PlaneGeometry).parameters.width).toBe(0.19);
    expect((arraste.material as THREE.MeshBasicMaterial).depthTest).toBe(false);
  });

  it('obtém a largura da viga atingida ao iniciar a inserção de uma parede adicional', () => {
    const viga = new THREE.Mesh(new THREE.BoxGeometry(4, 0.4, 0.3));
    viga.updateWorldMatrix(true, false);
    const hit = {
      object: viga,
      point: new THREE.Vector3(2, 0.2, 0.15),
      distance: 0,
      face: { normal: new THREE.Vector3(0, 0, 1) },
    } as unknown as THREE.Intersection;
    const modelo = {
      espessuraMetros: 0.09,
      larguraVigaMetros: 0.3,
      comprimentoParede: 4,
      alturaParede: 2.8,
      pilares: [],
      aberturas: [],
    } as unknown as ModeloFachadaPreview;

    const resultado = prepararGestoInsercaoParedeEditor3d(
      hit,
      { tipo: 'PAREDE_ADICIONAL', id: 1 },
      2,
      modelo,
    );

    expect(resultado?.tipo).toBe('PRONTO');
    if (resultado?.tipo === 'PRONTO') expect(resultado.gesto.profundidadeFace).toBeCloseTo(0.3);
  });

  it('reposiciona a parede transversal para não criar um apoio sobre a janela da parede hospedeira', () => {
    const hospedeira = {
      id: 2,
      eixo: 'Z',
      inicioX: 8,
      inicioZ: -6,
      fimX: 0,
      fimZ: -6,
      baseY: 0,
      altura: 2.8,
      espessura: 0.09,
      sentido: -1,
      valores: {
        codigoMaterial: 'BLOCO_CERAMICO',
        pilar: { incluir: true, menorDimensao: 25, unidadeMenorDimensao: 'cm' },
      },
      aberturas: [
        {
          tipo: 'JANELA',
          largura: 1.2,
          altura: 1.2,
          centroHorizontal: 1.8,
          distanciaPiso: 0.8,
          unidadeLargura: 'm',
          unidadeAltura: 'm',
          unidadeDistanciaPiso: 'm',
        },
      ],
    } as ParedeAdicionalProjeto;
    const parede = new THREE.Mesh(new THREE.BoxGeometry(8, 2.8, 0.09));
    parede.position.set(4, 1.4, -6);
    parede.updateWorldMatrix(true, false);
    const hit = {
      object: parede,
      point: new THREE.Vector3(6, 1, -5.955),
      distance: 0,
      face: { normal: new THREE.Vector3(0, 0, 1) },
    } as unknown as THREE.Intersection;
    const modelo = {
      espessuraMetros: 0.09,
      larguraVigaMetros: 0.3,
      comprimentoParede: 8,
      alturaParede: 2.8,
      pilares: [],
      aberturas: [],
    } as unknown as ModeloFachadaPreview;

    const resultado = prepararGestoInsercaoParedeEditor3d(
      hit,
      { tipo: 'PAREDE_ADICIONAL', id: 2 },
      2,
      modelo,
      [hospedeira],
    );

    expect(resultado?.tipo).toBe('PRONTO');
    if (resultado?.tipo === 'PRONTO') {
      expect(resultado.gesto.inicio.x).toBeLessThan(5.2);
      expect(resultado.gesto.reservas).toHaveLength(1);
    }
  });
});
