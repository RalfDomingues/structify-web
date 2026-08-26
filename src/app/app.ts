import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormArray, FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSelectModule } from '@angular/material/select';
import { MatTooltipModule } from '@angular/material/tooltip';
import { RouterOutlet } from '@angular/router';

import {
  AberturaRequest,
  AnaliseGeometricaResponse,
  MaterialDisponivel,
  TipoAbertura,
} from './core/api/analise-geometrica.models';
import { AnaliseGeometricaService } from './analise-geometrica.service';
import { ResultadoVigaComponent } from './features/analise/resultado-viga/resultado-viga';
import { ResultadoPilarComponent } from './features/analise/resultado-pilar/resultado-pilar';
import { converterDeMetros, converterParaMetros, UnidadeComprimento } from './shared/unidades/comprimento';
import { RespostaHealth, StatusApiService } from './status-api.service';

@Component({
  selector: 'app-root',
  imports: [
    MatButtonModule,
    MatFormFieldModule,
    MatInputModule,
    MatProgressSpinnerModule,
    MatSelectModule,
    MatTooltipModule,
    ReactiveFormsModule,
    ResultadoVigaComponent, ResultadoPilarComponent,
    RouterOutlet,
  ],
  templateUrl: './app.html',
  styleUrl: './app.scss',
})
export class App implements OnInit {
  private readonly analiseGeometricaService = inject(AnaliseGeometricaService);
  private readonly formBuilder = inject(FormBuilder);
  private readonly statusApiService = inject(StatusApiService);

  protected readonly formularioDimensoes = this.formBuilder.group({
    comprimento: [null as number | null, [Validators.required, Validators.min(0.01)]],
    unidadeComprimento: ['m' as UnidadeComprimento],
    altura: [null as number | null, [Validators.required, Validators.min(0.01)]],
    unidadeAltura: ['m' as UnidadeComprimento],
    espessura: [null as number | null, [Validators.required, Validators.min(0.1)]],
    unidadeEspessura: ['cm' as UnidadeComprimento],
    codigoMaterial: ['', [Validators.required]],
    aberturas: this.formBuilder.array([]),
    viga: this.formBuilder.group({
      vao: [null as number | null, [Validators.min(0.01)]],
      unidadeVao: ['m' as UnidadeComprimento],
      largura: [null as number | null, [Validators.min(0.01)]],
      unidadeLargura: ['cm' as UnidadeComprimento],
      fck: [null as number | null, [Validators.min(20)]],
      cargaLajePorArea: [null as number | null, [Validators.min(0)]],
      comprimentoLaje: [null as number | null, [Validators.min(0.01)]],
      unidadeComprimentoLaje: ['m' as UnidadeComprimento],
      larguraLaje: [null as number | null, [Validators.min(0.01)]],
      unidadeLarguraLaje: ['m' as UnidadeComprimento],
      espessuraLaje: [null as number | null, [Validators.min(0.01)]],
      unidadeEspessuraLaje: ['cm' as UnidadeComprimento],
      tipoUsoLaje: [null as string | null],
      sobrecargaPersonalizadaLaje: [null as number | null, [Validators.min(0)]],
      cargaAdicionalLinear: [null as number | null, [Validators.min(0)]],
      naturezaCargaAdicional: [null as 'PERMANENTE' | 'VARIAVEL' | null],
    }),
    pilar: this.formBuilder.group({
      alturaLivre: [null as number | null, [Validators.min(0.01)]],
      unidadeAlturaLivre: ['m' as UnidadeComprimento],
      posicao: [null as 'INTERMEDIARIO' | 'EXTREMIDADE' | 'CANTO' | null],
      menorDimensao: [19 as number | null, [Validators.min(14)]],
      unidadeMenorDimensao: ['cm' as UnidadeComprimento],
    }),
  });

