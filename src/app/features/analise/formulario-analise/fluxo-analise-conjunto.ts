import type {
  AnaliseGeometricaRequest,
  MaterialDisponivel,
} from '../../../core/api/analise-geometrica.models';
import type { AnaliseGeometricaService } from '../../../core/api/analise-geometrica.service';
import type {
  ParedeAdicionalProjeto,
  SnapshotParedeProjeto,
  SnapshotProjeto,
} from '../../../core/api/perfis-locais.service';
import { mapearErroAnalise } from '../../../core/api/mapear-erro-analise';
import { validarSnapshotProjeto } from '../casa/validar-snapshot-projeto';
import { correlacionarParedesAnalisadas } from './analise-conjunto';
import { analisarConjunto } from './analisar-conjunto';
import {
  prepararAnaliseConjunto,
  prepararRequestReferenciaLaje,
} from './preparar-analise-conjunto';
import { EstadoAnaliseFormulario } from './estado-analise-formulario';
import type { EstadoRevisaoFormulario } from './estado-revisao-formulario';
import type { ConfiguracaoAnalisada } from '../modelos-analise';

export interface DependenciasFluxoAnaliseConjunto {
  estadoRevisao: EstadoRevisaoFormulario;
  obterParedeAtivaId(): number | null;
  obterMateriais(): MaterialDisponivel[];
  criarSnapshotAtual(): SnapshotProjeto;
  obterParedePrincipalOuAtual(): SnapshotParedeProjeto;
}

/** Coordena a preparação e a atualização dos resultados da análise de várias paredes. */
export class FluxoAnaliseConjunto {
  constructor(
    private readonly api: AnaliseGeometricaService,
    private readonly estado: EstadoAnaliseFormulario,
    private readonly dependencias: DependenciasFluxoAnaliseConjunto,
  ) {}

  analisar(
    configuracao: ConfiguracaoAnalisada,
    request: AnaliseGeometricaRequest,
    paredesAdicionais: ParedeAdicionalProjeto[],
    revisaoAnalisada: number,
    requisicaoAnalisada: number,
  ): void {
    const snapshot = this.dependencias.criarSnapshotAtual();
    if (snapshot.schemaVersion !== 3 || !validarSnapshotProjeto(snapshot)) {
      this.estado.enviandoAnalise.set(false);
      this.estado.mensagemAnalise.set(
        'Revise as dimensões e aberturas de todas as paredes antes de analisar o conjunto.',
      );
      return;
    }

    const principal = this.dependencias.obterParedePrincipalOuAtual();
    const paredeAtivaId = this.dependencias.obterParedeAtivaId();
    const { requisicoes, principalRequest, haLaje, malhaApoios } = prepararAnaliseConjunto(
      principal,
      paredesAdicionais,
      paredeAtivaId,
      this.dependencias.obterMateriais(),
      { configuracao, request },
    );
    if (haLaje && !malhaApoios) {
      this.estado.enviandoAnalise.set(false);
      this.estado.mensagemAnalise.set(
        'Não foi possível identificar uma malha de apoio válida para a laje. Verifique se o contorno está fechado e se as paredes marcadas como estruturais formam linhas contínuas de apoio. Paredes divisórias parciais podem impedir esta análise quando são consideradas apoios da laje.',
      );
      // Mantém a requisição de referência inspecionável sem distribuir carga sem malha reconhecida.
      this.api.analisar(principalRequest).subscribe({ error: () => {} });
      return;
    }
    const referenciaRequest = malhaApoios
      ? prepararRequestReferenciaLaje(principalRequest, malhaApoios)
      : principalRequest;
    analisarConjunto(
      this.api,
      requisicoes,
      paredesAdicionais,
      malhaApoios,
      principalRequest,
      referenciaRequest,
      haLaje,
    ).subscribe({
      next: ({
        resultadoLaje,
        resultados,
        requestsDistribuidos,
        solicitacoesVigas,
        resultadosPilares,
        avisosApoiosOmitidos,
      }) => {
        if (!this.requisicaoAtual(revisaoAnalisada, requisicaoAnalisada)) return;
        const semSuportePisoMadeira = requestsDistribuidos.some(
          (requestParede, indice) =>
            requestParede.estruturaMadeira?.cargaPisoCompartilhadoPermanente != null &&
            !resultados[indice].casaAraucaria?.solicitacoes.frechais.some((frechal) =>
              frechal.parcelasCarga.some((parcela) => parcela.codigo === 'PISO_SUPERIOR_G'),
            ),
        );
        if (semSuportePisoMadeira) {
          this.estado.enviandoAnalise.set(false);
          this.estado.mensagemAnalise.set(
            'A API local precisa ser reiniciada para calcular a carga do piso compartilhado nos esteios de madeira.',
          );
          return;
        }
        const funcoes = requisicoes.map((item) =>
          malhaApoios &&
          principalRequest.viga?.fck != null &&
          !malhaApoios.areasPorParede.has(item.id) &&
          !item.request.viga &&
          !item.request.pilar
            ? ('VEDACAO' as const)
            : ('APOIO' as const),
        );
        const analises = correlacionarParedesAnalisadas(
          requisicoes,
          requestsDistribuidos,
          resultados,
          avisosApoiosOmitidos,
          funcoes,
        );
        this.estado.analisesConjunto.set(analises);
        this.estado.resultadoLajeConjunto.set(resultadoLaje);
        this.estado.solicitacoesVigasCompartilhadas.set(solicitacoesVigas);
        this.estado.resultadosPilaresCompartilhados.set(resultadosPilares);
        this.estado.mensagemAnalise.set('');
        const ativa = analises.find((item) => item.id === paredeAtivaId)!;
        this.estado.resultadoAnalise.set(ativa.resultado);
        this.estado.configuracaoAnalisada.set(ativa.configuracao);
        this.estado.erroAnalise.set(false);
        this.estado.enviandoAnalise.set(false);
      },
      error: (erro) => {
        if (!this.requisicaoAtual(revisaoAnalisada, requisicaoAnalisada)) return;
        this.estado.mensagemAnalise.set(mapearErroAnalise(erro));
        this.estado.enviandoAnalise.set(false);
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
