import { mapearErroAnalise } from './mapear-erro-analise';

describe('mapearErroAnalise', () => {
  it('deve combinar mensagens de validacao de campos', () => {
    expect(
      mapearErroAnalise({
        error: {
          status: 400,
          erro: 'Bad Request',
          mensagem: 'Validação falhou',
          campos: [
            { campo: 'comprimento', mensagem: 'Comprimento inválido.' },
            { campo: 'altura', mensagem: 'Altura inválida.' },
          ],
        },
      }),
    ).toBe('Comprimento inválido. Altura inválida.');
  });

  it('deve usar a mensagem geral quando a resposta da API tem lista de campos vazia', () => {
    expect(
      mapearErroAnalise({
        error: {
          status: 400,
          erro: 'Bad Request',
          mensagem: 'Configuração incompatível.',
          campos: [],
        },
      }),
    ).toBe('Configuração incompatível.');
  });

  it('deve retornar mensagem segura para formatos desconhecidos', () => {
    expect(mapearErroAnalise(new Error('falha interna'))).toBe(
      'Não foi possível calcular a análise. Verifique se a API está disponível.',
    );
  });
});
