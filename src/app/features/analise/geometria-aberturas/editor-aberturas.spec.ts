import { FormBuilder } from '@angular/forms';

import { criarFormularioAnalise } from '../formulario-analise/formulario-analise';
import { EditorAberturas } from './editor-aberturas';

describe('EditorAberturas', () => {
  it('posiciona novas aberturas em regiões livres da parede', () => {
    const formulario = criarFormularioAnalise(new FormBuilder());
    formulario.patchValue({ comprimento: 4, altura: 3 });
    const editor = new EditorAberturas(
      formulario,
      new FormBuilder(),
      () => false,
      () => false,
      () => true,
    );

    editor.adicionarAbertura('PORTA');
    editor.adicionarAbertura('JANELA');

    const [porta, janela] = editor.obterRetangulosAberturas();
    expect(editor.aberturas.length).toBe(2);
    expect(porta).toMatchObject({ tipo: 'PORTA', largura: 0.6, altura: 0.6 });
    expect(janela).toMatchObject({ tipo: 'JANELA', largura: 0.6, altura: 0.6 });
    expect(porta.esquerda).toBeGreaterThanOrEqual(0);
    expect(porta.direita).toBeLessThanOrEqual(4);
    expect(porta.base).toBeGreaterThanOrEqual(0);
    expect(porta.topo).toBeLessThanOrEqual(3);
    expect(janela.esquerda).toBeGreaterThanOrEqual(0);
    expect(janela.direita).toBeLessThanOrEqual(4);
    expect(janela.base).toBeGreaterThanOrEqual(0);
    expect(janela.topo).toBeLessThanOrEqual(3);
    expect(porta.direita).toBeLessThan(janela.esquerda);
    expect(editor.mensagemAberturas()).toBe('');
  });

  it('recusa nova abertura quando a parede pequena já não tem espaço livre', () => {
    const formulario = criarFormularioAnalise(new FormBuilder());
    formulario.patchValue({ comprimento: 1, altura: 1 });
    const editor = new EditorAberturas(
      formulario,
      new FormBuilder(),
      () => false,
      () => true,
      () => true,
    );

    editor.adicionarAbertura('PORTA');
    const primeira = editor.obterRetangulosAberturas()[0];
    editor.adicionarAbertura('PORTA');

    expect(primeira).toMatchObject({ tipo: 'PORTA', largura: 0.6, altura: 0.6 });
    expect(primeira.esquerda).toBeGreaterThanOrEqual(0);
    expect(primeira.direita).toBeLessThanOrEqual(1);
    expect(editor.aberturas.length).toBe(1);
    expect(editor.mensagemAberturas()).toBe(
      'Não há espaço livre para adicionar outra abertura de 0,60 × 0,60 m.',
    );
  });

  it('aplica medida relativa do desenho nas unidades do formulário', () => {
    const formulario = criarFormularioAnalise(new FormBuilder());
    formulario.patchValue({ comprimento: 400, unidadeComprimento: 'cm', altura: 3 });
    const editor = new EditorAberturas(
      formulario,
      new FormBuilder(),
      () => false,
      () => false,
      () => true,
    );

    editor.aplicarAlteracaoDimensoes({
      alvo: 'PAREDE',
      indice: null,
      largura: 0.5,
      altura: 0,
      relativo: true,
    });

    expect(formulario.controls.comprimento.value).toBe(450);
    expect(formulario.controls.altura.value).toBe(3);
  });

  it('insere diretamente no ponto escolhido e mantém o formulário sincronizado', () => {
    const formulario = criarFormularioAnalise(new FormBuilder());
    formulario.patchValue({ comprimento: 4, altura: 3 });
    const editor = new EditorAberturas(
      formulario,
      new FormBuilder(),
      () => false,
      () => false,
      () => true,
    );

    editor.inserirAberturaNaPosicao({ tipo: 'JANELA', centroHorizontal: 2, centroVertical: 1.5 });

    expect(formulario.controls.aberturas.length).toBe(1);
    expect(formulario.controls.aberturas.at(0).get('centroHorizontal')?.value).toBe(2);
    expect(formulario.controls.aberturas.at(0).get('distanciaPiso')?.value).toBe(1.2);
    expect(editor.obterRetangulosAberturas()[0]).toMatchObject({
      largura: 0.6,
      altura: 0.6,
      esquerda: 1.7,
      direita: 2.3,
      base: 1.2,
    });
    expect(editor.obterRetangulosAberturas()[0].topo).toBeCloseTo(1.8);
    expect(editor.mensagemAberturas()).toBe('');
  });

  it('redimensiona janela e reposiciona somente quando a nova largura criaria colisão', () => {
    const formulario = criarFormularioAnalise(new FormBuilder());
    formulario.patchValue({ comprimento: 8, altura: 3 });
    const editor = new EditorAberturas(
      formulario,
      new FormBuilder(),
      () => false,
      () => false,
      () => true,
    );
    editor.inserirAberturaNaPosicao({ tipo: 'JANELA', centroHorizontal: 2, centroVertical: 1.5 });
    editor.inserirAberturaNaPosicao({ tipo: 'JANELA', centroHorizontal: 3.8, centroVertical: 1.5 });
    const segundaAntes = {
      largura: formulario.controls.aberturas.at(1).get('largura')?.value,
      altura: formulario.controls.aberturas.at(1).get('altura')?.value,
      centro: formulario.controls.aberturas.at(1).get('centroHorizontal')?.value,
    };

    editor.aplicarDimensoesDoDesenho('ABERTURA', 0, 2.5, 0.6);

    const [primeira, segunda] = editor.obterRetangulosAberturas();
    expect(formulario.controls.aberturas.at(0).get('largura')?.value).toBe(2.5);
    expect((primeira.esquerda + primeira.direita) / 2).toBeCloseTo(1.3);
    expect(primeira.esquerda).toBeCloseTo(0.05);
    expect(primeira.direita).toBeCloseTo(2.55);
    expect(primeira.direita).toBeLessThan(segunda.esquerda);
    expect({
      largura: formulario.controls.aberturas.at(1).get('largura')?.value,
      altura: formulario.controls.aberturas.at(1).get('altura')?.value,
      centro: formulario.controls.aberturas.at(1).get('centroHorizontal')?.value,
    }).toEqual(segundaAntes);
  });
  it('preserva a posição da janela ao rejeitar reserva que invade faixa de pilar', () => {
    const formulario = criarFormularioAnalise(new FormBuilder());
    formulario.patchValue({
      comprimento: 8,
      altura: 3,
      codigoMaterial: 'BLOCO_CERAMICO',
      pilar: { incluir: true, menorDimensao: 19, unidadeMenorDimensao: 'cm' },
    });
    const editor = new EditorAberturas(
      formulario,
      new FormBuilder(),
      () => false,
      () => false,
      () => true,
    );
    editor.adicionarAbertura('JANELA');
    const centroAnterior = formulario.controls.aberturas.at(0).get('centroHorizontal')?.value;

    editor.definirPosicaoAbertura(0, 3.9, 1);

    expect(editor.faixasPilaresConfigurados()[1]).toEqual({ inicio: 3.905, fim: 4.095 });
    expect(formulario.controls.aberturas.at(0).get('centroHorizontal')?.value).toBe(centroAnterior);
    expect(editor.mensagemAberturas()).toBe(
      'A abertura não pode ocupar essa posição. Ajuste a posição ou as dimensões.',
    );
  });
  it('não permite inserir abertura dentro da altura ocupada pela laje de concreto', () => {
    const formulario = criarFormularioAnalise(new FormBuilder());
    formulario.patchValue({
      comprimento: 8,
      altura: 3,
      viga: { espessuraLaje: 20, unidadeEspessuraLaje: 'cm' },
    });
    const editor = new EditorAberturas(
      formulario,
      new FormBuilder(),
      () => true,
      () => false,
      () => true,
    );

    expect(editor.alturaUtilAberturasMetros()).toBeCloseTo(2.8);
    editor.inserirAberturaNaPosicao({ tipo: 'JANELA', centroHorizontal: 1, centroVertical: 2.3 });
    // Sem a laje, essa posição caberia na parede de 3 m; com a laje, a verga cruza a faixa superior.
    editor.inserirAberturaNaPosicao({ tipo: 'JANELA', centroHorizontal: 3, centroVertical: 2.55 });

    const janela = editor.obterRetangulosAberturas()[0];
    expect(formulario.controls.aberturas.length).toBe(1);
    expect(janela).toMatchObject({ esquerda: 0.7, direita: 1.3, base: 2 });
    expect(janela.topo).toBeCloseTo(2.6);
    expect(editor.mensagemAberturas()).toBe(
      'Não há espaço para inserir a janela na posição escolhida.',
    );
  });
  it('avisa quando uma inserção ou mudança de posição não puder ser aplicada', () => {
    const formulario = criarFormularioAnalise(new FormBuilder());
    formulario.patchValue({ comprimento: 4, altura: 3 });
    const editor = new EditorAberturas(
      formulario,
      new FormBuilder(),
      () => false,
      () => false,
      () => true,
    );
    editor.inserirAberturaNaPosicao({ tipo: 'JANELA', centroHorizontal: 2, centroVertical: 1.5 });

    editor.inserirAberturaNaPosicao({ tipo: 'JANELA', centroHorizontal: 2, centroVertical: 1.5 });
    expect(formulario.controls.aberturas.length).toBe(1);
    expect(editor.mensagemAberturas()).toContain('Não há espaço');
    expect(
      editor.podeInserirAberturaNoPonto({
        tipo: 'JANELA',
        centroHorizontal: 2,
        centroVertical: 1.5,
      }),
    ).toBe(false);

    editor.adicionarAbertura('JANELA');
    const centroAnterior = formulario.controls.aberturas.at(1).get('centroHorizontal')?.value;
    editor.definirPosicaoAbertura(1, 2, 1.2);
    expect(formulario.controls.aberturas.at(1).get('centroHorizontal')?.value).toBe(centroAnterior);
    expect(editor.mensagemAberturas()).toContain('não pode ocupar');
  });
});
