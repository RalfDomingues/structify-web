import { Component, input } from '@angular/core';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';

import type { AnaliseGeometricaResponse } from '../../../core/api/analise-geometrica.models';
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
  readonly resultado = input<AnaliseGeometricaResponse | null>(null);
  readonly configuracao = input<ConfiguracaoAnalisada | null>(null);
  readonly cena = input<CenaAnalise | null>(null);

  protected readonly exibirNumero = formatarNumeroResultado;

  protected volumeEmLitros(volumeMetrosCubicos: number): string {
    return formatarNumeroResultado(volumeMetrosCubicos * 1000);
  }

}
