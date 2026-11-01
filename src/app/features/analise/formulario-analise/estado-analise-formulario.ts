import { signal } from '@angular/core';
import type {
  AnaliseGeometricaResponse,
  ResultadoPilar,
  SolicitacoesVigasCompartilhadasResponse,
} from '../../../core/api/analise-geometrica.models';
import type { ConfiguracaoAnalisada, AnaliseParedeConjunto } from '../modelos-analise';

/** Estado compartilhado dos resultados e do andamento da análise do formulário. */
export class EstadoAnaliseFormulario {
  readonly enviandoAnalise = signal(false);
  readonly mensagemAnalise = signal('');
  readonly erroAnalise = signal(false);
  readonly resultadoAnalise = signal<AnaliseGeometricaResponse | null>(null);
  readonly configuracaoAnalisada = signal<ConfiguracaoAnalisada | null>(null);
  readonly analisesConjunto = signal<AnaliseParedeConjunto[]>([]);
  readonly resultadoLajeConjunto = signal<AnaliseGeometricaResponse | null>(null);
  readonly solicitacoesVigasCompartilhadas = signal<SolicitacoesVigasCompartilhadasResponse | null>(
    null,
  );
  readonly resultadosPilaresCompartilhados = signal<ReadonlyMap<string, ResultadoPilar>>(new Map());

  limparParaTrocaProjeto(): void {
    this.enviandoAnalise.set(false);
    this.resultadoAnalise.set(null);
    this.configuracaoAnalisada.set(null);
    this.resultadoLajeConjunto.set(null);
    this.solicitacoesVigasCompartilhadas.set(null);
    this.resultadosPilaresCompartilhados.set(new Map());
    this.mensagemAnalise.set('');
    this.erroAnalise.set(false);
  }

  limparResultadosDemonstracao(): void {
    this.analisesConjunto.set([]);
    this.resultadoAnalise.set(null);
    this.configuracaoAnalisada.set(null);
  }

  limparMensagens(): void {
    this.mensagemAnalise.set('');
    this.erroAnalise.set(false);
  }

  limparAnalisesConjunto(): void {
    this.analisesConjunto.set([]);
  }

  limparResultadosAoAtualizarParedes(): void {
    this.limparAnalisesConjunto();
    this.resultadoAnalise.set(null);
    this.configuracaoAnalisada.set(null);
    this.enviandoAnalise.set(false);
  }

  selecionarResultadoDaParede(analise: AnaliseParedeConjunto | undefined): void {
    this.resultadoAnalise.set(analise?.resultado ?? null);
    this.configuracaoAnalisada.set(analise?.configuracao ?? null);
  }

  limparResultadoPrincipal(recalcularConjunto: boolean): void {
    this.resultadoAnalise.set(null);
    this.configuracaoAnalisada.set(null);
    if (recalcularConjunto) this.analisesConjunto.set([]);
  }
}
