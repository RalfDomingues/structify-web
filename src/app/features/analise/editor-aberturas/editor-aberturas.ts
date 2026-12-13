import { Component, input, output } from '@angular/core';
import { FormArray, ReactiveFormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';

import type { TipoAbertura } from '../../../core/api/analise-geometrica.models';
import {
  converterDeMetros,
  converterParaMetros,
  type UnidadeComprimento,
} from '../../../shared/unidades/comprimento';
import type { FormularioAnalise } from '../formulario-analise/formulario-analise';
import { ALTURA_MINIMA_PAREDE_ACIMA_ABERTURAS } from '../geometria-aberturas/geometria-aberturas';

@Component({
  selector: 'app-editor-aberturas',
  imports: [
    MatButtonModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    ReactiveFormsModule,
  ],
  templateUrl: './editor-aberturas.html',
  styleUrl: './editor-aberturas.scss',
})
export class EditorAberturasComponent {
  readonly formulario = input.required<FormularioAnalise>();
  readonly revisaoAberturas = input(0);
  readonly aberta = input(false);
  readonly mensagem = input('');
  readonly mensagemConflito = input('');
  readonly alturaUtilMetros = input.required<number>();
  readonly abertaChange = output<boolean>();
  readonly adicionar = output<TipoAbertura>();
  readonly remover = output<number>();

  protected get aberturas(): FormArray {
    this.revisaoAberturas();
    return this.formulario().controls.aberturas;
  }

  protected alternar(evento: Event): void {
    this.abertaChange.emit((evento.target as HTMLDetailsElement).open);
  }

  protected identificacao(indice: number): string {
    const tipo = this.aberturas.at(indice).get('tipo')?.value as TipoAbertura;
    const quantidadeAnterior = this.aberturas.controls
      .slice(0, indice)
      .filter((controle) => controle.get('tipo')?.value === tipo).length;
    return `${tipo === 'PORTA' ? 'Porta' : 'Janela'} ${quantidadeAnterior + 1}`;
  }

  protected mensagemCampo(
    indice: number,
    nomeCampo: 'tipo' | 'largura' | 'altura' | 'distanciaPiso',
  ): string {
    const campo = this.aberturas.at(indice).get(nomeCampo);
    if (campo?.hasError('required')) return 'Campo obrigatório';
    if (campo?.hasError('min')) return 'Informe um valor maior que zero';
    if (campo?.hasError('max')) {
      return nomeCampo === 'largura'
        ? 'A largura não pode superar a parede'
        : 'A altura não pode superar a parede';
    }
    return '';
  }

  protected maximo(indice: number, dimensao: 'largura' | 'altura'): number | null {
    const dimensoes = this.formulario().getRawValue();
    const valorParede = dimensao === 'largura' ? dimensoes.comprimento : dimensoes.altura;
    const unidadeParede =
      dimensao === 'largura' ? dimensoes.unidadeComprimento : dimensoes.unidadeAltura;
    const unidadeAbertura = this.aberturas
      .at(indice)
      .get(dimensao === 'largura' ? 'unidadeLargura' : 'unidadeAltura')
      ?.value as UnidadeComprimento | null;
    if (!valorParede || valorParede <= 0 || !unidadeAbertura) return null;
    const metros =
      dimensao === 'altura'
        ? Math.max(0.01, this.alturaUtilMetros() - ALTURA_MINIMA_PAREDE_ACIMA_ABERTURAS)
        : converterParaMetros(valorParede, unidadeParede ?? 'm');
    return converterDeMetros(metros, unidadeAbertura);
  }
}
