import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { criarGeometriaLajeRecortada } from '../modelo-cena/geometria-laje';
import { encaixarElementoMadeira } from '../modelo-cena/encaixe-elementos-madeira';
import type { ConfiguracaoCena } from '../modelo-cena/configuracao-cena';
import type { CenaAnalise, ElementoCena, GeometriaEspacialCena } from '../modelo-cena/modelo-cena';
import { geometriaEspacialValida } from '../modelo-cena/validar-geometria-espacial-cena';

export class ConstrutorMalhasVistaCargas3d {
  private readonly malhasSelecionaveis: THREE.Object3D[] = [];
  private readonly malhasLaje: THREE.Object3D[] = [];
  private grupoParedeAtual?: THREE.Group;

  constructor(
    private readonly scene: THREE.Scene,
    private readonly cena: CenaAnalise,
    private readonly configuracao: ConfiguracaoCena,
    private readonly lajeVisivel: boolean,
  ) {}

  construir(): { malhasSelecionaveis: THREE.Object3D[]; malhasLaje: THREE.Object3D[] } {
    const grupos = new Map<string, THREE.Group>();
    for (const elemento of this.cena.elementos) {
      const geometria = elemento.geometriaEspacial;
      if (!geometria || !geometriaEspacialValida(geometria)) continue;
      const transformacao = elemento.transformacaoConjunto;
      if (transformacao && elemento.paredeConjuntoId) {
        let grupo = grupos.get(elemento.paredeConjuntoId);
        if (!grupo) {
          grupo = new THREE.Group();
          grupo.position.set(transformacao.x, 0, transformacao.z);
          grupo.rotation.y = transformacao.rotacaoY;
          grupos.set(elemento.paredeConjuntoId, grupo);
          this.scene.add(grupo);
        }
        this.grupoParedeAtual = grupo;
      } else this.grupoParedeAtual = undefined;
      if (elemento.tipo === 'PAREDE') this.adicionarParede(elemento, geometria);
      else if (elemento.tipo === 'ABERTURA') this.adicionarContornoAbertura(elemento, geometria);
      else this.adicionarVolume(elemento, geometria);
      // Volumes compartilhados preservam as seções de cada parede para recortes
      // e rastreabilidade, mas o editor representa o encontro com um único pilar.
      // Desenhar cada seção como uma caixa independente cria o aspecto de pilares duplicados.
    }
    this.grupoParedeAtual = undefined;
    return { malhasSelecionaveis: this.malhasSelecionaveis, malhasLaje: this.malhasLaje };
  }
  private adicionarParede(elemento: ElementoCena, geometria: GeometriaEspacialCena): void {
    if (!this.scene) return;
    const material = elemento.materialConjunto ?? this.configuracao.material;
    const madeira = cenarioMadeira(material);
    if (madeira && elemento.transformacaoConjunto)
      geometria = encaixarElementoMadeira(
        geometria,
        elemento.transformacaoConjunto,
        this.cena.elementos.filter((item) => item.tipo === 'PILAR'),
      );
    // Mantém apenas uma pequena sobreposição na união; 4 cm cobriam a face
    // dos esteios de madeira e faziam a parede disputar profundidade e seleção.
    const sobreposicaoEsteio = 0.01;
    // O editor recorta a parede somente nas faixas dos pilares que ele realmente
    // desenha. Apoios absorvidos por um encontro não devem criar um segundo vazio.
    const faixasPilares = this.cena.elementos
      .filter(
        (item) => item.tipo === 'PILAR' && item.paredeConjuntoId === elemento.paredeConjuntoId,
      )
      .map((item) => item.geometriaEspacial)
      .filter(
        (apoio): apoio is GeometriaEspacialCena =>
          !!apoio &&
          apoio.y <= geometria.y + 0.002 &&
          apoio.y + apoio.altura >= geometria.y + geometria.altura - 0.002,
      )
      // A vedação entra 1 cm sob o pilar para fechar frestas sem encobrir sua face.
      .map((apoio) => ({
        inicio: Math.max(geometria.x, apoio.x + sobreposicaoEsteio),
        fim: Math.min(
          geometria.x + geometria.comprimento,
          apoio.x + apoio.comprimento - sobreposicaoEsteio,
        ),
      }))
      .filter((faixa) => faixa.fim - faixa.inicio > 0.002)
      .sort((a, b) => a.inicio - b.inicio);
    const trechosParede: Array<{ inicio: number; fim: number }> = [];
    let cursor = geometria.x;
    for (const faixa of faixasPilares) {
      if (faixa.inicio > cursor + 0.002) trechosParede.push({ inicio: cursor, fim: faixa.inicio });
      cursor = Math.max(cursor, faixa.fim);
    }
    if (cursor < geometria.x + geometria.comprimento - 0.002)
      trechosParede.push({ inicio: cursor, fim: geometria.x + geometria.comprimento });
    const aberturas = this.cena.elementos.filter(
      (item) => item.tipo === 'ABERTURA' && item.paredeConjuntoId === elemento.paredeConjuntoId,
    );
    const geometrias = trechosParede.map((trecho) => {
      const larguraTrecho = trecho.fim - trecho.inicio;
      const forma = new THREE.Shape();
      forma.moveTo(0, 0);
      forma.lineTo(larguraTrecho, 0);
      forma.lineTo(larguraTrecho, geometria.altura);
      forma.lineTo(0, geometria.altura);
      forma.closePath();
      for (const abertura of aberturas) {
        const vazio = abertura.geometriaEspacial;
        if (!vazio) continue;
        const inicio = Math.max(vazio.x, trecho.inicio);
        const fim = Math.min(vazio.x + vazio.comprimento, trecho.fim);
        const base = Math.max(vazio.y, geometria.y);
        const topo = Math.min(vazio.y + vazio.altura, geometria.y + geometria.altura);
        if (fim - inicio <= 0.002 || topo <= base) continue;
        const furo = new THREE.Path();
        furo.moveTo(inicio - trecho.inicio, base - geometria.y);
        furo.lineTo(inicio - trecho.inicio, topo - geometria.y);
        furo.lineTo(fim - trecho.inicio, topo - geometria.y);
        furo.lineTo(fim - trecho.inicio, base - geometria.y);
        furo.closePath();
        forma.holes.push(furo);
      }
      return new THREE.ExtrudeGeometry(forma, {
        depth: geometria.profundidade,
        bevelEnabled: false,
      }).translate(trecho.inicio - geometria.x, 0, 0);
    });
    const geometriaParede =
      geometrias.length > 1
        ? (mergeGeometries(geometrias) ?? geometrias[0])
        : (geometrias[0] ?? new THREE.BufferGeometry());
    if (geometrias.length > 1) geometrias.forEach((geometriaTrecho) => geometriaTrecho.dispose());
    const corBase = madeira ? 0xb17b4c : cenarioConcreto(material) ? 0xadb6b9 : 0xcdbb9d;
    const malha = new THREE.Mesh(
      geometriaParede,
      new THREE.MeshStandardMaterial({
        color: corBase,
        roughness: madeira ? 0.92 : 0.85,
        side: THREE.DoubleSide,
      }),
    );
    malha.position.set(geometria.x, geometria.y, geometria.z);
    this.registrarMalha(elemento, malha, corBase);
  }

