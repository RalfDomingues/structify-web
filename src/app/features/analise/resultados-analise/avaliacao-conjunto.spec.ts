import { avaliarConjunto, eFalhaDeCriterioResistente, somenteFalhasResistentes } from './avaliacao-conjunto';
import type { AnaliseParedeConjunto } from '../formulario-analise/analise-conjunto';
import type { CenaAnalise } from '../../exploracao/modelo-cena/modelo-cena';

describe('avaliação global localizada', () => {
  it('identifica excesso no critério resistente sem confundir com impedimento geométrico', () => {
    const falhaResistente = 'Viga do painel 1 não atende: solicitação 79,57 kN > limite resistente 45,68 kN.';

    expect(eFalhaDeCriterioResistente(falhaResistente)).toBe(true);
    expect(somenteFalhasResistentes([falhaResistente])).toBe(true);
    expect(somenteFalhasResistentes([falhaResistente, 'Porta fora da parede'])).toBe(false);
    expect(somenteFalhasResistentes([])).toBe(false);
  });

  it('não trata como falha da laje compartilhada a verificação de referência por painel', () => {
    const analises: AnaliseParedeConjunto[] = [{ id: null, rotulo: 'Parede principal',
      resultado: { avaliacaoConfiguracao: { estado: 'CONFIGURACAO_INADEQUADA',
        impedimentos: ['Laje do painel 1 não atende: solicitação 47,25 kN > limite resistente 6,75 kN.'],
        ressalvas: [], criteriosAtendidos: [] } } } as unknown as AnaliseParedeConjunto];
    const cena = { elementos: [
      { id: 'principal:parede', tipo: 'PAREDE', resultados: [] },
      { id: 'laje-compartilhada', tipo: 'LAJE', rotulo: 'Laje compartilhada', resultados: [
        { rotulo: 'Carga solicitante', valor: 'Não calculada', estadoVerificacao: 'NAO_VERIFICADO' },
        { rotulo: 'Limite resistente', valor: 'Não calculado', estadoVerificacao: 'NAO_VERIFICADO' },
        { rotulo: 'Referência da faixa isolada de 1 m', valor: 'Solicitação 47,25 kN · limite 6,75 kN',
          estadoVerificacao: 'NAO_VERIFICADO' },
      ] },
    ] } as unknown as CenaAnalise;
    const avaliacao = avaliarConjunto(analises, cena);
    expect(avaliacao.estado).toBe('CONFIGURACAO_COM_RESSALVAS');
    expect(avaliacao.secoes[0].impedimentos).toEqual([]);
  });

  it('fica verde quando a falha isolada por painel é substituída pela verificação aprovada da laje compartilhada', () => {
    const analises: AnaliseParedeConjunto[] = [{ id: null, rotulo: 'Parede principal',
      resultado: { avaliacaoConfiguracao: { estado: 'CONFIGURACAO_INADEQUADA',
        impedimentos: ['Laje do painel 1 não atende: solicitação 47,25 kN > limite resistente 6,75 kN.'],
        ressalvas: [], criteriosAtendidos: [] } } } as unknown as AnaliseParedeConjunto];
    const cena = { elementos: [
      { id: 'principal:parede', tipo: 'PAREDE', resultados: [] },
      { id: 'laje-compartilhada', tipo: 'LAJE', rotulo: 'Laje compartilhada', resultados: [
        { rotulo: 'Carga solicitante', valor: '47,25 kN', estadoVerificacao: 'NAO_VERIFICADO' },
        { rotulo: 'Limite resistente', valor: '60,00 kN', estadoVerificacao: 'ATENDIDO' },
      ] },
    ] } as unknown as CenaAnalise;

    const avaliacao = avaliarConjunto(analises, cena);

    expect(avaliacao.estado).toBe('CONFIGURACAO_COERENTE');
    expect(avaliacao.secoes[0].impedimentos).toEqual([]);
    expect(avaliacao.secoes[0].ressalvas).toEqual([]);
  });

  it('não transforma a coexistência de vigas de níveis distintos em ressalva estrutural', () => {
    const analises = [{ id: null, rotulo: 'Parede principal', resultado: {
      avaliacaoConfiguracao: { estado: 'CONFIGURACAO_COERENTE', impedimentos: [],
        ressalvas: [], criteriosAtendidos: ['Filtros preliminares atendidos'] },
    } }] as unknown as AnaliseParedeConjunto[];
    const cena = { elementos: [
      { id: 'principal:parede', tipo: 'PAREDE', resultados: [] },
      { id: 'laje-compartilhada', tipo: 'LAJE', resultados: [
        { rotulo: 'Sobreposição de representação da carga da laje',
          valor: 'A ação aparece nas vigas por parede e nas vigas superiores propostas.',
          estadoVerificacao: 'NAO_VERIFICADO' },
      ] },
      { id: 'viga-topo-1', tipo: 'VIGA', resultados: [] },
    ] } as unknown as CenaAnalise;

    const avaliacao = avaliarConjunto(analises, cena);

    expect(avaliacao.estado).toBe('CONFIGURACAO_COERENTE');
    expect(avaliacao.secoes[0].ressalvas).toEqual([]);
    expect(avaliacao.secoes[0].impedimentos).toEqual([]);
  });
  it('aponta somente a parede com erro e preserva os critérios da parede correta', () => {
    const analises = [
      { id: null, rotulo: 'Parede principal', resultado: { avaliacaoConfiguracao: {
        estado: 'CONFIGURACAO_COERENTE', impedimentos: [], ressalvas: [],
        criteriosAtendidos: ['Aberturas sem conflito'] } } },
      { id: 2, rotulo: 'Parede 2', resultado: { avaliacaoConfiguracao: {
        estado: 'CONFIGURACAO_INADEQUADA', impedimentos: ['Porta 1 sobre o pilar central'],
        ressalvas: [], criteriosAtendidos: ['Área calculada'] } } },
    ] as unknown as AnaliseParedeConjunto[];
    const cena = { elementos: [
      { id: 'principal:painel-1', tipo: 'PAREDE', resultados: [] },
      { id: '2:painel-1', tipo: 'PAREDE', resultados: [] },
      { id: '2:porta-1', tipo: 'ABERTURA', resultados: [] },
    ] } as unknown as CenaAnalise;
    const resultado = avaliarConjunto(analises, cena);
    expect(resultado.estado).toBe('CONFIGURACAO_INADEQUADA');
    expect(resultado.secoes[0].impedimentos).toEqual([]);
    expect(resultado.secoes[0].criteriosAtendidos).toEqual(['Aberturas sem conflito']);
    expect(resultado.secoes[1].impedimentos).toEqual([{
      texto: 'Porta 1 sobre o pilar central', elementoId: '2:porta-1' }]);
  });

  it('consolida a falha da laje no elemento compartilhado sem apagar falhas das vigas', () => {
    const resultadoParede = { avaliacaoConfiguracao: {
      estado: 'CONFIGURACAO_INADEQUADA',
      impedimentos: [`Laje do painel 1 não atende: solicitação 47,25 kN > limite resistente 6,74 kN.`,
        `Viga do painel 1 não atende: solicitação 67,76 kN > limite resistente 45,68 kN.`],
      ressalvas: [], criteriosAtendidos: [],
    } };
    const analises = [
      { id: null, rotulo: 'Parede principal', resultado: resultadoParede },
      { id: 1, rotulo: 'Parede 1', resultado: resultadoParede },
    ] as unknown as AnaliseParedeConjunto[];
    const cena = { elementos: [
      { id: 'principal:viga-1', tipo: 'VIGA', resultados: [] },
      { id: 'principal:laje', tipo: 'LAJE', resultados: [
        { rotulo: 'Carga solicitante', valor: '47,25 kN' },
        { rotulo: 'Limite resistente', valor: '6,74 kN', estadoVerificacao: 'NAO_ATENDIDO' },
      ] },
      { id: '1:painel-1', tipo: 'PAREDE', resultados: [] },
      { id: '1:viga-1', tipo: 'VIGA', resultados: [] },
      { id: '1:laje', tipo: 'LAJE', resultados: [
        { rotulo: 'Carga solicitante', valor: '47,25 kN' },
        { rotulo: 'Limite resistente', valor: '6,74 kN', estadoVerificacao: 'NAO_ATENDIDO' },
      ] },
      { id: 'laje-compartilhada', tipo: 'LAJE', rotulo: 'Laje compartilhada', resultados: [
        { rotulo: 'Carga solicitante', valor: '47,25 kN' },
        { rotulo: 'Limite resistente', valor: '6,74 kN', estadoVerificacao: 'NAO_ATENDIDO' },
      ] },
    ] } as unknown as CenaAnalise;

    const avaliacao = avaliarConjunto(analises, cena);
    expect(avaliacao.secoes[0].impedimentos).toHaveLength(2);
    expect(avaliacao.secoes[1].impedimentos).toEqual([{
      texto: 'Viga do painel 1 não atende: solicitação 67,76 kN > limite resistente 45,68 kN.',
      elementoId: '1:viga-1',
    }]);
    expect(avaliacao.secoes[1].estado).toBe('CONFIGURACAO_INADEQUADA');
  });

  it('não repete a falha da viga quando API e cena arredondam a solicitação de forma diferente', () => {
    const analises = [{ id: null, rotulo: 'Parede principal', resultado: {
      avaliacaoConfiguracao: { estado: 'CONFIGURACAO_INADEQUADA',
        impedimentos: ['Viga do painel 1 não atende: solicitação 79,57 kN > limite resistente 45,68 kN.'],
        ressalvas: [], criteriosAtendidos: [],
      },
    } }] as unknown as AnaliseParedeConjunto[];
    const cena = { elementos: [{ id: 'principal:viga-1', tipo: 'VIGA', rotulo: 'Viga 1', resultados: [
      { rotulo: 'Carga solicitante', valor: '79,58 kN' },
      { rotulo: 'Limite resistente', valor: '45,68 kN', estadoVerificacao: 'NAO_ATENDIDO' },
    ] }] } as unknown as CenaAnalise;

    const avaliacao = avaliarConjunto(analises, cena);

    expect(avaliacao.secoes[0].impedimentos).toEqual([{
      texto: 'Viga do painel 1 não atende: solicitação 79,57 kN > limite resistente 45,68 kN.',
      elementoId: 'principal:viga-1',
    }]);
  });

  it('classifica divisória sem apoio como vedação sem criar pendência global fora do escopo', () => {
    const analises = [
      { id: null, rotulo: 'Parede principal', funcao: 'APOIO', resultado: {
        avaliacaoConfiguracao: { estado: 'CONFIGURACAO_COERENTE', impedimentos: [],
          ressalvas: [], criteriosAtendidos: [] } } },
      { id: 6, rotulo: 'Parede 6', funcao: 'VEDACAO', resultado: {
        avaliacaoConfiguracao: { estado: 'CONFIGURACAO_COM_RESSALVAS', impedimentos: [],
          ressalvas: ['A análise não inclui vigas e pilares pré-dimensionados.'],
          criteriosAtendidos: [] } } },
    ] as unknown as AnaliseParedeConjunto[];
    const cena = { elementos: [
      { id: 'principal:parede', tipo: 'PAREDE', resultados: [] },
      { id: '6:parede', tipo: 'PAREDE', resultados: [] },
      { id: 'laje-compartilhada', tipo: 'LAJE', resultados: [] },
      { id: 'viga-topo-1', tipo: 'VIGA', resultados: [] },
    ] } as unknown as CenaAnalise;
    const avaliacao = avaliarConjunto(analises, cena);
    expect(avaliacao.secoes[1]).toMatchObject({ vedacao: true,
      estado: 'CONFIGURACAO_COERENTE', ressalvas: [] });
    expect(avaliacao.secoes[0]).toMatchObject({ estado: 'CONFIGURACAO_COERENTE', ressalvas: [] });
    expect(avaliacao.estado).toBe('CONFIGURACAO_COERENTE');
  });
});
