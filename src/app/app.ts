import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { AbstractControl, FormArray, FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { RouterOutlet } from '@angular/router';
import { HttpErrorResponse } from '@angular/common/http';

import {
  AberturaRequest,
  AnaliseGeometricaResponse,
  MaterialDisponivel,
  TipoAbertura,
} from './core/api/analise-geometrica.models';
import { AnaliseGeometricaService } from './core/api/analise-geometrica.service';
import { mapearErroAnalise } from './core/api/mapear-erro-analise';
import { ResultadosAnaliseComponent } from './features/analise/resultados-analise/resultados-analise';
import { ConfiguracaoParedeComponent } from './features/analise/configuracao-parede/configuracao-parede';
import { EditorAberturasComponent } from './features/analise/editor-aberturas/editor-aberturas';
import { ConfiguracaoEstruturaComponent } from './features/analise/configuracao-estrutura/configuracao-estrutura';
import { FachadaPreviewComponent } from './features/analise/fachada-preview/fachada-preview';
import {
  projetarAberturasFachada,
  projetarPilaresFachada,
  type ModeloFachadaPreview,
  type AberturaFachadaVisual,
  type PilarFachadaVisual,
} from './features/analise/fachada-preview/projetar-fachada';
import {
  validarConfiguracaoLaje,
  validarConfiguracaoPilar,
  validarConfiguracaoViga,
} from './features/analise/configuracao-estrutura/validar-configuracao-estrutura';
import { criarFormularioAbertura, criarFormularioAnalise, type ValoresFormularioAnalise } from './features/analise/formulario-analise/formulario-analise';
import { criarCenarioDemonstracao, valoresFormularioLimpo } from './features/analise/formulario-analise/cenarios-formulario';
import { ConfiguracaoAnalisada, mapearAnalise } from './features/analise/formulario-analise/mapear-analise';
import {
  aberturaDentroDaParede,
  aberturasEntramEmConflito as verificarConflitoEntreAberturas,
  afastamentoOperacionalAplicavel,
  criarRetanguloAbertura,
  procurarRegiaoLivre as buscarRegiaoLivre,
  reservarElementosLocais,
  reservaConflitaComFaixas,
  retangulosSeInterceptam as verificarIntersecaoRetangulos,
  type RetanguloAbertura,
} from './features/analise/geometria-aberturas/geometria-aberturas';
import {
  criarContextoGeometriaAberturas,
  dimensoesReservaAbertura,
  mapearAberturasDoFormulario,
  proporDimensoesRelativas,
  proporPosicaoAbertura,
  proporRevalidacaoAbertura,
  validarInsercaoAbertura,
} from './features/analise/geometria-aberturas/operacoes-aberturas';
import { adaptarAnaliseParaCena } from './features/exploracao/modelo-cena/adaptar-analise-para-cena';
import { converterDeMetros, converterParaMetros } from './shared/unidades/comprimento';
import { formatarNumeroResultado } from './shared/formatacao/numero-resultado';
import { PerfisLocaisComponent } from './perfis-locais';
import { PerfisLocaisService, type ProjetoLocal, type SnapshotProjeto } from './core/api/perfis-locais.service';

type RascunhoAbertura = { tipo: TipoAbertura; [campo: string]: unknown };
type RascunhoProjeto = { valores: ValoresFormularioAnalise; aberturas: RascunhoAbertura[]; versaoBaseId: string | null };

@Component({
  selector: 'app-root',
  imports: [
    MatButtonModule,
    MatProgressSpinnerModule,
    ReactiveFormsModule,
    ConfiguracaoParedeComponent,
    EditorAberturasComponent,
    ConfiguracaoEstruturaComponent,
    FachadaPreviewComponent,
    ResultadosAnaliseComponent,
    RouterOutlet,
    PerfisLocaisComponent,
  ],
  templateUrl: './app.html',
  styleUrl: './app.scss',
})
export class App implements OnInit {
  private readonly analiseGeometricaService = inject(AnaliseGeometricaService);
  private readonly formBuilder = inject(FormBuilder);
  private readonly perfisLocaisService = inject(PerfisLocaisService);

  protected readonly formularioDimensoes = criarFormularioAnalise(this.formBuilder);
  private projetoAtivoId: string | null = null;
  private versaoBaseId: string | null = null;
  private revisaoFormulario = 0;
  private sequenciaAnalise = 0;
  protected readonly estadoSalvarProjeto = signal<'ocioso' | 'salvando' | 'sucesso' | 'erro' | 'conflito'>('ocioso');

  protected readonly enviandoAnalise = signal(false);
  protected readonly mensagemAnalise = signal('');
  protected readonly mensagemAberturas = signal('');
  protected readonly materiais = signal<MaterialDisponivel[]>([]);
  protected readonly mensagemMateriais = signal('');
  protected readonly resultadoAnalise = signal<AnaliseGeometricaResponse | null>(null);
  protected readonly configuracaoAnalisada = signal<ConfiguracaoAnalisada | null>(null);
  protected readonly secaoAberturasAberta = signal(false);
  protected readonly secaoVigaAberta = signal(false);
  protected readonly secaoLajeAberta = signal(false);
  protected readonly secaoPilarAberta = signal(false);
  private temporizadorMensagemSalva: ReturnType<typeof setTimeout> | null = null;
  protected readonly cenaAnalise = computed(() => {
    const configuracao = this.configuracaoAnalisada();
    const resultado = this.resultadoAnalise();
    return configuracao && resultado ? adaptarAnaliseParaCena(configuracao, resultado) : null;
  });

  ngOnInit(): void {
    this.formularioDimensoes.valueChanges.subscribe(() => {
      this.revisaoFormulario++;
      this.sequenciaAnalise++;
      this.salvarRascunhoProjeto();
      this.enviandoAnalise.set(false);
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
    this.carregarMateriais();
  }

  protected selecionarProjeto(projeto: ProjetoLocal | null): void {
    this.limparTemporizadorMensagemSalva();
    this.revisaoFormulario++;
    this.sequenciaAnalise++;
    this.projetoAtivoId = projeto?.id ?? null;
    this.versaoBaseId = null;
    this.estadoSalvarProjeto.set('ocioso');
    this.enviandoAnalise.set(false);
    this.resultadoAnalise.set(null);
    this.configuracaoAnalisada.set(null);
    if (!projeto) {
      this.limparFormulario();
      return;
    }
    this.perfisLocaisService.obterVersaoAtual(projeto).subscribe({
      next: versao => {
        if (this.projetoAtivoId !== projeto.id) return;
        this.versaoBaseId = versao.id;
        const rascunho = this.lerRascunhoProjeto(projeto.id);
        if (rascunho && !this.rascunhoIgualAoSnapshot(rascunho, versao.snapshot)) {
          this.restaurarRascunho(rascunho);
          this.mensagemAnalise.set('Rascunho local recuperado. Analise novamente antes de usar os resultados.');
          if (rascunho.versaoBaseId !== versao.id) {
            this.versaoBaseId = rascunho.versaoBaseId;
            this.estadoSalvarProjeto.set('conflito');
          }
        } else {
          this.restaurarSnapshot(versao.snapshot);
          this.removerRascunhoProjeto();
        }
      },
      error: () => {
        if (this.projetoAtivoId !== projeto.id) return;
        const rascunho = this.lerRascunhoProjeto(projeto.id);
        if (rascunho) this.restaurarRascunho(rascunho);
        else this.limparFormulario();
      },
    });
  }

  protected descartarRascunhoProjeto(projeto: ProjetoLocal): void {
    if (this.projetoAtivoId !== projeto.id) return;
    this.removerRascunhoProjeto();
    this.selecionarProjeto(projeto);
  }

  protected salvarProjeto(solicitacao: { projeto: ProjetoLocal; recemCriado: boolean }): void {
    this.limparTemporizadorMensagemSalva();
    if (this.projetoAtivoId !== solicitacao.projeto.id) this.versaoBaseId = null;
    this.projetoAtivoId = solicitacao.projeto.id;
    const valores = this.formularioDimensoes.getRawValue() as Record<string, unknown>;
    delete valores['aberturas'];
    const snapshot: SnapshotProjeto = {
      schemaVersion: 1,
      valores,
      aberturas: this.aberturas.getRawValue() as Array<Record<string, unknown>>,
    };
    const revisaoSalva = this.revisaoFormulario;
    const versaoBaseId = this.versaoBaseId;
    this.salvarRascunhoProjeto();
    this.estadoSalvarProjeto.set('salvando');
    this.perfisLocaisService.salvarVersao(solicitacao.projeto, snapshot, versaoBaseId).subscribe({
      next: versao => {
        if (this.projetoAtivoId !== solicitacao.projeto.id) return;
        this.versaoBaseId = versao.id;
        if (this.revisaoFormulario === revisaoSalva) this.removerRascunhoProjeto();
        else this.salvarRascunhoProjeto();
        this.estadoSalvarProjeto.set('sucesso');
        this.temporizadorMensagemSalva = setTimeout(() => {
          this.estadoSalvarProjeto.set('ocioso');
          this.temporizadorMensagemSalva = null;
        }, 3000);
      },
      error: (erro: unknown) => {
        if (this.projetoAtivoId === solicitacao.projeto.id)
          this.estadoSalvarProjeto.set(erro instanceof HttpErrorResponse && erro.status === 409 ? 'conflito' : 'erro');
      },
    });
  }

  private limparTemporizadorMensagemSalva(): void {
    if (this.temporizadorMensagemSalva !== null) {
      clearTimeout(this.temporizadorMensagemSalva);
      this.temporizadorMensagemSalva = null;
    }
  }

  private restaurarSnapshot(snapshot: SnapshotProjeto): void {
    this.restaurarRascunho({
      valores: { ...snapshot.valores, aberturas: [] } as unknown as ValoresFormularioAnalise,
      aberturas: snapshot.aberturas as RascunhoAbertura[],
    });
  }

  private restaurarRascunho(rascunho: { valores: ValoresFormularioAnalise; aberturas: RascunhoAbertura[] }): void {
    this.aberturas.clear({ emitEvent: false });
    this.formularioDimensoes.reset({ ...rascunho.valores, aberturas: [] }, { emitEvent: false });
    rascunho.aberturas.forEach(abertura => {
      const controle = this.criarAbertura(abertura.tipo);
      controle.patchValue(abertura, { emitEvent: false });
      this.aberturas.push(controle, { emitEvent: false });
      this.registrarControleAbertura(controle);
    });
    this.revisaoFormulario++;
    this.resultadoAnalise.set(null);
    this.configuracaoAnalisada.set(null);
    this.mensagemAnalise.set('Projeto carregado. Analise a parede para atualizar os resultados.');
  }

  private salvarRascunhoProjeto(): void {
    if (!this.projetoAtivoId) return;
    try {
      globalThis.localStorage?.setItem(`structify.rascunho.${this.projetoAtivoId}`, JSON.stringify({
        valores: this.formularioDimensoes.getRawValue(),
        aberturas: this.aberturas.getRawValue(),
        versaoBaseId: this.versaoBaseId,
      }));
    } catch { /* O editor continua utilizável se o armazenamento local estiver indisponível. */ }
  }

  private lerRascunhoProjeto(id: string): RascunhoProjeto | null {
    try {
      const texto = globalThis.localStorage?.getItem(`structify.rascunho.${id}`);
      if (!texto) return null;
      const rascunho = JSON.parse(texto) as Partial<RascunhoProjeto>;
      return rascunho.valores && Array.isArray(rascunho.aberturas)
        ? { valores: rascunho.valores, aberturas: rascunho.aberturas, versaoBaseId: rascunho.versaoBaseId ?? null }
        : null;
    } catch { return null; }
  }

  private removerRascunhoProjeto(): void {
    if (!this.projetoAtivoId) return;
    try { globalThis.localStorage?.removeItem(`structify.rascunho.${this.projetoAtivoId}`); }
    catch { /* O armazenamento local pode estar indisponível. */ }
  }

  private rascunhoIgualAoSnapshot(rascunho: RascunhoProjeto, snapshot: SnapshotProjeto): boolean {
    const valores = { ...rascunho.valores } as Record<string, unknown>;
    delete valores['aberturas'];
    return JSON.stringify(this.ordenarParaComparacao({ valores, aberturas: rascunho.aberturas })) ===
      JSON.stringify(this.ordenarParaComparacao({ valores: snapshot.valores, aberturas: snapshot.aberturas }));
  }

  private ordenarParaComparacao(valor: unknown): unknown {
    if (Array.isArray(valor)) return valor.map(parte => this.ordenarParaComparacao(parte));
    if (valor !== null && typeof valor === 'object') {
      return Object.fromEntries(Object.entries(valor).sort(([a], [b]) => a.localeCompare(b))
        .map(([chave, parte]) => [chave, this.ordenarParaComparacao(parte)]));
    }
    return valor;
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
    const { configuracao, request } = mapearAnalise(
      dimensoes, aberturas, this.nomeMaterialSelecionado(), this.estruturaDeMadeiraSelecionada(),
    );
    const revisaoAnalisada = this.revisaoFormulario;
    const requisicaoAnalisada = ++this.sequenciaAnalise;

    this.analiseGeometricaService
      .analisar(request)
      .subscribe({
        next: (resultado) => {
          if (revisaoAnalisada !== this.revisaoFormulario || requisicaoAnalisada !== this.sequenciaAnalise) return;
          this.resultadoAnalise.set(resultado);
          this.configuracaoAnalisada.set(configuracao);
          this.enviandoAnalise.set(false);
        },
        error: (erro) => {
          if (revisaoAnalisada !== this.revisaoFormulario || requisicaoAnalisada !== this.sequenciaAnalise) return;
          this.mensagemAnalise.set(mapearErroAnalise(erro));
          this.enviandoAnalise.set(false);
        },
      });
  }

  protected avisoEspessuraMaterial(): string {
    const dimensoes = this.formularioDimensoes.getRawValue();
    const material = this.materiais().find((item) => item.codigo === dimensoes.codigoMaterial);
    if (!material || dimensoes.espessura === null) {
      return '';
    }

    const espessuraInformada = converterParaMetros(
      dimensoes.espessura,
      dimensoes.unidadeEspessura ?? 'cm',
    );
    if (Math.abs(espessuraInformada - material.espessuraNominalMetros) < 0.000001) {
      return '';
    }

    if (material.sistemaConstrutivo === 'TABUA_E_MATA_JUNTA') {
      return '';
    }

    const referencias = material.codigo === 'BLOCO_CERAMICO' ? [9, 11.5, 14] : [9, 14, 19];
    const informadaCm = espessuraInformada * 100;
    const referenciaCm = referencias.reduce((escolhida, candidata) =>
      Math.abs(candidata - informadaCm) < Math.abs(escolhida - informadaCm) ? candidata : escolhida);
    const categoriaVaoCm = [10, 15, 20].find((categoria) => categoria >= informadaCm) ?? 20;
    return `Espessura informada: ${formatarNumeroResultado(informadaCm)} cm. Blocos e argamassa usam a composição SINAPI de ${formatarNumeroResultado(referenciaCm)} cm, a mais próxima para este material. Vergas e contravergas usam a categoria de ${formatarNumeroResultado(categoriaVaoCm)} cm. A geometria e a referência axial da parede usam a espessura informada.`;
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
    this.registrarControleAbertura(controle);
    this.revalidarPosicaoAbertura(this.aberturas.controls.indexOf(controle));
    this.mensagemAberturas.set('');
  }

  private registrarControleAbertura(controle: ReturnType<App['criarAbertura']>): void {
    for (const campo of ['tipo', 'largura', 'unidadeLargura', 'altura', 'unidadeAltura'] as const) {
      const campoAbertura: AbstractControl = controle.controls[campo];
      campoAbertura.valueChanges.subscribe(() => this.revalidarPosicaoAbertura(this.aberturas.controls.indexOf(controle)));
    }
  }

  protected inserirAberturaNaPosicao(evento: { tipo: TipoAbertura; centroHorizontal: number; centroVertical: number }): void {
    const { tipo, centroHorizontal, centroVertical } = evento;
    const abertura: AberturaRequest = { tipo, largura: 0.6, altura: 0.6, quantidade: 1, centroHorizontal: 0, distanciaPiso: 0 };
    const base = tipo === 'PORTA' ? 0 : centroVertical - abertura.altura / 2;
    const candidato = this.criarRetangulo(this.aberturas.length, abertura, centroHorizontal, base);
    const valido = validarInsercaoAbertura(
      candidato, this.obterRetangulosAberturas(), this.contextoGeometriaAberturas(),
    );
    if (!valido) {
      this.mensagemAberturas.set(`Não há espaço para inserir ${tipo === 'PORTA' ? 'a porta' : 'a janela'} na posição escolhida.`);
      return;
    }
    this.adicionarAbertura(tipo);
    const indice = this.aberturas.length - 1;
    const controle = this.aberturas.at(indice);
    controle.patchValue({
      centroHorizontal: this.arredondarMedida(centroHorizontal),
      distanciaPiso: tipo === 'JANELA' ? this.arredondarMedida(base) : 0,
    });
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
    this.formularioDimensoes.reset(valoresFormularioLimpo(this.materiais()[0]?.codigo ?? ''));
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
    const cenario = criarCenarioDemonstracao(codigoMaterial);
    this.formularioDimensoes.reset(cenario.valores);
    this.aberturas.clear();
    this.secaoAberturasAberta.set(true);
    this.secaoVigaAberta.set(true);
    this.secaoLajeAberta.set(true);
    this.secaoPilarAberta.set(true);
    cenario.aberturas.forEach((abertura, indice) => {
      this.adicionarAbertura(abertura.tipo);
      this.aberturas.at(indice).patchValue({ ...abertura, quantidade: 1 });
    });
    this.resultadoAnalise.set(null);
    this.configuracaoAnalisada.set(null);
    this.mensagemAnalise.set('Cenário carregado. Revise a configuração e selecione “Analisar parede”.');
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

  protected proporcaoVisualParede(): string {
    const dimensoes = this.formularioDimensoes.getRawValue();
    const comprimento = converterParaMetros(dimensoes.comprimento ?? 1, dimensoes.unidadeComprimento ?? 'm');
    const altura = converterParaMetros(dimensoes.altura ?? 1, dimensoes.unidadeAltura ?? 'm');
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

	protected cargaPermanentePisoMadeira(): string {
		const piso = this.formularioDimensoes.controls.viga.getRawValue();
		if (piso.espessuraLaje == null) return '—';
		const espessura = converterParaMetros(piso.espessuraLaje, piso.unidadeEspessuraLaje ?? 'cm');
		return formatarNumeroResultado(espessura * 5.3955);
	}

  protected mensagemConfiguracaoLaje(): string {
    return validarConfiguracaoLaje(this.formularioDimensoes.getRawValue(), this.estruturaDeMadeiraSelecionada());
  }

  protected mensagemConfiguracaoViga(): string {
    return validarConfiguracaoViga(this.formularioDimensoes.getRawValue(), this.estruturaDeMadeiraSelecionada());
  }

  protected mensagemConfiguracaoPilar(): string {
    return validarConfiguracaoPilar(
      this.formularioDimensoes.getRawValue(), this.estruturaDeMadeiraSelecionada(), this.vigaConfigurada(),
    );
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

  protected aberturasParaVisualizacao(): AberturaFachadaVisual[] {
    if (!this.visualizacaoParedeValida()) return [];
    const aberturas = this.obterAberturasRequest().map((abertura, indiceControle) => ({
      ...abertura, indiceControle,
    }));
    return projetarAberturasFachada(
      aberturas, this.comprimentoParedeMetros(), this.alturaParedeMetros(),
      !this.estruturaDeMadeiraSelecionada(),
    );
  }

  protected pilaresParaVisualizacao(): PilarFachadaVisual[] {
    return projetarPilaresFachada(this.faixasPilaresConfigurados(), this.comprimentoParedeMetros());
  }

  protected modeloFachadaPreview(): ModeloFachadaPreview {
    const aberturas = this.aberturasParaVisualizacao().map((abertura) => ({
      ...abertura,
      identificacao: this.identificacaoAbertura(abertura.indiceControle),
      posicao: this.posicaoAberturaMetros(abertura.indiceControle),
      distanciaPisoFormatada: this.distanciaPisoAberturaMetros(abertura.indiceControle),
    }));

    return {
      visualizacaoValida: this.visualizacaoParedeValida(),
      paredeMadeira: this.paredeDeMadeiraSelecionada(),
      paredeConcreto: this.paredeDeConcretoSelecionada(),
      proporcaoParede: this.proporcaoVisualParede(),
      aberturas,
      pilares: this.pilaresParaVisualizacao(),
      lajeConfigurada: this.lajeConfigurada(),
      alturaLaje: this.alturaLajePercentual(),
      vigaConfigurada: this.vigaConfigurada(),
      pilarConfigurado: this.pilarConfigurado(),
      nomeMaterial: this.nomeMaterialSelecionado(),
      espessura: this.espessuraInformada(),
      comprimentoParede: this.comprimentoParedeMetros(),
      alturaParede: this.alturaParedeMetros(),
    };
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

  protected aplicarDimensoesDoDesenho(alvo: 'PAREDE' | 'ABERTURA', indice: number | null, largura: number, altura: number): void {
    if (alvo === 'PAREDE') {
      const unidadeComprimento = this.formularioDimensoes.controls.unidadeComprimento.value ?? 'm';
      const unidadeAltura = this.formularioDimensoes.controls.unidadeAltura.value ?? 'm';
      this.formularioDimensoes.patchValue({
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

  protected aplicarAlteracaoDimensoes(evento: {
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

  protected comprimentoParedeMetros(): number {
    const dimensoes = this.formularioDimensoes.getRawValue();
    return converterParaMetros(dimensoes.comprimento ?? 0.01, dimensoes.unidadeComprimento ?? 'm');
  }

  protected alturaParedeMetros(): number {
    const dimensoes = this.formularioDimensoes.getRawValue();
    return converterParaMetros(dimensoes.altura ?? 0.01, dimensoes.unidadeAltura ?? 'm');
  }

  private espessuraLajeMetros(): number {
    const laje = this.formularioDimensoes.controls.viga.getRawValue();
    if (laje.espessuraLaje == null) return 0;
    return converterParaMetros(laje.espessuraLaje, laje.unidadeEspessuraLaje ?? 'cm');
  }

  protected alturaUtilAberturasMetros(): number {
	return this.contextoGeometriaAberturas().alturaUtil;
  }

  private arredondarMedida(valor: number): number { return Number(valor.toFixed(3)); }

  protected definirPosicaoAbertura(indice: number, centroPretendido: number, basePretendida: number): void {
    const aberturas = this.obterAberturasRequest();
    const abertura = aberturas[indice];
    if (!abertura) return;
    const posicao = proporPosicaoAbertura(indice, abertura, centroPretendido, basePretendida,
      this.obterRetangulosAberturas(), this.contextoGeometriaAberturas());
    if (!posicao) return;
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
  }

  private revalidarPosicaoAbertura(indice: number): void {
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

  private retanguloDentroDaParede(retangulo: RetanguloAbertura): boolean {
    return aberturaDentroDaParede(retangulo, this.contextoGeometriaAberturas());
  }

  private centroAberturaMetros(indice: number): number {
    return this.aberturas.at(indice).get('centroHorizontal')?.value ?? this.centroVisualPadrao(indice);
  }

  private baseAberturaMetros(indice: number, abertura: AberturaRequest): number {
    if (abertura.tipo === 'PORTA') return 0;
    const controle = this.aberturas.at(indice);
    const distancia = controle.get('distanciaPiso')?.value as number | null;
    if (distancia == null) return Math.max(0, (this.alturaUtilAberturasMetros() - abertura.altura) / 2);
    return converterParaMetros(distancia, controle.get('unidadeDistanciaPiso')?.value ?? 'm');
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

  private retangulosSeInterceptam(primeiro: RetanguloAbertura, segundo: RetanguloAbertura): boolean {
    return verificarIntersecaoRetangulos(primeiro, segundo, this.afastamentoEntreReservas(primeiro, segundo));
  }

  private aberturasEntramEmConflito(primeira: RetanguloAbertura, segunda: RetanguloAbertura): boolean {
    return verificarConflitoEntreAberturas(primeira, segunda, !this.estruturaDeMadeiraSelecionada());
  }

  private afastamentoOperacionalAplicavel(abertura: Pick<RetanguloAbertura, 'largura'>): number {
    return afastamentoOperacionalAplicavel(abertura, !this.estruturaDeMadeiraSelecionada());
  }

  private afastamentoEntreReservas(primeira: Pick<RetanguloAbertura, 'largura'>, segunda: Pick<RetanguloAbertura, 'largura'>): number {
    return this.afastamentoOperacionalAplicavel(primeira) === 0 && this.afastamentoOperacionalAplicavel(segunda) === 0
      ? 0 : 0.05;
  }

  private retanguloReservaElementosLocais(abertura: RetanguloAbertura): RetanguloAbertura {
    return reservarElementosLocais(abertura, !this.estruturaDeMadeiraSelecionada());
  }

  private reservaConflitaComPilar(abertura: RetanguloAbertura): boolean {
    return reservaConflitaComFaixas(abertura, this.contextoGeometriaAberturas());
  }

  private contextoGeometriaAberturas() {
    const dimensoes = this.formularioDimensoes.getRawValue();
    const viga = this.formularioDimensoes.controls.viga.getRawValue();
    const pilar = this.formularioDimensoes.controls.pilar.getRawValue();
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

  private faixasPilaresConfigurados(): FaixaPilar[] {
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

  private criarAbertura(tipo: TipoAbertura) {
    return criarFormularioAbertura(this.formBuilder, tipo);
  }

  private obterAberturasRequest(): AberturaRequest[] {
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

}

interface FaixaPilar { inicio: number; fim: number; }
