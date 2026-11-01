import * as THREE from 'three';
import type { ParedeAdicionalProjeto } from '../../../core/api/perfis-locais.service';
import {
  aberturasParedeAdicional,
  comprimentoParedeAdicional,
  contextoAberturasParedeAdicional,
  reservaAberturaParedeAdicional,
} from '../casa/geometria-parede-adicional';
import { criarGeometriaParedeEditor } from './geometria-parede-editor';
import { criarTexturaParedeEditor } from './textura-parede-editor';
import { converterParaMetros } from '../../../shared/unidades/comprimento';
import type { ModeloFachadaPreview } from './projetar-fachada';
import type { AcaoEditor3d } from './acoes-editor-fachada-3d';
import {
  pilarNoPlano,
  type PilarNoPlano,
} from '../../exploracao/modelo-cena/pilares-compartilhados';

type FaixaPilarEditor = { inicio: number; fim: number };
type ConfiguracaoPilaresAdicionais = { faixas: FaixaPilarEditor[]; compartilhados: Set<number> };

interface ContextoCriarMalhaParedeAdicional {
  modelo: () => ModeloFachadaPreview;
  paredesAdicionais: () => ParedeAdicionalProjeto[];
  configuracoesPilaresAdicionais: Map<number, ConfiguracaoPilaresAdicionais>;
  faixasPilares: () => FaixaPilarEditor[];
  posicaoPilarAdicional: (parede: ParedeAdicionalProjeto, faixa: FaixaPilarEditor) => PilarNoPlano;
  pilarCobreVisualmente: (existente: PilarNoPlano, candidato: PilarNoPlano) => boolean;
  anisotropiaMaxima: () => number;
  registrarObjetoInterativo: (objeto: THREE.Object3D) => void;
  criarAlca: (x: number, y: number, z: number, acao: AcaoEditor3d) => THREE.Mesh;
}

