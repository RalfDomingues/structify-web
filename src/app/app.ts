import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { AbstractControl, FormArray, FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { RouterOutlet } from '@angular/router';

import {
  AnaliseGeometricaResponse,
  MaterialDisponivel,
  ResultadoPilar,
  SolicitacoesVigasCompartilhadasResponse,
  TipoAbertura,
} from './core/api/analise-geometrica.models';
import { AnaliseGeometricaService } from './core/api/analise-geometrica.service';
import { mapearErroAnalise } from './core/api/mapear-erro-analise';
import { analisarConjunto } from './features/analise/formulario-analise/analisar-conjunto';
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
import { criarFormularioAnalise } from './features/analise/formulario-analise/formulario-analise';
import { criarCenarioDemonstracao, criarCenarioCasa3d, criarParedesCasaDemonstracao, valoresFormularioLimpo } from './features/analise/formulario-analise/cenarios-formulario';
import { ConfiguracaoAnalisada, mapearAnalise } from './features/analise/formulario-analise/mapear-analise';
import { AnaliseParedeConjunto } from './features/analise/formulario-analise/analise-conjunto';
import { prepararAnaliseConjunto, prepararRequestReferenciaLaje } from './features/analise/formulario-analise/preparar-analise-conjunto';
import { mensagemConflitoAberturas } from './features/analise/geometria-aberturas/mensagem-conflito-aberturas';
import { adaptarAnaliseParaCena } from './features/exploracao/modelo-cena/adaptar-analise-para-cena';
import { montarConjuntoCena, type LajeCompartilhada } from './features/exploracao/modelo-cena/montar-conjunto-cena';
import { aplicarSecoesPilaresCompartilhados } from './features/exploracao/modelo-cena/pilares-compartilhados';
import { converterParaMetros } from './shared/unidades/comprimento';
import { formatarNumeroResultado } from './shared/formatacao/numero-resultado';
import { PerfisLocaisComponent } from './perfis-locais';
import { PerfisLocaisService, type ProjetoLocal, type VersaoProjeto, type SnapshotProjeto,
  type SnapshotParedeProjeto, type SnapshotCasaProjeto, type ParedeCasaProjeto } from './core/api/perfis-locais.service';
import { ProjetosEditor, type ConteudoProjeto } from './features/analise/persistencia/projetos-editor';
import { validarSnapshotProjeto } from './features/analise/persistencia/validar-snapshot-projeto';
import { DialogoImportarProjetoComponent } from './features/analise/persistencia/dialogo-importar-projeto';
import { ImportadorProjeto } from './features/analise/persistencia/importador-projeto';
import { adaptarSnapshotProjeto } from './features/analise/persistencia/adaptar-snapshot-projeto';
import { atualizarParedeAdicionalComSnapshot, normalizarParedeAdicional,
  semLajeSecundaria } from './features/analise/persistencia/normalizar-parede-adicional';
import { HistoricoProjeto } from './features/analise/persistencia/historico-projeto';
import { criarDocumentoExportacaoProjeto } from './features/analise/persistencia/documento-exportacao-projeto';
import { promoverParedeAdicional } from './features/analise/persistencia/promover-parede-adicional';
import { DialogoConfirmacaoPaginaComponent } from './features/analise/persistencia/dialogo-confirmacao-pagina';
import { EditorAberturas } from './features/analise/geometria-aberturas/editor-aberturas';
import { criarCasaRetangular, atualizarParedeCasa } from './features/analise/casa/modelo-casa';
import { detectarMalhaApoiosLaje } from './features/analise/casa/apoios-laje-casa';
import type { ParedeAdicionalProjeto } from './core/api/perfis-locais.service';

interface ConfirmacaoPagina {
  titulo: string;
  mensagem: string;
  confirmar: string;
  perigosa?: boolean;
  executar: () => void;
}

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
    DialogoImportarProjetoComponent,
    DialogoConfirmacaoPaginaComponent,
  ],
  templateUrl: './app.html',
  styleUrl: './app.scss',
})
export class App implements OnInit {
  private readonly analiseGeometricaService = inject(AnaliseGeometricaService);
  private readonly formBuilder = inject(FormBuilder);
  private readonly perfisLocaisService = inject(PerfisLocaisService);

  protected readonly formularioDimensoes = criarFormularioAnalise(this.formBuilder);
  private revisaoFormulario = 0;
  private sequenciaAnalise = 0;

