import { Component, input } from '@angular/core';

import { ParcelaCargaViga, ResultadoViga } from '../../../core/api/analise-geometrica.models';
import { formatarNumeroResultado } from '../../../shared/formatacao/numero-resultado';

@Component({
  selector: 'app-resultado-viga',
  templateUrl: './resultado-viga.html',
  styleUrl: './resultado-viga.scss',
})
export class ResultadoVigaComponent {
  readonly viga = input.required<ResultadoViga>();
  protected readonly exibirNumero = formatarNumeroResultado;

  protected explicacaoParcelaCarga(parcela: ParcelaCargaViga): string {
    const explicacoes: Record<string, string> = {
      PESO_PROPRIO_VIGA:
        'Refere-se somente ao peso da própria viga de concreto, distribuído ao longo do vão.',
      PAREDE:
        'Refere-se ao peso próprio da parede de vedação apoiada nesta viga, distribuído ao longo do comprimento analisado.',
      LAJE_PESO_PROPRIO:
        'Refere-se ao peso próprio da laje calculado pela espessura e transferido para esta viga.',
      LAJE_PERMANENTE_ADICIONAL:
        'Refere-se às demais ações permanentes da laje transferidas para esta viga.',
      LAJE_SOBRECARGA: 'Refere-se à sobrecarga variável de uso da laje transferida para esta viga.',
      ADICIONAL:
        'Refere-se à carga linear adicional informada pelo usuário e aplicada sobre esta viga.',
    };

    return (
      explicacoes[parcela.codigo] ?? 'Esta é uma parcela de carga aplicada sobre a viga analisada.'
    );
  }

  protected composicaoCargaTotal(): string {
    const componentes = this.viga().parcelasCarga.map((parcela) => parcela.descricao);
    if (componentes.length === 0) {
      return 'Nenhuma parcela de carga foi retornada para compor este valor.';
    }

    return `Este valor se refere à carga distribuída total aplicada sobre esta viga. Foram somadas somente as parcelas presentes nesta análise: ${this.formatarLista(componentes)}. Não representa o peso total da edificação nem a carga total no solo.`;
  }

  protected explicacaoReacaoApoio(): string {
    const componentes = this.viga().parcelasCarga.map((parcela) => parcela.descricao);
    return `É a força que esta viga transmite a cada um de seus dois apoios no modelo biapoiado. Ela é calculada a partir da carga total desta viga (${this.formatarLista(componentes)}) e não representa, isoladamente, a carga total de um pilar, da fundação ou da edificação.`;
  }

  private formatarLista(itens: string[]): string {
    if (itens.length <= 1) return itens[0] ?? 'nenhuma parcela identificada';
    return `${itens.slice(0, -1).join(', ')} e ${itens.at(-1)}`;
  }
}
