import { AbstractControl, FormArray, FormBuilder } from '@angular/forms';
import { signal } from '@angular/core';
import { AberturaRequest, TipoAbertura } from '../../../core/api/analise-geometrica.models';
import {
  FormularioAnalise,
  criarFormularioAbertura,
} from '../formulario-analise/formulario-analise';
import { converterDeMetros } from '../../../shared/unidades/comprimento';
import {
  ALTURA_MINIMA_PAREDE_ACIMA_ABERTURAS,
  RetanguloAbertura,
  PosicaoAberturaLimitada,
} from './geometria-aberturas';
import {
  dimensoesReservaAbertura,
  proporDimensoesRelativas,
  proporRevalidacaoAbertura,
} from './operacoes-aberturas';
import { ConsultaAberturasFormulario } from './consulta-aberturas-formulario';

export class EditorAberturas {
  readonly mensagemAberturas = signal('');
  readonly secaoAberturasAberta = signal(false);
  readonly consultaGeometria: ConsultaAberturasFormulario;

  constructor(
    private readonly formulario: FormularioAnalise,
    private readonly formBuilder: FormBuilder,
    private readonly lajeConfigurada: () => boolean,
    private readonly estruturaDeMadeiraSelecionada: () => boolean,
    private readonly visualizacaoParedeValida: () => boolean,
    faixasPilaresCompartilhados: () => Array<{ inicio: number; fim: number }> = () => [],
  ) {
    this.consultaGeometria = new ConsultaAberturasFormulario(
      formulario,
      lajeConfigurada,
      estruturaDeMadeiraSelecionada,
      faixasPilaresCompartilhados,
    );
  }

  get aberturas(): FormArray {
    return this.formulario.controls.aberturas;
  }

  adicionarAbertura(tipo: TipoAbertura): void {
    this.secaoAberturasAberta.set(true);
    const aberturaInicial: AberturaRequest = {
      tipo,
      largura: 0.6,
      altura: 0.6,
      quantidade: 1,
      centroHorizontal: 0,
      distanciaPiso: 0,
    };
    const paredeValida = this.visualizacaoParedeValida();
    const posicaoInicial = paredeValida
      ? this.procurarRegiaoLivre(
          this.aberturas.length,
          aberturaInicial,
          this.obterRetangulosAberturas(),
        )
      : null;
    if (paredeValida && !posicaoInicial) {
      this.mensagemAberturas.set(
        'Não há espaço livre para adicionar outra abertura de 0,60 × 0,60 m.',
      );
      return;
    }

    const controle = this.criarAbertura(tipo);
    controle.patchValue(
      {
        largura: 0.6,
        altura: 0.6,
        centroHorizontal: posicaoInicial ? this.arredondarMedida(posicaoInicial.centro) : null,
        distanciaPiso:
          tipo === 'JANELA' && posicaoInicial ? this.arredondarMedida(posicaoInicial.base) : null,
      },
      { emitEvent: false },
    );
    this.aberturas.push(controle);
    this.registrarControleAbertura(controle);
    this.revalidarPosicaoAbertura(this.aberturas.controls.indexOf(controle));
    this.mensagemAberturas.set('');
  }

  registrarControleAbertura(controle: ReturnType<typeof criarFormularioAbertura>): void {
    for (const campo of ['tipo', 'largura', 'unidadeLargura', 'altura', 'unidadeAltura'] as const) {
      const campoAbertura: AbstractControl = controle.controls[campo];
      campoAbertura.valueChanges.subscribe(() =>
        this.revalidarPosicaoAbertura(this.aberturas.controls.indexOf(controle)),
      );
    }
  }