  protected readonly enviandoAnalise = signal(false);
  protected readonly mensagemAnalise = signal('');
  protected readonly erroAnalise = signal(false);
  protected readonly materiais = signal<MaterialDisponivel[]>([]);
  protected readonly mensagemMateriais = signal('');
  protected readonly resultadoAnalise = signal<AnaliseGeometricaResponse | null>(null);
  protected readonly configuracaoAnalisada = signal<ConfiguracaoAnalisada | null>(null);
  protected readonly analisesConjunto = signal<AnaliseParedeConjunto[]>([]);
  protected readonly resultadoLajeConjunto = signal<AnaliseGeometricaResponse | null>(null);
  protected readonly solicitacoesVigasCompartilhadas = signal<SolicitacoesVigasCompartilhadasResponse | null>(null);
  protected readonly secaoVigaAberta = signal(false);
  protected readonly secaoLajeAberta = signal(false);
  protected readonly secaoPilarAberta = signal(false);
  private readonly editorAberturas = new EditorAberturas(
    this.formularioDimensoes, this.formBuilder,
    () => this.lajeConfigurada(), () => this.estruturaDeMadeiraSelecionada(),
    () => this.visualizacaoParedeValida(),
  );
  protected readonly mensagemAberturas = this.editorAberturas.mensagemAberturas;
  protected readonly secaoAberturasAberta = this.editorAberturas.secaoAberturasAberta;
  protected readonly preverPosicaoAbertura = (indice: number, centro: number, base: number) =>
    this.editorAberturas.preverPosicaoAbertura(indice, centro, base);
  protected readonly podeInserirAberturaNoPonto = (evento: { tipo: TipoAbertura; centroHorizontal: number; centroVertical: number }) =>
    this.editorAberturas.podeInserirAberturaNoPonto(evento);
  private readonly projetos = new ProjetosEditor(
    this.perfisLocaisService, this.formularioDimensoes, () => this.revisaoFormulario,
    (conteudo, recalcular) => this.restaurarRascunho(conteudo, recalcular),
    texto => { this.erroAnalise.set(false); this.mensagemAnalise.set(texto); },
    () => this.limparFormulario(),
    () => this.atualizarHistorico(),
    () => this.criarSnapshotAtual(),
    (snapshot, recalcular) => this.restaurarSnapshotProjeto(snapshot, recalcular),
  );
  protected readonly estadoSalvarProjeto = this.projetos.estadoSalvar;
  protected readonly alteracoesNaoSalvas = this.projetos.alteracoesNaoSalvas;
  protected readonly projetoAtual = signal<ProjetoLocal | null>(null);
  private readonly historico = new HistoricoProjeto(
    this.perfisLocaisService,
    mensagem => this.mensagemHistorico.set(mensagem),
  );
  protected readonly casa = signal<SnapshotCasaProjeto | null>(null);
  protected readonly paredesAdicionais = signal<ParedeAdicionalProjeto[]>([]);
  protected readonly paredeLivreAtivaId = signal<number | null>(null);
  protected readonly modeloParedePrincipal3d = signal<ModeloFachadaPreview | null>(null);
  private paredePrincipalLivre: SnapshotParedeProjeto | null = null;
  private readonly revisaoReferenciaEspacial = signal(0);
  private readonly resultadosPilaresCompartilhados = signal<ReadonlyMap<string, ResultadoPilar>>(new Map());
  protected profundidadeCasa: number | null = null;
  protected readonly mensagemCasa = signal('');
  protected readonly projetoImportado = signal<ProjetoLocal | null>(null);
  protected readonly versoesProjeto = this.historico.versoes;
  protected readonly versaoAtualProjetoId = this.historico.versaoAtualId;
  protected readonly mensagemHistorico = signal('');
  protected readonly historicoProjeto = this.historico.arvoreVersoes;
  protected readonly fluxoImportacaoProjeto = new ImportadorProjeto(this.perfisLocaisService);
  protected readonly modalImportacaoAberto = this.fluxoImportacaoProjeto.aberto;
  protected readonly importando = this.fluxoImportacaoProjeto.importando;
  protected readonly mensagemImportacao = this.fluxoImportacaoProjeto.mensagem;
  protected readonly confirmacaoPagina = signal<ConfirmacaoPagina | null>(null);
  protected readonly lajeCompartilhada = computed<LajeCompartilhada | null>(() => {
    const principalAnalise = this.analisesConjunto().find(item => item.id === null);
    const principal = principalAnalise?.configuracao;
    if (!principal?.larguraLaje || !principal.espessuraLaje) return null;
    return { comprimento: principal.comprimento, profundidade: principal.larguraLaje,
      espessura: principal.espessuraLaje, altura: principal.altura,
      espessuraParede: principal.espessura,
      madeira: !!principalAnalise?.resultado.casaAraucaria,
      malhaApoios: detectarMalhaApoiosLaje(principal.comprimento, principal.larguraLaje,
        this.paredesAdicionais(), !!principalAnalise?.resultado.casaAraucaria, principal.espessura),
      resultado: this.resultadoLajeConjunto(),
      solicitacoesVigasCompartilhadas: this.solicitacoesVigasCompartilhadas() };
  });
  protected readonly cenaAnalise = computed(() => {
    const analises = this.analisesConjunto();
    if (analises.length) {
      const cena = montarConjuntoCena(analises, this.paredesAdicionais(), this.lajeCompartilhada());
      aplicarSecoesPilaresCompartilhados(cena.elementos, this.resultadosPilaresCompartilhados());
      return cena;
    }
    const configuracao = this.configuracaoAnalisada();
    const resultado = this.resultadoAnalise();
    return configuracao && resultado ? adaptarAnaliseParaCena(configuracao, resultado) : null;
  });

