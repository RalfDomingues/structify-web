import type { AnaliseGeometricaService } from '../../../core/api/analise-geometrica.service';
import type { ParedeAdicionalProjeto } from '../../../core/api/perfis-locais.service';
import { mapearErroAnalise } from '../../../core/api/mapear-erro-analise';
import { ConsultaAberturasFormulario } from '../geometria-aberturas/consulta-aberturas-formulario';
import { ApresentacaoFormularioAnalise } from './apresentacao-formulario-analise';
import {
  FluxoAnaliseConjunto,
  type DependenciasFluxoAnaliseConjunto,
} from './fluxo-analise-conjunto';
import { FormularioAnalise } from './formulario-analise';
import { mapearAnalise } from './mapear-analise';
import { EstadoAnaliseFormulario } from './estado-analise-formulario';

export interface DependenciasFluxoAnaliseFormulario extends DependenciasFluxoAnaliseConjunto {
  obterParedesAdicionais(): ParedeAdicionalProjeto[];
}

/** Coordena validação, envio à API e atualização dos resultados da análise do formulário. */
export class FluxoAnaliseFormulario {
  private readonly fluxoAnaliseConjunto: FluxoAnaliseConjunto;

  constructor(
    private readonly formulario: FormularioAnalise,
    private readonly api: AnaliseGeometricaService,
    private readonly consultaAberturas: ConsultaAberturasFormulario,
    private readonly apresentacao: ApresentacaoFormularioAnalise,
    readonly estado: EstadoAnaliseFormulario,
    private readonly dependencias: DependenciasFluxoAnaliseFormulario,
  ) {
    this.fluxoAnaliseConjunto = new FluxoAnaliseConjunto(api, estado, dependencias);
  }

  get enviandoAnalise() {
    return this.estado.enviandoAnalise;
  }
  get mensagemAnalise() {
    return this.estado.mensagemAnalise;
  }
  get erroAnalise() {
    return this.estado.erroAnalise;
  }
  get resultadoAnalise() {
    return this.estado.resultadoAnalise;
  }
  get configuracaoAnalisada() {
    return this.estado.configuracaoAnalisada;
  }
  get analisesConjunto() {
    return this.estado.analisesConjunto;
  }
  get resultadoLajeConjunto() {
    return this.estado.resultadoLajeConjunto;
  }
  get solicitacoesVigasCompartilhadas() {
    return this.estado.solicitacoesVigasCompartilhadas;
  }
  get resultadosPilaresCompartilhados() {
    return this.estado.resultadosPilaresCompartilhados;
  }

  analisarParede(): void {
    this.apresentacao.sincronizarComprimentoLaje();
    this.erroAnalise.set(true);
    this.mensagemAnalise.set('');
    const conflitoAberturas = this.apresentacao.mensagemConflitoAberturas();
    if (conflitoAberturas) {
      this.mensagemAnalise.set(conflitoAberturas);
      this.resultadoAnalise.set(null);
      this.formulario.markAllAsTouched();
      return;
    }

    const problemaLaje = this.apresentacao.mensagemConfiguracaoLaje();
    if (problemaLaje) {
      this.mensagemAnalise.set(problemaLaje);
      this.resultadoAnalise.set(null);
      return;
    }

    const problemaViga = this.apresentacao.mensagemConfiguracaoViga();
    if (problemaViga) {
      this.mensagemAnalise.set(problemaViga);
      this.resultadoAnalise.set(null);
      return;
    }

    const problemaPilar = this.apresentacao.mensagemConfiguracaoPilar();
    if (problemaPilar) {
      this.mensagemAnalise.set(problemaPilar);
      this.resultadoAnalise.set(null);
      return;
    }

    if (this.formulario.invalid) {
      this.formulario.markAllAsTouched();
      return;
    }

    const dimensoes = this.formulario.getRawValue();
    this.enviandoAnalise.set(true);
    this.mensagemAnalise.set('');
    this.resultadoAnalise.set(null);
    this.configuracaoAnalisada.set(null);
    this.resultadoLajeConjunto.set(null);
    this.solicitacoesVigasCompartilhadas.set(null);

    const aberturas = this.consultaAberturas.obterAberturasRequest();
    const { configuracao, request } = mapearAnalise(
      dimensoes,
      aberturas,
      this.apresentacao.nomeMaterialSelecionado(),
      this.apresentacao.paredeDeMadeiraSelecionada(),
    );
    const revisaoAnalisada = this.dependencias.estadoRevisao.obterRevisaoFormulario();
    const requisicaoAnalisada = this.dependencias.estadoRevisao.iniciarRequisicaoAnalise();

    const paredesAdicionais = this.dependencias.obterParedesAdicionais();
    if (paredesAdicionais.length) {
      this.fluxoAnaliseConjunto.analisar(
        configuracao,
        request,
        paredesAdicionais,
        revisaoAnalisada,
        requisicaoAnalisada,
      );
      return;
    }

    this.api.analisar(request).subscribe({
      next: (resultado) => {
        if (!this.requisicaoAtual(revisaoAnalisada, requisicaoAnalisada)) return;
        this.resultadoAnalise.set(resultado);
        this.configuracaoAnalisada.set(configuracao);
        this.enviandoAnalise.set(false);
      },
      error: (erro) => {
        if (!this.requisicaoAtual(revisaoAnalisada, requisicaoAnalisada)) return;
        this.mensagemAnalise.set(mapearErroAnalise(erro));
        this.enviandoAnalise.set(false);
      },
    });
  }

  private requisicaoAtual(revisao: number, sequencia: number): boolean {
    return (
      revisao === this.dependencias.estadoRevisao.obterRevisaoFormulario() &&
      sequencia === this.dependencias.estadoRevisao.obterSequenciaAnalise()
    );
  }
}
