import { AbstractControl, FormArray, FormBuilder } from '@angular/forms';
import { signal } from '@angular/core';
import { AberturaRequest, TipoAbertura } from '../../../core/api/analise-geometrica.models';
import { FormularioAnalise, criarFormularioAbertura } from '../formulario-analise/formulario-analise';
import { converterDeMetros, converterParaMetros } from '../../../shared/unidades/comprimento';
import { criarRetanguloAbertura, procurarRegiaoLivre as buscarRegiaoLivre, RetanguloAbertura, PosicaoAberturaLimitada } from './geometria-aberturas';
import {
  criarContextoGeometriaAberturas, dimensoesReservaAbertura, mapearAberturasDoFormulario,
  proporDimensoesRelativas, proporPosicaoAbertura, proporRevalidacaoAbertura, validarInsercaoAbertura,
} from './operacoes-aberturas';

export class EditorAberturas {
  readonly mensagemAberturas = signal('');
  readonly secaoAberturasAberta = signal(false);

  constructor(
    private readonly formulario: FormularioAnalise,
    private readonly formBuilder: FormBuilder,
    private readonly lajeConfigurada: () => boolean,
    private readonly estruturaDeMadeiraSelecionada: () => boolean,
    private readonly visualizacaoParedeValida: () => boolean,
  ) {}

  get aberturas(): FormArray {
    return this.formulario.controls.aberturas;
  }

  adicionarAbertura(tipo: TipoAbertura): void {
    this.secaoAberturasAberta.set(true);
    const aberturaInicial: AberturaRequest = {
      tipo, largura: 0.6, altura: 0.6, quantidade: 1, centroHorizontal: 0, distanciaPiso: 0,
    };
    const paredeValida = this.visualizacaoParedeValida();
    const posicaoInicial = paredeValida
      ? this.procurarRegiaoLivre(this.aberturas.length, aberturaInicial, this.obterRetangulosAberturas())
      : null;
    if (paredeValida && !posicaoInicial) {
      this.mensagemAberturas.set('Não há espaço livre para adicionar outra abertura de 0,60 × 0,60 m.');
      return;
    }

    const controle = this.criarAbertura(tipo);
    controle.patchValue({
      largura: 0.6,
      altura: 0.6,
      centroHorizontal: posicaoInicial ? this.arredondarMedida(posicaoInicial.centro) : null,
      distanciaPiso: tipo === 'JANELA' && posicaoInicial ? this.arredondarMedida(posicaoInicial.base) : null,
    }, { emitEvent: false });
    this.aberturas.push(controle);
    this.registrarControleAbertura(controle);
    this.revalidarPosicaoAbertura(this.aberturas.controls.indexOf(controle));
    this.mensagemAberturas.set('');
  }

  registrarControleAbertura(controle: ReturnType<typeof criarFormularioAbertura>): void {
    for (const campo of ['tipo', 'largura', 'unidadeLargura', 'altura', 'unidadeAltura'] as const) {
      const campoAbertura: AbstractControl = controle.controls[campo];
      campoAbertura.valueChanges.subscribe(() => this.revalidarPosicaoAbertura(this.aberturas.controls.indexOf(controle)));
    }
  }

  inserirAberturaNaPosicao(evento: { tipo: TipoAbertura; centroHorizontal: number; centroVertical: number }): void {
    this.secaoAberturasAberta.set(true);
    const { tipo, centroHorizontal, centroVertical } = evento;
    const abertura: AberturaRequest = { tipo, largura: 0.6, altura: 0.6, quantidade: 1, centroHorizontal: 0, distanciaPiso: 0 };
    const centro = this.arredondarMedida(centroHorizontal);
    const base = tipo === 'PORTA' ? 0 : this.arredondarMedida(centroVertical - abertura.altura / 2);
    if (!this.podeInserirAberturaNoPonto(evento)) {
      this.mensagemAberturas.set(`Não há espaço para inserir ${tipo === 'PORTA' ? 'a porta' : 'a janela'} na posição escolhida.`);
      return;
    }
    const controle = this.criarAbertura(tipo);
    controle.patchValue({
      largura: abertura.largura,
      altura: abertura.altura,
      centroHorizontal: centro,
      distanciaPiso: base,
    }, { emitEvent: false });
    this.aberturas.push(controle);
    this.registrarControleAbertura(controle);
    this.mensagemAberturas.set('');
  }

