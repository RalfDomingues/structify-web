import { Component, DestroyRef, OnInit, inject, signal } from '@angular/core';
import { FormArray, FormBuilder, ReactiveFormsModule } from '@angular/forms';

import { TipoAbertura } from './core/api/analise-geometrica.models';
import { AnaliseGeometricaService } from './core/api/analise-geometrica.service';
import { EstadoLimiteCalculosService } from './core/api/estado-limite-calculos.service';
import { ResultadosAnaliseComponent } from './features/analise/resultados-analise/resultados-analise';
import { ConfiguracaoParedeComponent } from './features/analise/configuracao-parede/configuracao-parede';
import { EditorAberturasComponent } from './features/analise/editor-aberturas/editor-aberturas';
import { ConfiguracaoEstruturaComponent } from './features/analise/configuracao-estrutura/configuracao-estrutura';
import { FachadaPreviewComponent } from './features/analise/fachada-preview/fachada-preview';
import { ApresentacaoFormularioAnalise } from './features/analise/formulario-analise/apresentacao-formulario-analise';
import { criarFormularioAnalise } from './features/analise/formulario-analise/formulario-analise';
import { FluxoAnaliseFormulario } from './features/analise/formulario-analise/fluxo-analise-formulario';
import { FluxoCenariosDemonstracao } from './features/analise/formulario-analise/fluxo-cenarios-demonstracao';
import { FluxoConfiguracaoFormulario } from './features/analise/formulario-analise/fluxo-configuracao-formulario';
import { FluxoObservacaoFormularioAnalise } from './features/analise/formulario-analise/fluxo-observacao-formulario-analise';
import { EstadoAnaliseFormulario } from './features/analise/formulario-analise/estado-analise-formulario';
import { EstadoRevisaoFormulario } from './features/analise/formulario-analise/estado-revisao-formulario';
import { PerfisLocaisComponent } from './features/perfis-locais/perfis-locais';
import {
  PerfisLocaisService,
  type ProjetoLocal,
  type VersaoProjeto,
  type SnapshotProjeto,
} from './core/api/perfis-locais.service';
import { validarSnapshotProjeto } from './features/analise/casa/validar-snapshot-projeto';
import { DialogoImportarProjetoComponent } from './features/analise/persistencia/dialogo-importar-projeto';
import { DialogoConfirmacaoPaginaComponent } from './features/analise/persistencia/dialogo-confirmacao-pagina';
import { FluxoConfirmacaoPagina } from './features/analise/fluxo-confirmacao-pagina';
import type { ConfirmacaoPagina } from './features/analise/confirmacao-pagina';
import { RestauradorFormularioProjeto } from './features/analise/persistencia/restaurador-formulario-projeto';
import { FluxoPersistenciaProjeto } from './features/analise/persistencia/fluxo-persistencia-projeto';
import { FluxoSelecaoProjetoFormulario } from './features/analise/persistencia/fluxo-selecao-projeto-formulario';
import { EditorAberturas } from './features/analise/geometria-aberturas/editor-aberturas';
import { EstadoEditorCasa } from './features/analise/casa/estado-editor-casa';
import { FluxoEdicaoCasa } from './features/analise/casa/fluxo-edicao-casa';
import { posicaoPilarAdicionalEditor } from './features/analise/fachada-preview/geometria-pilares-adicionais-editor';
import { faixasPilaresCompartilhadosEditor } from './features/analise/fachada-preview/preparar-pilares-compartilhados-editor';
import type { ParedeAdicionalProjeto } from './core/api/perfis-locais.service';
import { converterParaMetros } from './shared/unidades/comprimento';
import { criarContextoGeometriaAberturas } from './features/analise/geometria-aberturas/operacoes-aberturas';
import type { ModeloFachadaPreview } from './features/analise/modelo-fachada-preview';

