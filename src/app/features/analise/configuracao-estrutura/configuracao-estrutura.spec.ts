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

  it('deve escolher automaticamente a largura da viga sem campo manual', () => {
    const fixture = criarFixture();
    const elemento = fixture.nativeElement as HTMLElement;

    expect(elemento.querySelector('input[formControlName="largura"]')).toBeNull();
    expect(elemento.textContent).not.toContain(
      'A largura é escolhida automaticamente a partir de 12 cm',
    );
    expect(elemento.textContent).not.toContain('Escolha a classe para incluir a viga');
    expect(elemento.querySelector('mat-select[formControlName="fck"]')).not.toBeNull();
  });

  it('deve calcular a seção inicial dos pilares de concreto sem solicitar largura manual', () => {
    const fixture = criarFixture();
    const elemento = fixture.nativeElement as HTMLElement;

    expect(elemento.querySelector('input[formControlName="menorDimensao"]')).toBeNull();
    expect(elemento.textContent).toContain(
      'A seção inicial de cada pilar é escolhida automaticamente',
    );
  });

  it('deve apresentar a configuracao propria da madeira sem oferecer viga de concreto', () => {
    const fixture = criarFixture(true);

    expect(fixture.nativeElement.textContent).toContain('Esteios de madeira');
    expect(fixture.nativeElement.textContent).toContain('Laje');
    expect(fixture.nativeElement.textContent).not.toContain('Primeira viga de concreto armado');
    expect(
      (fixture.nativeElement as HTMLElement).querySelector(
        'input[formControlName="menorDimensao"]',
      ),
    ).toBeNull();
  });

  it('deve mostrar o comprimento integral da parede sem permitir editar o comprimento da laje', () => {
    const fixture = criarFixture();
    const formulario = fixture.componentInstance.formulario();
    formulario.patchValue({
      comprimento: 8,
      unidadeComprimento: 'm',
      viga: { larguraLaje: 2, unidadeLarguraLaje: 'm', espessuraLaje: 10 },
    });
    fixture.detectChanges();

    expect((fixture.nativeElement as HTMLElement).textContent).toContain(
      'Comprimento da laje (igual à parede): 8 m',
    );
    expect(
      (fixture.nativeElement as HTMLElement).querySelector('[formControlName="comprimentoLaje"]'),
    ).toBeNull();
  });

  it('deve emitir a remocao da laje para o componente coordenador', () => {
    const fixture = criarFixture();
    const remover = vi.fn();
    fixture.componentInstance.removerLaje.subscribe(remover);

    const botao = [...fixture.nativeElement.querySelectorAll('button')].find(
      (elemento: HTMLButtonElement) => elemento.textContent?.includes('Remover dados da laje'),
    ) as HTMLButtonElement;
    botao.click();

    expect(remover).toHaveBeenCalledOnce();
  });
});
