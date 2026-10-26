import type { TipoAbertura } from '../../../core/api/analise-geometrica.models';
import type { ValoresFormularioAnalise } from './formulario-analise';

export type AberturaConteudoProjeto = { tipo: TipoAbertura; [campo: string]: unknown };

/** Valores do formulário que podem ser salvos, restaurados ou mantidos como rascunho. */
export interface ConteudoProjeto {
  valores: ValoresFormularioAnalise;
  aberturas: AberturaConteudoProjeto[];
}