@Component({
  selector: 'app-ferramenta',
  imports: [
    ReactiveFormsModule,
    ConfiguracaoParedeComponent,
    EditorAberturasComponent,
    ConfiguracaoEstruturaComponent,
    FachadaPreviewComponent,
    ResultadosAnaliseComponent,
    PerfisLocaisComponent,
    DialogoImportarProjetoComponent,
    DialogoConfirmacaoPaginaComponent,
  ],
  templateUrl: './app.html',
  styleUrl: './app.scss',
})
export class App implements OnInit {
  private readonly destroyRef = inject(DestroyRef);
  private readonly analiseGeometricaService = inject(AnaliseGeometricaService);
  private readonly formBuilder = inject(FormBuilder);
  private readonly perfisLocaisService = inject(PerfisLocaisService);
  private readonly estadoLimiteCalculos = inject(EstadoLimiteCalculosService);

  protected readonly formularioDimensoes = criarFormularioAnalise(this.formBuilder);
  protected readonly revisaoAberturas = signal(0);
  private readonly estadoAnalise = new EstadoAnaliseFormulario();
  private readonly estadoRevisaoFormulario = new EstadoRevisaoFormulario();

  private readonly fluxoConfiguracaoFormulario = new FluxoConfiguracaoFormulario(
    this.formularioDimensoes,
    this.analiseGeometricaService,
    (mensagem) => this.mensagemAnalise.set(mensagem),
  );
  protected readonly materiais = this.fluxoConfiguracaoFormulario.materiais;
  protected readonly mensagemMateriais = this.fluxoConfiguracaoFormulario.mensagemMateriais;
  protected readonly secaoVigaAberta = this.fluxoConfiguracaoFormulario.secaoVigaAberta;
  protected readonly secaoLajeAberta = this.fluxoConfiguracaoFormulario.secaoLajeAberta;
  protected readonly secaoPilarAberta = this.fluxoConfiguracaoFormulario.secaoPilarAberta;
  private readonly estadoEditorCasa = new EstadoEditorCasa();
  private readonly editorAberturas: EditorAberturas = new EditorAberturas(
    this.formularioDimensoes,
    this.formBuilder,
    (): boolean => this.apresentacaoFormulario.lajeConfigurada(),
    (): boolean => this.apresentacaoFormulario.paredeDeMadeiraSelecionada(),
    (): boolean => this.apresentacaoFormulario.visualizacaoParedeValida(),
    () => this.faixasPilaresCompartilhadosAberturaAtiva(),
  );
  protected readonly apresentacaoFormulario: ApresentacaoFormularioAnalise =
    new ApresentacaoFormularioAnalise(
      this.formularioDimensoes,
      this.editorAberturas.consultaGeometria,
      () => this.materiais(),
      () => ({
        projetoId: this.projetoAtual()?.id ?? null,
        versaoId: this.versaoAtualProjetoId() ?? null,
        paredeAtivaId: this.casa()?.paredeAtivaId ?? this.paredeLivreAtivaId() ?? 'parede-unica',
        revisaoEspacial: this.revisaoReferenciaEspacial(),
      }),
      () => this.mensagemAberturas(),
    );
  private readonly fluxoCenariosDemonstracao = new FluxoCenariosDemonstracao(
    this.formularioDimensoes,
    this.editorAberturas,
    this.estadoEditorCasa,
    this.estadoAnalise,
    this.fluxoConfiguracaoFormulario,
    () => this.formularioDimensoes.controls.codigoMaterial.value,
    () => this.materiais()[0]?.codigo ?? '',
    {
      marcarAlteracoesNaoSalvas: () => this.alteracoesNaoSalvas.set(true),
      criarCasa: () => this.criarCasa(),
      pedirConfirmacao: (confirmacao) => this.pedirConfirmacao(confirmacao),
    },
  );
  private readonly fluxoAnalise = new FluxoAnaliseFormulario(
    this.formularioDimensoes,
    this.analiseGeometricaService,
    this.editorAberturas.consultaGeometria,
    this.apresentacaoFormulario,
    this.estadoAnalise,
    {
      estadoRevisao: this.estadoRevisaoFormulario,
      obterParedesAdicionais: () => this.paredesAdicionais(),
      obterParedeAtivaId: () => this.paredeLivreAtivaId(),
      obterMateriais: () => this.materiais(),
      criarSnapshotAtual: () => this.criarSnapshotAtual(),
      obterParedePrincipalOuAtual: () =>
        this.estadoEditorCasa.obterParedePrincipalOuAtual(
          this.restauradorFormularioProjeto.criarSnapshotParedeAtual(),
        ),
    },
  );
  protected readonly enviandoAnalise = this.estadoAnalise.enviandoAnalise;
  protected readonly aguardandoLimiteCalculos = this.estadoLimiteCalculos.aguardando;
  protected readonly mensagemAnalise = this.estadoAnalise.mensagemAnalise;
  protected readonly erroAnalise = this.estadoAnalise.erroAnalise;
  protected readonly resultadoAnalise = this.estadoAnalise.resultadoAnalise;
  protected readonly configuracaoAnalisada = this.estadoAnalise.configuracaoAnalisada;
  protected readonly analisesConjunto = this.estadoAnalise.analisesConjunto;
  protected readonly resultadoLajeConjunto = this.estadoAnalise.resultadoLajeConjunto;
  protected readonly solicitacoesVigasCompartilhadas =
    this.estadoAnalise.solicitacoesVigasCompartilhadas;
  private readonly fluxoObservacaoFormulario = new FluxoObservacaoFormularioAnalise(
    this.formularioDimensoes,
    this.destroyRef,
    this.editorAberturas,
    this.apresentacaoFormulario,
    this.estadoAnalise,
    {
      estadoRevisao: this.estadoRevisaoFormulario,
      sincronizarParedeAtiva: () => this.sincronizarParedeAtiva(),
      marcarAlteracoesNaoSalvas: () => this.alteracoesNaoSalvas.set(true),
    },
  );
  protected readonly mensagemAberturas = this.editorAberturas.mensagemAberturas;
  protected readonly secaoAberturasAberta = this.editorAberturas.secaoAberturasAberta;
  protected readonly preverPosicaoAbertura = (indice: number, centro: number, base: number) =>
    this.editorAberturas.consultaGeometria.preverPosicaoAbertura(indice, centro, base);
  protected readonly podeInserirAberturaNoPonto = (evento: {
    tipo: TipoAbertura;
    centroHorizontal: number;
    centroVertical: number;
  }) => this.editorAberturas.consultaGeometria.podeInserirAberturaNoPonto(evento);
  private readonly restauradorFormularioProjeto: RestauradorFormularioProjeto =
    new RestauradorFormularioProjeto(
      this.formularioDimensoes,
      this.editorAberturas,
      this.apresentacaoFormulario,
      this.estadoEditorCasa,
      this.estadoRevisaoFormulario,
      this.estadoAnalise,
      this.fluxoConfiguracaoFormulario,
      { analisarParede: () => this.analisarParede() },
    );
  private readonly fluxoPersistenciaProjeto: FluxoPersistenciaProjeto =
    new FluxoPersistenciaProjeto(
      this.perfisLocaisService,
      this.formularioDimensoes,
      this.estadoRevisaoFormulario,
      this.restauradorFormularioProjeto,
      this.estadoAnalise,
    );
  protected readonly estadoSalvarProjeto = this.fluxoPersistenciaProjeto.estadoSalvar;
  protected readonly alteracoesNaoSalvas = this.fluxoPersistenciaProjeto.alteracoesNaoSalvas;
  protected readonly projetoAtual = this.fluxoPersistenciaProjeto.projetoAtual;
  private readonly fluxoSelecaoProjetoFormulario = new FluxoSelecaoProjetoFormulario(
    this.formularioDimensoes,
    this.estadoEditorCasa,
    (projeto) => this.fluxoPersistenciaProjeto.selecionar(projeto),
    this.estadoAnalise,
    this.estadoRevisaoFormulario,
    {
      obterCodigoMaterialPadrao: () => this.materiais()[0]?.codigo ?? '',
      limparMensagemCasa: () => this.mensagemCasa.set(''),
      fecharSecaoAberturas: () => this.secaoAberturasAberta.set(false),
      fecharSecoesEstruturais: () => this.fluxoConfiguracaoFormulario.fecharSecoes(),
    },
  );
  protected readonly casa = this.estadoEditorCasa.casa;
  protected readonly paredesAdicionais = this.estadoEditorCasa.paredesAdicionais;
  protected readonly paredeLivreAtivaId = this.estadoEditorCasa.paredeLivreAtivaId;
  protected readonly modeloParedePrincipal3d = this.estadoEditorCasa.modeloParedePrincipal3d;
  private readonly revisaoReferenciaEspacial = signal(0);
  protected readonly resultadosPilaresCompartilhados =
    this.estadoAnalise.resultadosPilaresCompartilhados;