  podeInserirAberturaNoPonto(evento: { tipo: TipoAbertura; centroHorizontal: number; centroVertical: number }): boolean {
    const abertura: AberturaRequest = { tipo: evento.tipo, largura: 0.6, altura: 0.6, quantidade: 1, centroHorizontal: 0, distanciaPiso: 0 };
    const centro = this.arredondarMedida(evento.centroHorizontal);
    const base = evento.tipo === 'PORTA' ? 0 : this.arredondarMedida(evento.centroVertical - abertura.altura / 2);
    return validarInsercaoAbertura(
      this.criarRetangulo(this.aberturas.length, abertura, centro, base),
      this.obterRetangulosAberturas(), this.contextoGeometriaAberturas(),
    );
  }

  removerAbertura(indice: number): void {
    this.aberturas.removeAt(indice);
    this.mensagemAberturas.set('');
  }

  aplicarDimensoesDoDesenho(alvo: 'PAREDE' | 'ABERTURA', indice: number | null, largura: number, altura: number): void {
    if (alvo === 'PAREDE') {
      const unidadeComprimento = this.formulario.controls.unidadeComprimento.value ?? 'm';
      const unidadeAltura = this.formulario.controls.unidadeAltura.value ?? 'm';
      this.formulario.patchValue({
        comprimento: this.arredondarMedida(converterDeMetros(Math.max(0.01, largura), unidadeComprimento)),
        altura: this.arredondarMedida(converterDeMetros(Math.max(0.01, altura), unidadeAltura)),
      });
      return;
    }

    const controle = indice == null ? null : this.aberturas.at(indice);
    if (!controle) return;
    const unidadeLargura = controle.get('unidadeLargura')?.value ?? 'm';
    const unidadeAltura = controle.get('unidadeAltura')?.value ?? 'm';
    controle.patchValue({
      largura: this.arredondarMedida(converterDeMetros(Math.min(Math.max(0.01, largura), this.comprimentoParedeMetros()), unidadeLargura)),
      altura: this.arredondarMedida(converterDeMetros(Math.min(Math.max(0.01, altura), this.alturaUtilAberturasMetros()), unidadeAltura)),
    });
    controle.get('largura')?.markAsTouched();
    controle.get('altura')?.markAsTouched();
  }

  aplicarAlteracaoDimensoes(evento: {
    alvo: 'PAREDE' | 'ABERTURA'; indice: number | null; largura: number; altura: number; relativo?: boolean;
  }): void {
    if (!evento.relativo) {
      this.aplicarDimensoesDoDesenho(evento.alvo, evento.indice, evento.largura, evento.altura);
      return;
    }
    const abertura = evento.indice == null ? null : this.obterAberturasRequest()[evento.indice];
    const larguraAtual = evento.alvo === 'PAREDE' ? this.comprimentoParedeMetros() : abertura?.largura ?? 0;
    const alturaAtual = evento.alvo === 'PAREDE' ? this.alturaParedeMetros() : abertura?.altura ?? 0;
    const dimensoes = proporDimensoesRelativas(
      { largura: larguraAtual, altura: alturaAtual },
      { largura: evento.largura, altura: evento.altura },
    );
    this.aplicarDimensoesDoDesenho(
      evento.alvo, evento.indice, dimensoes.largura, dimensoes.altura,
    );
  }

  comprimentoParedeMetros(): number {
    const dimensoes = this.formulario.getRawValue();
    return converterParaMetros(dimensoes.comprimento ?? 0.01, dimensoes.unidadeComprimento ?? 'm');
  }

  alturaParedeMetros(): number {
    const dimensoes = this.formulario.getRawValue();
    return converterParaMetros(dimensoes.altura ?? 0.01, dimensoes.unidadeAltura ?? 'm');
  }

  alturaUtilAberturasMetros(): number {
	return this.contextoGeometriaAberturas().alturaUtil;
  }

  arredondarMedida(valor: number): number { return Number(valor.toFixed(3)); }

