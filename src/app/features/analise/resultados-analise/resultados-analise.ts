import { Component, computed, input, output } from '@angular/core';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';

import type {
  AnaliseGeometricaResponse,
  AvaliacaoConfiguracao,
  ResultadoPilar,
  SolicitacoesVigasCompartilhadasResponse,
} from '../../../core/api/analise-geometrica.models';
import type { ParedeAdicionalProjeto } from '../../../core/api/perfis-locais.service';
import type { ConfiguracaoAnalisada } from '../modelos-analise';
import { ResultadoPilarComponent } from '../resultado-pilar/resultado-pilar';
import { ResultadoVigaComponent } from '../resultado-viga/resultado-viga';
import { CaminhoCargasComponent } from '../../exploracao/caminho-cargas/caminho-cargas';
import type { CenaAnalise } from '../../exploracao/modelo-cena/modelo-cena';
import { formatarNumeroResultado } from '../../../shared/formatacao/numero-resultado';
import { EstimativaMateriaisComponent } from './estimativa-materiais';
import {
  consolidarMateriaisConjunto,
  resumirConjunto,
} from '../formulario-analise/analise-conjunto';
import type { AnaliseParedeConjunto } from '../modelos-analise';
import { avaliarConjunto, somenteFalhasResistentes } from './avaliacao-conjunto';
import type { SecaoAvaliacaoConjunto } from './avaliacao-conjunto';
import { signal } from '@angular/core';
import {
  criarCenaAnalise,
  criarLajeCompartilhadaAnalise,
} from '../../exploracao/modelo-cena/criar-cena-analise';
import type { LajeCompartilhada } from '../../exploracao/modelo-cena/montar-conjunto-cena';

@Component({
  selector: 'app-resultados-analise',
  imports: [
    MatProgressSpinnerModule,
    CaminhoCargasComponent,
    ResultadoVigaComponent,
    ResultadoPilarComponent,
    EstimativaMateriaisComponent,
  ],
  templateUrl: './resultados-analise.html',
  styleUrl: './resultados-analise.scss',
})
export class ResultadosAnaliseComponent {
  readonly enviando = input(false);
  readonly mensagem = input('');
  readonly erroEntrada = input(false);
  readonly resultado = input<AnaliseGeometricaResponse | null>(null);
  readonly configuracao = input<ConfiguracaoAnalisada | null>(null);
  readonly analisesConjunto = input<AnaliseParedeConjunto[]>([]);
  readonly paredesAdicionais = input<ParedeAdicionalProjeto[]>([]);
  readonly resultadoLajeConjunto = input<AnaliseGeometricaResponse | null>(null);
  readonly solicitacoesVigasCompartilhadas = input<SolicitacoesVigasCompartilhadasResponse | null>(
    null,
  );
  readonly resultadosPilaresCompartilhados = input<ReadonlyMap<string, ResultadoPilar>>(new Map());
  protected readonly lajeCompartilhada = computed<LajeCompartilhada | null>(() =>
    criarLajeCompartilhadaAnalise(
      this.analisesConjunto(),
      this.paredesAdicionais(),
      this.resultadoLajeConjunto(),
      this.solicitacoesVigasCompartilhadas(),
    ),
  );
  protected readonly cena = computed<CenaAnalise | null>(() =>
    criarCenaAnalise(
      this.analisesConjunto(),
      this.paredesAdicionais(),
      this.lajeCompartilhada(),
      this.resultadosPilaresCompartilhados(),
      this.configuracao(),
      this.resultado(),
    ),
  );
  readonly paredeAtivaId = input<number | null>(null);
  readonly selecionarParede = output<number | null>();
  protected readonly resumoConjunto = computed(() => resumirConjunto(this.analisesConjunto()));
  protected readonly cargaLajeDistribuida = computed(() => {
    const analises = this.analisesConjunto();
    return (
      (analises.length === 4 || !!this.lajeCompartilhada()?.malhaApoios) &&
      !!this.resultadoLajeConjunto() &&
      analises.every(
        (analise) => analise.configuracao.material === analises[0].configuracao.material,
      )
    );
  });
  protected readonly consolidacaoConjunto = computed(() =>
    consolidarMateriaisConjunto(
      this.analisesConjunto(),
      this.resultadoLajeConjunto(),
      this.lajeCompartilhada()?.malhaApoios,
      this.cena(),
    ),
  );
  protected readonly avaliacaoConjunto = computed(() =>
    avaliarConjunto(this.analisesConjunto(), this.cena()),
  );
  protected somenteFalhasResistentes(impedimentos: string[]): boolean {
    return somenteFalhasResistentes(impedimentos);
  }
  protected somenteFalhasResistentesNaSecao(secao: SecaoAvaliacaoConjunto): boolean {
    return somenteFalhasResistentes(secao.impedimentos.map((impedimento) => impedimento.texto));
  }
  protected somenteFalhasResistentesNoConjunto(secoes: SecaoAvaliacaoConjunto[]): boolean {
    const secoesComFalha = secoes.filter((secao) => secao.impedimentos.length > 0);
    return (
      secoesComFalha.length > 0 &&
      secoesComFalha.every((secao) => this.somenteFalhasResistentesNaSecao(secao))
    );
  }
  protected readonly volumeLajeAposRecortes = computed(
    () =>
      this.cena()
        ?.elementos.find((elemento) => elemento.id === 'laje-compartilhada')
        ?.resultados.find((resultado) => resultado.rotulo === 'Volume após recortes dos apoios')
        ?.valor ?? null,
  );
  protected readonly focoElementoId = signal('');
  protected localizarProblema(elementoId: string): void {
    if (!elementoId) return;
    this.focoElementoId.set(elementoId);
    document
      .getElementById('titulo-caminho-cargas')
      ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
  protected readonly avaliacaoParaExibir = computed(() => {
    const avaliacao = this.resultado()?.avaliacaoConfiguracao ?? null;
    const falhasResistentes = (
      this.analisesConjunto().length ? [] : (this.cena()?.elementos ?? [])
    ).flatMap((elemento) => {
      const limite = elemento.resultados.find(
        (resultado) =>
          resultado.rotulo === 'Limite resistente' &&
          resultado.estadoVerificacao === 'NAO_ATENDIDO',
      );
      if (!limite) return [];
      const carga = elemento.resultados.find(
        (resultado) =>
          resultado.rotulo === 'Carga solicitante' ||
          resultado.rotulo === 'Carga solicitante equivalente',
      );
      if (
        avaliacao?.impedimentos.some(
          (impedimento) =>
            impedimento.includes(carga?.valor ?? '') && impedimento.includes(limite.valor),
        )
      )
        return [];
      return [
        `${elemento.rotulo}: solicitação ${carga?.valor ?? 'acima do limite'} > limite resistente ${limite.valor}.`,
      ];
    });
    if (falhasResistentes.length === 0) return avaliacao;
    return {
      estado: 'CONFIGURACAO_INADEQUADA' as const,
      titulo: 'Verificação com erros',
      resumo:
        'Há elementos cuja solicitação supera o limite resistente apresentado. Isso não representa aprovação estrutural.',
      impedimentos: [...new Set([...(avaliacao?.impedimentos ?? []), ...falhasResistentes])],
      ressalvas: avaliacao?.ressalvas ?? [],
      criteriosAtendidos: avaliacao?.criteriosAtendidos ?? [],
    } satisfies AvaliacaoConfiguracao;
  });

  protected readonly exibirNumero = formatarNumeroResultado;

  protected volumeEmLitros(volumeMetrosCubicos: number): string {
    return formatarNumeroResultado(volumeMetrosCubicos * 1000);
  }
}