  protected get profundidadeCasa(): number | null {
    return this.estadoEditorCasa.profundidadeCasa;
  }
  protected set profundidadeCasa(profundidade: number | null) {
    this.estadoEditorCasa.profundidadeCasa = profundidade;
  }
  protected readonly mensagemCasa = signal('');
  protected readonly projetoImportado = this.fluxoPersistenciaProjeto.projetoImportado;
  protected readonly versoesProjeto = this.fluxoPersistenciaProjeto.versoes;
  protected readonly versaoAtualProjetoId = this.fluxoPersistenciaProjeto.versaoAtualId;
  protected readonly mensagemHistorico = this.fluxoPersistenciaProjeto.mensagemHistorico;
  protected readonly historicoProjeto = this.fluxoPersistenciaProjeto.arvoreVersoes;
  protected readonly fluxoImportacaoProjeto = this.fluxoPersistenciaProjeto.importador;
  protected readonly modalImportacaoAberto = this.fluxoPersistenciaProjeto.aberto;
  protected readonly importando = this.fluxoPersistenciaProjeto.importando;
  protected readonly mensagemImportacao = this.fluxoPersistenciaProjeto.mensagemImportacao;
  private readonly fluxoConfirmacaoPagina = new FluxoConfirmacaoPagina();
  protected readonly confirmacaoPagina = this.fluxoConfirmacaoPagina.atual;
  private readonly fluxoEdicaoCasa: FluxoEdicaoCasa = new FluxoEdicaoCasa(
    this.estadoEditorCasa,
    this.restauradorFormularioProjeto,
    this.estadoAnalise,
    this.estadoRevisaoFormulario,
    this.formularioDimensoes,
    this.apresentacaoFormulario,
    {
      registrarAlteracaoEspacial: () =>
        this.revisaoReferenciaEspacial.update((revisao) => revisao + 1),
      marcarAlteracoesNaoSalvas: () => this.alteracoesNaoSalvas.set(true),
      definirMensagemCasa: (mensagem) => this.mensagemCasa.set(mensagem),
      rolarAteCasa: () =>
        globalThis.setTimeout(
          () =>
            globalThis.document
              ?.getElementById('titulo-casa')
              ?.scrollIntoView?.({ behavior: 'smooth', block: 'start' }),
          0,
        ),
    },
  );
  ngOnInit(): void {
    this.fluxoObservacaoFormulario.conectar();
    this.fluxoConfiguracaoFormulario.carregarMateriais(
      () => this.fluxoPersistenciaProjeto.projetoAtivoId !== null,
    );
  }

