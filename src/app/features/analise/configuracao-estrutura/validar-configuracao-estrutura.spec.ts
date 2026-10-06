import { FormBuilder } from '@angular/forms';

import { criarFormularioAnalise } from '../formulario-analise/formulario-analise';
import { validarConfiguracaoLaje, validarConfiguracaoPilar, validarConfiguracaoViga } from './validar-configuracao-estrutura';

describe('validacoes da configuracao estrutural', () => {
  function valoresValidos() {
    const formulario = criarFormularioAnalise(new FormBuilder());
    formulario.patchValue({ comprimento: 4, altura: 2.8 });
    return formulario;
  }

  it('deve ignorar o comprimento legado da laje que agora acompanha a parede', () => {
    const formulario = valoresValidos();
    formulario.controls.viga.patchValue({ comprimentoLaje: 4 });

    expect(validarConfiguracaoLaje(formulario.getRawValue(), false))
      .toBe('');
  });

  it('deve exigir profundidade quando a laje tem espessura ou carga configurada', () => {
    const formulario = valoresValidos();
    formulario.controls.viga.patchValue({ espessuraLaje: 10 });

    expect(validarConfiguracaoLaje(formulario.getRawValue(), false))
      .toContain('profundidade para dentro da fachada');
  });

  it('deve exigir profundidade e espessura do piso de madeira em conjunto', () => {
    const formulario = valoresValidos();
    formulario.controls.viga.patchValue({ larguraLaje: 2 });

    expect(validarConfiguracaoLaje(formulario.getRawValue(), true))
      .toBe('Informe a profundidade e a espessura das tábuas do piso superior.');
  });

  it('deve rejeitar largura inicial da viga inferior a doze centimetros', () => {
    const formulario = valoresValidos();
    formulario.controls.viga.patchValue({ largura: 11, unidadeLargura: 'cm' });

    expect(validarConfiguracaoViga(formulario.getRawValue(), false))
      .toBe('A largura inicial da viga deve ser de pelo menos 12 cm.');
  });

  it('deve exigir viga valida antes do pilar de concreto', () => {
    const formulario = valoresValidos();
    formulario.controls.pilar.patchValue({ incluir: true, menorDimensao: 19 });

    expect(validarConfiguracaoPilar(formulario.getRawValue(), false, false))
      .toBe('Para calcular o pilar, informe primeiro os dados completos da viga.');
  });
});
