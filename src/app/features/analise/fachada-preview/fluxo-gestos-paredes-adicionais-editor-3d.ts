import * as THREE from 'three';
import type { ParedeAdicionalProjeto } from '../../../core/api/perfis-locais.service';
import {
  aplicarMovimentoAberturaAdicionalEditor3d,
  cancelarGestoAberturaAdicionalEditor3d,
  iniciarGestoAberturaAdicionalEditor3d,
  type GestoAberturaAdicionalEditor3d,
} from './gesto-abertura-adicional-editor-3d';
import {
  atualizarGestoRedimensionamentoParedeAdicionalEditor3d,
  finalizarGestoRedimensionamentoParedeAdicionalEditor3d,
  iniciarGestoRedimensionamentoParedeAdicionalEditor3d,
  type GestoRedimensionamentoParedeAdicionalEditor3d,
} from './gesto-redimensionamento-parede-adicional-editor';
import { lajeParaEncaixeEditor } from './geometria-pilares-adicionais-editor';
import type { ModeloFachadaPreview } from './projetar-fachada';
import { resolverSolturaAberturaAdicional } from './gestos-editor-3d';
import type { AcaoEditor3d } from './acoes-editor-fachada-3d';
import { encaixarDeslocamentoParedeAdicional } from './encaixe-paredes';

export interface ContextoFluxoGestosParedesAdicionaisEditor3d {
  modelo(): ModeloFachadaPreview;
  paredes(): ParedeAdicionalProjeto[];
  faixasPilaresCompartilhados?(paredeId: number): Array<{ inicio: number; fim: number }>;
  nivelInferiorLaje(): number;
  hit(evento: MouseEvent): THREE.Intersection | null;
  intersectarParede(evento: MouseEvent, parede: THREE.Mesh): THREE.Vector3 | null;
  intersectarPlanoTransformado(
    evento: MouseEvent,
    plano: THREE.Plane,
    inversa: THREE.Matrix4,
  ): THREE.Vector3 | null;
  selecionarParede(id: number): void;
  definirParedeSelecionada(parede: ParedeAdicionalProjeto): void;
  aplicarSelecaoParedes(): void;
  capturar(evento: PointerEvent): void;
  soltar(evento: PointerEvent): void;
  definirArrastando(valor: boolean): void;
  definirEncaixe(valor: string): void;
  definirAlturaReferencia(valor: string): void;
  definirNivelLaje(valor: boolean): void;
  definirProfundidadeLaje(valor: boolean): void;
  habilitarControles(): void;
  renderizar(): void;
  emitirPosicaoAbertura(posicao: { indice: number; centro: number; base: number }): void;
  emitirDimensoes(dimensoes: {
    alvo: 'PAREDE' | 'ABERTURA';
    indice: number | null;
    largura: number;
    altura: number;
  }): void;
  agendarReconstrucao(podeReconstruir?: () => boolean): void;
  emitirParedes?(paredes: ParedeAdicionalProjeto[]): void;
}

interface GestoMoverParedeAdicionalEditor3d {
  parede: THREE.Mesh;
  dados: ParedeAdicionalProjeto;
  plano: THREE.Plane;
  inicio: THREE.Vector3;
  posicaoInicial: THREE.Vector3;
}

/** Possui os ciclos de interação específicos das paredes e aberturas adicionais. */
export class FluxoGestosParedesAdicionaisEditor3d {
  private gestoAbertura: GestoAberturaAdicionalEditor3d | null = null;
  private gestoParede: GestoRedimensionamentoParedeAdicionalEditor3d | null = null;
  private gestoMoverParede: GestoMoverParedeAdicionalEditor3d | null = null;

  constructor(private readonly contexto: ContextoFluxoGestosParedesAdicionaisEditor3d) {}

  get aberturaAtiva(): boolean {
    return this.gestoAbertura !== null;
  }
  get paredeAtiva(): boolean {
    return this.gestoParede !== null || this.gestoMoverParede !== null;
  }

  limpar(): void {
    this.gestoAbertura = null;
    this.gestoParede = null;
    this.gestoMoverParede = null;
  }

