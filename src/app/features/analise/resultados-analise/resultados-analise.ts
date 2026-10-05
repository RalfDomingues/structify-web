import { Component, computed, input } from '@angular/core';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';

import type { AnaliseGeometricaResponse, AvaliacaoConfiguracao } from '../../../core/api/analise-geometrica.models';
import type { ConfiguracaoAnalisada } from '../formulario-analise/mapear-analise';
import { ResultadoPilarComponent } from '../resultado-pilar/resultado-pilar';
import { ResultadoVigaComponent } from '../resultado-viga/resultado-viga';
import { CaminhoCargasComponent } from '../../exploracao/caminho-cargas/caminho-cargas';
import type { CenaAnalise } from '../../exploracao/modelo-cena/modelo-cena';
import { formatarNumeroResultado } from '../../../shared/formatacao/numero-resultado';
import { EstimativaMateriaisComponent } from './estimativa-materiais';

@Component({
  selector: 'app-resultados-analise',
  imports: [MatProgressSpinnerModule, CaminhoCargasComponent, ResultadoVigaComponent, ResultadoPilarComponent, EstimativaMateriaisComponent],
  templateUrl: './resultados-analise.html',
  styleUrl: './resultados-analise.scss',
})
export class ResultadosAnaliseComponent {
  readonly enviando = input(false);
  readonly mensagem = input('');
  readonly erroEntrada = input(false);
  readonly resultado = input<AnaliseGeometricaResponse | null>(null);
  readonly configuracao = input<ConfiguracaoAnalisada | null>(null);
  readonly cena = input<CenaAnalise | null>(null);
  protected readonly avaliacaoParaExibir = computed(() => {
    const avaliacao = this.resultado()?.avaliacaoConfiguracao ?? null;
    const falhasResistentes = (this.cena()?.elementos ?? []).flatMap((elemento) => {
      const limite = elemento.resultados.find((resultado) =>
        resultado.rotulo === 'Limite resistente' && resultado.estadoVerificacao === 'NAO_ATENDIDO');
      if (!limite) return [];
      const carga = elemento.resultados.find((resultado) =>
        resultado.rotulo === 'Carga solicitante' || resultado.rotulo === 'Carga solicitante equivalente');
      if (avaliacao?.impedimentos.some((impedimento) =>
        impedimento.includes(carga?.valor ?? '') && impedimento.includes(limite.valor))) return [];
      return [`${elemento.rotulo}: solicitação ${carga?.valor ?? 'acima do limite'} > limite resistente ${limite.valor}.`];
    });
    if (falhasResistentes.length === 0) return avaliacao;
    return {
      estado: 'CONFIGURACAO_INADEQUADA' as const,
      titulo: 'Verificação com erros',
      resumo: 'Há elementos cuja solicitação supera o limite resistente apresentado. Isso não representa aprovação estrutural.',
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