  inserirAberturaNaPosicao(evento: {
    tipo: TipoAbertura;
    centroHorizontal: number;
    centroVertical: number;
  }): void {
    this.secaoAberturasAberta.set(true);
    const { tipo, centroHorizontal, centroVertical } = evento;
    const abertura: AberturaRequest = {
      tipo,
      largura: 0.6,
      altura: 0.6,
      quantidade: 1,
      centroHorizontal: 0,
      distanciaPiso: 0,
    };
    const centro = this.arredondarMedida(centroHorizontal);
    const base = tipo === 'PORTA' ? 0 : this.arredondarMedida(centroVertical - abertura.altura / 2);
    if (!this.podeInserirAberturaNoPonto(evento)) {
      this.mensagemAberturas.set(
        `Não há espaço para inserir ${tipo === 'PORTA' ? 'a porta' : 'a janela'} na posição escolhida.`,
      );
      return;
    }
    const controle = this.criarAbertura(tipo);
    controle.patchValue(
      {
        largura: abertura.largura,
        altura: abertura.altura,
        centroHorizontal: centro,
        distanciaPiso: base,
      },
      { emitEvent: false },
    );
    this.aberturas.push(controle);
    this.registrarControleAbertura(controle);
    this.mensagemAberturas.set('');
  }

  podeInserirAberturaNoPonto(evento: {
    tipo: TipoAbertura;
    centroHorizontal: number;
    centroVertical: number;
  }): boolean {
    return this.consultaGeometria.podeInserirAberturaNoPonto(evento);
  }

  removerAbertura(indice: number): void {
    this.aberturas.removeAt(indice);
    this.mensagemAberturas.set('');
  }

  aplicarDimensoesDoDesenho(
    alvo: 'PAREDE' | 'ABERTURA',
    indice: number | null,
    largura: number,
    altura: number,
  ): void {
    if (alvo === 'PAREDE') {
      const unidadeComprimento = this.formulario.controls.unidadeComprimento.value ?? 'm';
      const unidadeAltura = this.formulario.controls.unidadeAltura.value ?? 'm';
      this.formulario.patchValue({
        comprimento: this.arredondarMedida(
          converterDeMetros(Math.max(0.01, largura), unidadeComprimento),
        ),
        altura: this.arredondarMedida(converterDeMetros(Math.max(0.01, altura), unidadeAltura)),
      });
      return;
    }

    const controle = indice == null ? null : this.aberturas.at(indice);
    if (!controle) return;
    const unidadeLargura = controle.get('unidadeLargura')?.value ?? 'm';
    const unidadeAltura = controle.get('unidadeAltura')?.value ?? 'm';
    controle.patchValue({
      largura: this.arredondarMedida(
        converterDeMetros(
          Math.min(Math.max(0.01, largura), this.comprimentoParedeMetros()),
          unidadeLargura,
        ),
      ),
      altura: this.arredondarMedida(
        converterDeMetros(
          Math.min(
            Math.max(0.01, altura),
            Math.max(0.01, this.alturaUtilAberturasMetros() - ALTURA_MINIMA_PAREDE_ACIMA_ABERTURAS),
          ),
          unidadeAltura,
        ),
      ),
    });
    controle.get('largura')?.markAsTouched();
    controle.get('altura')?.markAsTouched();
  }

  aplicarAlteracaoDimensoes(evento: {
    alvo: 'PAREDE' | 'ABERTURA';
    indice: number | null;
    largura: number;
    altura: number;
    relativo?: boolean;
  }): void {
    if (!evento.relativo) {
      this.aplicarDimensoesDoDesenho(evento.alvo, evento.indice, evento.largura, evento.altura);
      return;
    }
    const abertura = evento.indice == null ? null : this.obterAberturasRequest()[evento.indice];
    const larguraAtual =
      evento.alvo === 'PAREDE' ? this.comprimentoParedeMetros() : (abertura?.largura ?? 0);
    const alturaAtual =
      evento.alvo === 'PAREDE' ? this.alturaParedeMetros() : (abertura?.altura ?? 0);
    const dimensoes = proporDimensoesRelativas(
      { largura: larguraAtual, altura: alturaAtual },
      { largura: evento.largura, altura: evento.altura },
    );
    this.aplicarDimensoesDoDesenho(evento.alvo, evento.indice, dimensoes.largura, dimensoes.altura);
  }

  comprimentoParedeMetros(): number {
    return this.consultaGeometria.comprimentoParedeMetros();
  }
  alturaParedeMetros(): number {
    return this.consultaGeometria.alturaParedeMetros();
  }
  alturaUtilAberturasMetros(): number {
    return this.consultaGeometria.alturaUtilAberturasMetros();
  }
  arredondarMedida(valor: number): number {
    return Number(valor.toFixed(3));
  }