  ngOnInit(): void {
    this.formularioDimensoes.valueChanges.subscribe(() => {
      this.sincronizarParedeAtiva();
      this.revisaoFormulario++;
      this.sequenciaAnalise++;
      this.erroAnalise.set(false);
      this.alteracoesNaoSalvas.set(true);
      this.enviandoAnalise.set(false);
      if (!this.resultadoAnalise()) return;
      this.resultadoAnalise.set(null);
      this.configuracaoAnalisada.set(null);
      this.analisesConjunto.set([]);
      this.mensagemAnalise.set('A configuração foi alterada. Analise novamente para atualizar os resultados.');
    });
    for (const campo of ['comprimento', 'unidadeComprimento', 'altura', 'unidadeAltura'] as const) {
      const controle: AbstractControl = this.formularioDimensoes.controls[campo];
      controle.valueChanges.subscribe(() => {
        if (campo === 'comprimento' || campo === 'unidadeComprimento') this.sincronizarComprimentoLaje();
        this.aberturas.controls.forEach((_, indice) => this.editorAberturas.revalidarPosicaoAbertura(indice));
      });
    }
    this.formularioDimensoes.controls.codigoMaterial.valueChanges.subscribe(() => {
      if (this.paredeDeMadeiraSelecionada()) {
        this.formularioDimensoes.controls.viga.reset({
          unidadeLargura: 'cm',
          unidadeComprimentoLaje: 'm',
          unidadeLarguraLaje: 'm',
          unidadeEspessuraLaje: 'cm',
        }, { emitEvent: false });
        this.formularioDimensoes.controls.pilar.patchValue({ incluir: false }, { emitEvent: false });
      }
      this.sincronizarComprimentoLaje();
      this.aberturas.controls.forEach((_, indice) => this.editorAberturas.revalidarPosicaoAbertura(indice));
    });
    for (const campo of ['incluir', 'menorDimensao', 'unidadeMenorDimensao'] as const) {
      const controle: AbstractControl = this.formularioDimensoes.controls.pilar.controls[campo];
      controle.valueChanges.subscribe(() => {
        this.aberturas.controls.forEach((_, indice) => this.editorAberturas.revalidarPosicaoAbertura(indice));
      });
    }
    for (const campo of ['comprimentoLaje', 'larguraLaje', 'espessuraLaje', 'unidadeEspessuraLaje'] as const) {
      const controle: AbstractControl = this.formularioDimensoes.controls.viga.controls[campo];
      controle.valueChanges.subscribe(() => {
        if (campo === 'larguraLaje') this.sincronizarComprimentoLaje();
        this.aberturas.controls.forEach((_, indice) => this.editorAberturas.revalidarPosicaoAbertura(indice));
      });
    }
    this.sincronizarComprimentoLaje();
    this.carregarMateriais();
  }

  protected selecionarProjeto(projeto: ProjetoLocal | null): void {
    this.paredeLivreAtivaId.set(null);
    this.modeloParedePrincipal3d.set(null);
    this.paredePrincipalLivre = null;
    this.projetoAtual.set(projeto);
    this.casa.set(null);
    this.paredesAdicionais.set([]);
    this.mensagemCasa.set('');
    this.historico.limpar();
    this.mensagemHistorico.set('');
    this.revisaoFormulario++;
    this.sequenciaAnalise++;
    this.enviandoAnalise.set(false);
    this.resultadoAnalise.set(null);
    this.configuracaoAnalisada.set(null);
    this.resultadoLajeConjunto.set(null);
    this.solicitacoesVigasCompartilhadas.set(null);
    this.resultadosPilaresCompartilhados.set(new Map());
    this.mensagemAnalise.set('');
    this.erroAnalise.set(false);
    this.secaoAberturasAberta.set(false);
    this.secaoVigaAberta.set(false);
    this.secaoLajeAberta.set(false);
    this.secaoPilarAberta.set(false);
    if (projeto)
      this.formularioDimensoes.reset(valoresFormularioLimpo(this.materiais()[0]?.codigo ?? ''), { emitEvent: false });
    this.projetos.selecionar(projeto);
    if (projeto) this.atualizarHistorico();
  }

  protected abrirVersao(versao: VersaoProjeto): void {
    if (this.alteracoesNaoSalvas()) {
      this.pedirConfirmacao({
        titulo: 'Descartar alterações?',
        mensagem: 'Há alterações não salvas. Se abrir esta versão, elas serão descartadas.',
        confirmar: 'Descartar e abrir',
        perigosa: true,
        executar: () => this.carregarVersao(versao),
      });
      return;
    }
    this.projetos.carregarVersao(versao, () => this.historico.marcarVersaoAtual(versao.id));
  }

  private carregarVersao(versao: VersaoProjeto): void {
    this.projetos.carregarVersao(versao, () => this.historico.marcarVersaoAtual(versao.id));
  }

  private pedirConfirmacao(confirmacao: ConfirmacaoPagina): void {
    this.confirmacaoPagina.set(confirmacao);
  }

  protected executarConfirmacaoPagina(): void {
    const confirmacao = this.confirmacaoPagina();
    if (!confirmacao) return;
    this.confirmacaoPagina.set(null);
    confirmacao.executar();
  }

  protected cancelarConfirmacaoPagina(): void {
    this.confirmacaoPagina.set(null);
  }

  private atualizarHistorico(): void {
    this.historico.atualizar(this.projetoAtual());
  }

  protected exportarVersaoAtual(): void {
    const versao = this.versoesProjeto().find(item => item.id === this.versaoAtualProjetoId());
    const projeto = this.projetoAtual();
    if (!versao || !projeto) return;
    const documento = criarDocumentoExportacaoProjeto(projeto, versao);
    const url = URL.createObjectURL(new Blob([JSON.stringify(documento, null, 2)], { type: 'application/json' }));
    const link = document.createElement('a'); link.href = url;
    const nomeArquivo = projeto.nome.replace(/[^a-z0-9-_]+/gi, '-').toLowerCase() || 'projeto';
    link.download = `${nomeArquivo}-v${versao.numeroVersao}.json`;
    link.click(); URL.revokeObjectURL(url);
  }

