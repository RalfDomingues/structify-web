import { Component, computed, input, signal } from '@angular/core';
import { CenaAnalise } from '../modelo-cena/modelo-cena';

@Component({
  selector: 'app-caminho-cargas',
  templateUrl: './caminho-cargas.html',
  styleUrl: './caminho-cargas.scss',
})
export class CaminhoCargasComponent {
  readonly cena = input.required<CenaAnalise>();
  protected readonly elementoSelecionadoId = signal('');
  protected readonly elementoSelecionado = computed(() =>
    this.cena().elementos.find((elemento) => elemento.id === (this.elementoSelecionadoId() || this.cena().elementoInicialSelecionadoId))
      ?? this.cena().elementos[0],
  );

  protected selecionar(id: string): void { this.elementoSelecionadoId.set(id); }
  protected nomeNatureza(natureza: string): string {
    return ({ GEOMETRIA: 'Geometria', QUANTITATIVO: 'Estimativa', SOLICITACAO: 'Solicitação', VERIFICACAO: 'Verificação' } as Record<string, string>)[natureza] ?? natureza;
  }
  protected fonteRastreavel(fonte: string): boolean {
    return /\b(?:ABNT|NBR|SINAPI|Melo|Rebello|Pinheiro|Giongo|Di Pietro)\b|\(\d{4}\)/i.test(fonte);
  }
}
