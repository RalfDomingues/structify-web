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

  it('insere diretamente no ponto escolhido e mantém o formulário sincronizado', () => {
    const formulario = criarFormularioAnalise(new FormBuilder());
    formulario.patchValue({ comprimento: 4, altura: 3 });
    const editor = new EditorAberturas(formulario, new FormBuilder(), () => false, () => false, () => true);

    editor.inserirAberturaNaPosicao({ tipo: 'JANELA', centroHorizontal: 2, centroVertical: 1.5 });

    expect(formulario.controls.aberturas.length).toBe(1);
    expect(formulario.controls.aberturas.at(0).get('centroHorizontal')?.value).toBe(2);
    expect(formulario.controls.aberturas.at(0).get('distanciaPiso')?.value).toBe(1.2);
    expect(editor.obterRetangulosAberturas()[0]).toMatchObject({ esquerda: 1.7, direita: 2.3, base: 1.2 });
    expect(editor.mensagemAberturas()).toBe('');
  });

  it('avisa quando uma inserção ou mudança de posição não puder ser aplicada', () => {
    const formulario = criarFormularioAnalise(new FormBuilder());
    formulario.patchValue({ comprimento: 4, altura: 3 });
    const editor = new EditorAberturas(formulario, new FormBuilder(), () => false, () => false, () => true);
    editor.inserirAberturaNaPosicao({ tipo: 'JANELA', centroHorizontal: 2, centroVertical: 1.5 });

    editor.inserirAberturaNaPosicao({ tipo: 'JANELA', centroHorizontal: 2, centroVertical: 1.5 });
    expect(formulario.controls.aberturas.length).toBe(1);
    expect(editor.mensagemAberturas()).toContain('Não há espaço');
    expect(editor.podeInserirAberturaNoPonto({ tipo: 'JANELA', centroHorizontal: 2, centroVertical: 1.5 })).toBe(false);

    editor.adicionarAbertura('JANELA');
    const centroAnterior = formulario.controls.aberturas.at(1).get('centroHorizontal')?.value;
    editor.definirPosicaoAbertura(1, 2, 1.2);
    expect(formulario.controls.aberturas.at(1).get('centroHorizontal')?.value).toBe(centroAnterior);
    expect(editor.mensagemAberturas()).toContain('não pode ocupar');
  });
});
