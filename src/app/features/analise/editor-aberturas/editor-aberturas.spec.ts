import { FormArray, FormBuilder } from '@angular/forms';
import { TestBed } from '@angular/core/testing';

import { criarFormularioAbertura, criarFormularioAnalise } from '../formulario-analise/formulario-analise';
import { EditorAberturasComponent } from './editor-aberturas';

describe('EditorAberturasComponent', () => {
  it('deve emitir as intencoes de adicionar e remover sem alterar diretamente a colecao', () => {
    const formBuilder = new FormBuilder();
    const formulario = criarFormularioAnalise(formBuilder);
    (formulario.controls.aberturas as FormArray).push(criarFormularioAbertura(formBuilder, 'PORTA'));
    const fixture = TestBed.createComponent(EditorAberturasComponent);
    fixture.componentRef.setInput('formulario', formulario);
    fixture.componentRef.setInput('alturaUtilMetros', 2.8);
    const adicionar = vi.fn();
    const remover = vi.fn();
    fixture.componentInstance.adicionar.subscribe(adicionar);
    fixture.componentInstance.remover.subscribe(remover);
    fixture.detectChanges();

    const botoes = fixture.nativeElement.querySelectorAll('button') as NodeListOf<HTMLButtonElement>;
    botoes[0].click();
    botoes[botoes.length - 1].click();

    expect(adicionar).toHaveBeenCalledWith('PORTA');
    expect(remover).toHaveBeenCalledWith(0);
    expect(formulario.controls.aberturas.length).toBe(1);
  });

  it('deve limitar a altura informada pela altura util recebida', () => {
    const formBuilder = new FormBuilder();
    const formulario = criarFormularioAnalise(formBuilder);
    formulario.patchValue({ comprimento: 4, altura: 3 });
    (formulario.controls.aberturas as FormArray).push(criarFormularioAbertura(formBuilder, 'JANELA'));
    const fixture = TestBed.createComponent(EditorAberturasComponent);
    fixture.componentRef.setInput('formulario', formulario);
    fixture.componentRef.setInput('alturaUtilMetros', 2.7);
    fixture.detectChanges();

    const altura = fixture.nativeElement.querySelector('input[formControlName="altura"]') as HTMLInputElement;
    expect(altura.max).toBe('2.7');
  });
});