export function criarMalhaParedeAdicionalEditor(
  parede: ParedeAdicionalProjeto,
  context: ContextoCriarMalhaParedeAdicional,
): THREE.Mesh {
  const comprimento = comprimentoParedeAdicional(parede);
  const altura = parede.altura;
  const espessura = parede.espessura;
  const aberturas = aberturasParedeAdicional(parede);
  const viga = parede.valores?.['viga'] as Record<string, unknown> | undefined;
  const medida = (valor: unknown, unidade: unknown): number =>
    typeof valor === 'number' && Number.isFinite(valor)
      ? converterParaMetros(valor, unidade === 'mm' || unidade === 'cm' ? unidade : 'm')
      : 0;
  const configuracao = context.configuracoesPilaresAdicionais.get(parede.id);
  const faixasPilares =
    configuracao?.faixas ?? contextoAberturasParedeAdicional(parede).faixasPilares;
  const existentes: PilarNoPlano[] = context.faixasPilares().map((faixa) =>
    pilarNoPlano({
      x: faixa.inicio,
      y: 0,
      z: -context.modelo().espessuraMetros / 2,
      comprimento: faixa.fim - faixa.inicio,
      altura: context.modelo().alturaParede,
      profundidade: context.modelo().espessuraMetros,
      esquematica: false,
    }),
  );
  const anteriores = context.paredesAdicionais().slice(
    0,
    Math.max(
      0,
      context.paredesAdicionais().findIndex((item) => item.id === parede.id),
    ),
  );
  for (const anterior of anteriores) {
    for (const faixa of contextoAberturasParedeAdicional(anterior).faixasPilares) {
      existentes.push(context.posicaoPilarAdicional(anterior, faixa));
    }
  }
  const faixasDesenhadas = faixasPilares
    .map((faixa, indice) => ({ faixa, indice }))
    .filter(
      ({ faixa, indice }) =>
        !configuracao?.compartilhados.has(indice) &&
        !existentes.some((existente) =>
          context.pilarCobreVisualmente(existente, context.posicaoPilarAdicional(parede, faixa)),
        ),
    );
  const pilaresVisuais = faixasPilares.map((faixa, indice) => ({
    indice,
    estilo: {
      left: `${(faixa.inicio / comprimento) * 100}%`,
      width: `${((faixa.fim - faixa.inicio) / comprimento) * 100}%`,
    },
  })) as ModeloFachadaPreview['pilares'];
  const geometria = criarGeometriaParedeEditor(aberturas, pilaresVisuais, {
    comprimentoParede: comprimento,
    alturaParede: altura,
    espessuraMetros: espessura,
  }).translate(0, 0, -espessura / 2);
  const codigoMaterial = parede.valores?.['codigoMaterial'];
  const materialDefinido =
    codigoMaterial === 'BLOCO_CERAMICO' ||
    codigoMaterial === 'BLOCO_CONCRETO' ||
    codigoMaterial === 'TABUA_E_MATA_JUNTA';
  const textura =
    materialDefinido && codigoMaterial !== 'BLOCO_CONCRETO'
      ? criarTexturaParedeEditor(
          codigoMaterial === 'TABUA_E_MATA_JUNTA',
          comprimento,
          altura,
          context.anisotropiaMaxima(),
        )
      : undefined;
  const malha = new THREE.Mesh(
    geometria,
    new THREE.MeshStandardMaterial({
      map: textura,
      color: !materialDefinido
        ? 0xe2b522
        : codigoMaterial === 'BLOCO_CONCRETO'
          ? 0xadb6b9
          : 0xffffff,
      roughness: 0.88,
      side: THREE.DoubleSide,
    }),
  );
  malha.position.set(parede.inicioX, parede.baseY, parede.inicioZ);
  const sentido = Math.sign(
    parede.eixo === 'X' ? parede.fimZ - parede.inicioZ : parede.fimX - parede.inicioX,
  );
  malha.rotation.y =
    parede.eixo === 'X' ? (sentido > 0 ? -Math.PI / 2 : Math.PI / 2) : sentido > 0 ? 0 : Math.PI;
  malha.userData['acao'] = { tipo: 'PAREDE_ADICIONAL', id: parede.id } satisfies AcaoEditor3d;
  malha.userData['pilaresVisuais'] = pilaresVisuais;
  malha.castShadow = true;
  malha.receiveShadow = true;
  for (const { faixa } of faixasDesenhadas) {
    const secao = Math.max(espessura, faixa.fim - faixa.inicio);
    const apoio = new THREE.Mesh(
      new THREE.BoxGeometry(faixa.fim - faixa.inicio, altura, secao),
      new THREE.MeshBasicMaterial({
        color: codigoMaterial === 'TABUA_E_MATA_JUNTA' ? 0x765032 : 0x596970,
      }),
    );
    apoio.position.set((faixa.inicio + faixa.fim) / 2, altura / 2, 0);
    apoio.castShadow = true;
    apoio.receiveShadow = true;
    apoio.userData['acao'] = { tipo: 'PILAR' } satisfies AcaoEditor3d;
    malha.add(apoio);
    context.registrarObjetoInterativo(apoio);
  }
  if (
    viga?.['largura'] != null ||
    viga?.['fck'] != null ||
    viga?.['cargaAdicionalLinear'] != null ||
    viga?.['larguraLaje'] != null ||
    viga?.['espessuraLaje'] != null ||
    (parede.valores?.['pilar'] as Record<string, unknown> | undefined)?.['incluir'] === true
  ) {
    const alturaViga = Math.min(0.22, Math.max(0.12, altura * 0.06));
    const larguraViga =
      viga?.['largura'] == null
        ? espessura
        : Math.max(espessura, medida(viga['largura'], viga['unidadeLargura']));
    const apoio = new THREE.Mesh(
      new THREE.BoxGeometry(comprimento, alturaViga, larguraViga),
      new THREE.MeshStandardMaterial({ color: 0x68767d, roughness: 0.76 }),
    );
    apoio.position.set(comprimento / 2, -alturaViga / 2, 0);
    apoio.castShadow = true;
    apoio.receiveShadow = true;
    apoio.userData['acao'] = { tipo: 'VIGA' } satisfies AcaoEditor3d;
    malha.add(apoio);
    context.registrarObjetoInterativo(apoio);
  }
  for (const abertura of aberturas) {
    const grupo = new THREE.Group();
    grupo.position.set(
      abertura.centroHorizontal - abertura.largura / 2,
      abertura.distanciaPiso,
      espessura / 2 + 0.025,
    );
    malha.add(grupo);
    const painel = new THREE.Mesh(
      new THREE.BoxGeometry(abertura.largura, abertura.altura, 0.04),
      new THREE.MeshStandardMaterial({
        color: abertura.tipo === 'JANELA' ? 0x9bd3e1 : 0x79533f,
        roughness: abertura.tipo === 'JANELA' ? 0.2 : 0.72,
        metalness: abertura.tipo === 'JANELA' ? 0.08 : 0,
        transparent: abertura.tipo === 'JANELA',
        opacity: abertura.tipo === 'JANELA' ? 0.72 : 1,
      }),
    );
    painel.position.set(abertura.largura / 2, abertura.altura / 2, 0);
    painel.castShadow = true;
    painel.userData['acao'] = {
      tipo: 'ABERTURA_ADICIONAL',
      id: parede.id,
      indice: abertura.indiceControle,
    } satisfies AcaoEditor3d;
    grupo.add(painel);
    context.registrarObjetoInterativo(painel);
    const reserva = reservaAberturaParedeAdicional(
      abertura,
      contextoAberturasParedeAdicional(parede),
    );
    const esquerdaReserva = reserva.esquerda - (abertura.centroHorizontal - abertura.largura / 2);
    const direitaReserva = reserva.direita - (abertura.centroHorizontal - abertura.largura / 2);
    const baseReserva = reserva.base - abertura.distanciaPiso;
    const topoReserva = reserva.topo - abertura.distanciaPiso;
    for (const z of [0.012, -espessura - 0.04]) {
      const contorno = new THREE.LineSegments(
        new THREE.BufferGeometry().setFromPoints([
          new THREE.Vector3(esquerdaReserva, baseReserva, z),
          new THREE.Vector3(direitaReserva, baseReserva, z),
          new THREE.Vector3(direitaReserva, baseReserva, z),
          new THREE.Vector3(direitaReserva, topoReserva, z),
          new THREE.Vector3(direitaReserva, topoReserva, z),
          new THREE.Vector3(esquerdaReserva, topoReserva, z),
          new THREE.Vector3(esquerdaReserva, topoReserva, z),
          new THREE.Vector3(esquerdaReserva, baseReserva, z),
        ]),
        new THREE.LineDashedMaterial({ color: 0x176b5b, dashSize: 0.08, gapSize: 0.045 }),
      );
      contorno.computeLineDistances();
      grupo.add(contorno);
    }
    const larguraAro = Math.max(0.035, Math.min(0.075, espessura * 0.38));
    const corAro = codigoMaterial === 'TABUA_E_MATA_JUNTA' ? 0x67472e : 0xf0e4d0;
    const criarAro = (largura: number, alturaAro: number, x: number, y: number, z = 0) => {
      const aro = new THREE.Mesh(
        new THREE.BoxGeometry(largura, alturaAro, 0.07),
        new THREE.MeshStandardMaterial({ color: corAro, roughness: 0.68 }),
      );
      aro.position.set(x, y, z);
      aro.castShadow = true;
      grupo.add(aro);
    };
    criarAro(larguraAro, abertura.altura + 2 * larguraAro, -larguraAro / 2, abertura.altura / 2);
    criarAro(
      larguraAro,
      abertura.altura + 2 * larguraAro,
      abertura.largura + larguraAro / 2,
      abertura.altura / 2,
    );
    criarAro(
      abertura.largura + 2 * larguraAro,
      larguraAro,
      abertura.largura / 2,
      abertura.altura + larguraAro / 2,
    );
    if (abertura.tipo === 'JANELA') {
      criarAro(
        abertura.largura + 2 * larguraAro,
        larguraAro,
        abertura.largura / 2,
        -larguraAro / 2,
      );
      criarAro(
        larguraAro * 0.55,
        abertura.altura,
        abertura.largura / 2,
        abertura.altura / 2,
        0.025,
      );
      criarAro(
        abertura.largura,
        larguraAro * 0.55,
        abertura.largura / 2,
        abertura.altura / 2,
        0.025,
      );
    } else {
      const puxador = new THREE.Mesh(
        new THREE.SphereGeometry(0.035, 12, 8),
        new THREE.MeshStandardMaterial({ color: 0xd7c18b, metalness: 0.75, roughness: 0.25 }),
      );
      puxador.position.set(abertura.largura * 0.82, abertura.altura * 0.48, 0.05);
      grupo.add(puxador);
    }
    const alca = context.criarAlca(abertura.largura, abertura.altura, 0.09, {
      tipo: 'REDIMENSIONAR_ABERTURA_ADICIONAL',
      id: parede.id,
      indice: abertura.indiceControle,
    });
    grupo.add(alca);
    context.registrarObjetoInterativo(alca);
  }
  const alcaParede = context.criarAlca(comprimento, altura, espessura / 2 + 0.09, {
    tipo: 'REDIMENSIONAR_PAREDE_ADICIONAL',
    id: parede.id,
  });
  malha.add(alcaParede);
  context.registrarObjetoInterativo(alcaParede);
  return malha;
}