  preverPosicaoAbertura(indice: number, centroPretendido: number, basePretendida: number): PosicaoAberturaLimitada | null {
    const abertura = this.obterAberturasRequest()[indice];
    if (!abertura) return null;
    return proporPosicaoAbertura(indice, abertura, centroPretendido, basePretendida,
      this.obterRetangulosAberturas(), this.contextoGeometriaAberturas());
  }

  definirPosicaoAbertura(indice: number, centroPretendido: number, basePretendida: number): void {
    const aberturas = this.obterAberturasRequest();
    const abertura = aberturas[indice];
    if (!abertura) return;
    const posicao = this.preverPosicaoAbertura(indice, centroPretendido, basePretendida);
    if (!posicao) {
      this.mensagemAberturas.set('A abertura não pode ocupar essa posição. Ajuste a posição ou as dimensões.');
      return;
    }
    const { centro, base, centroMinimo, centroMaximo, baseMinima, baseMaxima } = posicao;

    const controle = this.aberturas.at(indice);
    controle.get('centroHorizontal')?.setValue(
      Math.min(centroMaximo, Math.max(centroMinimo, this.arredondarMedida(centro))),
    );
    if (abertura.tipo === 'JANELA') {
      const unidade = controle.get('unidadeDistanciaPiso')?.value ?? 'm';
      const baseSegura = Math.min(baseMaxima, Math.max(baseMinima, this.arredondarMedida(base)));
      controle.get('distanciaPiso')?.setValue(converterDeMetros(baseSegura, unidade));
    }
    this.mensagemAberturas.set('');
  }

  revalidarPosicaoAbertura(indice: number): void {
    if (indice < 0 || this.atualizandoPosicaoAbertura) return;
    const aberturaInformada = this.obterAberturasBasicas()[indice];
    const controle = this.aberturas.at(indice);
    if (!aberturaInformada) return;
    const abertura = { ...aberturaInformada, ...dimensoesReservaAbertura(
      aberturaInformada, this.comprimentoParedeMetros(), this.alturaParedeMetros(),
    ) };

    const centroInformado = controle.get('centroHorizontal')?.value as number | null;
    const baseInformada = controle.get('distanciaPiso')?.value as number | null;
    const centroAtual = centroInformado ?? this.centroVisualPadrao(indice);
    const baseAtual = abertura.tipo === 'PORTA'
      ? 0
      : baseInformada == null ? Math.max(0, (this.alturaUtilAberturasMetros() - abertura.altura) / 2) : this.baseAberturaMetros(indice, abertura);
    const outras = this.obterRetangulosVisuaisAberturas().filter((retangulo) => retangulo.indice !== indice);
    const posicao = proporRevalidacaoAbertura(indice, abertura, { centro: centroAtual, base: baseAtual },
      outras, this.contextoGeometriaAberturas());
    if (!posicao) return;

    this.atualizandoPosicaoAbertura = true;
    controle.get('centroHorizontal')?.setValue(this.arredondarMedida(posicao.centro), { emitEvent: false });
    if (abertura.tipo === 'JANELA') {
      const unidade = controle.get('unidadeDistanciaPiso')?.value ?? 'm';
      controle.get('distanciaPiso')?.setValue(
        this.arredondarMedida(converterDeMetros(posicao.base, unidade)),
        { emitEvent: false },
      );
    }
    this.atualizandoPosicaoAbertura = false;
  }

  private procurarRegiaoLivre(indice: number, abertura: AberturaRequest, outras: RetanguloAbertura[]): { centro: number; base: number } | null {
    return buscarRegiaoLivre(indice, abertura, outras, this.contextoGeometriaAberturas());
  }

  private criarRetangulo(indice: number, abertura: AberturaRequest, centro: number, base: number): RetanguloAbertura {
    return criarRetanguloAbertura(indice, abertura, centro, base);
  }

  centroAberturaMetros(indice: number): number {
    return this.aberturas.at(indice).get('centroHorizontal')?.value ?? this.centroVisualPadrao(indice);
  }

