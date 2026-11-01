import * as THREE from 'three';
import type { ParedeAdicionalProjeto } from '../../../core/api/perfis-locais.service';
import type { ModeloFachadaPreview } from './projetar-fachada';
import type { AlteracaoPendente3d } from './gestos-editor-3d';
import { EstadoCenaEditorFachada3d } from './estado-cena-editor-fachada-3d';
import type { FluxoInsercaoParedeEditor3d } from './fluxo-insercao-parede-editor-3d';
import { atualizarGeometriaTemporariaEditor } from './atualizar-geometria-temporaria-editor';

interface ContextoFluxoReconstrucaoCenaEditor3d {
  obterCena(): THREE.Scene | undefined;
  obterModelo(): ModeloFachadaPreview;
  obterParedes(): ParedeAdicionalProjeto[];
  obterAnisotropia(): number;
  lajeVisivel(): boolean;
  gestoAberturaAdicionalAtivo(): boolean;
  aoMudarContexto(): void;
  aplicarSelecaoAberturas(): void;
  aplicarSelecaoParedes(): void;
  posicionarCamera(forcar: boolean): void;
  atualizarTamanho(): void;
  obterMalhaParedePrincipal(): THREE.Mesh | undefined;
  obterAlteracaoGestoPrincipal(): AlteracaoPendente3d | null;
}

/** Coordena a reconstrução da cena e a atualização geométrica transitória durante um gesto. */
export class FluxoReconstrucaoCenaEditor3d {
  private assinatura = '';
  private contextoAnterior: string | null = null;
  private geometriaTemporariaPendente = false;

  constructor(
    private readonly estadoCena: EstadoCenaEditorFachada3d,
    private readonly fluxoInsercaoParede: FluxoInsercaoParedeEditor3d,
    private readonly contexto: ContextoFluxoReconstrucaoCenaEditor3d,
  ) {}

  reconstruirSeNecessario(): void {
    const modelo = this.contexto.obterModelo();
    const paredes = this.contexto.obterParedes();
    const assinatura = JSON.stringify([modelo, paredes]);
    if (
      !this.contexto.obterCena() ||
      assinatura === this.assinatura ||
      this.contexto.gestoAberturaAdicionalAtivo()
    )
      return;
    this.reconstruir(paredes);
  }

  reconstruir(paredes = this.contexto.obterParedes()): void {
    const cena = this.contexto.obterCena();
    if (!cena) return;
    const modelo = this.contexto.obterModelo();
    if (this.contextoAnterior !== null && modelo.contextoProjeto !== this.contextoAnterior)
      this.contexto.aoMudarContexto();
    this.contextoAnterior = modelo.contextoProjeto;
    this.assinatura = JSON.stringify([modelo, paredes]);
    this.fluxoInsercaoParede.limparPrevia();
    this.geometriaTemporariaPendente = false;
    this.estadoCena.reconstruir(
      cena,
      modelo,
      paredes,
      this.contexto.obterAnisotropia(),
      this.contexto.lajeVisivel(),
    );
    this.contexto.aplicarSelecaoAberturas();
    this.contexto.aplicarSelecaoParedes();
    this.contexto.posicionarCamera(false);
    this.contexto.atualizarTamanho();
    this.fluxoInsercaoParede.desenharPreviaAtual();
  }

  marcarGeometriaTemporariaPendente(): void {
    this.geometriaTemporariaPendente = true;
  }

  atualizarGeometriaTemporaria(): void {
    const malha = this.contexto.obterMalhaParedePrincipal();
    const alteracao = this.contexto.obterAlteracaoGestoPrincipal();
    if (!this.geometriaTemporariaPendente || !malha || !alteracao) return;
    this.geometriaTemporariaPendente = false;
    atualizarGeometriaTemporariaEditor(malha, this.contexto.obterModelo(), alteracao);
  }
}
