import { mapearErroAnalise } from './mapear-erro-analise';

describe('mapearErroAnalise', () => {
  it('deve combinar mensagens de validacao de campos', () => {
    expect(mapearErroAnalise({ error: { campos: [
      { mensagem: 'Comprimento inválido.' }, { mensagem: 'Altura inválida.' },
    ] } })).toBe('Comprimento inválido. Altura inválida.');
  });

  it('deve usar a mensagem geral retornada pela API', () => {
    expect(mapearErroAnalise({ error: { mensagem: 'Configuração incompatível.' } }))
      .toBe('Configuração incompatível.');
  });

  it('deve retornar mensagem segura para formatos desconhecidos', () => {
    expect(mapearErroAnalise(new Error('falha interna')))
      .toBe('Não foi possível calcular a análise. Verifique se a API está disponível.');
  });
});