  iniciarMovimentoParede(evento: PointerEvent, id: number): void {
    const contexto = this.contexto;
    const hit = contexto.hit(evento);
    const parede =
      hit?.object instanceof THREE.Mesh
        ? hit.object
        : hit?.object.parent instanceof THREE.Mesh
          ? hit.object.parent
          : null;
    const dados = contexto.paredes().find((item) => item.id === id);
    if (!parede || !dados) return;
    const plano = new THREE.Plane(new THREE.Vector3(0, 1, 0), -dados.baseY);
    const inicio = contexto.intersectarPlanoTransformado(evento, plano, new THREE.Matrix4());
    if (!inicio) return;
    contexto.definirParedeSelecionada(dados);
    contexto.aplicarSelecaoParedes();
    contexto.selecionarParede(id);
    this.gestoMoverParede = {
      parede,
      dados,
      plano,
      inicio,
      posicaoInicial: parede.position.clone(),
    };
    contexto.definirArrastando(true);
    contexto.capturar(evento);
  }

  iniciarRedimensionamentoParede(evento: PointerEvent, id: number): void {
    const contexto = this.contexto;
    const parede = contexto.hit(evento)?.object.parent;
    const dados = contexto.paredes().find((item) => item.id === id);
    if (!(parede instanceof THREE.Mesh) || !dados) return;
    parede.updateWorldMatrix(true, false);
    const inversa = parede.matrixWorld.clone().invert();
    const normal = new THREE.Vector3(0, 0, 1).transformDirection(parede.matrixWorld);
    const origem = parede.localToWorld(new THREE.Vector3(0, 0, 0));
    const plano = new THREE.Plane().setFromNormalAndCoplanarPoint(normal, origem);
    const ponto = contexto.intersectarPlanoTransformado(evento, plano, inversa);
    if (!ponto) return;
    contexto.definirParedeSelecionada(dados);
    contexto.aplicarSelecaoParedes();
    contexto.selecionarParede(id);
    this.gestoParede = iniciarGestoRedimensionamentoParedeAdicionalEditor3d(
      parede,
      dados,
      ponto,
      inversa,
      plano,
    );
    contexto.definirNivelLaje(false);
    contexto.definirProfundidadeLaje(false);
    contexto.definirAlturaReferencia('');
    contexto.capturar(evento);
  }

  iniciarGestoAbertura(
    evento: PointerEvent,
    acao: Extract<
      AcaoEditor3d,
      { tipo: 'ABERTURA_ADICIONAL' | 'REDIMENSIONAR_ABERTURA_ADICIONAL' }
    >,
  ): void {
    const contexto = this.contexto;
    contexto.selecionarParede(acao.id);
    const hit = contexto.hit(evento);
    const grupo = hit?.object.parent;
    const parede = grupo?.parent;
    const dados = contexto.paredes().find((item) => item.id === acao.id);
    if (!(grupo instanceof THREE.Group) || !(parede instanceof THREE.Mesh) || !dados) return;
    const ponto = contexto.intersectarParede(evento, parede);
    if (!ponto) return;
    this.gestoAbertura = iniciarGestoAberturaAdicionalEditor3d(
      dados,
      acao.indice,
      ponto,
      acao.tipo === 'ABERTURA_ADICIONAL' ? 'MOVER' : 'REDIMENSIONAR',
      parede,
      grupo,
    );
    if (this.gestoAbertura) contexto.capturar(evento);
  }

  mover(evento: PointerEvent): void {
    const contexto = this.contexto;
    if (this.gestoMoverParede) {
      const gesto = this.gestoMoverParede;
      const ponto = contexto.intersectarPlanoTransformado(evento, gesto.plano, new THREE.Matrix4());
      if (!ponto) return;
      const modelo = contexto.modelo();
      const encaixe = encaixarDeslocamentoParedeAdicional(
        gesto.dados,
        ponto.x - gesto.inicio.x,
        ponto.z - gesto.inicio.z,
        contexto.paredes(),
        { comprimento: modelo.comprimentoParede, espessura: modelo.espessuraMetros },
      );
      gesto.parede.position.x = gesto.posicaoInicial.x + encaixe.deltaX;
      gesto.parede.position.z = gesto.posicaoInicial.z + encaixe.deltaZ;
      contexto.definirEncaixe(encaixe.guia);
      contexto.renderizar();
      return;
    }
    if (this.gestoAbertura) {
      const ponto = contexto.intersectarParede(evento, this.gestoAbertura.parede);
      if (
        !ponto ||
        !aplicarMovimentoAberturaAdicionalEditor3d(
          this.gestoAbertura,
          ponto,
          contexto.faixasPilaresCompartilhados?.(this.gestoAbertura.dadosParede.id) ?? [],
        )
      )
        return;
      contexto.renderizar();
      return;
    }
    const gesto = this.gestoParede;
    if (!gesto) return;
    const ponto = contexto.intersectarPlanoTransformado(evento, gesto.plano, gesto.inversaInicial);
    if (!ponto) return;
    const modelo = contexto.modelo();
    const previa = atualizarGestoRedimensionamentoParedeAdicionalEditor3d(
      gesto,
      ponto,
      { comprimento: modelo.comprimentoParede, espessura: modelo.espessuraMetros },
      contexto.paredes(),
      lajeParaEncaixeEditor(modelo, contexto.nivelInferiorLaje()),
    );
    contexto.definirProfundidadeLaje(previa.bordaLajeAtiva);
    contexto.definirEncaixe(previa.guiaComprimento);
    contexto.definirAlturaReferencia(previa.guiaAltura);
    contexto.definirNivelLaje(previa.nivelLajeAtivo);
    contexto.renderizar();
  }

