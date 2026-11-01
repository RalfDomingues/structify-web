import type { FormularioAnalise } from '../formulario-analise/formulario-analise';
import type { EstadoEditorCasa } from '../casa/estado-editor-casa';
import type { ProjetoLocal } from '../../../core/api/perfis-locais.service';
import { valoresFormularioLimpo } from '../formulario-analise/valores-padrao-formulario';
import type { EstadoAnaliseFormulario } from '../formulario-analise/estado-analise-formulario';
import type { EstadoRevisaoFormulario } from '../formulario-analise/estado-revisao-formulario';

interface ContextoSelecaoProjetoFormulario {
  obterCodigoMaterialPadrao(): string;
  limparMensagemCasa(): void;
  fecharSecaoAberturas(): void;
  fecharSecoesEstruturais(): void;
}

/** Reseta o estado da análise e do editor ao trocar o projeto local ativo. */
export class FluxoSelecaoProjetoFormulario {
  constructor(
    private readonly formulario: FormularioAnalise,
    private readonly estadoCasa: EstadoEditorCasa,
    private readonly selecionarPersistencia: (projeto: ProjetoLocal | null) => void,
    private readonly estadoAnalise: EstadoAnaliseFormulario,
    private readonly estadoRevisao: EstadoRevisaoFormulario,
    private readonly contexto: ContextoSelecaoProjetoFormulario,
  ) {}

  selecionar(projeto: ProjetoLocal | null): void {
    this.estadoCasa.limpar(true);
    this.contexto.limparMensagemCasa();
    this.estadoRevisao.registrarAlteracaoFormulario();
    this.estadoRevisao.invalidarAnalisesEmAndamento();
    this.estadoAnalise.limparParaTrocaProjeto();
    this.contexto.fecharSecaoAberturas();
    this.contexto.fecharSecoesEstruturais();
    if (projeto)
      this.formulario.reset(valoresFormularioLimpo(this.contexto.obterCodigoMaterialPadrao()), {
        emitEvent: false,
      });
    this.selecionarPersistencia(projeto);
  }
}