  protected selecionarProjeto(projeto: ProjetoLocal | null): void {
    this.fluxoSelecaoProjetoFormulario.selecionar(projeto);
  }

  protected abrirVersao(versao: VersaoProjeto): void {
    this.fluxoPersistenciaProjeto.abrirVersao(versao, this.alteracoesNaoSalvas(), (executar) => {
      this.pedirConfirmacao({
        titulo: 'Descartar alterações?',
        mensagem: 'Há alterações não salvas. Se abrir esta versão, elas serão descartadas.',
        confirmar: 'Descartar e abrir',
        perigosa: true,
        executar,
      });
    });
  }

  private pedirConfirmacao(confirmacao: ConfirmacaoPagina): void {
    this.fluxoConfirmacaoPagina.solicitar(confirmacao);
  }

  protected executarConfirmacaoPagina(): void {
    this.fluxoConfirmacaoPagina.executar();
  }

  protected cancelarConfirmacaoPagina(): void {
    this.fluxoConfirmacaoPagina.cancelar();
  }

  protected exportarVersaoAtual(): void {
    this.fluxoPersistenciaProjeto.exportarVersaoAtual();
  }

  protected async importarArquivo(evento: Event): Promise<void> {
    const entrada = evento.target as HTMLInputElement;
    const arquivo = entrada.files?.[0];
    entrada.value = '';
    await this.fluxoPersistenciaProjeto.importarArquivo(
      arquivo,
      this.materiais(),
      this.formularioDimensoes.controls.codigoMaterial.value || this.materiais()[0]?.codigo || null,
      (codigoMaterial) =>
        this.pedirConfirmacao({
          titulo: 'Material indisponível',
          mensagem: `O arquivo usa um material que não está disponível. Deseja importar usando ${codigoMaterial}?`,
          confirmar: 'Usar material disponível',
          executar: () =>
            this.fluxoPersistenciaProjeto.confirmarSubstituicaoMaterial(codigoMaterial),
        }),
    );
  }