  protected readonly carregando = signal(false);
  protected readonly enviandoAnalise = signal(false);
  protected readonly mensagemErro = signal('Aguardando verificação.');
  protected readonly mensagemAnalise = signal('');
  protected readonly materiais = signal<MaterialDisponivel[]>([]);
  protected readonly mensagemMateriais = signal('');
  protected readonly respostaHealth = signal<RespostaHealth | null>(null);
  protected readonly resultadoAnalise = signal<AnaliseGeometricaResponse | null>(null);
  protected readonly configuracaoAnalisada = signal<ConfiguracaoAnalisada | null>(null);
  protected readonly secaoAberturasAberta = signal(false);
  protected readonly secaoVigaAberta = signal(false);
  protected readonly secaoLajeAberta = signal(false);
  protected readonly secaoPilarAberta = signal(false);
  protected readonly apiDisponivel = computed(() => this.respostaHealth()?.status === 'UP');

  ngOnInit(): void {
    this.verificarApi();
    this.carregarMateriais();
  }

  protected verificarApi(): void {
    this.carregando.set(true);
    this.mensagemErro.set('');

    this.statusApiService.verificar().subscribe({
      next: (resposta) => {
        this.respostaHealth.set(resposta);
        this.carregando.set(false);
      },
      error: () => {
        this.respostaHealth.set(null);
        this.mensagemErro.set('API indisponível no momento.');
        this.carregando.set(false);
      },
    });
  }

  protected analisarParede(): void {
    const conflitoAberturas = this.mensagemConflitoAberturas();
    if (conflitoAberturas) {
      this.mensagemAnalise.set(conflitoAberturas);
      this.resultadoAnalise.set(null);
      this.formularioDimensoes.markAllAsTouched();
      return;
    }

    const problemaLaje = this.mensagemConfiguracaoLaje();
    if (problemaLaje) {
      this.mensagemAnalise.set(problemaLaje);
      this.resultadoAnalise.set(null);
      return;
    }

    const problemaViga = this.mensagemConfiguracaoViga();
    if (problemaViga) {
      this.mensagemAnalise.set(problemaViga);
      this.resultadoAnalise.set(null);
      return;
    }

    const problemaPilar = this.mensagemConfiguracaoPilar();
    if (problemaPilar) {
      this.mensagemAnalise.set(problemaPilar);
      this.resultadoAnalise.set(null);
      return;
    }

    if (this.formularioDimensoes.invalid) {
      this.formularioDimensoes.markAllAsTouched();
      return;
    }

    const dimensoes = this.formularioDimensoes.getRawValue();

    this.enviandoAnalise.set(true);
    this.mensagemAnalise.set('');
    this.resultadoAnalise.set(null);
    this.configuracaoAnalisada.set(null);

    const aberturas = this.obterAberturasRequest();
    const viga = dimensoes.viga;
    const comprimentoLaje = viga?.comprimentoLaje == null ? null : this.converterParaMetros(
      viga.comprimentoLaje,
      viga.unidadeComprimentoLaje ?? 'm',
    );
    const larguraLaje = viga?.larguraLaje == null ? null : this.converterParaMetros(
      viga.larguraLaje,
      viga.unidadeLarguraLaje ?? 'm',
    );
    const possuiViga = viga?.vao != null || viga?.largura != null || viga?.fck != null;
    const pilar = dimensoes.pilar;
    const possuiPilar = pilar?.alturaLivre != null || pilar?.posicao != null;
    const configuracao: ConfiguracaoAnalisada = {
      comprimento: this.converterParaMetros(dimensoes.comprimento ?? 0, dimensoes.unidadeComprimento ?? 'm'),
      altura: this.converterParaMetros(dimensoes.altura ?? 0, dimensoes.unidadeAltura ?? 'm'),
      espessura: this.converterParaMetros(dimensoes.espessura ?? 0, dimensoes.unidadeEspessura ?? 'cm'),
      material: this.nomeMaterialSelecionado(),
      portas: aberturas.filter((abertura) => abertura.tipo === 'PORTA').reduce((total, abertura) => total + abertura.quantidade, 0),
      janelas: aberturas.filter((abertura) => abertura.tipo === 'JANELA').reduce((total, abertura) => total + abertura.quantidade, 0),
    };

    this.analiseGeometricaService
      .analisar({
        comprimento: configuracao.comprimento,
        altura: configuracao.altura,
        espessura: configuracao.espessura,
        codigoMaterial: dimensoes.codigoMaterial ?? '',
        aberturas,
        viga: possuiViga ? {
          vao: this.converterParaMetros(viga?.vao ?? 0, viga?.unidadeVao ?? 'm'),
          largura: this.converterParaMetros(viga?.largura ?? 0, viga?.unidadeLargura ?? 'cm'),
          fck: viga?.fck ?? 0,
          cargaLajePorArea: viga?.cargaLajePorArea ?? null,
          areaInfluenciaLaje: viga?.cargaLajePorArea != null && comprimentoLaje !== null && larguraLaje !== null
            ? comprimentoLaje * larguraLaje
            : (comprimentoLaje !== null && larguraLaje !== null ? comprimentoLaje * larguraLaje : null),
          espessuraLaje: viga?.espessuraLaje == null ? null : this.converterParaMetros(viga.espessuraLaje, viga.unidadeEspessuraLaje ?? 'cm'),
          tipoUsoLaje: viga?.tipoUsoLaje ?? null,
          sobrecargaPersonalizadaLaje: viga?.tipoUsoLaje === 'PERSONALIZADO' ? viga.sobrecargaPersonalizadaLaje : null,
          cargaAdicionalLinear: viga?.cargaAdicionalLinear ?? null,
          naturezaCargaAdicional: viga?.cargaAdicionalLinear == null ? null : viga.naturezaCargaAdicional,
        } : null,
        ...(possuiPilar ? { pilar: {
          alturaLivre: this.converterParaMetros(pilar?.alturaLivre ?? 0, pilar?.unidadeAlturaLivre ?? 'm'),
          posicao: pilar?.posicao ?? 'INTERMEDIARIO',
          menorDimensao: pilar?.menorDimensao == null ? null : this.converterParaMetros(pilar.menorDimensao, pilar.unidadeMenorDimensao ?? 'cm'),
        } } : {}),
      })
      .subscribe({
        next: (resultado) => {
          this.resultadoAnalise.set(resultado);
          this.configuracaoAnalisada.set(configuracao);
          this.enviandoAnalise.set(false);
        },
        error: (erro) => {
          this.mensagemAnalise.set(this.obterMensagemErroAnalise(erro));
          this.enviandoAnalise.set(false);
        },
      });
  }

