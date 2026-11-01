import {
  converterMetrosCubicosParaLitros,
  criarResultadoCena,
  formatarMetrosCubicos,
} from './criar-resultado-cena';

describe('criarResultadoCena', () => {
  it('deriva o grupo e mantém a rastreabilidade em um único contrato', () => {
    const resultado = criarResultadoCena(
      'Carga',
      '2 kN',
      'SOLICITACAO',
      'NAO_VERIFICADO',
      'Entrada',
      'Regra',
      'Fonte',
      'Limitação',
      { hipotese: 'Hipótese' },
    );
    expect(resultado.grupo).toBe('ACOES_SOLICITACOES');
    expect(resultado.rastreabilidade).toEqual({
      entrada: 'Entrada',
      regra: 'Regra',
      fonte: 'Fonte',
      hipotese: 'Hipótese',
      limitacao: 'Limitação',
    });
  });

  it('formata volume técnico e sua apresentação em litros', () => {
    expect(formatarMetrosCubicos(0.003456789)).toBe('0,00345679');
    expect(converterMetrosCubicosParaLitros(0.003)).toBe('3,00 L');
  });
});
