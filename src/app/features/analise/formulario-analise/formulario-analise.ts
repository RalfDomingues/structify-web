import { FormBuilder, Validators } from '@angular/forms';

import { TipoAbertura } from '../../../core/api/analise-geometrica.models';
import { UnidadeComprimento } from '../../../shared/unidades/comprimento';

export function criarFormularioAnalise(formBuilder: FormBuilder) {
  return formBuilder.group({
    comprimento: [null as number | null, [Validators.required, Validators.min(0.01)]],
    unidadeComprimento: ['m' as UnidadeComprimento],
    altura: [null as number | null, [Validators.required, Validators.min(0.01)]],
    unidadeAltura: ['m' as UnidadeComprimento],
    espessura: [null as number | null, [Validators.required, Validators.min(0.1)]],
    unidadeEspessura: ['cm' as UnidadeComprimento],
    codigoMaterial: ['', [Validators.required]],
    aberturas: formBuilder.array([]),
    viga: formBuilder.group({
      largura: [null as number | null, [Validators.min(0.01)]],
      unidadeLargura: ['cm' as UnidadeComprimento],
      fck: [null as number | null, [Validators.min(20)]],
      cargaLajePorArea: [null as number | null, [Validators.min(0)]],
      comprimentoLaje: [null as number | null, [Validators.min(0.01)]],
      unidadeComprimentoLaje: ['m' as UnidadeComprimento],
      larguraLaje: [null as number | null, [Validators.min(0.01)]],
      unidadeLarguraLaje: ['m' as UnidadeComprimento],
      espessuraLaje: [null as number | null, [Validators.min(0.01)]],
      unidadeEspessuraLaje: ['cm' as UnidadeComprimento],
      tipoUsoLaje: [null as string | null],
      sobrecargaPersonalizadaLaje: [null as number | null, [Validators.min(0)]],
      cargaAdicionalLinear: [null as number | null, [Validators.min(0)]],
      naturezaCargaAdicional: [null as 'PERMANENTE' | 'VARIAVEL' | null],
    }),
    pilar: formBuilder.group({
      alturaLivre: [null as number | null, [Validators.min(0.01)]],
      unidadeAlturaLivre: ['m' as UnidadeComprimento],
      incluir: [false],
      menorDimensao: [19 as number | null],
      unidadeMenorDimensao: ['cm' as UnidadeComprimento],
    }),
  });
}

export function criarFormularioAbertura(formBuilder: FormBuilder, tipo: TipoAbertura) {
  return formBuilder.group({
    tipo: [tipo, [Validators.required]],
    largura: [0.6 as number | null, [Validators.required, Validators.min(0.01)]],
    unidadeLargura: ['m' as UnidadeComprimento],
    altura: [0.6 as number | null, [Validators.required, Validators.min(0.01)]],
    unidadeAltura: ['m' as UnidadeComprimento],
    centroHorizontal: [null as number | null],
    distanciaPiso: [null as number | null, [Validators.min(0)]],
    unidadeDistanciaPiso: ['m' as UnidadeComprimento],
  });
}

export type FormularioAnalise = ReturnType<typeof criarFormularioAnalise>;
export type ValoresFormularioAnalise = ReturnType<FormularioAnalise['getRawValue']>;
