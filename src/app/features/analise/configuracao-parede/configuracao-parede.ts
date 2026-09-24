import { Component, input } from '@angular/core';
import { ReactiveFormsModule } from '@angular/forms';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';

import type { MaterialDisponivel } from '../../../core/api/analise-geometrica.models';
import type { FormularioAnalise } from '../formulario-analise/formulario-analise';

@Component({
  selector: 'app-configuracao-parede',
  imports: [MatFormFieldModule, MatInputModule, MatSelectModule, ReactiveFormsModule],
  templateUrl: './configuracao-parede.html',
  styleUrl: './configuracao-parede.scss',
})
export class ConfiguracaoParedeComponent {
  readonly formulario = input.required<FormularioAnalise>();
  readonly materiais = input.required<MaterialDisponivel[]>();
  readonly avisoEspessura = input('');
  readonly madeiraSelecionada = input(false);

  protected mensagemCampo(nomeCampo: 'comprimento' | 'altura' | 'espessura' | 'codigoMaterial'): string {
    const campo = this.formulario().controls[nomeCampo];
    if (campo.hasError('required')) return 'Campo obrigatório';
    if (campo.hasError('min')) return 'Informe um valor maior que zero';
    return '';
  }
}