  protected mensagemCampo(nomeCampo: 'comprimento' | 'altura' | 'espessura' | 'codigoMaterial'): string {
    const campo = this.formularioDimensoes.controls[nomeCampo];

    if (campo.hasError('required')) {
      return 'Campo obrigatório';
    }

    if (campo.hasError('min')) {
      return 'Informe um valor maior que zero';
    }

    return '';
  }

  protected avisoEspessuraMaterial(): string {
    const dimensoes = this.formularioDimensoes.getRawValue();
    const material = this.materiais().find((item) => item.codigo === dimensoes.codigoMaterial);
    if (!material || dimensoes.espessura === null) {
      return '';
    }

    const espessuraInformada = this.converterParaMetros(
      dimensoes.espessura,
      dimensoes.unidadeEspessura ?? 'cm',
    );
    if (Math.abs(espessuraInformada - material.espessuraNominalMetros) < 0.000001) {
      return '';
    }

    const espessuraNominalCentimetros = material.espessuraNominalMetros * 100;
    if (material.sistemaConstrutivo === 'TABUA_E_MATA_JUNTA') {
      return `A espessura de referência deste modelo é ${espessuraNominalCentimetros} cm. O valor informado será usado na geometria, mas a composição fixa de madeira não dimensiona nem valida a espessura.`;
    }

    return `A espessura nominal deste material é ${espessuraNominalCentimetros} cm. A geometria e as regras serão analisadas com o valor informado, mas o quantitativo SINAPI pode não ser aplicável.`;
  }

  protected get aberturas(): FormArray {
    return this.formularioDimensoes.controls.aberturas;
  }

