import { FormArray, FormBuilder } from '@angular/forms';
import { TestBed } from '@angular/core/testing';

import {
  criarFormularioAbertura,
  criarFormularioAnalise,
} from '../formulario-analise/formulario-analise';
import { EditorAberturasComponent } from './editor-aberturas';

describe('EditorAberturasComponent', () => {
  it('deve emitir as intencoes de adicionar e remover sem alterar diretamente a colecao', () => {
    const formBuilder = new FormBuilder();
    const formulario = criarFormularioAnalise(formBuilder);
    (formulario.controls.aberturas as FormArray).push(
      criarFormularioAbertura(formBuilder, 'PORTA'),
    );
    const fixture = TestBed.createComponent(EditorAberturasComponent);
    fixture.componentRef.setInput('formulario', formulario);
    fixture.componentRef.setInput('alturaUtilMetros', 2.8);
    const adicionar = vi.fn();
    const remover = vi.fn();
    fixture.componentInstance.adicionar.subscribe(adicionar);
    fixture.componentInstance.remover.subscribe(remover);
    fixture.detectChanges();

    const botoes = fixture.nativeElement.querySelectorAll(
      'button',
    ) as NodeListOf<HTMLButtonElement>;
    botoes[0].click();
    botoes[botoes.length - 1].click();

    expect(adicionar).toHaveBeenCalledWith('PORTA');
    expect(remover).toHaveBeenCalledWith(0);
    expect(formulario.controls.aberturas.length).toBe(1);
  });

  it('converte os limites da parede e da altura útil para as unidades de cada abertura', () => {
    const formBuilder = new FormBuilder();
    const formulario = criarFormularioAnalise(formBuilder);
    formulario.patchValue({ comprimento: 4, altura: 3 });
    const janela = criarFormularioAbertura(formBuilder, 'JANELA');
    janela.patchValue({ unidadeLargura: 'mm', unidadeAltura: 'cm' });
    (formulario.controls.aberturas as FormArray).push(janela);
    const fixture = TestBed.createComponent(EditorAberturasComponent);
    fixture.componentRef.setInput('formulario', formulario);
    fixture.componentRef.setInput('alturaUtilMetros', 2.7);
    fixture.detectChanges();

    const largura = fixture.nativeElement.querySelector(
      'input[formControlName="largura"]',
    ) as HTMLInputElement;
    const altura = fixture.nativeElement.querySelector(
      'input[formControlName="altura"]',
    ) as HTMLInputElement;
    expect(largura.max).toBe('4000');
    expect(altura.max).toBe('250');
  });

  it('apresenta erro de campo obrigatório e de valor abaixo do mínimo', () => {
    const formBuilder = new FormBuilder();
    const formulario = criarFormularioAnalise(formBuilder);
    const janela = criarFormularioAbertura(formBuilder, 'JANELA');
    janela.controls.largura.setValue(null);
    janela.controls.largura.markAsTouched();
    (formulario.controls.aberturas as FormArray).push(janela);
    const fixture = TestBed.createComponent(EditorAberturasComponent);
    fixture.componentRef.setInput('formulario', formulario);
    fixture.componentRef.setInput('alturaUtilMetros', 2.8);
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('Campo obrigatório');

    janela.controls.largura.setValue(0);
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('Informe um valor maior que zero');
  });

  it('comunica ao coordenador quando a seção é aberta ou fechada', () => {
    const fixture = TestBed.createComponent(EditorAberturasComponent);
    fixture.componentRef.setInput('formulario', criarFormularioAnalise(new FormBuilder()));
    fixture.componentRef.setInput('alturaUtilMetros', 2.8);
    const alteracoes: boolean[] = [];
    fixture.componentInstance.abertaChange.subscribe((valor) => alteracoes.push(valor));
    fixture.detectChanges();
    const secao = fixture.nativeElement.querySelector('details') as HTMLDetailsElement;

    secao.open = true;
    secao.dispatchEvent(new Event('toggle'));
    secao.open = false;
    secao.dispatchEvent(new Event('toggle'));

    expect(alteracoes).toEqual([true, false]);
  });
});
