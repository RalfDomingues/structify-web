import type { EstadoEditorCasa } from '../casa/estado-editor-casa';
import type { ApresentacaoFormularioAnalise } from '../formulario-analise/apresentacao-formulario-analise';
import { valoresFormularioLimpo } from '../formulario-analise/valores-padrao-formulario';
import type { FormularioAnalise } from '../formulario-analise/formulario-analise';
import type { EditorAberturas } from '../geometria-aberturas/editor-aberturas';
import type {
  SnapshotParedeProjeto,
  SnapshotProjeto,
} from '../../../core/api/perfis-locais.service';
import type { ConteudoProjeto } from '../formulario-analise/conteudo-projeto';
import type { OperacoesFormularioCasa } from '../casa/operacoes-formulario-casa';
import type { EstadoRevisaoFormulario } from '../formulario-analise/estado-revisao-formulario';
import type { EstadoAnaliseFormulario } from '../formulario-analise/estado-analise-formulario';
import type { FluxoConfiguracaoFormulario } from '../formulario-analise/fluxo-configuracao-formulario';

interface ContextoRestauracao {
  analisarParede(): void;
}

/** Aplica snapshots e rascunhos ao formulário e recompõe os estados derivados da tela. */
export class RestauradorFormularioProjeto implements OperacoesFormularioCasa {
  constructor(
    private readonly formulario: FormularioAnalise,
    private readonly editorAberturas: EditorAberturas,
    private readonly apresentacao: ApresentacaoFormularioAnalise,
    private readonly estadoCasa: EstadoEditorCasa,
    private readonly estadoRevisao: EstadoRevisaoFormulario,
    private readonly estadoAnalise: EstadoAnaliseFormulario,
    private readonly fluxoConfiguracao: FluxoConfiguracaoFormulario,
    private readonly contexto: ContextoRestauracao,
  ) {}

  limparFormulario(): void {
    this.formulario.reset(
      valoresFormularioLimpo(this.fluxoConfiguracao.materiais()[0]?.codigo ?? ''),
    );
    this.editorAberturas.aberturas.clear();
    this.estadoAnalise.limparResultadoPrincipal(false);
    this.estadoAnalise.limparMensagens();
    this.editorAberturas.secaoAberturasAberta.set(false);
    this.fluxoConfiguracao.restaurarSecoes({ viga: false, laje: false, pilar: false });
  }

  criarSnapshotParedeAtual(): SnapshotParedeProjeto {
    const valores = this.formulario.getRawValue() as Record<string, unknown>;
    delete valores['aberturas'];
    return {
      schemaVersion: 1,
      valores,
      aberturas: this.formulario.controls.aberturas.getRawValue() as Array<Record<string, unknown>>,
    };
  }

  restaurarSnapshot(snapshot: SnapshotProjeto, recalcular: boolean): void {
    this.estadoAnalise.limparAnalisesConjunto();
    const parede = this.estadoCasa.restaurarSnapshot(snapshot);
    this.restaurarRascunho(
      {
        valores: { ...parede.valores, aberturas: [] } as unknown as ConteudoProjeto['valores'],
        aberturas: parede.aberturas as ConteudoProjeto['aberturas'],
      },
      recalcular,
    );
  }

  restaurarRascunho(rascunho: ConteudoProjeto, recalcular: boolean): void {
    this.editorAberturas.aberturas.clear({ emitEvent: false });
    this.formulario.reset({ ...rascunho.valores, aberturas: [] }, { emitEvent: false });
    this.apresentacao.sincronizarComprimentoLaje();
    rascunho.aberturas.forEach((abertura) => {
      const controle = this.editorAberturas.criarAbertura(abertura.tipo);
      controle.patchValue(abertura, { emitEvent: false });
      this.editorAberturas.aberturas.push(controle, { emitEvent: false });
      this.editorAberturas.registrarControleAbertura(controle);
    });
    this.estadoRevisao.registrarRestauracaoFormulario();
    this.estadoAnalise.enviandoAnalise.set(false);
    const viga = rascunho.valores.viga;
    const secoes = {
      aberturas: rascunho.aberturas.length > 0,
      viga: viga.largura !== null || viga.fck !== null || viga.cargaAdicionalLinear !== null,
      laje:
        viga.larguraLaje !== null ||
        viga.espessuraLaje !== null ||
        viga.cargaLajePorArea !== null ||
        viga.tipoUsoLaje !== null,
      pilar: rascunho.valores.pilar.incluir === true,
    };
    this.editorAberturas.secaoAberturasAberta.set(secoes.aberturas);
    this.fluxoConfiguracao.restaurarSecoes(secoes);
    this.estadoAnalise.limparResultadoPrincipal(recalcular);
    this.estadoAnalise.limparMensagens();
    if (recalcular) this.contexto.analisarParede();
  }

  criarSnapshotProjetoAtual(): SnapshotProjeto {
    return this.estadoCasa.criarSnapshotAtual(this.criarSnapshotParedeAtual());
  }
}
