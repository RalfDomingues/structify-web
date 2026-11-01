import type { FormularioAnalise } from './formulario-analise';
import type { EditorAberturas } from '../geometria-aberturas/editor-aberturas';
import type { EstadoEditorCasa } from '../casa/estado-editor-casa';
import type { EstadoAnaliseFormulario } from './estado-analise-formulario';
import type { FluxoConfiguracaoFormulario } from './fluxo-configuracao-formulario';
import type { AberturaCenario } from './cenarios-formulario';
import type { ConfirmacaoPagina } from '../confirmacao-pagina';
import {
  criarCenarioCasa3d,
  criarCenarioDemonstracao,
  criarParedesCasaDemonstracao,
} from './cenarios-formulario';

interface ContextoFluxoCenarios {
  marcarAlteracoesNaoSalvas(): void;
  criarCasa(): void;
  pedirConfirmacao(confirmacao: ConfirmacaoPagina): void;
}

export class FluxoCenariosDemonstracao {
  constructor(
    private readonly formulario: FormularioAnalise,
    private readonly editorAberturas: EditorAberturas,
    private readonly estadoCasa: EstadoEditorCasa,
    private readonly estadoAnalise: EstadoAnaliseFormulario,
    private readonly fluxoConfiguracao: FluxoConfiguracaoFormulario,
    private readonly obterCodigoMaterialAtual: () => string | null,
    private readonly obterCodigoMaterialPadrao: () => string,
    private readonly contexto: ContextoFluxoCenarios,
  ) {}

  carregarFachada(): void {
    const codigoMaterial = this.selecionarCodigoMaterial();
    const cenario = criarCenarioDemonstracao(codigoMaterial);
    this.formulario.reset(cenario.valores);
    this.substituirAberturas(cenario.aberturas);
    this.editorAberturas.secaoAberturasAberta.set(true);
    this.fluxoConfiguracao.abrirSecoes();
    this.estadoAnalise.limparResultadosDemonstracao();
    this.estadoAnalise.mensagemAnalise.set(
      'Cenário carregado. Revise a configuração e selecione “Analisar parede”.',
    );
  }

  carregarCenarioDemonstracao(): void {
    this.estadoCasa.limparParedesAdicionais();
    this.carregarFachada();
  }

  carregarCasaDemonstracao(): void {
    if (this.estadoCasa.casa()) {
      this.contexto.pedirConfirmacao({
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

  carregarModelo3dDemonstracao(): void {
    if (this.estadoCasa.paredesAdicionais().length || this.estadoCasa.casa()) {
      this.contexto.pedirConfirmacao({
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

  carregarCasa3d(): void {
    const codigoMaterial = this.selecionarCodigoMaterial('BLOCO_CERAMICO');
    this.carregarFachada();
    const cenario = criarCenarioCasa3d(codigoMaterial);
    this.formulario.controls.viga.patchValue(cenario.valores.viga);
    this.formulario.controls.pilar.patchValue(cenario.valores.pilar);
    this.substituirAberturas(cenario.aberturas);
    this.estadoCasa.paredesAdicionais.set(criarParedesCasaDemonstracao(codigoMaterial));
    this.estadoCasa.paredeLivreAtivaId.set(null);
    this.contexto.marcarAlteracoesNaoSalvas();
    this.estadoAnalise.mensagemAnalise.set(
      'Casa de exemplo com sala, cozinha, dois quartos e banheiro carregada. Analise o conjunto e salve o projeto.',
    );
  }

  private selecionarCodigoMaterial(fallback = ''): string {
    const atual = this.obterCodigoMaterialAtual();
    return ['BLOCO_CONCRETO', 'BLOCO_CERAMICO', 'TABUA_E_MATA_JUNTA'].includes(atual ?? '')
      ? atual!
      : this.obterCodigoMaterialPadrao() || fallback;
  }

  private aplicarCasaDemonstracao(): void {
    this.estadoCasa.casa.set(null);
    this.carregarCenarioDemonstracao();
    this.estadoCasa.profundidadeCasa = 6;
    this.contexto.criarCasa();
    if (this.estadoCasa.casa())
      this.estadoAnalise.mensagemAnalise.set(
        'Casa de exemplo carregada. Selecione uma parede no modelo 3D e analise cada lado separadamente.',
      );
  }

  private aplicarModelo3dDemonstracao(): void {
    this.estadoCasa.casa.set(null);
    this.carregarCasa3d();
  }

  private substituirAberturas(aberturas: AberturaCenario[]): void {
    this.formulario.controls.aberturas.clear();
    aberturas.forEach((abertura, indice) => {
      this.editorAberturas.adicionarAbertura(abertura.tipo);
      this.formulario.controls.aberturas.at(indice).patchValue({ ...abertura, quantidade: 1 });
    });
  }
}
