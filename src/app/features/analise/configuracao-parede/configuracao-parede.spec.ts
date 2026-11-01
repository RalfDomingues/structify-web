import { FormBuilder } from '@angular/forms';
import { TestBed } from '@angular/core/testing';

import { criarFormularioAnalise } from '../formulario-analise/formulario-analise';
import { ConfiguracaoParedeComponent } from './configuracao-parede';

describe('ConfiguracaoParedeComponent', () => {
  it('deve manter os campos ligados ao formulario recebido', async () => {
    const fixture = TestBed.createComponent(ConfiguracaoParedeComponent);
    const formulario = criarFormularioAnalise(new FormBuilder());
    fixture.componentRef.setInput('formulario', formulario);
    fixture.componentRef.setInput('materiais', [
      {
        codigo: 'BLOCO_CERAMICO',
        nome: 'Bloco cerâmico',
        sistemaConstrutivo: 'ALVENARIA',
        unidadeEstimativa: 'un',
        percentualPerda: 0,
        espessuraNominalMetros: 0.09,
      },
    ]);
    fixture.detectChanges();

    const comprimento = fixture.nativeElement.querySelector(
      'input[formControlName="comprimento"]',
    ) as HTMLInputElement;
    comprimento.value = '4.5';
    comprimento.dispatchEvent(new Event('input'));
    await fixture.whenStable();

    expect(formulario.controls.comprimento.value).toBe(4.5);
  });

  it('deve apresentar os estados derivados sem recalcular regra de material', () => {
    const fixture = TestBed.createComponent(ConfiguracaoParedeComponent);
    fixture.componentRef.setInput('formulario', criarFormularioAnalise(new FormBuilder()));
    fixture.componentRef.setInput('materiais', []);
    fixture.componentRef.setInput('avisoEspessura', 'Espessura diferente da referência.');
    fixture.componentRef.setInput('madeiraSelecionada', true);
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('Espessura diferente da referência.');
    expect(fixture.nativeElement.textContent).toContain('Casa de Araucária');
  });
});
