import type { DestroyRef } from '@angular/core';
import type { AbstractControl } from '@angular/forms';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import type { FormularioAnalise } from './formulario-analise';

interface AcoesObservacaoFormulario {
  aoAlterarFormulario(): void;
  aoAlterarDimensao(campo: 'comprimento' | 'unidadeComprimento' | 'altura' | 'unidadeAltura'): void;
  aoAlterarMaterial(): void;
  aoAlterarPilar(campo: 'incluir' | 'menorDimensao' | 'unidadeMenorDimensao'): void;
  aoAlterarLaje(
    campo: 'comprimentoLaje' | 'larguraLaje' | 'espessuraLaje' | 'unidadeEspessuraLaje',
  ): void;
}

export function observarAlteracoesFormulario(
  formulario: FormularioAnalise,
  destroyRef: DestroyRef,
  acoes: AcoesObservacaoFormulario,
): void {
  observarControle(formulario, destroyRef, () => acoes.aoAlterarFormulario());

  for (const campo of ['comprimento', 'unidadeComprimento', 'altura', 'unidadeAltura'] as const) {
    observarControle(formulario.controls[campo], destroyRef, () => acoes.aoAlterarDimensao(campo));
  }

  observarControle(formulario.controls.codigoMaterial, destroyRef, () => acoes.aoAlterarMaterial());

  for (const campo of ['incluir', 'menorDimensao', 'unidadeMenorDimensao'] as const) {
    observarControle(formulario.controls.pilar.controls[campo], destroyRef, () =>
      acoes.aoAlterarPilar(campo),
    );
  }

  for (const campo of [
    'comprimentoLaje',
    'larguraLaje',
    'espessuraLaje',
    'unidadeEspessuraLaje',
  ] as const) {
    observarControle(formulario.controls.viga.controls[campo], destroyRef, () =>
      acoes.aoAlterarLaje(campo),
    );
  }
}

function observarControle(
  controle: AbstractControl,
  destroyRef: DestroyRef,
  aoAlterar: () => void,
): void {
  controle.valueChanges.pipe(takeUntilDestroyed(destroyRef)).subscribe(aoAlterar);
}