  protected adicionarAbertura(tipo: TipoAbertura): void {
    this.secaoAberturasAberta.set(true);
    this.aberturas.push(this.criarAbertura(tipo));
  }

  protected removerAbertura(indice: number): void {
    this.aberturas.removeAt(indice);
  }

  protected removerDadosViga(): void {
    this.formularioDimensoes.controls.viga.patchValue({
      vao: null,
      unidadeVao: 'm',
      largura: null,
      unidadeLargura: 'cm',
      fck: null,
      cargaAdicionalLinear: null,
      naturezaCargaAdicional: null,
    });
    this.secaoVigaAberta.set(false);
    this.mensagemAnalise.set('Dados da viga removidos. A parede pode ser analisada sem esse elemento.');
  }

  protected removerDadosLaje(): void {
    this.formularioDimensoes.controls.viga.patchValue({
      comprimentoLaje: null,
      unidadeComprimentoLaje: 'm',
      larguraLaje: null,
      unidadeLarguraLaje: 'm',
      cargaLajePorArea: null,
      espessuraLaje: null,
      unidadeEspessuraLaje: 'cm',
      tipoUsoLaje: null,
      sobrecargaPersonalizadaLaje: null,
    });
    this.secaoLajeAberta.set(false);
    this.mensagemAnalise.set('Dados da laje removidos.');
  }

  protected limparFormulario(): void {
    this.formularioDimensoes.reset({
      comprimento: null,
      unidadeComprimento: 'm',
      altura: null,
      unidadeAltura: 'm',
      espessura: null,
      unidadeEspessura: 'cm',
      codigoMaterial: this.materiais()[0]?.codigo ?? '',
      viga: {
        vao: null, unidadeVao: 'm', largura: null, unidadeLargura: 'cm', fck: null,
        cargaLajePorArea: null, comprimentoLaje: null, unidadeComprimentoLaje: 'm',
        larguraLaje: null, unidadeLarguraLaje: 'm', espessuraLaje: null, unidadeEspessuraLaje: 'cm', tipoUsoLaje: null, sobrecargaPersonalizadaLaje: null, cargaAdicionalLinear: null, naturezaCargaAdicional: null,
      },
      pilar: { alturaLivre: null, unidadeAlturaLivre: 'm', posicao: null, menorDimensao: null, unidadeMenorDimensao: 'cm' },
    });
    this.aberturas.clear();
    this.resultadoAnalise.set(null);
    this.configuracaoAnalisada.set(null);
    this.mensagemAnalise.set('');
    this.secaoAberturasAberta.set(false);
    this.secaoVigaAberta.set(false);
    this.secaoLajeAberta.set(false);
    this.secaoPilarAberta.set(false);
  }

  protected carregarCenarioDemonstracao(): void {
    const codigoMaterial = this.materiais().some((material) => material.codigo === 'BLOCO_CERAMICO')
      ? 'BLOCO_CERAMICO'
      : (this.materiais()[0]?.codigo ?? '');

    this.formularioDimensoes.reset({
      comprimento: 8,
      unidadeComprimento: 'm',
      altura: 2.8,
      unidadeAltura: 'm',
      espessura: 9,
      unidadeEspessura: 'cm',
      codigoMaterial,
      viga: {
        vao: 8, unidadeVao: 'm', largura: 12, unidadeLargura: 'cm', fck: 25,
        cargaLajePorArea: 4, comprimentoLaje: 4, unidadeComprimentoLaje: 'm',
        larguraLaje: 2, unidadeLarguraLaje: 'm', espessuraLaje: 10, unidadeEspessuraLaje: 'cm', tipoUsoLaje: 'RESIDENCIAL_GERAL', sobrecargaPersonalizadaLaje: null, cargaAdicionalLinear: null, naturezaCargaAdicional: null,
      },
      pilar: { alturaLivre: 2.8, unidadeAlturaLivre: 'm', posicao: 'EXTREMIDADE', menorDimensao: 19, unidadeMenorDimensao: 'cm' },
    });
    this.aberturas.clear();
    this.secaoAberturasAberta.set(true);
    this.secaoVigaAberta.set(true);
    this.secaoLajeAberta.set(true);
    this.secaoPilarAberta.set(true);
    this.adicionarAbertura('JANELA');
    this.aberturas.at(0).patchValue({ largura: 1.2, altura: 1.2, quantidade: 1 });
    this.adicionarAbertura('PORTA');
    this.aberturas.at(1).patchValue({ largura: 0.9, altura: 2.1, quantidade: 1 });
    this.adicionarAbertura('JANELA');
    this.aberturas.at(2).patchValue({ largura: 1.2, altura: 1.2, quantidade: 1 });
    this.resultadoAnalise.set(null);
    this.configuracaoAnalisada.set(null);
    this.mensagemAnalise.set('Cenário carregado. Revise a configuração e selecione “Analisar parede”.');
  }

