import { Component, input } from '@angular/core';
import { ResultadoPilar } from '../../../core/api/analise-geometrica.models';
import { formatarNumeroResultado } from '../../../shared/formatacao/numero-resultado';

@Component({
  selector: 'app-resultado-pilar',
  templateUrl: './resultado-pilar.html',
  styleUrl: './resultado-pilar.scss',
})
export class ResultadoPilarComponent {
  readonly pilar = input.required<ResultadoPilar>();
  protected readonly exibirNumero = formatarNumeroResultado;
}
