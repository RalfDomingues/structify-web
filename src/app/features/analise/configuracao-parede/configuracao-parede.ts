import { Component, input } from '@angular/core';
import { ReactiveFormsModule } from '@angular/forms';

import type { MaterialDisponivel } from '../../../core/api/analise-geometrica.models';
import type { FormularioAnalise } from '../formulario-analise/formulario-analise';

@Component({
  selector: 'app-configuracao-parede',
  imports: [ReactiveFormsModule],
  templateUrl: './configuracao-parede.html',
  styleUrl: './configuracao-parede.scss',
})
export class ConfiguracaoParedeComponent {
  readonly formulario = input.required<FormularioAnalise>();
  readonly materiais = input.required<MaterialDisponivel[]>();
  readonly avisoEspessura = input('');
  readonly madeiraSelecionada = input(false);
  readonly materialEditavel = input(true);

  protected mensagemCampo(
    nomeCampo: 'comprimento' | 'altura' | 'espessura' | 'codigoMaterial',
  ): string {
    const campo = this.formulario().controls[nomeCampo];
    if (campo.hasError('required')) return 'Campo obrigatório';
    if (campo.hasError('min')) return 'Informe um valor maior que zero';
    return '';
  }
}