  protected mensagemCampoAbertura(indice: number, nomeCampo: 'tipo' | 'largura' | 'altura' | 'quantidade'): string {
    const campo = this.aberturas.at(indice).get(nomeCampo);

    if (campo?.hasError('required')) {
      return 'Campo obrigatório';
    }

    if (campo?.hasError('min')) {
      return 'Informe um valor maior que zero';
    }

    if (campo?.hasError('max')) {
      return nomeCampo === 'largura'
        ? 'A largura não pode superar a parede'
        : 'A altura não pode superar a parede';
    }

    return '';
  }

  protected visualizacaoParedeValida(): boolean {
    const dimensoes = this.formularioDimensoes.getRawValue();
    return (dimensoes.comprimento ?? 0) > 0 && (dimensoes.altura ?? 0) > 0;
  }

  protected mensagemConflitoAberturas(): string {
    const dimensoes = this.formularioDimensoes.getRawValue();
    const comprimentoParede = this.converterParaMetros(
      dimensoes.comprimento ?? 0,
      dimensoes.unidadeComprimento ?? 'm',
    );

    if (comprimentoParede <= 0) {
      return '';
    }

    const larguraOcupada = this.obterAberturasRequest().reduce(
      (total, abertura) => total + abertura.largura * Math.max(0, abertura.quantidade),
      0,
    );

    if (larguraOcupada > comprimentoParede + 0.000001) {
      return 'Conflito de espaço: portas e janelas se atravessam porque a soma das larguras é maior que o comprimento da parede.';
    }

    return '';
  }

  protected maximoAbertura(indice: number, dimensao: 'largura' | 'altura'): number | null {
    const dimensoes = this.formularioDimensoes.getRawValue();
    const valorParede = dimensao === 'largura' ? dimensoes.comprimento : dimensoes.altura;
    const unidadeParede = dimensao === 'largura' ? dimensoes.unidadeComprimento : dimensoes.unidadeAltura;
    const unidadeAbertura = this.aberturas.at(indice).get(dimensao === 'largura' ? 'unidadeLargura' : 'unidadeAltura')
      ?.value as UnidadeComprimento | null;

    if (!valorParede || valorParede <= 0 || !unidadeAbertura) {
      return null;
    }

    const metros = this.converterParaMetros(valorParede, unidadeParede ?? 'm');
    return this.converterDeMetros(metros, unidadeAbertura);
  }

  protected proporcaoVisualParede(): string {
    const dimensoes = this.formularioDimensoes.getRawValue();
    const comprimento = this.converterParaMetros(dimensoes.comprimento ?? 1, dimensoes.unidadeComprimento ?? 'm');
    const altura = this.converterParaMetros(dimensoes.altura ?? 1, dimensoes.unidadeAltura ?? 'm');
    return `${Math.max(comprimento, 0.1)} / ${Math.max(altura, 0.1)}`;
  }

  protected paredeDeMadeiraSelecionada(): boolean {
    return this.formularioDimensoes.controls.codigoMaterial.value === 'TABUA_E_MATA_JUNTA';
  }

