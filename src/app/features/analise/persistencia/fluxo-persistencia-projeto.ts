import { signal } from '@angular/core';
import type { MaterialDisponivel } from '../../../core/api/analise-geometrica.models';
import type {
  PerfisLocaisService,
  ProjetoLocal,
  VersaoProjeto,
} from '../../../core/api/perfis-locais.service';
import type { EstadoRevisaoFormulario } from '../formulario-analise/estado-revisao-formulario';
import type { EstadoAnaliseFormulario } from '../formulario-analise/estado-analise-formulario';
import type { OperacoesFormularioProjeto } from './operacoes-formulario-projeto';
import { criarDocumentoExportacaoProjeto } from './documento-exportacao-projeto';
import { HistoricoProjeto } from './historico-projeto';
import { ImportadorProjeto, type ResultadoPreparacaoImportacao } from './importador-projeto';
import { ProjetosEditor } from './projetos-editor';
import type { RestauradorFormularioProjeto } from './restaurador-formulario-projeto';

/** Coordena edição, histórico, exportação e importação dos projetos locais. */
export class FluxoPersistenciaProjeto {
  readonly projetoAtual = signal<ProjetoLocal | null>(null);
  readonly projetoImportado = signal<ProjetoLocal | null>(null);
  readonly mensagemHistorico = signal('');
  readonly importador: ImportadorProjeto;
  readonly historico: HistoricoProjeto;
  readonly projetos: ProjetosEditor;

  constructor(
    private readonly service: PerfisLocaisService,
    formulario: OperacoesFormularioProjeto,
    private readonly estadoRevisao: EstadoRevisaoFormulario,
    private readonly restaurador: RestauradorFormularioProjeto,
    private readonly estadoAnalise: EstadoAnaliseFormulario,
  ) {
    this.importador = new ImportadorProjeto(service);
    this.historico = new HistoricoProjeto(service, (mensagem) =>
      this.mensagemHistorico.set(mensagem),
    );
    this.projetos = new ProjetosEditor(
      service,
      formulario,
      () => this.estadoRevisao.obterRevisaoFormulario(),
      (conteudo, recalcular) => this.restaurador.restaurarRascunho(conteudo, recalcular),
      (mensagem) => {
        this.estadoAnalise.erroAnalise.set(false);
        this.estadoAnalise.mensagemAnalise.set(mensagem);
      },
      () => this.restaurador.limparFormulario(),
      () => this.atualizarHistorico(),
      () => this.restaurador.criarSnapshotProjetoAtual(),
      (snapshot, recalcular) => this.restaurador.restaurarSnapshot(snapshot, recalcular),
    );
  }

  get estadoSalvar(): ProjetosEditor['estadoSalvar'] {
    return this.projetos.estadoSalvar;
  }
  get alteracoesNaoSalvas(): ProjetosEditor['alteracoesNaoSalvas'] {
    return this.projetos.alteracoesNaoSalvas;
  }
  get versoes(): HistoricoProjeto['versoes'] {
    return this.historico.versoes;
  }
  get versaoAtualId(): HistoricoProjeto['versaoAtualId'] {
    return this.historico.versaoAtualId;
  }
  get arvoreVersoes(): HistoricoProjeto['arvoreVersoes'] {
    return this.historico.arvoreVersoes;
  }
  get aberto(): ImportadorProjeto['aberto'] {
    return this.importador.aberto;
  }
  get importando(): ImportadorProjeto['importando'] {
    return this.importador.importando;
  }
  get mensagemImportacao(): ImportadorProjeto['mensagem'] {
    return this.importador.mensagem;
  }
  get projetoAtivoId(): string | null {
    return this.projetos.projetoAtivoId;
  }

  selecionar(projeto: ProjetoLocal | null): void {
    this.projetoAtual.set(projeto);
    this.historico.limpar();
    this.mensagemHistorico.set('');
    this.projetos.selecionar(projeto);
    if (projeto) this.atualizarHistorico();
  }

  carregarVersao(versao: VersaoProjeto): void {
    this.projetos.carregarVersao(versao, () => this.historico.marcarVersaoAtual(versao.id));
  }

  abrirVersao(
    versao: VersaoProjeto,
    alteracoesNaoSalvas: boolean,
    solicitarConfirmacao: (prosseguir: () => void) => void,
  ): void {
    if (!alteracoesNaoSalvas) {
      this.carregarVersao(versao);
      return;
    }
    solicitarConfirmacao(() => this.carregarVersao(versao));
  }

  descartarRascunho(projeto: ProjetoLocal, selecionar: (projeto: ProjetoLocal) => void): void {
    this.projetos.descartarRascunho(projeto, selecionar);
  }

  salvar(solicitacao: { projeto: ProjetoLocal; recemCriado: boolean }): void {
    this.projetos.salvar(solicitacao);
  }

  exportarVersaoAtual(): void {
    const versao = this.versoes().find((item) => item.id === this.versaoAtualId());
    const projeto = this.projetoAtual();
    if (!versao || !projeto) return;
    const documento = criarDocumentoExportacaoProjeto(projeto, versao);
    const url = URL.createObjectURL(
      new Blob([JSON.stringify(documento, null, 2)], { type: 'application/json' }),
    );
    const link = document.createElement('a');
    link.href = url;
    const nomeArquivo = projeto.nome.replace(/[^a-z0-9-_]+/gi, '-').toLowerCase() || 'projeto';
    link.download = `${nomeArquivo}-v${versao.numeroVersao}.json`;
    link.click();
    URL.revokeObjectURL(url);
  }

  prepararImportacao(
    arquivo: Pick<File, 'size' | 'text'> | undefined,
    materiais: readonly MaterialDisponivel[],
    materialAtual: string | null,
  ): Promise<ResultadoPreparacaoImportacao> {
    return this.importador.prepararArquivo(arquivo, materiais, materialAtual);
  }

  async importarArquivo(
    arquivo: Pick<File, 'size' | 'text'> | undefined,
    materiais: readonly MaterialDisponivel[],
    materialAtual: string | null,
    solicitarConfirmacaoMaterial: (codigoMaterial: string) => void,
  ): Promise<void> {
    const resultado = await this.prepararImportacao(arquivo, materiais, materialAtual);
    if (resultado.tipo === 'erro') {
      this.mensagemHistorico.set(resultado.mensagem);
      return;
    }
    if (resultado.tipo === 'confirmar-material')
      solicitarConfirmacaoMaterial(resultado.codigoMaterial);
  }

  confirmarSubstituicaoMaterial(codigoMaterial: string): void {
    this.importador.confirmarSubstituicaoMaterial(codigoMaterial);
  }

  confirmarImportacao(nomeInformado: string, aoImportar?: (projeto: ProjetoLocal) => void): void {
    this.importador.confirmar(nomeInformado, this.service.perfilAtualId(), (projeto) => {
      this.projetoImportado.set(projeto);
      this.mensagemHistorico.set(`Projeto “${projeto.nome}” importado.`);
      aoImportar?.(projeto);
    });
  }

  private atualizarHistorico(): void {
    this.historico.atualizar(this.projetoAtual());
  }
}