  protected confirmarImportacao(nomeInformado: string): void {
    this.fluxoPersistenciaProjeto.confirmarImportacao(nomeInformado);
  }

  protected descartarRascunhoProjeto(projeto: ProjetoLocal): void {
    this.fluxoPersistenciaProjeto.descartarRascunho(projeto, (selecionado) =>
      this.selecionarProjeto(selecionado),
    );
  }

  protected salvarProjeto(solicitacao: { projeto: ProjetoLocal; recemCriado: boolean }): void {
    if (
      (this.casa() || this.paredesAdicionais().length) &&
      !validarSnapshotProjeto(this.criarSnapshotAtual())
    ) {
      this.mensagemCasa.set(
        this.casa()
          ? 'A casa precisa manter quatro paredes conectadas e dimensões positivas antes de salvar.'
          : 'Revise as dimensões e a configuração de cada parede antes de salvar.',
      );
      return;
    }
    this.mensagemCasa.set('');
    this.fluxoPersistenciaProjeto.salvar(solicitacao);
  }

  protected criarCasa(): void {
    this.fluxoEdicaoCasa.criarCasa(this.profundidadeCasa);
  }

  protected selecionarParedeCasa(id: string): void {
    this.fluxoEdicaoCasa.selecionarParedeCasa(id);
  }

  protected atualizarParedesAdicionais(paredes: ParedeAdicionalProjeto[]): void {
    this.fluxoEdicaoCasa.atualizarParedesAdicionais(paredes);
  }

  protected selecionarParedeLivre(id: number | null): void {
    this.fluxoEdicaoCasa.selecionarParedeLivre(id);
  }

  private faixasPilaresCompartilhadosAberturaAtiva(): Array<{ inicio: number; fim: number }> {
    const paredes = this.paredesAdicionais();
    if (!paredes.length) return [];
    const modelo = this.modeloParedePrincipal3d() ?? this.modeloBaseParaPilaresCompartilhados();
    const faixas = faixasPilaresCompartilhadosEditor(modelo, paredes, posicaoPilarAdicionalEditor);
    const paredeAtivaId = this.paredeLivreAtivaId();
    return paredeAtivaId === null ? faixas.principal : (faixas.adicionais.get(paredeAtivaId) ?? []);
  }