  protected paredeDeConcretoSelecionada(): boolean {
    return this.formularioDimensoes.controls.codigoMaterial.value === 'BLOCO_CONCRETO';
  }

  protected nomeMaterialSelecionado(): string {
    const codigo = this.formularioDimensoes.controls.codigoMaterial.value;
    return this.materiais().find((material) => material.codigo === codigo)?.nome ?? 'Material não selecionado';
  }

  protected espessuraInformada(): string {
    const dimensoes = this.formularioDimensoes.getRawValue();
    return `${dimensoes.espessura ?? '—'} ${dimensoes.unidadeEspessura ?? 'cm'}`;
  }

  protected textoNivel(nivel: 'INFORMACAO' | 'ATENCAO' | 'ALERTA' | 'ENTRADA_INVALIDA'): string {
    const textos = {
      INFORMACAO: 'Informação',
      ATENCAO: 'Atenção',
      ALERTA: 'Alerta',
      ENTRADA_INVALIDA: 'Entrada inválida',
    } as const;

    return textos[nivel];
  }

  protected vigaConfigurada(): boolean {
    const viga = this.formularioDimensoes.controls.viga.getRawValue();
    return viga.vao != null && viga.largura != null && viga.fck != null && !this.mensagemConfiguracaoViga();
  }

  protected larguraVisualViga(): string {
    const dimensoes = this.formularioDimensoes.getRawValue();
    const comprimentoParede = this.converterParaMetros(
      dimensoes.comprimento ?? 1,
      dimensoes.unidadeComprimento ?? 'm',
    );
    const vaoViga = this.converterParaMetros(
      dimensoes.viga?.vao ?? 0,
      dimensoes.viga?.unidadeVao ?? 'm',
    );
    return `${Math.min(100, Math.max(8, (vaoViga / comprimentoParede) * 100))}%`;
  }

  protected textoParaExibicao(texto: string): string {
    const trechosPermitidos = texto
      .split(/(?<=[.!?])\s+/)
      .filter((trecho) => !/(pendente|depend\w* de validação|validação técnica|avaliação técnica|revisão técnica|supervisora)/i.test(trecho));

    return trechosPermitidos.join(' ').trim() || 'Consulte as hipóteses e limitações documentadas para este resultado.';
  }

  protected mensagemConfiguracaoLaje(): string {
    const laje = this.formularioDimensoes.controls.viga.getRawValue();
    const possuiComprimento = laje.comprimentoLaje !== null && laje.comprimentoLaje !== undefined;
    const possuiLargura = laje.larguraLaje !== null && laje.larguraLaje !== undefined;
    const possuiCarga = laje.cargaLajePorArea !== null && laje.cargaLajePorArea !== undefined;
    const possuiEspessura = laje.espessuraLaje !== null && laje.espessuraLaje !== undefined;
    const possuiUso = laje.tipoUsoLaje !== null && laje.tipoUsoLaje !== undefined;
    if (possuiComprimento && !possuiLargura) {
      return 'A largura da laje também precisa ser informada porque o comprimento foi preenchido.';
    }
    if (possuiLargura && !possuiComprimento) {
      return 'O comprimento da laje também precisa ser informado porque a largura foi preenchida.';
    }
    if (possuiCarga && (!possuiComprimento || !possuiLargura)) {
      return 'Para usar a carga da laje no cálculo, informe também seu comprimento e sua largura.';
    }
    if ((possuiEspessura || possuiUso) && (!possuiComprimento || !possuiLargura)) return 'Para calcular a laje, informe também o comprimento e a largura do trecho apoiado na viga.';
    if ((possuiComprimento || possuiLargura) && !possuiEspessura && !possuiCarga) return 'Informe a espessura da laje ou uma carga conhecida; caso contrário, apague as dimensões da laje.';
    if (laje.tipoUsoLaje === 'PERSONALIZADO' && (laje.sobrecargaPersonalizadaLaje === null || laje.sobrecargaPersonalizadaLaje === undefined)) return 'Informe a sobrecarga personalizada ou selecione outro tipo de uso.';
    return '';
  }

