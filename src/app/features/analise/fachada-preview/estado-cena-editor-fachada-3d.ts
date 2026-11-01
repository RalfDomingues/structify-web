import * as THREE from 'three';
import type { ParedeAdicionalProjeto } from '../../../core/api/perfis-locais.service';
import { construirConteudoCenaEditorFachada } from './construir-conteudo-cena-editor-fachada';
import { criarAlcaEditorFachada3d } from './criar-alca-editor-fachada-3d';
import { criarMalhaParedeAdicionalEditor } from './criar-malha-parede-adicional-editor';
import { descartarRecursosMalhasEditor } from './recursos-cena-editor';
import {
  prepararPilaresCompartilhadosEditor,
  secoesPilaresSobLajeEditor,
  type EncontroPilarEditor,
  type FaixaPilarEditor,
  type PilaresAdicionaisEditor,
} from './preparar-pilares-compartilhados-editor';
import {
  posicaoPilarAdicionalEditor,
  pilarCobreVisualmenteEditor,
} from './geometria-pilares-adicionais-editor';
import type { ModeloFachadaPreview } from './projetar-fachada';
import type { ResultadoConteudoCenaEditorFachada } from './construir-conteudo-cena-editor-fachada';
import { faixasPilaresEditorFachada } from './gesto-insercao-parede-editor-3d';

/** Possui as malhas interativas e reconstrói o conteúdo gráfico da fachada. */
export class EstadoCenaEditorFachada3d {
  readonly objetosInterativos: THREE.Object3D[] = [];
  readonly gruposAberturas = new Map<number, THREE.Group>();
  readonly paineisAberturas = new Map<number, THREE.Mesh>();
  grupoModelo?: THREE.Group;
  lajeMalha?: THREE.Mesh;
  paredeMalha?: THREE.Mesh;

  readonly configuracoesPilaresAdicionais = new Map<number, PilaresAdicionaisEditor>();
  private faixasPilaresPrincipais: FaixaPilarEditor[] = [];
  private indicesPilaresPrincipaisCompartilhados = new Set<number>();
  readonly encontrosPilares: EncontroPilarEditor[] = [];

  prepararPilaresCompartilhados(
    modelo: ModeloFachadaPreview,
    paredes: ParedeAdicionalProjeto[],
  ): void {
    const resultado = prepararPilaresCompartilhadosEditor(
      modelo,
      paredes,
      posicaoPilarAdicionalEditor,
    );
    this.faixasPilaresPrincipais = resultado.faixasPrincipais;
    this.indicesPilaresPrincipaisCompartilhados = resultado.indicesPrincipaisCompartilhados;
    this.configuracoesPilaresAdicionais.clear();
    resultado.configuracoesAdicionais.forEach((configuracao, id) =>
      this.configuracoesPilaresAdicionais.set(id, configuracao),
    );
    this.encontrosPilares.splice(0, this.encontrosPilares.length, ...resultado.encontros);
  }

  private construirConteudo(
    cena: THREE.Scene,
    modelo: ModeloFachadaPreview,
    paredes: ParedeAdicionalProjeto[],
    anisotropia: number,
    lajeVisivel: boolean,
  ): void {
    const obsoletos = [...cena.children].filter((objeto) => !objeto.userData['fixo']);
    obsoletos.forEach((objeto) => cena.remove(objeto));
    descartarRecursosMalhasEditor(obsoletos);
    this.objetosInterativos.length = 0;
    this.gruposAberturas.clear();
    this.paineisAberturas.clear();
    this.paredeMalha = undefined;
    const conteudo: ResultadoConteudoCenaEditorFachada = construirConteudoCenaEditorFachada({
      cena,
      modelo,
      paredesAdicionais: paredes,
      anisotropia,
      faixasPilaresPrincipais: this.faixasPilaresPrincipais,
      indicesPilaresCompartilhados: this.indicesPilaresPrincipaisCompartilhados,
      encontrosPilares: this.encontrosPilares,
      lajeVisivel,
      criarMalhaParedeAdicional: (parede) =>
        this.criarMalhaParedeAdicional(parede, modelo, paredes, anisotropia),
      criarAlca: criarAlcaEditorFachada3d,
      secoesPilaresSobLaje: (alvos, alturaLaje) =>
        this.secoesPilaresSobLaje(modelo, alvos, alturaLaje),
    });
    this.grupoModelo = conteudo.grupoModelo;
    this.paredeMalha = conteudo.paredeMalha;
    this.lajeMalha = conteudo.lajeMalha;
    this.objetosInterativos.push(...conteudo.objetosInterativos);
    conteudo.gruposAberturas.forEach((grupo, indice) => this.gruposAberturas.set(indice, grupo));
    conteudo.paineisAberturas.forEach((painel, indice) =>
      this.paineisAberturas.set(indice, painel),
    );
  }

  reconstruir(
    cena: THREE.Scene,
    modelo: ModeloFachadaPreview,
    paredes: ParedeAdicionalProjeto[],
    anisotropia: number,
    lajeVisivel: boolean,
  ): void {
    this.prepararPilaresCompartilhados(modelo, paredes);
    this.construirConteudo(cena, modelo, paredes, anisotropia, lajeVisivel);
  }

  limpar(cena?: THREE.Scene): void {
    if (cena) descartarRecursosMalhasEditor([cena]);
    this.grupoModelo = undefined;
    this.lajeMalha = undefined;
    this.paredeMalha = undefined;
    this.objetosInterativos.length = 0;
    this.gruposAberturas.clear();
    this.paineisAberturas.clear();
    this.configuracoesPilaresAdicionais.clear();
    this.faixasPilaresPrincipais = [];
    this.indicesPilaresPrincipaisCompartilhados.clear();
    this.encontrosPilares.length = 0;
  }

  criarMalhaParedeAdicional(
    parede: ParedeAdicionalProjeto,
    modelo: ModeloFachadaPreview,
    paredes: ParedeAdicionalProjeto[],
    anisotropia: number,
  ): THREE.Mesh {
    return criarMalhaParedeAdicionalEditor(parede, {
      modelo: () => modelo,
      paredesAdicionais: () => paredes,
      configuracoesPilaresAdicionais: this.configuracoesPilaresAdicionais,
      faixasPilares: () => faixasPilaresEditorFachada(modelo),
      posicaoPilarAdicional: posicaoPilarAdicionalEditor,
      pilarCobreVisualmente: pilarCobreVisualmenteEditor,
      anisotropiaMaxima: () => anisotropia,
      registrarObjetoInterativo: (objeto) => this.objetosInterativos.push(objeto),
      criarAlca: criarAlcaEditorFachada3d,
    });
  }

  secoesPilaresSobLaje(
    modelo: ModeloFachadaPreview,
    paredes: ParedeAdicionalProjeto[],
    alturaLaje: number,
  ) {
    return secoesPilaresSobLajeEditor(
      modelo,
      paredes,
      this.faixasPilaresPrincipais,
      this.configuracoesPilaresAdicionais,
      alturaLaje,
    );
  }
}