  protected async importarArquivo(evento: Event): Promise<void> {
    const entrada = evento.target as HTMLInputElement;
    const arquivo = entrada.files?.[0];
    entrada.value = '';
    const resultado = await this.fluxoImportacaoProjeto.prepararArquivo(
      arquivo,
      this.materiais(),
      this.formularioDimensoes.controls.codigoMaterial.value || this.materiais()[0]?.codigo || null,
    );
    if (resultado.tipo === 'erro') {
      this.mensagemHistorico.set(resultado.mensagem);
      return;
    }
    if (resultado.tipo === 'confirmar-material') {
      this.pedirConfirmacao({
        titulo: 'Material indisponível',
        mensagem: `O arquivo usa um material que não está disponível. Deseja importar usando ${resultado.codigoMaterial}?`,
        confirmar: 'Usar material disponível',
        executar: () => this.fluxoImportacaoProjeto.confirmarSubstituicaoMaterial(resultado.codigoMaterial),
      });
    }
  }

  protected confirmarImportacao(nomeInformado: string): void {
    this.fluxoImportacaoProjeto.confirmar(
      nomeInformado,
      this.perfisLocaisService.perfilAtualId(),
      projeto => {
        this.projetoImportado.set(projeto);
        this.mensagemHistorico.set(`Projeto “${projeto.nome}” importado.`);
      },
    );
  }

  protected descartarRascunhoProjeto(projeto: ProjetoLocal): void {
    this.projetos.descartarRascunho(projeto, selecionado => this.selecionarProjeto(selecionado));
  }

  protected salvarProjeto(solicitacao: { projeto: ProjetoLocal; recemCriado: boolean }): void {
    if ((this.casa() || this.paredesAdicionais().length) && !validarSnapshotProjeto(this.criarSnapshotAtual())) {
      this.mensagemCasa.set(this.casa()
        ? 'A casa precisa manter quatro paredes conectadas e dimensões positivas antes de salvar.'
        : 'Revise as dimensões e a configuração de cada parede antes de salvar.');
      return;
    }
    this.mensagemCasa.set('');
    this.projetos.salvar(solicitacao);
  }

  protected criarCasa(): void {
    if (this.paredeLivreAtivaId() !== null) this.selecionarParedeLivre(null);
    if (this.casa()) return;
    if (this.profundidadeCasa === null || !Number.isFinite(this.profundidadeCasa)
      || this.profundidadeCasa <= 0 || this.formularioDimensoes.invalid) {
      this.formularioDimensoes.markAllAsTouched();
      this.mensagemCasa.set('Informe uma parede válida e uma profundidade positiva para criar a casa.');
      return;
    }
    try {
      this.paredesAdicionais.set([]);
      this.casa.set(criarCasaRetangular(this.snapshotParedeAtual(), this.profundidadeCasa));
      this.revisaoFormulario++;
      this.alteracoesNaoSalvas.set(true);
      this.mensagemCasa.set('Quatro paredes criadas. Selecione uma parede para editar e salve o projeto.');
      globalThis.setTimeout(() => globalThis.document?.getElementById('titulo-casa')
        ?.scrollIntoView?.({ behavior: 'smooth', block: 'start' }), 0);
    } catch (erro) {
      this.mensagemCasa.set(erro instanceof Error ? erro.message : 'Não foi possível criar a casa.');
    }
  }

  protected selecionarParedeCasa(id: string): void {
    this.sincronizarParedeAtiva();
    const casa = this.casa();
    const parede = casa?.paredes.find(item => item.id === id);
    if (!casa || !parede || id === casa.paredeAtivaId) return;
    this.casa.set({ ...casa, paredeAtivaId: id });
    this.alteracoesNaoSalvas.set(true);
    this.restaurarRascunho({ valores: { ...parede.valores, aberturas: [] } as unknown as ConteudoProjeto['valores'],
      aberturas: parede.aberturas as ConteudoProjeto['aberturas'] }, true);
  }

  protected atualizarParedesAdicionais(paredes: ParedeAdicionalProjeto[]): void {
    const base = this.paredePrincipalLivre ?? this.snapshotParedeAtual();
    this.paredesAdicionais.set(paredes.map(parede => normalizarParedeAdicional(parede, base)));
    this.analisesConjunto.set([]);
    this.resultadoAnalise.set(null);
    this.configuracaoAnalisada.set(null);
    this.enviandoAnalise.set(false);
    const ativa = this.paredeLivreAtivaId();
    if (ativa !== null && !paredes.some(parede => parede.id === ativa)) this.selecionarParedeLivre(null);
    this.revisaoFormulario++;
    this.alteracoesNaoSalvas.set(true);
  }

  protected selecionarParedeLivre(id: number | null): void {
    if (id === this.paredeLivreAtivaId()) return;
    this.sincronizarParedeAtiva();
    const atual = this.paredeLivreAtivaId();
    if (atual === null) {
      this.paredePrincipalLivre = this.snapshotParedeAtual();
      this.modeloParedePrincipal3d.set(this.modeloFachadaPreview());
    }
    const destino = id === null ? this.paredePrincipalLivre : this.paredesAdicionais().find(parede => parede.id === id);
    if (!destino) return;
    this.paredeLivreAtivaId.set(id);
    this.restaurarRascunho({ valores: { ...(id === null ? destino.valores : semLajeSecundaria(destino.valores ?? {})), aberturas: [] } as unknown as ConteudoProjeto['valores'],
      aberturas: destino.aberturas as ConteudoProjeto['aberturas'] }, false);
    const analise = this.analisesConjunto().find(item => item.id === id);
    this.resultadoAnalise.set(analise?.resultado ?? null);
    this.configuracaoAnalisada.set(analise?.configuracao ?? null);
    if (id === null) {
      this.paredePrincipalLivre = null;
      this.modeloParedePrincipal3d.set(null);
    }
  }

