import { FormBuilder } from '@angular/forms';
import { TestBed } from '@angular/core/testing';

import { criarFormularioAnalise } from '../formulario-analise/formulario-analise';
import { ConfiguracaoEstruturaComponent } from './configuracao-estrutura';

describe('ConfiguracaoEstruturaComponent', () => {
  function criarFixture(madeira = false) {
    const fixture = TestBed.createComponent(ConfiguracaoEstruturaComponent);
    fixture.componentRef.setInput('formulario', criarFormularioAnalise(new FormBuilder()));
    fixture.componentRef.setInput('madeira', madeira);
    fixture.detectChanges();
    return fixture;
  }

  it('deve preservar no mesmo formulario os campos estruturais editados', () => {
    const fixture = criarFixture();
    const formulario = fixture.componentInstance.formulario();
    const largura = fixture.nativeElement.querySelector('input[formControlName="largura"]') as HTMLInputElement;

    largura.value = '20';
    largura.dispatchEvent(new Event('input'));

    expect(formulario.controls.viga.controls.largura.value).toBe(20);
  });

  it('deve apresentar a configuracao propria da madeira sem oferecer viga de concreto', () => {
    const fixture = criarFixture(true);

    expect(fixture.nativeElement.textContent).toContain('Esteios de madeira');
    expect(fixture.nativeElement.textContent).toContain('Laje/piso superior de madeira');
    expect(fixture.nativeElement.textContent).not.toContain('Primeira viga de concreto armado');
  });

  it('deve emitir a remocao da laje para o componente coordenador', () => {
    const fixture = criarFixture();
    const remover = vi.fn();
    fixture.componentInstance.removerLaje.subscribe(remover);

    const botao = [...fixture.nativeElement.querySelectorAll('button')]
      .find((elemento: HTMLButtonElement) => elemento.textContent?.includes('Remover dados da laje')) as HTMLButtonElement;
    botao.click();

    expect(remover).toHaveBeenCalledOnce();
  });
});
