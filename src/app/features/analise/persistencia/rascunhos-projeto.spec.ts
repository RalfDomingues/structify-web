import { valoresFormularioLimpo } from '../formulario-analise/cenarios-formulario';
import { lerRascunhoProjeto, removerRascunhoProjeto } from './rascunhos-projeto';

describe('rascunhos de projeto por proprietário', () => {
  const projetoId = 'projeto-compartilhado-no-teste';
  const contaA = 'conta-a';
  const contaB = 'conta-b';
  const chave = (proprietarioId: string) =>
    `structify.rascunho.${encodeURIComponent(proprietarioId)}.${encodeURIComponent(projetoId)}`;

  afterEach(() => {
    removerRascunhoProjeto(projetoId, contaA);
    removerRascunhoProjeto(projetoId, contaB);
    localStorage.removeItem(`structify.rascunho.${projetoId}`);
  });

  it('não recupera nem remove o rascunho de outra conta com o mesmo ID de projeto', () => {
    const conteudo = {
      valores: valoresFormularioLimpo('BLOCO_CERAMICO'),
      aberturas: [],
      versaoBaseId: null,
    };
    localStorage.setItem(chave(contaA), JSON.stringify(conteudo));

    expect(lerRascunhoProjeto(projetoId, contaA)).toEqual(conteudo);
    expect(lerRascunhoProjeto(projetoId, contaB)).toBeNull();

    removerRascunhoProjeto(projetoId, contaB);

    expect(localStorage.getItem(chave(contaA))).not.toBeNull();
    expect(lerRascunhoProjeto(projetoId, contaA)).toEqual(conteudo);
  });

  it('não importa um rascunho legado sem proprietário conhecido para uma conta', () => {
    localStorage.setItem(
      `structify.rascunho.${projetoId}`,
      JSON.stringify({
        valores: valoresFormularioLimpo('BLOCO_CERAMICO'),
        aberturas: [],
        versaoBaseId: null,
      }),
    );

    expect(lerRascunhoProjeto(projetoId, contaA)).toBeNull();
  });
});