  finalizarAbertura(evento: PointerEvent): void {
    const contexto = this.contexto;
    const gesto = this.gestoAbertura;
    if (!gesto) return;
    const intencoes = resolverSolturaAberturaAdicional(gesto);
    this.gestoAbertura = null;
    contexto.soltar(evento);
    if (intencoes.posicao) contexto.emitirPosicaoAbertura(intencoes.posicao);
    if (intencoes.dimensoes) contexto.emitirDimensoes(intencoes.dimensoes);
    if (intencoes.reconstruirCena) contexto.agendarReconstrucao(() => !this.gestoAbertura);
  }

  finalizarParede(evento: PointerEvent): void {
    const contexto = this.contexto;
    if (this.gestoMoverParede) {
      const gesto = this.gestoMoverParede;
      this.gestoMoverParede = null;
      contexto.definirEncaixe('');
      contexto.soltar(evento);
      const dx = gesto.parede.position.x - gesto.posicaoInicial.x;
      const dz = gesto.parede.position.z - gesto.posicaoInicial.z;
      if (Math.abs(dx) > 0.001 || Math.abs(dz) > 0.001) {
        contexto.emitirParedes?.(
          contexto.paredes().map((parede) =>
            parede.id !== gesto.dados.id
              ? parede
              : {
                  ...parede,
                  inicioX: parede.inicioX + dx,
                  fimX: parede.fimX + dx,
                  inicioZ: parede.inicioZ + dz,
                  fimZ: parede.fimZ + dz,
                },
          ),
        );
      }
      return;
    }
    const gesto = this.gestoParede;
    if (!gesto) return;
    this.gestoParede = null;
    contexto.definirEncaixe('');
    contexto.definirNivelLaje(false);
    contexto.definirProfundidadeLaje(false);
    contexto.definirAlturaReferencia('');
    contexto.soltar(evento);
    const modelo = contexto.modelo();
    const dimensoes = finalizarGestoRedimensionamentoParedeAdicionalEditor3d(
      gesto,
      { comprimento: modelo.comprimentoParede, espessura: modelo.espessuraMetros },
      contexto.paredes(),
      lajeParaEncaixeEditor(modelo, contexto.nivelInferiorLaje()),
    );
    if (
      Math.abs(dimensoes.comprimento - gesto.comprimento) > 0.001 ||
      Math.abs(dimensoes.altura - gesto.altura) > 0.001
    ) {
      contexto.emitirDimensoes({
        alvo: 'PAREDE',
        indice: null,
        largura: dimensoes.comprimento,
        altura: dimensoes.altura,
      });
      contexto.agendarReconstrucao();
    }
  }

  cancelarAbertura(): void {
    const contexto = this.contexto;
    if (!this.gestoAbertura) return;
    cancelarGestoAberturaAdicionalEditor3d(this.gestoAbertura);
    this.gestoAbertura = null;
    contexto.definirArrastando(false);
    contexto.habilitarControles();
    contexto.renderizar();
  }

  cancelarParede(): void {
    const contexto = this.contexto;
    if (this.gestoMoverParede) {
      this.gestoMoverParede.parede.position.copy(this.gestoMoverParede.posicaoInicial);
      this.gestoMoverParede = null;
      contexto.definirEncaixe('');
      contexto.definirArrastando(false);
      contexto.habilitarControles();
      contexto.renderizar();
      return;
    }
    if (!this.gestoParede) return;
    this.gestoParede.parede.scale.set(1, 1, 1);
    this.gestoParede = null;
    contexto.definirEncaixe('');
    contexto.definirNivelLaje(false);
    contexto.definirProfundidadeLaje(false);
    contexto.definirAlturaReferencia('');
    contexto.definirArrastando(false);
    contexto.habilitarControles();
    contexto.renderizar();
  }
}
