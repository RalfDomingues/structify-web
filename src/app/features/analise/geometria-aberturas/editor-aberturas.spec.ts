import { FormBuilder } from '@angular/forms';

import { criarFormularioAnalise } from '../formulario-analise/formulario-analise';
import { EditorAberturas } from './editor-aberturas';

describe('EditorAberturas', () => {
  it('posiciona novas aberturas em regiões livres da parede', () => {
    const formulario = criarFormularioAnalise(new FormBuilder());
    formulario.patchValue({ comprimento: 4, altura: 3 });
    const editor = new EditorAberturas(formulario, new FormBuilder(), () => false, () => false, () => true);

    editor.adicionarAbertura('PORTA');
    editor.adicionarAbertura('JANELA');

    const [porta, janela] = editor.obterRetangulosAberturas();
    expect(editor.aberturas.length).toBe(2);
    expect(porta.direita).toBeLessThan(janela.esquerda);
    expect(editor.mensagemAberturas()).toBe('');
  });

  it('aplica medida relativa do desenho nas unidades do formulário', () => {
    const formulario = criarFormularioAnalise(new FormBuilder());
    formulario.patchValue({ comprimento: 400, unidadeComprimento: 'cm', altura: 3 });
    const editor = new EditorAberturas(formulario, new FormBuilder(), () => false, () => false, () => true);

    editor.aplicarAlteracaoDimensoes({ alvo: 'PAREDE', indice: null, largura: 0.5, altura: 0, relativo: true });

    expect(formulario.controls.comprimento.value).toBe(450);
    expect(formulario.controls.altura.value).toBe(3);
  });
});