  baseAberturaMetros(indice: number, abertura: AberturaRequest): number {
    if (abertura.tipo === 'PORTA') return 0;
    const controle = this.aberturas.at(indice);
    const distancia = controle.get('distanciaPiso')?.value as number | null;
    if (distancia == null) return Math.max(0, (this.alturaUtilAberturasMetros() - abertura.altura) / 2);
    return converterParaMetros(distancia, controle.get('unidadeDistanciaPiso')?.value ?? 'm');
  }

  obterRetangulosAberturas(): RetanguloAbertura[] {
    return this.obterAberturasRequest().map((abertura, indice) => {
      const centro = this.centroAberturaMetros(indice);
      const base = this.baseAberturaMetros(indice, abertura);
      return {
        indice, tipo: abertura.tipo, largura: abertura.largura, altura: abertura.altura,
        esquerda: centro - abertura.largura / 2,
        direita: centro + abertura.largura / 2,
        base,
        topo: base + abertura.altura,
      };
    });
  }

  private obterRetangulosVisuaisAberturas(): RetanguloAbertura[] {
    return this.obterAberturasRequest().map((abertura, indice) => {
      const dimensoes = dimensoesReservaAbertura(
        abertura, this.comprimentoParedeMetros(), this.alturaParedeMetros(),
      );
      return this.criarRetangulo(
        indice,
        { ...abertura, ...dimensoes },
        this.centroAberturaMetros(indice),
        abertura.tipo === 'PORTA' ? 0 : this.baseAberturaMetros(indice, { ...abertura, ...dimensoes }),
      );
    });
  }

  contextoGeometriaAberturas() {
    const dimensoes = this.formulario.getRawValue();
    const viga = this.formulario.controls.viga.getRawValue();
    const pilar = this.formulario.controls.pilar.getRawValue();
    return criarContextoGeometriaAberturas({
      comprimento: dimensoes.comprimento,
      unidadeComprimento: dimensoes.unidadeComprimento,
      altura: dimensoes.altura,
      unidadeAltura: dimensoes.unidadeAltura,
      lajeConfigurada: this.lajeConfigurada(),
      espessuraLaje: viga.espessuraLaje,
      unidadeEspessuraLaje: viga.unidadeEspessuraLaje,
      madeira: this.estruturaDeMadeiraSelecionada(),
      pilarConfigurado: pilar.incluir === true,
      menorDimensaoPilar: pilar.menorDimensao,
      unidadeMenorDimensaoPilar: pilar.unidadeMenorDimensao,
    });
  }

  faixasPilaresConfigurados(): FaixaPilar[] {
    return this.contextoGeometriaAberturas().faixasPilares;
  }

  private centroVisualPadrao(indice: number): number {
    const aberturas = this.obterAberturasBasicas();
    const comprimento = this.comprimentoParedeMetros();
    const larguraOcupada = aberturas.reduce((total, abertura) => total + abertura.largura, 0);
    const espaco = Math.max(0, comprimento - larguraOcupada) / (aberturas.length + 1);
    let cursor = espaco;
    for (let atual = 0; atual < aberturas.length; atual++) {
      if (atual === indice) return cursor + aberturas[atual].largura / 2;
      cursor += aberturas[atual].largura + espaco;
    }
    return comprimento / 2;
  }

  private atualizandoPosicaoAbertura = false;

  criarAbertura(tipo: TipoAbertura) {
    return criarFormularioAbertura(this.formBuilder, tipo);
  }

  obterAberturasRequest(): AberturaRequest[] {
    return this.obterAberturasBasicas().map((aberturaBasica, indice) => ({
      ...aberturaBasica,
      centroHorizontal: this.arredondarMedida(this.centroAberturaMetros(indice)),
      distanciaPiso: this.arredondarMedida(this.baseAberturaMetros(indice, aberturaBasica)),
    }));
  }

  private obterAberturasBasicas(): AberturaRequest[] {
    return mapearAberturasDoFormulario(this.aberturas.controls.map((controle) => ({
      tipo: controle.get('tipo')?.value,
      largura: controle.get('largura')?.value,
      unidadeLargura: controle.get('unidadeLargura')?.value,
      altura: controle.get('altura')?.value,
      unidadeAltura: controle.get('unidadeAltura')?.value,
    })));
  }

}

interface FaixaPilar { inicio: number; fim: number; }
