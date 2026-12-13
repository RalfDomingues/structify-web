import type {
  SnapshotProjeto,
  ParedeAdicionalProjeto,
} from '../../../core/api/perfis-locais.service';
import type { ConteudoProjeto } from '../formulario-analise/conteudo-projeto';
import type { OperacoesFormularioCasa } from './operacoes-formulario-casa';
import type { EstadoEditorCasa } from './estado-editor-casa';
import type { EstadoAnaliseFormulario } from '../formulario-analise/estado-analise-formulario';
import type { EstadoRevisaoFormulario } from '../formulario-analise/estado-revisao-formulario';
import type { FormularioAnalise } from '../formulario-analise/formulario-analise';
import type { ApresentacaoFormularioAnalise } from '../formulario-analise/apresentacao-formulario-analise';

interface ContextoFluxoEdicaoCasa {
  registrarAlteracaoEspacial(): void;
  marcarAlteracoesNaoSalvas(): void;
  definirMensagemCasa(mensagem: string): void;
  rolarAteCasa(): void;
}

/** Coordena os comandos da interface com o estado geométrico e o formulário da casa. */
export class FluxoEdicaoCasa {
  constructor(
    private readonly estadoCasa: EstadoEditorCasa,
    private readonly restauradorFormulario: OperacoesFormularioCasa,
    private readonly estadoAnalise: EstadoAnaliseFormulario,
    private readonly estadoRevisao: EstadoRevisaoFormulario,
    private readonly formulario: FormularioAnalise,
    private readonly apresentacao: ApresentacaoFormularioAnalise,
    private readonly contexto: ContextoFluxoEdicaoCasa,
  ) {}

  criarCasa(profundidade: number | null): void {
    if (this.estadoCasa.paredeLivreAtivaId() !== null) this.selecionarParedeLivre(null);
    const resultado = this.estadoCasa.criarCasa(
      this.restauradorFormulario.criarSnapshotParedeAtual(),
      profundidade ?? Number.NaN,
      this.formulario.valid,
    );
    if (resultado.tipo === 'existente') return;
    if (resultado.tipo === 'invalida') {
      this.formulario.markAllAsTouched();
      this.contexto.definirMensagemCasa(resultado.mensagem);
      return;
    }
    this.estadoCasa.registrarCasaCriada(resultado.casa);
    this.estadoRevisao.registrarAlteracaoFormulario();
    this.contexto.marcarAlteracoesNaoSalvas();
    this.contexto.definirMensagemCasa(
      'Quatro paredes criadas. Selecione uma parede para editar e salve o projeto.',
    );
    this.contexto.rolarAteCasa();
  }

  selecionarParedeCasa(id: string): void {
    this.sincronizarParedeAtiva();
    const parede = this.estadoCasa.selecionarParedeCasa(id);
    if (!parede) return;
    this.contexto.marcarAlteracoesNaoSalvas();
    this.restauradorFormulario.restaurarRascunho(
      {
        valores: { ...parede.valores, aberturas: [] } as unknown as ConteudoProjeto['valores'],
        aberturas: parede.aberturas as ConteudoProjeto['aberturas'],
      },
      true,
    );
  }

  atualizarParedesAdicionais(paredes: ParedeAdicionalProjeto[]): void {
    this.estadoCasa.atualizarParedesAdicionais(
      paredes,
      this.restauradorFormulario.criarSnapshotParedeAtual(),
    );
    this.estadoAnalise.limparResultadosAoAtualizarParedes();
    const ativa = this.estadoCasa.paredeLivreAtivaId();
    if (ativa !== null && !paredes.some((parede) => parede.id === ativa))
      this.selecionarParedeLivre(null);
    this.estadoRevisao.registrarAlteracaoFormulario();
    this.contexto.marcarAlteracoesNaoSalvas();
  }

  removerAberturaParedeAdicional(evento: { paredeId: number; indice: number }): void {
    if (!this.estadoCasa.removerAberturaParedeAdicional(evento.paredeId, evento.indice)) return;
    if (this.estadoCasa.paredeLivreAtivaId() === evento.paredeId)
      this.formulario.controls.aberturas.removeAt(evento.indice);
    this.estadoAnalise.limparResultadosAoAtualizarParedes();
    this.estadoRevisao.registrarAlteracaoFormulario();
    this.contexto.marcarAlteracoesNaoSalvas();
  }

  selecionarParedeLivre(id: number | null): void {
    if (id === this.estadoCasa.paredeLivreAtivaId()) return;
    this.sincronizarParedeAtiva();
    const parede = this.estadoCasa.selecionarParedeLivre(
      id,
      this.restauradorFormulario.criarSnapshotParedeAtual(),
      this.apresentacao.modeloFachadaPreview(),
    );
    if (!parede) return;
    this.restauradorFormulario.restaurarRascunho(
      {
        valores: { ...parede.valores, aberturas: [] } as unknown as ConteudoProjeto['valores'],
        aberturas: parede.aberturas as ConteudoProjeto['aberturas'],
      },
      false,
    );
    const analise = this.estadoAnalise.analisesConjunto().find((item) => item.id === id);
    this.estadoAnalise.selecionarResultadoDaParede(analise);
  }

  excluirParedePrincipal(): void {
    this.estadoAnalise.limparAnalisesConjunto();
    if (this.estadoCasa.paredesAdicionais().length) this.sincronizarParedeAtiva();
    const resultado = this.estadoCasa.excluirParedePrincipal(
      this.restauradorFormulario.criarSnapshotParedeAtual(),
    );
    if (resultado.tipo === 'limpar') {
      this.estadoCasa.limpar(true);
      this.restauradorFormulario.limparFormulario();
      return;
    }
    this.contexto.registrarAlteracaoEspacial();
    this.restauradorFormulario.restaurarRascunho(
      {
        valores: { ...resultado.valores, aberturas: [] } as unknown as ConteudoProjeto['valores'],
        aberturas: resultado.aberturas as ConteudoProjeto['aberturas'],
      },
      false,
    );
    this.contexto.marcarAlteracoesNaoSalvas();
    this.contexto.definirMensagemCasa('A parede adicional mais antiga agora é a parede principal.');
  }

  limparPeloUsuario(): void {
    this.estadoCasa.limpar();
    this.estadoAnalise.analisesConjunto.set([]);
    this.contexto.definirMensagemCasa('');
    this.restauradorFormulario.limparFormulario();
  }

  sincronizarParedeAtiva(): void {
    this.estadoCasa.sincronizarParedeAtiva(this.restauradorFormulario.criarSnapshotParedeAtual());
  }

  criarSnapshotAtual(): SnapshotProjeto {
    return this.restauradorFormulario.criarSnapshotProjetoAtual();
  }
}
