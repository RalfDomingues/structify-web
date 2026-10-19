import { FormBuilder } from '@angular/forms';

import { criarFormularioAnalise } from './formulario-analise';
import { mapearAnalise } from './mapear-analise';

describe('mapeamento da análise de parede', () => {
  it('solicita seção automática para pilar de concreto independentemente da largura salva no formulário', () => {
    const formulario = criarFormularioAnalise(new FormBuilder());
    formulario.patchValue({ comprimento: 4, altura: 2.8, espessura: 9,
      codigoMaterial: 'BLOCO_CERAMICO', pilar: { incluir: true, menorDimensao: 40 } });

    const { request } = mapearAnalise(formulario.getRawValue(), [], 'Bloco cerâmico', false);

    expect(request.pilar).toMatchObject({ alturaLivre: 2.8, menorDimensao: null });
  });
});