  private adicionarContornoAbertura(
    elemento: ElementoCena,
    geometria: GeometriaEspacialCena,
  ): void {
    if (!this.scene) return;
    const janela = /(^|:)janela-/.test(elemento.id);
    const larguraAro = Math.min(0.075, geometria.comprimento * 0.12, geometria.altura * 0.08);
    const profundidadeAro = Math.min(0.07, geometria.profundidade * 0.65);
    const profundidadePainel = Math.max(0.012, Math.min(0.04, geometria.profundidade * 0.45));
    const centroZ = geometria.z + geometria.profundidade / 2;
    const adicionarPeca = (
      largura: number,
      altura: number,
      profundidade: number,
      x: number,
      y: number,
      z: number,
      cor: number,
      rugosidade = 0.72,
    ): THREE.Mesh => {
      const peca = new THREE.Mesh(
        new THREE.BoxGeometry(largura, altura, profundidade),
        new THREE.MeshStandardMaterial({
          color: cor,
          roughness: rugosidade,
          transparent: janela && cor === 0x8bcddd,
          opacity: janela && cor === 0x8bcddd ? 0.72 : 1,
        }),
      );
      peca.position.set(x, y, z);
      peca.castShadow = true;
      this.adicionarObjeto(peca);
      return peca;
    };
    const corAro = cenarioMadeira(elemento.materialConjunto ?? this.configuracao.material)
      ? 0x70482d
      : 0xf0e4d0;
    const larguraInterior = Math.max(0.01, geometria.comprimento - larguraAro * 2);
    const alturaInterior = Math.max(0.01, geometria.altura - larguraAro * 2);
    const base = geometria.y + geometria.altura / 2;
    const aroEsquerdo = adicionarPeca(
      larguraAro,
      geometria.altura,
      profundidadeAro,
      geometria.x + larguraAro / 2,
      base,
      centroZ,
      corAro,
    );
    const aroDireito = adicionarPeca(
      larguraAro,
      geometria.altura,
      profundidadeAro,
      geometria.x + geometria.comprimento - larguraAro / 2,
      base,
      centroZ,
      corAro,
    );
    const aroSuperior = adicionarPeca(
      larguraInterior,
      larguraAro,
      profundidadeAro,
      geometria.x + geometria.comprimento / 2,
      geometria.y + geometria.altura - larguraAro / 2,
      centroZ,
      corAro,
    );
    [aroEsquerdo, aroDireito, aroSuperior].forEach((peca) => {
      peca.userData['decorativa'] = true;
    });
    let painel: THREE.Mesh;
    if (janela) {
      const aroInferior = adicionarPeca(
        larguraInterior,
        larguraAro,
        profundidadeAro,
        geometria.x + geometria.comprimento / 2,
        geometria.y + larguraAro / 2,
        centroZ,
        corAro,
      );
      aroInferior.userData['decorativa'] = true;
      painel = adicionarPeca(
        larguraInterior,
        alturaInterior,
        profundidadePainel,
        geometria.x + geometria.comprimento / 2,
        base,
        centroZ,
        0x8bcddd,
        0.2,
      );
      const montante = adicionarPeca(
        Math.max(0.018, larguraAro * 0.55),
        alturaInterior,
        profundidadePainel * 1.2,
        geometria.x + geometria.comprimento / 2,
        base,
        centroZ + profundidadePainel / 2,
        corAro,
      );
      const travessa = adicionarPeca(
        larguraInterior,
        Math.max(0.018, larguraAro * 0.55),
        profundidadePainel * 1.2,
        geometria.x + geometria.comprimento / 2,
        base,
        centroZ + profundidadePainel / 2,
        corAro,
      );
      montante.userData['decorativa'] = true;
      travessa.userData['decorativa'] = true;
    } else {
      painel = adicionarPeca(
        larguraInterior,
        alturaInterior,
        profundidadePainel,
        geometria.x + geometria.comprimento / 2,
        base,
        centroZ,
        0x79533f,
      );
      const puxador = new THREE.Mesh(
        new THREE.SphereGeometry(Math.max(0.018, larguraAro * 0.48), 12, 8),
        new THREE.MeshStandardMaterial({ color: 0xd7c18b, metalness: 0.72, roughness: 0.28 }),
      );
      puxador.position.set(
        geometria.x + geometria.comprimento * 0.8,
        base,
        centroZ + profundidadePainel / 2,
      );
      this.adicionarObjeto(puxador);
    }
    this.registrarMalha(elemento, painel, janela ? 0x8bcddd : 0x79533f);
  }