  protected mensagemConfiguracaoViga(): string {
    const viga = this.formularioDimensoes.controls.viga.getRawValue();
    const camposPrincipais = [viga.vao, viga.largura, viga.fck];
    const quantidadeInformada = camposPrincipais.filter((valor) => valor !== null && valor !== undefined).length;
    if (quantidadeInformada > 0 && quantidadeInformada < camposPrincipais.length) {
      const camposAusentes = [
        viga.vao == null ? 'comprimento livre' : '',
        viga.largura == null ? 'largura' : '',
        viga.fck == null ? 'concreto' : '',
      ].filter(Boolean).join(' e ');
      return `Complete os dados da viga: falta informar ${camposAusentes}. Para analisar somente a parede, deixe todos os campos da viga vazios.`;
    }
    if (quantidadeInformada === 0) {
      if (viga.cargaLajePorArea != null || viga.cargaAdicionalLinear != null) {
        return 'Para usar cargas da laje ou cargas adicionais, informe primeiro os dados completos da viga.';
      }
      return '';
    }
    if (viga.cargaAdicionalLinear != null && viga.naturezaCargaAdicional == null) {
      return 'Informe se a outra carga distribuída é fixa ou variável.';
    }
    const larguraMetros = this.converterParaMetros(viga.largura ?? 0, viga.unidadeLargura ?? 'cm');
    if (larguraMetros < 0.12) {
      return 'A largura inicial da viga deve ser de pelo menos 12 cm.';
    }
    return '';
  }

  protected mensagemConfiguracaoPilar(): string {
    const pilar = this.formularioDimensoes.controls.pilar.getRawValue();
    const possuiAltura = pilar.alturaLivre != null;
    const possuiPosicao = pilar.posicao != null;
    if (!possuiAltura && !possuiPosicao) return '';
    if (!this.vigaConfigurada()) return 'Para calcular o pilar, informe primeiro os dados completos da viga.';
    if (!possuiAltura || !possuiPosicao) return 'Complete os dados do pilar: altura livre e posição são obrigatórias em conjunto.';
    return '';
  }

  protected alternarSecaoAberturas(evento: Event): void {
    this.secaoAberturasAberta.set((evento.target as HTMLDetailsElement).open);
  }

  protected alternarSecaoViga(evento: Event): void {
    this.secaoVigaAberta.set((evento.target as HTMLDetailsElement).open);
  }

  protected alternarSecaoLaje(evento: Event): void {
    this.secaoLajeAberta.set((evento.target as HTMLDetailsElement).open);
  }

  protected alternarSecaoPilar(evento: Event): void {
    this.secaoPilarAberta.set((evento.target as HTMLDetailsElement).open);
  }

  protected pilarConfigurado(): boolean {
    const pilar = this.formularioDimensoes.controls.pilar.getRawValue();
    return pilar.alturaLivre != null && pilar.posicao != null;
  }

  protected aberturasParaVisualizacao(): AberturaVisual[] {
    if (!this.visualizacaoParedeValida() || this.mensagemConflitoAberturas()) {
      return [];
    }

    const dimensoes = this.formularioDimensoes.getRawValue();
    const comprimentoParede = this.converterParaMetros(dimensoes.comprimento ?? 1, dimensoes.unidadeComprimento ?? 'm');
    const alturaParede = this.converterParaMetros(dimensoes.altura ?? 1, dimensoes.unidadeAltura ?? 'm');
    const aberturas = this.obterAberturasRequest().flatMap((abertura) =>
      Array.from({ length: Math.max(0, abertura.quantidade) }, () => abertura),
    );

    const larguraOcupadaPercentual = aberturas.reduce(
      (total, abertura) => total + Math.min(100, Math.max(0, (abertura.largura / comprimentoParede) * 100)),
      0,
    );
    const espacoLivrePercentual = Math.max(0, 100 - larguraOcupadaPercentual);
    const espacamentoPercentual = espacoLivrePercentual / (aberturas.length + 1);
    let esquerdaAcumulada = espacamentoPercentual;

    return aberturas.map((abertura) => {
      const larguraPercentual = Math.min(100, Math.max(0, (abertura.largura / comprimentoParede) * 100));
      const alturaPercentual = Math.min(100, Math.max(0, (abertura.altura / alturaParede) * 100));
      const esquerda = esquerdaAcumulada;
      esquerdaAcumulada += larguraPercentual + espacamentoPercentual;
      const base = abertura.tipo === 'PORTA' ? 0 : Math.max(0, (100 - alturaPercentual) / 2);

      return {
        tipo: abertura.tipo,
        estilo: {
          width: `${larguraPercentual}%`,
          height: `${alturaPercentual}%`,
          left: `${esquerda}%`,
          bottom: `${base}%`,
        },
      };
    });
  }

