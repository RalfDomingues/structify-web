import type {
  MaterialDisponivel,
} from '../../../core/api/analise-geometrica.models';
import type { AnaliseGeometricaService } from '../../../core/api/analise-geometrica.service';
import type {
  ParedeAdicionalProjeto,
  SnapshotParedeProjeto,
  SnapshotProjeto,
} from '../../../core/api/perfis-locais.service';
import { mapearErroAnalise } from '../../../core/api/mapear-erro-analise';
import { ConsultaAberturasFormulario } from '../geometria-aberturas/consulta-aberturas-formulario';
import { ApresentacaoFormularioAnalise } from './apresentacao-formulario-analise';
import { prepararAnaliseConjunto, prepararRequestReferenciaLaje } from './preparar-analise-conjunto';
import { analisarConjunto } from './analisar-conjunto';
import { validarSnapshotProjeto } from '../casa/validar-snapshot-projeto';
import { FormularioAnalise } from './formulario-analise';
import { mapearAnalise } from './mapear-analise';
import type { ConfiguracaoAnalisada, AnaliseParedeConjunto } from '../modelos-analise';
import { EstadoAnaliseFormulario } from './estado-analise-formulario';
import type { EstadoRevisaoFormulario } from './estado-revisao-formulario';

export interface DependenciasFluxoAnaliseFormulario {
  estadoRevisao: EstadoRevisaoFormulario;
  obterParedesAdicionais(): ParedeAdicionalProjeto[];
  obterParedeAtivaId(): number | null;
  obterMateriais(): MaterialDisponivel[];
  criarSnapshotAtual(): SnapshotProjeto;
  obterParedePrincipalOuAtual(): SnapshotParedeProjeto;
}

/** Coordena validação, envio à API e atualização dos resultados da análise do formulário. */
export class FluxoAnaliseFormulario {
  constructor(
    private readonly formulario: FormularioAnalise,
    private readonly api: AnaliseGeometricaService,
    private readonly consultaAberturas: ConsultaAberturasFormulario,
    private readonly apresentacao: ApresentacaoFormularioAnalise,
    readonly estado: EstadoAnaliseFormulario,
    private readonly dependencias: DependenciasFluxoAnaliseFormulario,
  ) {}