  private adicionarVolume(elemento: ElementoCena, geometria: GeometriaEspacialCena): void {
    const madeira = cenarioMadeira(elemento.materialConjunto ?? this.configuracao.material);
    if (
      madeira &&
      elemento.transformacaoConjunto &&
      elemento.tipo === 'VIGA' &&
      /(^|:)(baldrame|frechal)-/.test(elemento.id)
    )
      geometria = encaixarElementoMadeira(
        geometria,
        elemento.transformacaoConjunto,
        this.cena.elementos.filter((item) => item.tipo === 'PILAR'),
      );
    const corBase = corElemento(elemento, false, madeira);
    const corrigirContatoParedeViga = elemento.tipo === 'VIGA' && !madeira;
    const material = new THREE.MeshStandardMaterial({
      color: corBase,
      roughness: 0.75,
      transparent: geometria.esquematica,
      opacity: geometria.esquematica ? 0.68 : 1,
      depthWrite: !geometria.esquematica,
      // Desempata as faces coplanares no encontro entre a base da parede e o topo da viga.
      polygonOffset: corrigirContatoParedeViga,
      polygonOffsetFactor: corrigirContatoParedeViga ? -1 : 0,
      polygonOffsetUnits: corrigirContatoParedeViga ? -1 : 0,
    });
    const lajeRecortada = elemento.tipo === 'LAJE' && elemento.recortesPlanta;
    const malha = new THREE.Mesh(
      lajeRecortada
        ? criarGeometriaLajeRecortada(
            {
              inicioX: geometria.x,
              fimX: geometria.x + geometria.comprimento,
              inicioZ: geometria.z,
              fimZ: geometria.z + geometria.profundidade,
            },
            geometria.y,
            geometria.altura,
            elemento.recortesPlanta!,
          )
        : new THREE.BoxGeometry(geometria.comprimento, geometria.altura, geometria.profundidade),
      material,
    );
    if (!lajeRecortada)
      malha.position.set(
        geometria.x + geometria.comprimento / 2,
        geometria.y + geometria.altura / 2,
        geometria.z + geometria.profundidade / 2,
      );
    this.registrarMalha(elemento, malha, corBase);
  }