  private modeloBaseParaPilaresCompartilhados(): ModeloFachadaPreview {
    const dimensoes = this.formularioDimensoes.getRawValue();
    const viga = this.formularioDimensoes.controls.viga.getRawValue();
    const pilar = this.formularioDimensoes.controls.pilar.getRawValue();
    const contexto = criarContextoGeometriaAberturas({
      comprimento: dimensoes.comprimento,
      unidadeComprimento: dimensoes.unidadeComprimento,
      altura: dimensoes.altura,
      unidadeAltura: dimensoes.unidadeAltura,
      lajeConfigurada: this.apresentacaoFormulario.lajeConfigurada(),
      espessuraLaje: viga.espessuraLaje,
      unidadeEspessuraLaje: viga.unidadeEspessuraLaje,
      madeira: this.apresentacaoFormulario.paredeDeMadeiraSelecionada(),
      pilarConfigurado: pilar.incluir === true,
      menorDimensaoPilar: pilar.menorDimensao,
      unidadeMenorDimensaoPilar: pilar.unidadeMenorDimensao,
    });
    const dimensaoEspessura = converterParaMetros(
      dimensoes.espessura ?? 15,
      dimensoes.unidadeEspessura ?? 'cm',
    );
    const espessuraLajeMetros = viga.espessuraLaje == null
      ? 0
      : converterParaMetros(viga.espessuraLaje, viga.unidadeEspessuraLaje ?? 'cm');

    return {
      contextoProjeto: 'geometria-pilares-compartilhados',
      avisoEdicao: '',
      visualizacaoValida: true,
      paredeMadeira: !contexto.alvenaria,
      paredeConcreto: contexto.alvenaria,
      proporcaoParede: '',
      aberturas: [],
      pilares: contexto.faixasPilares.map((faixa, indice) => ({
        indice,
        estilo: {
          left: `${(faixa.inicio / contexto.comprimentoParede) * 100}%`,
          width: `${((faixa.fim - faixa.inicio) / contexto.comprimentoParede) * 100}%`,
        },
      })),
      lajeConfigurada: this.apresentacaoFormulario.lajeConfigurada(),
      alturaLaje: '',
      vigaConfigurada: false,
      pilarConfigurado: pilar.incluir === true,
      nomeMaterial: '',
      espessura: '',
      comprimentoParede: contexto.comprimentoParede,
      alturaParede: contexto.alturaParede,
      espessuraMetros: dimensaoEspessura,
      larguraVigaMetros: 0,
      profundidadeLajeMetros: 0,
      espessuraLajeMetros,
    };
  }

  protected removerAberturaParedeAdicional(evento: { paredeId: number; indice: number }): void {
    this.fluxoEdicaoCasa.removerAberturaParedeAdicional(evento);
    this.revisaoAberturas.update((revisao) => revisao + 1);
  }

  protected excluirParedePrincipal(): void {
    this.fluxoEdicaoCasa.excluirParedePrincipal();
  }

  private sincronizarParedeAtiva(): void {
    this.fluxoEdicaoCasa.sincronizarParedeAtiva();
  }

  private criarSnapshotAtual(): SnapshotProjeto {
    return this.fluxoEdicaoCasa.criarSnapshotAtual();
  }

  protected analisarParede(): void {
    this.fluxoAnalise.analisarParede();
  }

  protected get aberturas(): FormArray {
    return this.editorAberturas.aberturas;
  }
  protected adicionarAbertura(tipo: TipoAbertura): void {
    const quantidadeAntes = this.editorAberturas.aberturas.length;
    this.editorAberturas.adicionarAbertura(tipo);
    this.atualizarRevisaoAberturasSeAlterada(quantidadeAntes);
  }
  protected inserirAberturaNaPosicao(evento: {
    tipo: TipoAbertura;
    centroHorizontal: number;
    centroVertical: number;
  }): void {
    const quantidadeAntes = this.editorAberturas.aberturas.length;
    this.editorAberturas.inserirAberturaNaPosicao(evento);
    this.atualizarRevisaoAberturasSeAlterada(quantidadeAntes);
  }
  protected removerAbertura(indice: number): void {
    this.editorAberturas.removerAbertura(indice);
    this.revisaoAberturas.update((revisao) => revisao + 1);
  }

  private atualizarRevisaoAberturasSeAlterada(quantidadeAntes: number): void {
    if (this.editorAberturas.aberturas.length !== quantidadeAntes)
      this.revisaoAberturas.update((revisao) => revisao + 1);
  }