  protected excluirParedePrincipal(): void {
    this.analisesConjunto.set([]);
    if (!this.paredesAdicionais().length) {
      this.casa.set(null);
      this.limparFormulario();
      return;
    }
    this.sincronizarParedeAtiva();
    const [promovida, ...restantes] = this.paredesAdicionais();
    const base = this.paredePrincipalLivre ?? this.snapshotParedeAtual();
    const promocao = promoverParedeAdicional(promovida, restantes, base);
    this.paredesAdicionais.set(promocao.paredesAdicionais);
    this.paredeLivreAtivaId.set(null);
    this.paredePrincipalLivre = null;
    this.modeloParedePrincipal3d.set(null);
    this.revisaoReferenciaEspacial.update(revisao => revisao + 1);
    this.restaurarRascunho({ valores: { ...promocao.valores, aberturas: [] } as unknown as ConteudoProjeto['valores'],
      aberturas: promocao.aberturas as ConteudoProjeto['aberturas'] }, false);
    this.alteracoesNaoSalvas.set(true);
    this.mensagemCasa.set('A parede adicional mais antiga agora é a parede principal.');
  }

  private snapshotParedeAtual(): SnapshotParedeProjeto {
    const valores = this.formularioDimensoes.getRawValue() as Record<string, unknown>;
    delete valores['aberturas'];
    return { schemaVersion: 1, valores,
      aberturas: this.formularioDimensoes.controls.aberturas.getRawValue() as Array<Record<string, unknown>> };
  }

  private sincronizarParedeAtiva(): void {
    const ativaLivre = this.paredeLivreAtivaId();
    if (ativaLivre !== null) {
      const conteudo = this.snapshotParedeAtual();
      this.paredesAdicionais.update(paredes => paredes.map(parede =>
        parede.id === ativaLivre ? atualizarParedeAdicionalComSnapshot(parede, conteudo) : parede));
      return;
    }
    const casa = this.casa();
    if (!casa) return;
    const atual = casa.paredes.find(parede => parede.id === casa.paredeAtivaId);
    if (!atual) return;
    const conteudo = this.snapshotParedeAtual();
    const parede: ParedeCasaProjeto = { ...atual, valores: conteudo.valores,
      aberturas: conteudo.aberturas };
    this.casa.set(atualizarParedeCasa(casa, parede));
  }

  private criarSnapshotAtual(): SnapshotProjeto {
    this.sincronizarParedeAtiva();
    if (this.casa()) return this.casa()!;
    const parede = this.paredePrincipalLivre ?? this.snapshotParedeAtual();
    return this.paredesAdicionais().length
      ? { ...parede, schemaVersion: 3, paredesAdicionais: this.paredesAdicionais() }
      : parede;
  }

  private restaurarSnapshotProjeto(snapshot: SnapshotProjeto, recalcular: boolean): void {
    this.analisesConjunto.set([]);
    this.paredeLivreAtivaId.set(null);
    this.paredePrincipalLivre = null;
    this.modeloParedePrincipal3d.set(null);
    const estado = adaptarSnapshotProjeto(snapshot);
    this.casa.set(estado.casa);
    this.paredesAdicionais.set(estado.paredesAdicionais);
    this.profundidadeCasa = estado.profundidadeCasa;
    this.restaurarRascunho({
      valores: { ...estado.paredeAtiva.valores, aberturas: [] } as unknown as ConteudoProjeto['valores'],
      aberturas: estado.paredeAtiva.aberturas as ConteudoProjeto['aberturas'],
    }, recalcular);
  }

  private restaurarRascunho(rascunho: ConteudoProjeto, recalcular: boolean): void {
    this.aberturas.clear({ emitEvent: false });
    this.formularioDimensoes.reset({ ...rascunho.valores, aberturas: [] }, { emitEvent: false });
    this.sincronizarComprimentoLaje();
    rascunho.aberturas.forEach(abertura => {
      const controle = this.editorAberturas.criarAbertura(abertura.tipo);
      controle.patchValue(abertura, { emitEvent: false });
      this.aberturas.push(controle, { emitEvent: false });
      this.editorAberturas.registrarControleAbertura(controle);
    });
    this.revisaoFormulario++;
    this.sequenciaAnalise++;
    this.enviandoAnalise.set(false);
    this.secaoAberturasAberta.set(rascunho.aberturas.length > 0);
    const viga = rascunho.valores.viga;
    this.secaoVigaAberta.set(viga.largura !== null || viga.fck !== null || viga.cargaAdicionalLinear !== null);
    this.secaoLajeAberta.set(viga.larguraLaje !== null || viga.espessuraLaje !== null
      || viga.cargaLajePorArea !== null || viga.tipoUsoLaje !== null);
    this.secaoPilarAberta.set(rascunho.valores.pilar.incluir === true);
    this.resultadoAnalise.set(null);
    this.configuracaoAnalisada.set(null);
    if (recalcular) this.analisesConjunto.set([]);
    this.mensagemAnalise.set('');
    this.erroAnalise.set(false);
    if (recalcular) this.analisarParede();
  }

