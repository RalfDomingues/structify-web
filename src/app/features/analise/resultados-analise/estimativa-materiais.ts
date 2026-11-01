import { Component, input } from '@angular/core';
import type {
  ConsolidacaoMateriais,
  EstimativaMaterial,
} from '../../../core/api/analise-geometrica.models';
import { formatarNumeroResultado } from '../../../shared/formatacao/numero-resultado';

@Component({
  selector: 'app-estimativa-materiais',
  templateUrl: './estimativa-materiais.html',
  styleUrl: './estimativa-materiais.scss',
})
export class EstimativaMateriaisComponent {
  readonly estimativa = input.required<EstimativaMaterial>();
  readonly consolidacao = input<ConsolidacaoMateriais | null | undefined>(null);
  readonly memoriaAberturas = input.required<string>();
  readonly exibirMemoriaAberturas = input(true);

  protected exibirQuantidade(valor: number, unidade: string): string {
    return unidade === 'un'
      ? Math.ceil(valor).toLocaleString('pt-BR')
      : formatarNumeroResultado(valor);
  }

  protected volumeEmLitros(volumeMetrosCubicos: number): string {
    return formatarNumeroResultado(volumeMetrosCubicos * 1000);
  }

  protected textoParaExibicao(texto: string): string {
    const trechosPermitidos = texto
      .split(/(?<=[.!?])\s+/)
      .filter(
        (trecho) =>
          !/(pendente|depend\w* de validação|validação técnica|avaliação técnica|revisão técnica|supervisora)/i.test(
            trecho,
          ),
      );
    return (
      trechosPermitidos.join(' ').trim() ||
      'Consulte as hipóteses e limitações documentadas para este resultado.'
    );
  }
}
