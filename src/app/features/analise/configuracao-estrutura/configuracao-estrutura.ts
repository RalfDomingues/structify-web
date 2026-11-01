import { Component, input, output } from '@angular/core';
import { ReactiveFormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatTooltipModule } from '@angular/material/tooltip';

import type { FormularioAnalise } from '../formulario-analise/formulario-analise';

export type SecaoConfiguracaoEstrutural = 'PILAR' | 'VIGA' | 'LAJE';

@Component({
  selector: 'app-configuracao-estrutura',
  imports: [
    MatButtonModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatTooltipModule,
    ReactiveFormsModule,
  ],
  templateUrl: './configuracao-estrutura.html',
  styleUrl: './configuracao-estrutura.scss',
})
export class ConfiguracaoEstruturaComponent {
  readonly formulario = input.required<FormularioAnalise>();
  readonly madeira = input(false);
  readonly paredeSecundaria = input(false);
  readonly secoesVisiveis = input<readonly SecaoConfiguracaoEstrutural[]>([
    'PILAR',
    'VIGA',
    'LAJE',
  ]);
  readonly vigaAberta = input(false);
  readonly lajeAberta = input(false);
  readonly pilarAberto = input(false);
  readonly mensagemViga = input('');
  readonly mensagemLaje = input('');
  readonly mensagemPilar = input('');
  readonly cargaPermanentePiso = input('');
  readonly vigaAbertaChange = output<boolean>();
  readonly lajeAbertaChange = output<boolean>();
  readonly pilarAbertoChange = output<boolean>();
  readonly removerViga = output<void>();
  readonly removerLaje = output<void>();
  readonly removerPilar = output<void>();

  protected alternar(evento: Event, secao: 'VIGA' | 'LAJE' | 'PILAR'): void {
    const aberta = (evento.target as HTMLDetailsElement).open;
    if (secao === 'VIGA') this.vigaAbertaChange.emit(aberta);
    else if (secao === 'LAJE') this.lajeAbertaChange.emit(aberta);
    else this.pilarAbertoChange.emit(aberta);
  }
}