  private criarAbertura(tipo: TipoAbertura) {
    return this.formBuilder.group({
      tipo: [tipo, [Validators.required]],
      largura: [null as number | null, [Validators.required, Validators.min(0.01)]],
      unidadeLargura: ['m' as UnidadeComprimento],
      altura: [null as number | null, [Validators.required, Validators.min(0.01)]],
      unidadeAltura: ['m' as UnidadeComprimento],
      quantidade: [1, [Validators.required, Validators.min(1)]],
    });
  }

  private obterAberturasRequest(): AberturaRequest[] {
    return this.aberturas.controls.map((controle) => ({
      tipo: controle.get('tipo')?.value ?? 'PORTA',
      largura: this.converterParaMetros(
        controle.get('largura')?.value ?? 0,
        controle.get('unidadeLargura')?.value ?? 'm',
      ),
      altura: this.converterParaMetros(
        controle.get('altura')?.value ?? 0,
        controle.get('unidadeAltura')?.value ?? 'm',
      ),
      quantidade: controle.get('quantidade')?.value ?? 0,
    }));
  }

  private converterParaMetros(valor: number, unidade: UnidadeComprimento): number {
    return converterParaMetros(valor, unidade);
  }

  private converterDeMetros(valor: number, unidade: UnidadeComprimento): number {
    return converterDeMetros(valor, unidade);
  }

  private carregarMateriais(): void {
    this.mensagemMateriais.set('');

    this.analiseGeometricaService.listarMateriais().subscribe({
      next: (materiais) => {
		this.materiais.set(materiais);
		this.formularioDimensoes.controls.codigoMaterial.setValue(materiais[0]?.codigo ?? '');
      },
      error: () => {
        this.materiais.set([]);
        this.mensagemMateriais.set('Não foi possível carregar os materiais disponíveis.');
      },
    });
  }

  private obterMensagemErroAnalise(erro: unknown): string {
    if (this.possuiErroDeCampos(erro)) {
      return erro.error.campos.map((campo) => campo.mensagem).join(' ');
    }

    if (this.possuiMensagemErroApi(erro)) {
      return erro.error.mensagem;
    }

    return 'Não foi possível calcular a análise. Verifique se a API está disponível.';
  }

  private possuiMensagemErroApi(erro: unknown): erro is {
    error: { mensagem: string };
  } {
    return (
      typeof erro === 'object' &&
      erro !== null &&
      'error' in erro &&
      typeof erro.error === 'object' &&
      erro.error !== null &&
      'mensagem' in erro.error &&
      typeof erro.error.mensagem === 'string' &&
      erro.error.mensagem.length > 0
    );
  }

  private possuiErroDeCampos(erro: unknown): erro is {
    error: { campos: { mensagem: string }[] };
  } {
    return (
      typeof erro === 'object' &&
      erro !== null &&
      'error' in erro &&
      typeof erro.error === 'object' &&
      erro.error !== null &&
      'campos' in erro.error &&
      Array.isArray(erro.error.campos) &&
      erro.error.campos.length > 0
    );
  }
}

interface AberturaVisual {
  tipo: TipoAbertura;
  estilo: Record<string, string>;
}

interface ConfiguracaoAnalisada {
  comprimento: number;
  altura: number;
  espessura: number;
  material: string;
  portas: number;
  janelas: number;
}