  preverPosicaoAbertura(
    indice: number,
    centroPretendido: number,
    basePretendida: number,
  ): PosicaoAberturaLimitada | null {
    return this.consultaGeometria.preverPosicaoAbertura(indice, centroPretendido, basePretendida);
  }
  definirPosicaoAbertura(indice: number, centroPretendido: number, basePretendida: number): void {
    const aberturas = this.obterAberturasRequest();
    const abertura = aberturas[indice];
    if (!abertura) return;
    const posicao = this.preverPosicaoAbertura(indice, centroPretendido, basePretendida);
    if (!posicao) {
      this.mensagemAberturas.set(
        'A abertura não pode ocupar essa posição. Ajuste a posição ou as dimensões.',
      );
      return;
    }
    const { centro, base, centroMinimo, centroMaximo, baseMinima, baseMaxima } = posicao;

    const controle = this.aberturas.at(indice);
    controle
      .get('centroHorizontal')
      ?.setValue(Math.min(centroMaximo, Math.max(centroMinimo, this.arredondarMedida(centro))));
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
    const abertura = {
      ...aberturaInformada,
      ...dimensoesReservaAbertura(
        aberturaInformada,
        this.comprimentoParedeMetros(),
        this.alturaParedeMetros(),
      ),
    };

    const centroInformado = controle.get('centroHorizontal')?.value as number | null;
    const baseInformada = controle.get('distanciaPiso')?.value as number | null;
    const centroAtual = centroInformado ?? this.consultaGeometria.centroAberturaMetros(indice);
    const baseAtual =
      abertura.tipo === 'PORTA'
        ? 0
        : baseInformada == null
          ? Math.max(0, (this.alturaUtilAberturasMetros() - abertura.altura) / 2)
          : this.baseAberturaMetros(indice, abertura);
    const outras = this.obterRetangulosVisuaisAberturas().filter(
      (retangulo) => retangulo.indice !== indice,
    );
    const posicao = proporRevalidacaoAbertura(
      indice,
      abertura,
      { centro: centroAtual, base: baseAtual },
      outras,
      this.contextoGeometriaAberturas(),
    );
    if (!posicao) return;

    this.atualizandoPosicaoAbertura = true;
    controle
      .get('centroHorizontal')
      ?.setValue(this.arredondarMedida(posicao.centro), { emitEvent: false });
    if (abertura.tipo === 'JANELA') {
      const unidade = controle.get('unidadeDistanciaPiso')?.value ?? 'm';
      controle
        .get('distanciaPiso')
        ?.setValue(this.arredondarMedida(converterDeMetros(posicao.base, unidade)), {
          emitEvent: false,
        });
    }
    this.atualizandoPosicaoAbertura = false;
  }

  private procurarRegiaoLivre(
    indice: number,
    abertura: AberturaRequest,
    outras: RetanguloAbertura[],
  ): { centro: number; base: number } | null {
    return this.consultaGeometria.procurarRegiaoLivre(indice, abertura, outras);
  }

  centroAberturaMetros(indice: number): number {
    return this.consultaGeometria.centroAberturaMetros(indice);
  }

  baseAberturaMetros(indice: number, abertura: AberturaRequest): number {
    return this.consultaGeometria.baseAberturaMetros(indice, abertura);
  }

  obterRetangulosAberturas(): RetanguloAbertura[] {
    return this.consultaGeometria.obterRetangulosAberturas();
  }

  private obterRetangulosVisuaisAberturas(): RetanguloAbertura[] {
    return this.consultaGeometria.obterRetangulosVisuaisAberturas();
  }

  contextoGeometriaAberturas() {
    return this.consultaGeometria.contextoGeometriaAberturas();
  }
  faixasPilaresConfigurados() {
    return this.consultaGeometria.faixasPilaresConfigurados();
  }
  private atualizandoPosicaoAbertura = false;

  criarAbertura(tipo: TipoAbertura) {
    return criarFormularioAbertura(this.formBuilder, tipo);
  }

  obterAberturasRequest(): AberturaRequest[] {
    return this.consultaGeometria.obterAberturasRequest();
  }

  private obterAberturasBasicas(): AberturaRequest[] {
    return this.consultaGeometria.obterAberturasBasicas();
  }
}