  protected analisarParede(): void {
    this.sincronizarComprimentoLaje();
    this.erroAnalise.set(true);
    this.mensagemAnalise.set('');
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
    this.resultadoLajeConjunto.set(null);
    this.solicitacoesVigasCompartilhadas.set(null);

    const aberturas = this.editorAberturas.obterAberturasRequest();
    const { configuracao, request } = mapearAnalise(
      dimensoes, aberturas, this.nomeMaterialSelecionado(), this.estruturaDeMadeiraSelecionada(),
    );
    const revisaoAnalisada = this.revisaoFormulario;
    const requisicaoAnalisada = ++this.sequenciaAnalise;

    if (this.paredesAdicionais().length) {
      const snapshot = this.criarSnapshotAtual();
      if (snapshot.schemaVersion !== 3 || !validarSnapshotProjeto(snapshot)) {
        this.enviandoAnalise.set(false);
        this.mensagemAnalise.set('Revise as dimensões e aberturas de todas as paredes antes de analisar o conjunto.');
        return;
      }
      const principal = this.paredePrincipalLivre ?? this.snapshotParedeAtual();
      const { requisicoes, principalRequest, haLaje, malhaApoios } = prepararAnaliseConjunto(
        principal,
        this.paredesAdicionais(),
        this.paredeLivreAtivaId(),
        this.materiais(),
        { configuracao, request },
      );
      if (haLaje && !malhaApoios) {
        this.enviandoAnalise.set(false);
        this.mensagemAnalise.set('A laje do conjunto exige contorno fechado e linhas de apoio internas contínuas. Revise as paredes antes de analisar.');
        // A requisição de referência conserva a entrada inspecionável no DevTools,
        // sem distribuir carga por uma malha de apoios que não foi reconhecida.
        this.analiseGeometricaService.analisar(principalRequest).subscribe({ error: () => {} });
        return;
      }
      const referenciaRequest = malhaApoios
        ? prepararRequestReferenciaLaje(principalRequest, malhaApoios)
        : principalRequest;
      analisarConjunto(
        this.analiseGeometricaService,
        requisicoes,
        this.paredesAdicionais(),
        malhaApoios,
        principalRequest,
        referenciaRequest,
        haLaje,
      ).subscribe({
        next: ({ resultadoLaje, resultados, requestsDistribuidos, solicitacoesVigas, resultadosPilares }) => {
          if (revisaoAnalisada !== this.revisaoFormulario || requisicaoAnalisada !== this.sequenciaAnalise) return;
          const semSuportePisoMadeira = requestsDistribuidos.some((requestParede, indice) =>
            requestParede.estruturaMadeira?.cargaPisoCompartilhadoPermanente != null
            && !resultados[indice].casaAraucaria?.solicitacoes.frechais.some(frechal =>
              frechal.parcelasCarga.some(parcela => parcela.codigo === 'PISO_SUPERIOR_G')));
          if (semSuportePisoMadeira) {
            this.enviandoAnalise.set(false);
            this.mensagemAnalise.set('A API local precisa ser reiniciada para calcular a carga do piso compartilhado nos esteios de madeira.');
            return;
          }
          const analises = requisicoes.map((item, indice) => ({ id: item.id, rotulo: item.rotulo,
            funcao: malhaApoios && principalRequest.viga?.fck != null
              && !malhaApoios.areasPorParede.has(item.id) && !item.request.viga && !item.request.pilar
              ? 'VEDACAO' as const : 'APOIO' as const,
            configuracao: item.configuracao, resultado: resultados[indice] }));
          this.analisesConjunto.set(analises);
          this.resultadoLajeConjunto.set(resultadoLaje);
          this.solicitacoesVigasCompartilhadas.set(solicitacoesVigas);
          this.resultadosPilaresCompartilhados.set(resultadosPilares);
          const ativa = analises.find(item => item.id === this.paredeLivreAtivaId())!;
          this.resultadoAnalise.set(ativa.resultado);
          this.configuracaoAnalisada.set(ativa.configuracao);
          this.erroAnalise.set(false);
          this.enviandoAnalise.set(false);
        },
        error: erro => {
          if (revisaoAnalisada !== this.revisaoFormulario || requisicaoAnalisada !== this.sequenciaAnalise) return;
          this.mensagemAnalise.set(mapearErroAnalise(erro));
          this.enviandoAnalise.set(false);
        },
      });
      return;
    }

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

  protected get aberturas(): FormArray { return this.editorAberturas.aberturas; }
  protected adicionarAbertura(tipo: TipoAbertura): void { this.editorAberturas.adicionarAbertura(tipo); }
  protected inserirAberturaNaPosicao(evento: { tipo: TipoAbertura; centroHorizontal: number; centroVertical: number }): void {
    this.editorAberturas.inserirAberturaNaPosicao(evento);
  }
  protected removerAbertura(indice: number): void { this.editorAberturas.removerAbertura(indice); }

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
    this.paredeLivreAtivaId.set(null);
    this.paredePrincipalLivre = null;
    this.modeloParedePrincipal3d.set(null);
    this.paredesAdicionais.set([]);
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

  protected limparPeloUsuario(): void {
    if (this.casa()) {
      this.pedirConfirmacao({
        titulo: 'Limpar o formulário?',
        mensagem: 'As quatro paredes da casa atual serão descartadas.',
        confirmar: 'Descartar e limpar',
        perigosa: true,
        executar: () => this.limparCasaPeloUsuario(),
      });
      return;
    }
    this.limparCasaPeloUsuario();
  }

  private limparCasaPeloUsuario(): void {
    this.casa.set(null);
    this.paredesAdicionais.set([]);
    this.analisesConjunto.set([]);
    this.mensagemCasa.set('');
    this.profundidadeCasa = null;
    this.limparFormulario();
  }

  protected carregarCenarioDemonstracao(): void {
    this.analisesConjunto.set([]);
    this.paredeLivreAtivaId.set(null);
    this.paredePrincipalLivre = null;
    this.modeloParedePrincipal3d.set(null);
    this.paredesAdicionais.set([]);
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

  protected carregarCasaDemonstracao(): void {
    if (this.casa()) {
      this.pedirConfirmacao({
        titulo: 'Substituir a casa atual?',
        mensagem: 'A casa atual será substituída pelo exemplo de quatro paredes.',
        confirmar: 'Carregar exemplo',
        perigosa: true,
        executar: () => this.aplicarCasaDemonstracao(),
      });
      return;
    }
    this.aplicarCasaDemonstracao();
  }

  private aplicarCasaDemonstracao(): void {
    this.casa.set(null);
    this.carregarCenarioDemonstracao();
    this.profundidadeCasa = 6;
    this.criarCasa();
    if (this.casa()) this.mensagemAnalise.set('Casa de exemplo carregada. Selecione uma parede no modelo 3D e analise cada lado separadamente.');
  }

  protected carregarModelo3dDemonstracao(): void {
    if (this.paredesAdicionais().length || this.casa()) {
      this.pedirConfirmacao({
        titulo: 'Substituir o modelo atual?',
        mensagem: 'O modelo atual será substituído pelo exemplo de casa 3D.',
        confirmar: 'Carregar casa 3D',
        perigosa: true,
        executar: () => this.aplicarModelo3dDemonstracao(),
      });
      return;
    }
    this.aplicarModelo3dDemonstracao();
  }

  private aplicarModelo3dDemonstracao(): void {
    const selecionado = this.formularioDimensoes.controls.codigoMaterial.value;
    const codigoMaterial = ['BLOCO_CONCRETO', 'BLOCO_CERAMICO', 'TABUA_E_MATA_JUNTA'].includes(selecionado ?? '')
      ? selecionado! : (this.materiais()[0]?.codigo ?? 'BLOCO_CERAMICO');
    this.casa.set(null);
    this.carregarCenarioDemonstracao();
    const cenarioCasa = criarCenarioCasa3d(codigoMaterial);
    this.formularioDimensoes.controls.viga.patchValue(cenarioCasa.valores.viga);
    this.formularioDimensoes.controls.pilar.patchValue(cenarioCasa.valores.pilar);
    this.aberturas.clear();
    cenarioCasa.aberturas.forEach((abertura, indice) => {
      this.adicionarAbertura(abertura.tipo);
      this.aberturas.at(indice).patchValue({ ...abertura, quantidade: 1 });
    });
    this.paredesAdicionais.set(criarParedesCasaDemonstracao(codigoMaterial));
    this.paredeLivreAtivaId.set(null);
    this.alteracoesNaoSalvas.set(true);
    this.mensagemAnalise.set('Casa de exemplo com sala, cozinha, dois quartos e banheiro carregada. Analise o conjunto e salve o projeto.');
  }

  protected visualizacaoParedeValida(): boolean {
    const dimensoes = this.formularioDimensoes.getRawValue();
    return (dimensoes.comprimento ?? 0) > 0 && (dimensoes.altura ?? 0) > 0;
  }

  protected mensagemConflitoAberturas(): string {
    return mensagemConflitoAberturas(
      this.editorAberturas.obterRetangulosAberturas(), this.editorAberturas.contextoGeometriaAberturas(), this.lajeConfigurada(),
    );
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
		const pilarIncluido = this.formularioDimensoes.controls.pilar.controls.incluir.value;
		return (viga.largura != null || viga.fck != null || pilarIncluido || viga.larguraLaje != null
			|| viga.espessuraLaje != null || viga.cargaLajePorArea != null || viga.cargaAdicionalLinear != null)
			&& !this.mensagemConfiguracaoViga();
  }

  protected lajeConfigurada(): boolean {
    const laje = this.formularioDimensoes.controls.viga.getRawValue();
		if (this.estruturaDeMadeiraSelecionada()) return laje.larguraLaje != null && laje.espessuraLaje != null
			&& !this.mensagemConfiguracaoLaje();
    return laje.larguraLaje != null
      && laje.espessuraLaje != null
      && !this.mensagemConfiguracaoLaje();
  }

  private sincronizarComprimentoLaje(): void {
    if (this.estruturaDeMadeiraSelecionada()) return;
    const dimensoes = this.formularioDimensoes.getRawValue();
    const viga = this.formularioDimensoes.controls.viga;
    const comprimento = viga.controls.larguraLaje.value == null || dimensoes.comprimento == null
      ? null : converterParaMetros(dimensoes.comprimento, dimensoes.unidadeComprimento ?? 'm');
    if (viga.controls.comprimentoLaje.value !== comprimento)
      viga.controls.comprimentoLaje.setValue(comprimento, { emitEvent: false });
    if (viga.controls.unidadeComprimentoLaje.value !== 'm')
      viga.controls.unidadeComprimentoLaje.setValue('m', { emitEvent: false });
  }

  protected alturaLajePercentual(): string {
    const alturaParede = this.alturaParedeMetros();
    if (!this.lajeConfigurada() || alturaParede <= 0) return '0%';
		if (this.estruturaDeMadeiraSelecionada()) return '3%';
    return `${Math.min(100, this.espessuraLajeMetros() / alturaParede * 100)}%`;
  }

  private espessuraLajeMetros(): number {
    const laje = this.formularioDimensoes.controls.viga.getRawValue();
    if (laje.espessuraLaje == null) return 0;
    return converterParaMetros(laje.espessuraLaje, laje.unidadeEspessuraLaje ?? 'cm');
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
    const aberturas = this.editorAberturas.obterAberturasRequest().map((abertura, indiceControle) => ({
      ...abertura, indiceControle,
    }));
    return projetarAberturasFachada(
      aberturas, this.comprimentoParedeMetros(), this.alturaParedeMetros(),
      !this.estruturaDeMadeiraSelecionada(),
    );
  }

  protected pilaresParaVisualizacao(): PilarFachadaVisual[] {
    return projetarPilaresFachada(this.editorAberturas.faixasPilaresConfigurados(), this.comprimentoParedeMetros());
  }

  protected modeloFachadaPreview(): ModeloFachadaPreview {
    const geometriaEstrutural = this.formularioDimensoes.controls.viga.getRawValue();
    const aberturas = this.aberturasParaVisualizacao().map((abertura) => ({
      ...abertura,
      identificacao: this.identificacaoAbertura(abertura.indiceControle),
      posicao: this.posicaoAberturaMetros(abertura.indiceControle),
      distanciaPisoFormatada: this.distanciaPisoAberturaMetros(abertura.indiceControle),
    }));

    return {
      contextoProjeto: `${this.projetoAtual()?.id ?? 'novo'}:${this.versaoAtualProjetoId() ?? 'rascunho'}:${this.casa()?.paredeAtivaId ?? (this.paredeLivreAtivaId() ?? 'parede-unica')}:${this.revisaoReferenciaEspacial()}`,
      avisoEdicao: this.mensagemAberturas(),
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
      espessuraMetros: converterParaMetros(
        this.formularioDimensoes.controls.espessura.value ?? 15,
        this.formularioDimensoes.controls.unidadeEspessura.value ?? 'cm',
      ),
      larguraVigaMetros: geometriaEstrutural.largura == null ? 0 : converterParaMetros(geometriaEstrutural.largura, geometriaEstrutural.unidadeLargura ?? 'cm'),
      profundidadeLajeMetros: geometriaEstrutural.larguraLaje == null ? 0 : converterParaMetros(geometriaEstrutural.larguraLaje, geometriaEstrutural.unidadeLarguraLaje ?? 'm'),
      espessuraLajeMetros: geometriaEstrutural.espessuraLaje == null ? 0 : converterParaMetros(geometriaEstrutural.espessuraLaje, geometriaEstrutural.unidadeEspessuraLaje ?? 'cm'),
    };
  }

  protected posicaoAberturaMetros(indice: number): string {
    const centro = this.editorAberturas.centroAberturaMetros(indice);
    return `${Number(centro.toFixed(2)).toLocaleString('pt-BR')} m`;
  }

  protected identificacaoAbertura(indice: number): string {
    const tipo = this.aberturas.at(indice).get('tipo')?.value as TipoAbertura;
    return `${tipo === 'PORTA' ? 'Porta' : 'Janela'} ${indice + 1}`;
  }

  protected distanciaPisoAberturaMetros(indice: number): string {
    const abertura = this.editorAberturas.obterAberturasRequest()[indice];
    const base = abertura ? this.editorAberturas.baseAberturaMetros(indice, abertura) : 0;
    return `${Number(base.toFixed(2)).toLocaleString('pt-BR')} m`;
  }

  protected aplicarAlteracaoDimensoes(evento: {
    alvo: 'PAREDE' | 'ABERTURA'; indice: number | null; largura: number; altura: number; relativo?: boolean;
  }): void { this.editorAberturas.aplicarAlteracaoDimensoes(evento); }

  protected definirPosicaoAbertura(indice: number, centro: number, base: number): void {
    this.editorAberturas.definirPosicaoAbertura(indice, centro, base);
  }

  protected comprimentoParedeMetros(): number { return this.editorAberturas.comprimentoParedeMetros(); }
  protected alturaParedeMetros(): number { return this.editorAberturas.alturaParedeMetros(); }
  protected alturaUtilAberturasMetros(): number { return this.editorAberturas.alturaUtilAberturasMetros(); }

  private carregarMateriais(): void {
    this.mensagemMateriais.set('');

    this.analiseGeometricaService.listarMateriais().subscribe({
      next: (materiais) => {
		this.materiais.set(materiais);
		if (!this.projetos.projetoAtivoId && !this.formularioDimensoes.controls.codigoMaterial.value)
			this.formularioDimensoes.controls.codigoMaterial.setValue(materiais[0]?.codigo ?? '', { emitEvent: false });
      },
      error: () => {
        this.materiais.set([]);
        this.mensagemMateriais.set('Não foi possível carregar os materiais disponíveis.');
      },
    });
  }

}