  protected removerDadosViga(): void {
    this.fluxoConfiguracaoFormulario.removerDadosViga();
  }

  protected removerDadosLaje(): void {
    this.fluxoConfiguracaoFormulario.removerDadosLaje();
  }

  protected removerDadosPilar(): void {
    this.fluxoConfiguracaoFormulario.removerDadosPilar();
  }

  protected limparFormulario(): void {
    this.estadoEditorCasa.limpar(true);
    this.restauradorFormularioProjeto.limparFormulario();
  }

  protected limparPeloUsuario(): void {
    if (this.casa()) {
      this.pedirConfirmacao({
        titulo: 'Limpar o formulário?',
        mensagem: 'As quatro paredes da casa atual serão descartadas.',
        confirmar: 'Descartar e limpar',
        perigosa: true,
        executar: () => this.fluxoEdicaoCasa.limparPeloUsuario(),
      });
      return;
    }
    this.fluxoEdicaoCasa.limparPeloUsuario();
  }

  protected carregarCenarioDemonstracao(): void {
    this.fluxoCenariosDemonstracao.carregarCenarioDemonstracao();
  }

  protected carregarCasaDemonstracao(): void {
    this.fluxoCenariosDemonstracao.carregarCasaDemonstracao();
  }

  protected carregarModelo3dDemonstracao(): void {
    this.fluxoCenariosDemonstracao.carregarModelo3dDemonstracao();
  }

  protected alternarSecaoViga(evento: Event): void {
    this.fluxoConfiguracaoFormulario.alternarSecaoViga(evento);
  }

  protected alternarSecaoLaje(evento: Event): void {
    this.fluxoConfiguracaoFormulario.alternarSecaoLaje(evento);
  }

  protected alternarSecaoPilar(evento: Event): void {
    this.fluxoConfiguracaoFormulario.alternarSecaoPilar(evento);
  }

  protected aplicarAlteracaoDimensoes(evento: {
    alvo: 'PAREDE' | 'ABERTURA';
    indice: number | null;
    largura: number;
    altura: number;
    relativo?: boolean;
  }): void {
    this.editorAberturas.aplicarAlteracaoDimensoes(evento);
  }

  protected definirPosicaoAbertura(indice: number, centro: number, base: number): void {
    this.editorAberturas.definirPosicaoAbertura(indice, centro, base);
  }

  // Delegações mantidas para consumidores existentes e testes do componente raiz.
  protected modeloFachadaPreview() {
    return this.apresentacaoFormulario.modeloFachadaPreview();
  }
  protected aberturasParaVisualizacao() {
    return this.apresentacaoFormulario.aberturasParaVisualizacao();
  }
  protected pilaresParaVisualizacao() {
    return this.apresentacaoFormulario.pilaresParaVisualizacao();
  }
  protected identificacaoAbertura(indice: number): string {
    return this.apresentacaoFormulario.identificacaoAbertura(indice);
  }
  protected mensagemConflitoAberturas(): string {
    return this.apresentacaoFormulario.mensagemConflitoAberturas();
  }
  protected proporcaoVisualParede(): string {
    return this.apresentacaoFormulario.proporcaoVisualParede();
  }
  protected mensagemConfiguracaoLaje(): string {
    return this.apresentacaoFormulario.mensagemConfiguracaoLaje();
  }
  protected mensagemConfiguracaoViga(): string {
    return this.apresentacaoFormulario.mensagemConfiguracaoViga();
  }
  protected mensagemConfiguracaoPilar(): string {
    return this.apresentacaoFormulario.mensagemConfiguracaoPilar();
  }
  protected lajeConfigurada(): boolean {
    return this.apresentacaoFormulario.lajeConfigurada();
  }
  protected vigaConfigurada(): boolean {
    return this.apresentacaoFormulario.vigaConfigurada();
  }
  protected restaurarSnapshotProjeto(snapshot: SnapshotProjeto, recalcular: boolean): void {
    this.restauradorFormularioProjeto.restaurarSnapshot(snapshot, recalcular);
  }
}
