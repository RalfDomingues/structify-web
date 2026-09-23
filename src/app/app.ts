import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { AbstractControl, FormArray, FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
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
import { CaminhoCargasComponent } from './features/exploracao/caminho-cargas/caminho-cargas';
import { adaptarAnaliseParaCena } from './features/exploracao/modelo-cena/adaptar-analise-para-cena';
import { converterDeMetros, converterParaMetros, UnidadeComprimento } from './shared/unidades/comprimento';
import { formatarNumeroResultado } from './shared/formatacao/numero-resultado';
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
    NgTemplateOutlet,
    ReactiveFormsModule,
    ResultadoVigaComponent, ResultadoPilarComponent, CaminhoCargasComponent,
    RouterOutlet,
  ],
  templateUrl: './app.html',
  styleUrl: './app.scss',
})
export class App implements OnInit {
  protected readonly exibirNumero = formatarNumeroResultado;
	protected exibirQuantidade(valor: number, unidade: string): string {
		return unidade === 'un' ? Math.ceil(valor).toLocaleString('pt-BR') : formatarNumeroResultado(valor);
	}
  private static readonly AFASTAMENTO_OPERACIONAL_ABERTURAS = 0.05;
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
      incluir: [false],
      menorDimensao: [19 as number | null],
      unidadeMenorDimensao: ['cm' as UnidadeComprimento],
    }),
  });

  protected readonly carregando = signal(false);
  protected readonly enviandoAnalise = signal(false);
  protected readonly mensagemErro = signal('Aguardando verificação.');
  protected readonly mensagemAnalise = signal('');
  protected readonly mensagemAberturas = signal('');
  protected readonly materiais = signal<MaterialDisponivel[]>([]);
  protected readonly mensagemMateriais = signal('');
  protected readonly respostaHealth = signal<RespostaHealth | null>(null);
  protected readonly resultadoAnalise = signal<AnaliseGeometricaResponse | null>(null);
  protected readonly configuracaoAnalisada = signal<ConfiguracaoAnalisada | null>(null);
  protected readonly secaoAberturasAberta = signal(false);
  protected readonly secaoVigaAberta = signal(false);
  protected readonly secaoLajeAberta = signal(false);
  protected readonly secaoPilarAberta = signal(false);
  protected readonly redimensionando = signal<string | null>(null);
  protected readonly arrastandoAbertura = signal<number | null>(null);
  protected readonly menuContexto = signal<MenuContexto | null>(null);
  protected readonly apiDisponivel = computed(() => this.respostaHealth()?.status === 'UP');
  protected readonly cenaAnalise = computed(() => {
    const configuracao = this.configuracaoAnalisada();
    const resultado = this.resultadoAnalise();
    return configuracao && resultado ? adaptarAnaliseParaCena(configuracao, resultado) : null;
  });

  ngOnInit(): void {
    this.formularioDimensoes.valueChanges.subscribe(() => {
      if (!this.resultadoAnalise()) return;
      this.resultadoAnalise.set(null);
      this.configuracaoAnalisada.set(null);
      this.mensagemAnalise.set('A configuração foi alterada. Analise novamente para atualizar os resultados.');
    });
    for (const campo of ['comprimento', 'unidadeComprimento', 'altura', 'unidadeAltura'] as const) {
      const controle: AbstractControl = this.formularioDimensoes.controls[campo];
      controle.valueChanges.subscribe(() => {
        this.aberturas.controls.forEach((_, indice) => this.revalidarPosicaoAbertura(indice));
      });
    }
    this.formularioDimensoes.controls.codigoMaterial.valueChanges.subscribe(() => {
			if (this.paredeDeMadeiraSelecionada()) {
				this.formularioDimensoes.controls.viga.reset({ unidadeLargura: 'cm',
					unidadeComprimentoLaje: 'm', unidadeLarguraLaje: 'm', unidadeEspessuraLaje: 'cm' },
					{ emitEvent: false });
				this.formularioDimensoes.controls.pilar.patchValue({ incluir: false }, { emitEvent: false });
			}
      this.aberturas.controls.forEach((_, indice) => this.revalidarPosicaoAbertura(indice));
    });
    for (const campo of ['incluir', 'menorDimensao', 'unidadeMenorDimensao'] as const) {
      const controle: AbstractControl = this.formularioDimensoes.controls.pilar.controls[campo];
      controle.valueChanges.subscribe(() => {
        this.aberturas.controls.forEach((_, indice) => this.revalidarPosicaoAbertura(indice));
      });
    }
    for (const campo of ['comprimentoLaje', 'larguraLaje', 'espessuraLaje', 'unidadeEspessuraLaje'] as const) {
      const controle: AbstractControl = this.formularioDimensoes.controls.viga.controls[campo];
      controle.valueChanges.subscribe(() => {
        this.aberturas.controls.forEach((_, indice) => this.revalidarPosicaoAbertura(indice));
      });
    }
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
    const possuiViga = viga?.largura != null || viga?.fck != null;
    const pilar = dimensoes.pilar;
    const possuiPilar = pilar?.incluir === true;
		const estruturaMadeira = this.estruturaDeMadeiraSelecionada();
    const configuracao: ConfiguracaoAnalisada = {
      comprimento: this.converterParaMetros(dimensoes.comprimento ?? 0, dimensoes.unidadeComprimento ?? 'm'),
      altura: this.converterParaMetros(dimensoes.altura ?? 0, dimensoes.unidadeAltura ?? 'm'),
      espessura: this.converterParaMetros(dimensoes.espessura ?? 0, dimensoes.unidadeEspessura ?? 'cm'),
      material: this.nomeMaterialSelecionado(),
      portas: aberturas.filter((abertura) => abertura.tipo === 'PORTA').reduce((total, abertura) => total + abertura.quantidade, 0),
      janelas: aberturas.filter((abertura) => abertura.tipo === 'JANELA').reduce((total, abertura) => total + abertura.quantidade, 0),
      aberturas,
      areaLaje: comprimentoLaje !== null && larguraLaje !== null ? comprimentoLaje * larguraLaje : null,
      comprimentoLaje,
      larguraLaje,
      espessuraLaje: viga?.espessuraLaje == null ? null : this.converterParaMetros(viga.espessuraLaje, viga.unidadeEspessuraLaje ?? 'cm'),
    };

    this.analiseGeometricaService
      .analisar({
        comprimento: configuracao.comprimento,
        altura: configuracao.altura,
        espessura: configuracao.espessura,
        codigoMaterial: dimensoes.codigoMaterial ?? '',
        aberturas,
        viga: !estruturaMadeira && possuiViga ? {
          largura: this.converterParaMetros(viga?.largura ?? 0, viga?.unidadeLargura ?? 'cm'),
          fck: viga?.fck ?? 25,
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
        ...(!estruturaMadeira && possuiPilar ? { pilar: {
          alturaLivre: configuracao.altura,
          menorDimensao: pilar?.menorDimensao == null ? null : this.converterParaMetros(pilar.menorDimensao, pilar.unidadeMenorDimensao ?? 'cm'),
        } } : {}),
			...(estruturaMadeira && possuiPilar ? { estruturaMadeira: {
				larguraPilar: this.converterParaMetros(pilar?.menorDimensao ?? 0, pilar?.unidadeMenorDimensao ?? 'cm'),
				pisoSuperior: viga?.larguraLaje != null && viga?.espessuraLaje != null ? {
					profundidade: this.converterParaMetros(viga.larguraLaje, viga.unidadeLarguraLaje ?? 'm'),
					espessura: this.converterParaMetros(viga.espessuraLaje, viga.unidadeEspessuraLaje ?? 'cm'),
					tipoUso: viga.tipoUsoLaje ?? null,
					sobrecargaPersonalizada: viga.tipoUsoLaje === 'PERSONALIZADO' ? viga.sobrecargaPersonalizadaLaje : null,
				} : null,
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
    for (const campo of ['tipo', 'largura', 'unidadeLargura', 'altura', 'unidadeAltura'] as const) {
      const campoAbertura: AbstractControl = controle.controls[campo];
      campoAbertura.valueChanges.subscribe(() => this.revalidarPosicaoAbertura(this.aberturas.controls.indexOf(controle)));
    }
    this.revalidarPosicaoAbertura(this.aberturas.controls.indexOf(controle));
    this.mensagemAberturas.set('');
  }

  protected abrirMenuParede(evento: MouseEvent | KeyboardEvent, parede: HTMLElement): void {
    evento.preventDefault();
    const limites = parede.getBoundingClientRect();
    const acionadoPeloTeclado = evento instanceof KeyboardEvent;
    const x = acionadoPeloTeclado ? limites.width / 2 : (evento as MouseEvent).clientX - limites.left;
    const y = acionadoPeloTeclado ? limites.height / 2 : (evento as MouseEvent).clientY - limites.top;
    this.menuContexto.set({
      alvo: 'PAREDE',
      xPixels: Math.min(limites.width, Math.max(0, x)),
      yPixels: Math.min(limites.height, Math.max(0, y)),
      centroHorizontal: x / Math.max(1, limites.width) * this.comprimentoParedeMetros(),
      centroVertical: (limites.height - y) / Math.max(1, limites.height) * this.alturaParedeMetros(),
    });
  }

  protected abrirMenuAbertura(indice: number, evento: MouseEvent | KeyboardEvent, parede: HTMLElement): void {
    evento.preventDefault();
    evento.stopPropagation();
    const limites = parede.getBoundingClientRect();
    const elemento = evento.currentTarget as HTMLElement;
    const retangulo = elemento.getBoundingClientRect();
    const acionadoPeloTeclado = evento instanceof KeyboardEvent;
    this.menuContexto.set({
      alvo: 'ABERTURA', indice,
      xPixels: acionadoPeloTeclado ? retangulo.left - limites.left + retangulo.width / 2 : (evento as MouseEvent).clientX - limites.left,
      yPixels: acionadoPeloTeclado ? retangulo.top - limites.top + retangulo.height / 2 : (evento as MouseEvent).clientY - limites.top,
    });
    elemento.focus();
  }

  protected acionarMenuPeloTeclado(evento: KeyboardEvent, alvo: 'PAREDE' | 'ABERTURA', parede: HTMLElement, indice?: number): void {
    if (!(evento.key === 'ContextMenu' || (evento.shiftKey && evento.key === 'F10'))) return;
    if (alvo === 'ABERTURA' && indice != null) this.abrirMenuAbertura(indice, evento, parede);
    else this.abrirMenuParede(evento, parede);
  }

  protected inserirAberturaNoMenu(tipo: TipoAbertura): void {
    const menu = this.menuContexto();
    if (!menu || menu.alvo !== 'PAREDE') return;
    const abertura: AberturaRequest = { tipo, largura: 0.6, altura: 0.6, quantidade: 1, centroHorizontal: 0, distanciaPiso: 0 };
    const base = tipo === 'PORTA' ? 0 : menu.centroVertical - abertura.altura / 2;
    const candidato = this.criarRetangulo(this.aberturas.length, abertura, menu.centroHorizontal, base);
    const valido = this.retanguloDentroDaParede(candidato) && !this.reservaConflitaComPilar(candidato)
      && !this.obterRetangulosAberturas().some((outra) => this.aberturasEntramEmConflito(candidato, outra));
    if (!valido) {
      this.mensagemAberturas.set(`Não há espaço para inserir ${tipo === 'PORTA' ? 'a porta' : 'a janela'} na posição escolhida.`);
      this.menuContexto.set(null);
      return;
    }
    this.adicionarAbertura(tipo);
    const indice = this.aberturas.length - 1;
    const controle = this.aberturas.at(indice);
    controle.patchValue({
      centroHorizontal: this.arredondarMedida(menu.centroHorizontal),
      distanciaPiso: tipo === 'JANELA' ? this.arredondarMedida(base) : 0,
    });
    this.menuContexto.set(null);
  }

  protected excluirAberturaDoMenu(): void {
    const menu = this.menuContexto();
    if (menu?.alvo !== 'ABERTURA') return;
    this.removerAbertura(menu.indice);
    this.menuContexto.set(null);
  }

  protected fecharMenuContexto(): void { this.menuContexto.set(null); }

  protected aberturaSelecionadaNoMenu(indice: number): boolean {
    const menu = this.menuContexto();
    return menu?.alvo === 'ABERTURA' && menu.indice === indice;
  }

  protected removerAbertura(indice: number): void {
    this.aberturas.removeAt(indice);
    this.mensagemAberturas.set('');
  }

  protected removerDadosViga(): void {
    this.formularioDimensoes.controls.viga.patchValue({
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

  protected removerDadosPilar(): void {
    this.formularioDimensoes.controls.pilar.reset({
      alturaLivre: null,
      unidadeAlturaLivre: 'm',
      incluir: false,
      menorDimensao: null,
      unidadeMenorDimensao: 'cm',
    });
    this.secaoPilarAberta.set(false);
    this.mensagemAnalise.set('Dados do pilar removidos. A análise pode continuar sem esse elemento.');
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
        largura: null, unidadeLargura: 'cm', fck: null,
        cargaLajePorArea: null, comprimentoLaje: null, unidadeComprimentoLaje: 'm',
        larguraLaje: null, unidadeLarguraLaje: 'm', espessuraLaje: null, unidadeEspessuraLaje: 'cm', tipoUsoLaje: null, sobrecargaPersonalizadaLaje: null, cargaAdicionalLinear: null, naturezaCargaAdicional: null,
      },
      pilar: { alturaLivre: null, unidadeAlturaLivre: 'm', incluir: false, menorDimensao: null, unidadeMenorDimensao: 'cm' },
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
    const selecionado = this.formularioDimensoes.controls.codigoMaterial.value;
    const codigoMaterial = ['BLOCO_CONCRETO', 'BLOCO_CERAMICO', 'TABUA_E_MATA_JUNTA'].includes(selecionado ?? '')
      ? selecionado! : (this.materiais()[0]?.codigo ?? '');
    const madeira = codigoMaterial === 'TABUA_E_MATA_JUNTA';

    this.formularioDimensoes.reset({
      comprimento: 8,
      unidadeComprimento: 'm',
      altura: 2.8,
      unidadeAltura: 'm',
      espessura: madeira ? 10 : 9,
      unidadeEspessura: 'cm',
      codigoMaterial,
      viga: {
				largura: madeira ? null : 12, unidadeLargura: 'cm', fck: madeira ? null : 25,
				cargaLajePorArea: madeira ? null : 4, comprimentoLaje: madeira ? null : 4, unidadeComprimentoLaje: 'm',
				larguraLaje: madeira ? 3 : 2, unidadeLarguraLaje: 'm', espessuraLaje: madeira ? 2.5 : 10, unidadeEspessuraLaje: 'cm', tipoUsoLaje: 'RESIDENCIAL_GERAL', sobrecargaPersonalizadaLaje: null, cargaAdicionalLinear: null, naturezaCargaAdicional: null,
      },
      pilar: { alturaLivre: 2.8, unidadeAlturaLivre: 'm', incluir: true, menorDimensao: 19, unidadeMenorDimensao: 'cm' },
    });
    this.aberturas.clear();
    this.secaoAberturasAberta.set(true);
    this.secaoVigaAberta.set(true);
    this.secaoLajeAberta.set(true);
    this.secaoPilarAberta.set(true);
    this.adicionarAbertura('JANELA');
    this.aberturas.at(0).patchValue({ largura: 1.2, altura: 1.2, centroHorizontal: 1.775, distanciaPiso: 0.8, quantidade: 1 });
    this.adicionarAbertura('PORTA');
    this.aberturas.at(1).patchValue({ largura: 0.9, altura: 2.1, centroHorizontal: 4.697, quantidade: 1 });
    this.adicionarAbertura('JANELA');
    this.aberturas.at(2).patchValue({ largura: 1.2, altura: 1.2, centroHorizontal: 6.30, distanciaPiso: 0.8, quantidade: 1 });
    this.resultadoAnalise.set(null);
    this.configuracaoAnalisada.set(null);
    this.mensagemAnalise.set('Cenário carregado. Revise a configuração e selecione “Analisar parede”.');
  }

  protected mensagemCampoAbertura(indice: number, nomeCampo: 'tipo' | 'largura' | 'altura' | 'distanciaPiso'): string {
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
    const aberturas = this.obterRetangulosAberturas();

    for (const abertura of aberturas) {
      if (abertura.largura <= 0 || abertura.altura <= 0) continue;
      if (this.reservaConflitaComPilar(abertura)) {
        return `Abertura ${abertura.indice + 1} deve preservar 5 cm entre sua zona técnica e a seção física do pilar.`;
      }
      if (!this.retanguloDentroDaParede(abertura)) {
        const reserva = this.retanguloReservaElementosLocais(abertura);
        if (this.lajeConfigurada() && reserva.topo > this.alturaUtilAberturasMetros() + 0.000001) {
          return `Abertura ${abertura.indice + 1} e sua zona técnica atravessam a faixa ocupada pela laje.`;
        }
        return `Abertura ${abertura.indice + 1} ultrapassa os limites da parede com a zona técnica aplicável.`;
      }
    }

    for (let indice = 0; indice < aberturas.length; indice++) {
      for (let outroIndice = indice + 1; outroIndice < aberturas.length; outroIndice++) {
        if (this.aberturasEntramEmConflito(aberturas[indice], aberturas[outroIndice])) {
          return `Conflito de espaço: as aberturas ${indice + 1} e ${outroIndice + 1} devem preservar também as zonas de verga e contraverga.`;
        }
      }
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

    const metros = dimensao === 'altura'
      ? this.alturaUtilAberturasMetros()
      : this.converterParaMetros(valorParede, unidadeParede ?? 'm');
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

	protected estruturaDeMadeiraSelecionada(): boolean {
		return this.paredeDeMadeiraSelecionada();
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

  protected vigaConfigurada(): boolean {
		if (this.estruturaDeMadeiraSelecionada()) return false;
    const viga = this.formularioDimensoes.controls.viga.getRawValue();
    return viga.largura != null && !this.mensagemConfiguracaoViga();
  }

  protected lajeConfigurada(): boolean {
    const laje = this.formularioDimensoes.controls.viga.getRawValue();
		if (this.estruturaDeMadeiraSelecionada()) return laje.larguraLaje != null && laje.espessuraLaje != null
			&& !this.mensagemConfiguracaoLaje();
    return laje.comprimentoLaje != null
      && laje.larguraLaje != null
      && laje.espessuraLaje != null
      && !this.mensagemConfiguracaoLaje();
  }

  protected alturaLajePercentual(): string {
    const alturaParede = this.alturaParedeMetros();
    if (!this.lajeConfigurada() || alturaParede <= 0) return '0%';
		if (this.estruturaDeMadeiraSelecionada()) return '3%';
    return `${Math.min(100, this.espessuraLajeMetros() / alturaParede * 100)}%`;
  }

  protected textoParaExibicao(texto: string): string {
    const trechosPermitidos = texto
      .split(/(?<=[.!?])\s+/)
      .filter((trecho) => !/(pendente|depend\w* de validação|validação técnica|avaliação técnica|revisão técnica|supervisora)/i.test(trecho));

    return trechosPermitidos.join(' ').trim() || 'Consulte as hipóteses e limitações documentadas para este resultado.';
  }

  protected volumeEmLitros(volumeMetrosCubicos: number): string {
    return formatarNumeroResultado(volumeMetrosCubicos * 1000);
  }

	protected cargaPermanentePisoMadeira(): string {
		const piso = this.formularioDimensoes.controls.viga.getRawValue();
		if (piso.espessuraLaje == null) return '—';
		const espessura = this.converterParaMetros(piso.espessuraLaje, piso.unidadeEspessuraLaje ?? 'cm');
		return formatarNumeroResultado(espessura * 5.3955);
	}

  protected mensagemConfiguracaoLaje(): string {
    const laje = this.formularioDimensoes.controls.viga.getRawValue();
		if (this.estruturaDeMadeiraSelecionada()) {
			const possuiPiso = laje.larguraLaje != null || laje.espessuraLaje != null || laje.tipoUsoLaje != null;
			if (!possuiPiso) return '';
			if (laje.larguraLaje == null || laje.espessuraLaje == null)
				return 'Informe a profundidade e a espessura das tábuas do piso superior.';
			if (laje.tipoUsoLaje === 'PERSONALIZADO' && laje.sobrecargaPersonalizadaLaje == null)
				return 'Informe a sobrecarga personalizada do piso superior.';
			return '';
		}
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
    if (possuiEspessura && this.espessuraLajeMetros() > this.alturaParedeMetros()) return 'A espessura da laje deve caber dentro da altura total da parede.';
    if (laje.tipoUsoLaje === 'PERSONALIZADO' && (laje.sobrecargaPersonalizadaLaje === null || laje.sobrecargaPersonalizadaLaje === undefined)) return 'Informe a sobrecarga personalizada ou selecione outro tipo de uso.';
    return '';
  }

  protected mensagemConfiguracaoViga(): string {
		if (this.estruturaDeMadeiraSelecionada()) return '';
    const viga = this.formularioDimensoes.controls.viga.getRawValue();
    if (viga.largura == null && viga.fck != null) {
      return 'Complete os dados da viga: falta informar a largura. Para analisar somente a parede, deixe os campos da viga vazios.';
    }
    if (viga.largura == null) {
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
	if (!pilar.incluir) return '';
    if (!this.estruturaDeMadeiraSelecionada() && !this.vigaConfigurada()) return 'Para calcular o pilar, informe primeiro os dados completos da viga.';
    const dimensao = this.converterParaMetros(pilar.menorDimensao ?? 0, pilar.unidadeMenorDimensao ?? 'cm');
		if (this.estruturaDeMadeiraSelecionada() && dimensao <= 0) return 'Informe a largura inicial dos esteios de madeira.';
		if (!this.estruturaDeMadeiraSelecionada() && dimensao < 0.14) return 'A dimensão inicial dos pilares de concreto deve ser de pelo menos 14 cm.';
    if (2 * dimensao > this.comprimentoParedeMetros()) {
      return 'O comprimento da parede deve comportar integralmente os dois pilares extremos.';
    }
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
    return pilar.incluir === true;
  }

  protected aberturasParaVisualizacao(): AberturaVisual[] {
    if (!this.visualizacaoParedeValida()) {
      return [];
    }

    const dimensoes = this.formularioDimensoes.getRawValue();
    const comprimentoParede = this.converterParaMetros(dimensoes.comprimento ?? 1, dimensoes.unidadeComprimento ?? 'm');
    const alturaParede = this.converterParaMetros(dimensoes.altura ?? 1, dimensoes.unidadeAltura ?? 'm');
    const aberturas = this.obterAberturasRequest().map((abertura, indiceControle) => ({ ...abertura, indiceControle }));

    const larguraOcupadaPercentual = aberturas.reduce(
      (total, abertura) => total + Math.min(100, Math.max(0, (abertura.largura / comprimentoParede) * 100)),
      0,
    );
    const espacoLivrePercentual = Math.max(0, 100 - larguraOcupadaPercentual);
    const espacamentoPercentual = espacoLivrePercentual / (aberturas.length + 1);
    let esquerdaAcumulada = espacamentoPercentual;

    return aberturas.map((abertura) => {
      const incompleta = abertura.largura <= 0 || abertura.altura <= 0;
      const dimensoesVisuais = this.dimensoesVisuaisAbertura(abertura);
      const larguraPercentual = Math.min(100, Math.max(0, (dimensoesVisuais.largura / comprimentoParede) * 100));
      const alturaPercentual = Math.min(100, Math.max(0, (dimensoesVisuais.altura / alturaParede) * 100));
      const centroInformado = this.aberturas.at(abertura.indiceControle).get('centroHorizontal')?.value as number | null;
      const esquerda = centroInformado == null
        ? esquerdaAcumulada
        : Math.min(100 - larguraPercentual, Math.max(0, (centroInformado - dimensoesVisuais.largura / 2) / comprimentoParede * 100));
      esquerdaAcumulada += larguraPercentual + espacamentoPercentual;
      const baseMetros = this.baseAberturaMetros(abertura.indiceControle, abertura);
      const base = Math.min(100 - alturaPercentual, Math.max(0, baseMetros / alturaParede * 100));

      return {
        tipo: abertura.tipo,
        indiceControle: abertura.indiceControle,
        incompleta,
        estiloZonaReserva: this.estiloZonaReserva(
          this.criarRetangulo(abertura.indiceControle, abertura, this.centroAberturaMetros(abertura.indiceControle), baseMetros),
          comprimentoParede,
          alturaParede,
        ),
        estilo: {
          width: `${larguraPercentual}%`,
          height: `${alturaPercentual}%`,
          left: `${esquerda}%`,
          bottom: `${base}%`,
        },
      };
    });
  }

  protected pilaresParaVisualizacao(): PilarVisual[] {
    return this.faixasPilaresConfigurados().map((faixa, indice) => ({
      indice: indice + 1,
      estilo: {
        width: `${(faixa.fim - faixa.inicio) / this.comprimentoParedeMetros() * 100}%`,
        left: `${faixa.inicio / this.comprimentoParedeMetros() * 100}%`,
      },
    }));
  }

  protected iniciarRedimensionamento(
    alvo: 'PAREDE' | 'ABERTURA',
    indice: number | null,
    evento: PointerEvent,
    parede: HTMLElement,
  ): void {
    evento.preventDefault();
    evento.stopPropagation();
    (evento.currentTarget as HTMLElement).setPointerCapture(evento.pointerId);

    const dimensoes = this.formularioDimensoes.getRawValue();
    const larguraInicial = alvo === 'PAREDE'
      ? this.converterParaMetros(dimensoes.comprimento ?? 0, dimensoes.unidadeComprimento ?? 'm')
      : this.obterAberturasRequest()[indice ?? 0]?.largura ?? 0;
    const alturaInicial = alvo === 'PAREDE'
      ? this.converterParaMetros(dimensoes.altura ?? 0, dimensoes.unidadeAltura ?? 'm')
      : this.obterAberturasRequest()[indice ?? 0]?.altura ?? 0;

    this.estadoRedimensionamento = {
      alvo, indice, xInicial: evento.clientX, yInicial: evento.clientY, larguraInicial, alturaInicial,
      larguraParedePixels: parede.clientWidth, alturaParedePixels: parede.clientHeight,
      comprimentoParede: this.converterParaMetros(dimensoes.comprimento ?? 0, dimensoes.unidadeComprimento ?? 'm'),
      alturaParede: this.converterParaMetros(dimensoes.altura ?? 0, dimensoes.unidadeAltura ?? 'm'),
    };
    this.redimensionando.set(alvo === 'PAREDE' ? 'parede' : `abertura-${indice}`);
  }

  protected iniciarArrasteAbertura(indice: number, evento: PointerEvent, parede: HTMLElement): void {
    if (evento.button !== 0) return;
    evento.preventDefault();
    (evento.currentTarget as HTMLElement).setPointerCapture(evento.pointerId);
    const limites = parede.getBoundingClientRect();
    this.estadoArrasteAbertura = {
      indice,
      esquerdaParede: limites.left,
      baseParede: limites.bottom,
      larguraParedePixels: parede.clientWidth,
      alturaParedePixels: parede.clientHeight,
    };
    this.arrastandoAbertura.set(indice);
    this.atualizarPosicaoAbertura(evento.clientX, evento.clientY);
  }

  protected arrastarAbertura(evento: PointerEvent): void {
    if (!this.estadoArrasteAbertura) return;
    evento.preventDefault();
    this.atualizarPosicaoAbertura(evento.clientX, evento.clientY);
  }

  protected finalizarArrasteAbertura(): void {
    this.estadoArrasteAbertura = null;
    this.arrastandoAbertura.set(null);
  }

  protected moverAberturaPeloTeclado(indice: number, evento: KeyboardEvent): void {
    const abertura = this.obterAberturasRequest()[indice];
    const teclasPermitidas = abertura?.tipo === 'JANELA'
      ? ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown']
      : ['ArrowLeft', 'ArrowRight'];
    if (!teclasPermitidas.includes(evento.key)) return;
    evento.preventDefault();
    if (!abertura) return;
    const passo = evento.shiftKey ? 0.1 : 0.01;
    const centroAtual = this.centroAberturaMetros(indice);
    const baseAtual = this.baseAberturaMetros(indice, abertura);
    this.definirPosicaoAbertura(
      indice,
      centroAtual + (evento.key === 'ArrowRight' ? passo : evento.key === 'ArrowLeft' ? -passo : 0),
      baseAtual + (evento.key === 'ArrowUp' ? passo : evento.key === 'ArrowDown' ? -passo : 0),
    );
  }

  protected posicaoAberturaMetros(indice: number): string {
    const centro = this.centroAberturaMetros(indice);
    return `${Number(centro.toFixed(2)).toLocaleString('pt-BR')} m`;
  }

  protected identificacaoAbertura(indice: number): string {
    const tipo = this.aberturas.at(indice).get('tipo')?.value as TipoAbertura;
    return `${tipo === 'PORTA' ? 'Porta' : 'Janela'} ${indice + 1}`;
  }

  protected distanciaPisoAberturaMetros(indice: number): string {
    const abertura = this.obterAberturasRequest()[indice];
    const base = abertura ? this.baseAberturaMetros(indice, abertura) : 0;
    return `${Number(base.toFixed(2)).toLocaleString('pt-BR')} m`;
  }

  protected redimensionarPeloDesenho(evento: PointerEvent): void {
    const estado = this.estadoRedimensionamento;
    if (!estado) return;
    evento.preventDefault();

    const deltaLargura = (evento.clientX - estado.xInicial) / Math.max(1, estado.larguraParedePixels) * estado.comprimentoParede;
    const deltaAltura = (estado.yInicial - evento.clientY) / Math.max(1, estado.alturaParedePixels) * estado.alturaParede;
    this.aplicarDimensoesDoDesenho(estado.alvo, estado.indice, estado.larguraInicial + deltaLargura, estado.alturaInicial + deltaAltura);
  }

  protected finalizarRedimensionamento(): void {
    this.estadoRedimensionamento = null;
    this.redimensionando.set(null);
  }

  protected ajustarDimensaoPeloTeclado(
    alvo: 'PAREDE' | 'ABERTURA', indice: number | null, evento: KeyboardEvent,
  ): void {
    if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(evento.key)) return;
    evento.preventDefault();
    evento.stopPropagation();
    const passo = evento.shiftKey ? 0.1 : 0.01;
    const dimensoes = this.formularioDimensoes.getRawValue();
    const abertura = indice == null ? null : this.obterAberturasRequest()[indice];
    const largura = alvo === 'PAREDE'
      ? this.converterParaMetros(dimensoes.comprimento ?? 0, dimensoes.unidadeComprimento ?? 'm')
      : abertura?.largura ?? 0;
    const altura = alvo === 'PAREDE'
      ? this.converterParaMetros(dimensoes.altura ?? 0, dimensoes.unidadeAltura ?? 'm')
      : abertura?.altura ?? 0;
    this.aplicarDimensoesDoDesenho(
      alvo, indice,
      largura + (evento.key === 'ArrowRight' ? passo : evento.key === 'ArrowLeft' ? -passo : 0),
      altura + (evento.key === 'ArrowUp' ? passo : evento.key === 'ArrowDown' ? -passo : 0),
    );
  }

  private aplicarDimensoesDoDesenho(alvo: 'PAREDE' | 'ABERTURA', indice: number | null, largura: number, altura: number): void {
    if (alvo === 'PAREDE') {
      const unidadeComprimento = this.formularioDimensoes.controls.unidadeComprimento.value ?? 'm';
      const unidadeAltura = this.formularioDimensoes.controls.unidadeAltura.value ?? 'm';
      this.formularioDimensoes.patchValue({
        comprimento: this.arredondarMedida(this.converterDeMetros(Math.max(0.01, largura), unidadeComprimento)),
        altura: this.arredondarMedida(this.converterDeMetros(Math.max(0.01, altura), unidadeAltura)),
      });
      return;
    }

    const controle = indice == null ? null : this.aberturas.at(indice);
    if (!controle) return;
    const unidadeLargura = controle.get('unidadeLargura')?.value ?? 'm';
    const unidadeAltura = controle.get('unidadeAltura')?.value ?? 'm';
    controle.patchValue({
      largura: this.arredondarMedida(this.converterDeMetros(Math.min(Math.max(0.01, largura), this.comprimentoParedeMetros()), unidadeLargura)),
      altura: this.arredondarMedida(this.converterDeMetros(Math.min(Math.max(0.01, altura), this.alturaUtilAberturasMetros()), unidadeAltura)),
    });
    controle.get('largura')?.markAsTouched();
    controle.get('altura')?.markAsTouched();
  }

  private comprimentoParedeMetros(): number {
    const dimensoes = this.formularioDimensoes.getRawValue();
    return this.converterParaMetros(dimensoes.comprimento ?? 0.01, dimensoes.unidadeComprimento ?? 'm');
  }

  private alturaParedeMetros(): number {
    const dimensoes = this.formularioDimensoes.getRawValue();
    return this.converterParaMetros(dimensoes.altura ?? 0.01, dimensoes.unidadeAltura ?? 'm');
  }

  private espessuraLajeMetros(): number {
    const laje = this.formularioDimensoes.controls.viga.getRawValue();
    if (laje.espessuraLaje == null) return 0;
    return this.converterParaMetros(laje.espessuraLaje, laje.unidadeEspessuraLaje ?? 'cm');
  }

  private alturaUtilAberturasMetros(): number {
    return Math.max(0, this.alturaParedeMetros() - (this.lajeConfigurada() && !this.estruturaDeMadeiraSelecionada()
			? this.espessuraLajeMetros() : 0));
  }

  private arredondarMedida(valor: number): number { return Number(valor.toFixed(3)); }

  private atualizarPosicaoAbertura(clientX: number, clientY: number): void {
    const estado = this.estadoArrasteAbertura;
    if (!estado) return;
    const comprimento = this.comprimentoParedeMetros();
    const centro = (clientX - estado.esquerdaParede) / Math.max(1, estado.larguraParedePixels) * comprimento;
    const abertura = this.obterAberturasRequest()[estado.indice];
    const base = abertura?.tipo === 'JANELA'
      ? (estado.baseParede - clientY) / Math.max(1, estado.alturaParedePixels) * this.alturaParedeMetros() - (abertura?.altura ?? 0) / 2
      : 0;
    this.definirPosicaoAbertura(estado.indice, centro, base);
  }

  private definirPosicaoAbertura(indice: number, centroPretendido: number, basePretendida: number): void {
    const aberturas = this.obterAberturasRequest();
    const abertura = aberturas[indice];
    if (!abertura) return;
    const afastamento = this.afastamentoOperacionalAplicavel(abertura);
    const margens = this.margensElementosLocais(abertura);
    const metade = abertura.largura / 2;
    const comprimento = this.comprimentoParedeMetros();
    const centroMinimo = afastamento + margens.esquerda + metade;
    const centroMaximo = comprimento - afastamento - margens.direita - metade;
    const centro = Math.min(centroMaximo, Math.max(centroMinimo, centroPretendido));
    const base = abertura.tipo === 'PORTA'
      ? 0
      : Math.min(this.alturaUtilAberturasMetros() - afastamento - margens.topo - abertura.altura,
        Math.max(afastamento + margens.base, basePretendida));
    const candidato: RetanguloAbertura = {
      indice, tipo: abertura.tipo, largura: abertura.largura, altura: abertura.altura,
      esquerda: centro - metade, direita: centro + metade, base, topo: base + abertura.altura,
    };
    const existeConflito = this.reservaConflitaComPilar(candidato) || this.obterRetangulosAberturas()
      .some((outra) => outra.indice !== indice && this.aberturasEntramEmConflito(candidato, outra));
    if (existeConflito) return;

    const controle = this.aberturas.at(indice);
    controle.get('centroHorizontal')?.setValue(
      Math.min(centroMaximo, Math.max(centroMinimo, this.arredondarMedida(centro))),
    );
    if (abertura.tipo === 'JANELA') {
      const unidade = controle.get('unidadeDistanciaPiso')?.value ?? 'm';
      const baseSegura = Math.min(this.alturaUtilAberturasMetros() - afastamento - margens.topo - abertura.altura,
        Math.max(afastamento + margens.base, this.arredondarMedida(base)));
      controle.get('distanciaPiso')?.setValue(this.converterDeMetros(baseSegura, unidade));
    }
  }

  private revalidarPosicaoAbertura(indice: number): void {
    if (indice < 0 || this.atualizandoPosicaoAbertura) return;
    const aberturaInformada = this.obterAberturasBasicas()[indice];
    const controle = this.aberturas.at(indice);
    if (!aberturaInformada) return;
    const abertura = { ...aberturaInformada, ...this.dimensoesReservaAbertura(aberturaInformada) };

    const centroInformado = controle.get('centroHorizontal')?.value as number | null;
    const baseInformada = controle.get('distanciaPiso')?.value as number | null;
    const centroAtual = centroInformado ?? this.centroVisualPadrao(indice);
    const baseAtual = abertura.tipo === 'PORTA'
      ? 0
      : baseInformada == null ? Math.max(0, (this.alturaUtilAberturasMetros() - abertura.altura) / 2) : this.baseAberturaMetros(indice, abertura);
    const atual = this.criarRetangulo(indice, abertura, centroAtual, baseAtual);
    const outras = this.obterRetangulosVisuaisAberturas().filter((retangulo) => retangulo.indice !== indice);
    const atualValido = this.retanguloDentroDaParede(atual)
		&& !this.reservaConflitaComPilar(atual)
      && !outras.some((retangulo) => this.aberturasEntramEmConflito(atual, retangulo));
    const posicao = atualValido ? { centro: centroAtual, base: baseAtual } : this.procurarRegiaoLivre(indice, abertura, outras);
    if (!posicao) return;

    this.atualizandoPosicaoAbertura = true;
    controle.get('centroHorizontal')?.setValue(this.arredondarMedida(posicao.centro), { emitEvent: false });
    if (abertura.tipo === 'JANELA') {
      const unidade = controle.get('unidadeDistanciaPiso')?.value ?? 'm';
      controle.get('distanciaPiso')?.setValue(
        this.arredondarMedida(this.converterDeMetros(posicao.base, unidade)),
        { emitEvent: false },
      );
    }
    this.atualizandoPosicaoAbertura = false;
  }

  private procurarRegiaoLivre(indice: number, abertura: AberturaRequest, outras: RetanguloAbertura[]): { centro: number; base: number } | null {
    const comprimento = this.comprimentoParedeMetros();
    const altura = this.alturaUtilAberturasMetros();
    const afastamento = this.afastamentoOperacionalAplicavel(abertura);
    const margens = this.margensElementosLocais(abertura);
    if (abertura.largura + margens.esquerda + margens.direita + 2 * afastamento > comprimento
        || abertura.altura + margens.base + margens.topo + afastamento > altura) return null;
    const passo = 0.05;
    const bases = abertura.tipo === 'PORTA' ? [0] : this.valoresBusca(
      afastamento + margens.base,
      altura - afastamento - margens.topo - abertura.altura,
      passo,
    );
    const centros = this.valoresBusca(
      afastamento + margens.esquerda + abertura.largura / 2,
      comprimento - afastamento - margens.direita - abertura.largura / 2,
      passo,
    );

    for (const base of bases) {
      for (const centro of centros) {
        const candidato = this.criarRetangulo(indice, abertura, centro, base);
        if (!this.reservaConflitaComPilar(candidato)
            && !outras.some((retangulo) => this.aberturasEntramEmConflito(candidato, retangulo))) return { centro, base };
      }
    }
    return null;
  }

  private valoresBusca(inicio: number, fim: number, passo: number): number[] {
    const valores: number[] = [];
    for (let valor = inicio; valor <= fim + 0.000001; valor += passo) valores.push(this.arredondarMedida(valor));
    if (valores.length === 0 || Math.abs(valores[valores.length - 1] - fim) > 0.000001) valores.push(fim);
    return valores;
  }

  private criarRetangulo(indice: number, abertura: AberturaRequest, centro: number, base: number): RetanguloAbertura {
    return {
      indice, tipo: abertura.tipo, largura: abertura.largura, altura: abertura.altura,
      esquerda: centro - abertura.largura / 2, direita: centro + abertura.largura / 2,
      base, topo: base + abertura.altura,
    };
  }

  private retanguloDentroDaParede(retangulo: RetanguloAbertura): boolean {
    const tolerancia = 0.000001;
    const afastamento = this.afastamentoOperacionalAplicavel(retangulo);
    const reserva = this.retanguloReservaElementosLocais(retangulo);
    const baseMinima = retangulo.tipo === 'PORTA' ? 0 : afastamento;
    return reserva.esquerda >= afastamento - tolerancia
      && reserva.direita <= this.comprimentoParedeMetros() - afastamento + tolerancia
      && reserva.base >= baseMinima - tolerancia
      && reserva.topo <= this.alturaUtilAberturasMetros() - afastamento + tolerancia;
  }

  private centroAberturaMetros(indice: number): number {
    return this.aberturas.at(indice).get('centroHorizontal')?.value ?? this.centroVisualPadrao(indice);
  }

  private baseAberturaMetros(indice: number, abertura: AberturaRequest): number {
    if (abertura.tipo === 'PORTA') return 0;
    const controle = this.aberturas.at(indice);
    const distancia = controle.get('distanciaPiso')?.value as number | null;
    if (distancia == null) return Math.max(0, (this.alturaUtilAberturasMetros() - abertura.altura) / 2);
    return this.converterParaMetros(distancia, controle.get('unidadeDistanciaPiso')?.value ?? 'm');
  }

  private obterRetangulosAberturas(): RetanguloAbertura[] {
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
      const dimensoes = this.dimensoesReservaAbertura(abertura);
      return this.criarRetangulo(
        indice,
        { ...abertura, ...dimensoes },
        this.centroAberturaMetros(indice),
        abertura.tipo === 'PORTA' ? 0 : this.baseAberturaMetros(indice, { ...abertura, ...dimensoes }),
      );
    });
  }

  private dimensoesVisuaisAbertura(abertura: AberturaRequest): { largura: number; altura: number } {
    return {
      largura: abertura.largura > 0 ? abertura.largura : Math.min(0.4, this.comprimentoParedeMetros()),
      altura: abertura.altura > 0 ? abertura.altura : Math.min(0.4, this.alturaParedeMetros()),
    };
  }

  private dimensoesReservaAbertura(abertura: AberturaRequest): { largura: number; altura: number } {
    const alturaProvisoria = abertura.tipo === 'PORTA' ? 2.1 : 1.2;
    return {
      largura: abertura.largura > 0 ? abertura.largura : Math.min(0.4, this.comprimentoParedeMetros()),
      altura: abertura.altura > 0 ? abertura.altura : Math.min(alturaProvisoria, this.alturaParedeMetros()),
    };
  }

  private retangulosSeInterceptam(primeiro: RetanguloAbertura, segundo: RetanguloAbertura): boolean {
    const tolerancia = 0.000001;
    const metadeAfastamento = this.afastamentoEntreReservas(primeiro, segundo) / 2;
    return primeiro.esquerda - metadeAfastamento < segundo.direita + metadeAfastamento - tolerancia
      && primeiro.direita + metadeAfastamento > segundo.esquerda - metadeAfastamento + tolerancia
      && primeiro.base - metadeAfastamento < segundo.topo + metadeAfastamento - tolerancia
      && primeiro.topo + metadeAfastamento > segundo.base - metadeAfastamento + tolerancia;
  }

  private aberturasEntramEmConflito(primeira: RetanguloAbertura, segunda: RetanguloAbertura): boolean {
    return this.retangulosSeInterceptam(
      this.retanguloReservaElementosLocais(primeira),
      this.retanguloReservaElementosLocais(segunda),
    );
  }

  private afastamentoOperacionalAplicavel(abertura: Pick<RetanguloAbertura, 'largura'>): number {
    return this.elementosLocaisAplicaveis(abertura) ? 0 : App.AFASTAMENTO_OPERACIONAL_ABERTURAS;
  }

  private afastamentoEntreReservas(primeira: Pick<RetanguloAbertura, 'largura'>, segunda: Pick<RetanguloAbertura, 'largura'>): number {
    return this.elementosLocaisAplicaveis(primeira) && this.elementosLocaisAplicaveis(segunda)
      ? 0 : App.AFASTAMENTO_OPERACIONAL_ABERTURAS;
  }

  private elementosLocaisAplicaveis(abertura: Pick<RetanguloAbertura, 'largura'>): boolean {
    return this.formularioDimensoes.controls.codigoMaterial.value !== 'TABUA_E_MATA_JUNTA' && abertura.largura <= 1.5;
  }

  private margensElementosLocais(abertura: Pick<RetanguloAbertura, 'tipo' | 'largura'>): MargensReserva {
    if (!this.elementosLocaisAplicaveis(abertura)) {
      return { esquerda: 0, direita: 0, base: 0, topo: 0 };
    }
    return abertura.tipo === 'PORTA'
      ? { esquerda: 0.1, direita: 0.1, base: 0, topo: 0.1 }
      : { esquerda: 0.4, direita: 0.4, base: 0.1, topo: 0.1 };
  }

  private retanguloReservaElementosLocais(abertura: RetanguloAbertura): RetanguloAbertura {
    const margens = this.margensElementosLocais(abertura);
    return {
      ...abertura,
      largura: abertura.largura + margens.esquerda + margens.direita,
      altura: abertura.altura + margens.base + margens.topo,
      esquerda: abertura.esquerda - margens.esquerda,
      direita: abertura.direita + margens.direita,
      base: abertura.base - margens.base,
      topo: abertura.topo + margens.topo,
    };
  }

  private estiloZonaReserva(abertura: RetanguloAbertura, comprimentoParede: number, alturaParede: number): Record<string, string> {
    const reserva = this.retanguloReservaElementosLocais(abertura);
    return {
      width: `${reserva.largura / comprimentoParede * 100}%`,
      height: `${reserva.altura / alturaParede * 100}%`,
      left: `${reserva.esquerda / comprimentoParede * 100}%`,
      bottom: `${reserva.base / alturaParede * 100}%`,
    };
  }

  private reservaConflitaComPilar(abertura: RetanguloAbertura): boolean {
    if (!this.pilarConfigurado()) return false;
    const reserva = this.retanguloReservaElementosLocais(abertura);
    const afastamentoPilar = App.AFASTAMENTO_OPERACIONAL_ABERTURAS;
    const tolerancia = 0.000001;
    return this.faixasPilaresConfigurados().some((pilar) =>
      reserva.esquerda < pilar.fim + afastamentoPilar - tolerancia
        && reserva.direita > pilar.inicio - afastamentoPilar + tolerancia);
  }

  private faixasPilaresConfigurados(): FaixaPilar[] {
    if (!this.pilarConfigurado()) return [];
    const comprimento = this.comprimentoParedeMetros();
    const pilar = this.formularioDimensoes.controls.pilar.getRawValue();
    const dimensao = this.converterParaMetros(pilar.menorDimensao ?? 0.19, pilar.unidadeMenorDimensao ?? 'cm');
    if (dimensao <= 0 || dimensao > comprimento) return [];
    const quantidadePaineis = comprimento <= 7 ? 1 : Math.max(2, Math.round(comprimento / 4.5));
    const modulo = comprimento / quantidadePaineis;
    const faixas: FaixaPilar[] = [];
    for (let indice = 0; indice <= quantidadePaineis; indice++) {
      if (indice === 0) faixas.push({ inicio: 0, fim: dimensao });
      else if (indice === quantidadePaineis) faixas.push({ inicio: comprimento - dimensao, fim: comprimento });
      else {
        const centro = modulo * indice;
        faixas.push({ inicio: centro - dimensao / 2, fim: centro + dimensao / 2 });
      }
    }
    return faixas;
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

  private estadoRedimensionamento: EstadoRedimensionamento | null = null;
  private estadoArrasteAbertura: { indice: number; esquerdaParede: number; baseParede: number; larguraParedePixels: number; alturaParedePixels: number } | null = null;
  private atualizandoPosicaoAbertura = false;

  private criarAbertura(tipo: TipoAbertura) {
    return this.formBuilder.group({
      tipo: [tipo, [Validators.required]],
      largura: [0.6 as number | null, [Validators.required, Validators.min(0.01)]],
      unidadeLargura: ['m' as UnidadeComprimento],
      altura: [0.6 as number | null, [Validators.required, Validators.min(0.01)]],
      unidadeAltura: ['m' as UnidadeComprimento],
      centroHorizontal: [null as number | null],
      distanciaPiso: [null as number | null, [Validators.min(0)]],
      unidadeDistanciaPiso: ['m' as UnidadeComprimento],
    });
  }

  private obterAberturasRequest(): AberturaRequest[] {
    return this.obterAberturasBasicas().map((aberturaBasica, indice) => ({
      ...aberturaBasica,
      centroHorizontal: this.arredondarMedida(this.centroAberturaMetros(indice)),
      distanciaPiso: this.arredondarMedida(this.baseAberturaMetros(indice, aberturaBasica)),
    }));
  }

  private obterAberturasBasicas(): AberturaRequest[] {
    return this.aberturas.controls.map((controle) => {
      const tipo = controle.get('tipo')?.value ?? 'PORTA';
      const largura = this.converterParaMetros(
        controle.get('largura')?.value ?? 0,
        controle.get('unidadeLargura')?.value ?? 'm',
      );
      const altura = this.converterParaMetros(
        controle.get('altura')?.value ?? 0,
        controle.get('unidadeAltura')?.value ?? 'm',
      );
      return { tipo, largura, altura, quantidade: 1, centroHorizontal: 0, distanciaPiso: 0 };
    });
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
  indiceControle: number;
  incompleta: boolean;
  estiloZonaReserva: Record<string, string>;
  estilo: Record<string, string>;
}

interface MargensReserva {
  esquerda: number;
  direita: number;
  base: number;
  topo: number;
}

interface FaixaPilar { inicio: number; fim: number; }

interface PilarVisual { indice: number; estilo: Record<string, string>; }

interface EstadoRedimensionamento {
  alvo: 'PAREDE' | 'ABERTURA';
  indice: number | null;
  xInicial: number;
  yInicial: number;
  larguraInicial: number;
  alturaInicial: number;
  larguraParedePixels: number;
  alturaParedePixels: number;
  comprimentoParede: number;
  alturaParede: number;
}

interface RetanguloAbertura {
  indice: number;
  tipo: TipoAbertura;
  largura: number;
  altura: number;
  esquerda: number;
  direita: number;
  base: number;
  topo: number;
}

type MenuContexto =
  | { alvo: 'PAREDE'; xPixels: number; yPixels: number; centroHorizontal: number; centroVertical: number }
  | { alvo: 'ABERTURA'; indice: number; xPixels: number; yPixels: number };

interface ConfiguracaoAnalisada {
  comprimento: number;
  altura: number;
  espessura: number;
  material: string;
  portas: number;
  janelas: number;
  aberturas: AberturaRequest[];
  areaLaje?: number | null;
  comprimentoLaje?: number | null;
  larguraLaje?: number | null;
  espessuraLaje?: number | null;
}