  get enviandoAnalise() { return this.estado.enviandoAnalise; }
  get mensagemAnalise() { return this.estado.mensagemAnalise; }
  get erroAnalise() { return this.estado.erroAnalise; }
  get resultadoAnalise() { return this.estado.resultadoAnalise; }
  get configuracaoAnalisada() { return this.estado.configuracaoAnalisada; }
  get analisesConjunto() { return this.estado.analisesConjunto; }
  get resultadoLajeConjunto() { return this.estado.resultadoLajeConjunto; }
  get solicitacoesVigasCompartilhadas() { return this.estado.solicitacoesVigasCompartilhadas; }
  get resultadosPilaresCompartilhados() { return this.estado.resultadosPilaresCompartilhados; }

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
      dimensoes, aberturas, this.apresentacao.nomeMaterialSelecionado(),
      this.apresentacao.paredeDeMadeiraSelecionada(),
    );
    const revisaoAnalisada = this.dependencias.estadoRevisao.obterRevisaoFormulario();
    const requisicaoAnalisada = this.dependencias.estadoRevisao.iniciarRequisicaoAnalise();

    const paredesAdicionais = this.dependencias.obterParedesAdicionais();
    if (paredesAdicionais.length) {
      this.analisarConjunto(configuracao, request, paredesAdicionais, revisaoAnalisada, requisicaoAnalisada);
      return;
    }

    this.api.analisar(request).subscribe({
      next: resultado => {
        if (!this.requisicaoAtual(revisaoAnalisada, requisicaoAnalisada)) return;
        this.resultadoAnalise.set(resultado);
        this.configuracaoAnalisada.set(configuracao);
        this.enviandoAnalise.set(false);
      },
      error: erro => {
        if (!this.requisicaoAtual(revisaoAnalisada, requisicaoAnalisada)) return;
        this.mensagemAnalise.set(mapearErroAnalise(erro));
        this.enviandoAnalise.set(false);
      },
    });
  }

  private analisarConjunto(
    configuracao: ConfiguracaoAnalisada,
    request: ReturnType<typeof mapearAnalise>['request'],
    paredesAdicionais: ParedeAdicionalProjeto[],
    revisaoAnalisada: number,
    requisicaoAnalisada: number,
  ): void {
    const snapshot = this.dependencias.criarSnapshotAtual();
    if (snapshot.schemaVersion !== 3 || !validarSnapshotProjeto(snapshot)) {
      this.enviandoAnalise.set(false);
      this.mensagemAnalise.set('Revise as dimensões e aberturas de todas as paredes antes de analisar o conjunto.');
      return;
    }

    const principal = this.dependencias.obterParedePrincipalOuAtual();
    const paredeAtivaId = this.dependencias.obterParedeAtivaId();
    const { requisicoes, principalRequest, haLaje, malhaApoios } = prepararAnaliseConjunto(
      principal, paredesAdicionais, paredeAtivaId, this.dependencias.obterMateriais(), { configuracao, request },
    );
    if (haLaje && !malhaApoios) {
      this.enviandoAnalise.set(false);
      this.mensagemAnalise.set('A laje do conjunto exige contorno fechado e linhas de apoio internas contínuas. Revise as paredes antes de analisar.');
      // A requisição de referência conserva a entrada inspecionável no DevTools,
      // sem distribuir carga por uma malha de apoios que não foi reconhecida.
      this.api.analisar(principalRequest).subscribe({ error: () => {} });
      return;
    }
    const referenciaRequest = malhaApoios
      ? prepararRequestReferenciaLaje(principalRequest, malhaApoios)
      : principalRequest;
    analisarConjunto(
      this.api, requisicoes, paredesAdicionais, malhaApoios, principalRequest, referenciaRequest, haLaje,
    ).subscribe({
      next: ({ resultadoLaje, resultados, requestsDistribuidos, solicitacoesVigas, resultadosPilares }) => {
        if (!this.requisicaoAtual(revisaoAnalisada, requisicaoAnalisada)) return;
        const semSuportePisoMadeira = requestsDistribuidos.some((requestParede, indice) =>
          requestParede.estruturaMadeira?.cargaPisoCompartilhadoPermanente != null
          && !resultados[indice].casaAraucaria?.solicitacoes.frechais.some(frechal =>
            frechal.parcelasCarga.some(parcela => parcela.codigo === 'PISO_SUPERIOR_G')));
        if (semSuportePisoMadeira) {
          this.enviandoAnalise.set(false);
          this.mensagemAnalise.set('A API local precisa ser reiniciada para calcular a carga do piso compartilhado nos esteios de madeira.');
          return;
        }
        const analises = requisicoes.map((item, indice) => ({
          id: item.id,
          rotulo: item.rotulo,
          funcao: malhaApoios && principalRequest.viga?.fck != null
            && !malhaApoios.areasPorParede.has(item.id) && !item.request.viga && !item.request.pilar
            ? 'VEDACAO' as const : 'APOIO' as const,
          configuracao: item.configuracao,
          resultado: resultados[indice],
        }));
        this.analisesConjunto.set(analises);
        this.resultadoLajeConjunto.set(resultadoLaje);
        this.solicitacoesVigasCompartilhadas.set(solicitacoesVigas);
        this.resultadosPilaresCompartilhados.set(resultadosPilares);
        const ativa = analises.find(item => item.id === paredeAtivaId)!;
        this.resultadoAnalise.set(ativa.resultado);
        this.configuracaoAnalisada.set(ativa.configuracao);
        this.erroAnalise.set(false);
        this.enviandoAnalise.set(false);
      },
      error: erro => {
        if (!this.requisicaoAtual(revisaoAnalisada, requisicaoAnalisada)) return;
        this.mensagemAnalise.set(mapearErroAnalise(erro));
        this.enviandoAnalise.set(false);
      },
    });
  }

  private requisicaoAtual(revisao: number, sequencia: number): boolean {
    return revisao === this.dependencias.estadoRevisao.obterRevisaoFormulario()
      && sequencia === this.dependencias.estadoRevisao.obterSequenciaAnalise();
  }
}