  private registrarMalha(elemento: ElementoCena, malha: THREE.Object3D, corBase: number): void {
    if (!this.scene) return;
    malha.userData['elementoCenaId'] = elemento.id;
    malha.userData['corBase'] = corBase;
    this.adicionarObjeto(malha);
    this.malhasSelecionaveis.push(malha);
    if (elemento.tipo === 'LAJE') {
      malha.visible = this.lajeVisivel;
      this.malhasLaje.push(malha);
    }
  }

  private adicionarObjeto(objeto: THREE.Object3D): void {
    (this.grupoParedeAtual ?? this.scene)?.add(objeto);
  }
}

function corElemento(elemento: ElementoCena, selecionado: boolean, madeira: boolean): number {
  if (selecionado) return 0x147d64;
  if (madeira) {
    if (elemento.tipo === 'PILAR') return 0x765032;
    if (elemento.tipo === 'VIGA') return 0x90613b;
    if (elemento.tipo === 'LAJE') return 0xc89a64;
  }
  switch (elemento.tipo) {
    case 'VERGA':
    case 'CONTRAVERGA':
      return 0xd9903d;
    case 'VIGA':
      return 0x687d76;
    case 'PILAR':
      return 0x596970;
    case 'APOIO':
      return 0x899b94;
    case 'LAJE':
      return 0xa9c0b9;
    default:
      return 0x9b744d;
  }
}

function cenarioMadeira(material: string): boolean {
  return /madeira|arauc[aá]ria|t[aá]bua/i.test(material);
}

function cenarioConcreto(material: string): boolean {
  return /concreto|cimento/i.test(material);
}
