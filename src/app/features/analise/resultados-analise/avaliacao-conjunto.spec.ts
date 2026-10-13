import { avaliarConjunto } from './avaliacao-conjunto';
import type { AnaliseParedeConjunto } from '../formulario-analise/analise-conjunto';
import type { CenaAnalise } from '../../exploracao/modelo-cena/modelo-cena';

describe('avaliação global localizada', () => {
  it('inclui falha da laje compartilhada na avaliação da casa', () => {
    const analises: AnaliseParedeConjunto[] = [{ id: null, rotulo: 'Parede principal',
      resultado: { avaliacaoConfiguracao: { estado: 'CONFIGURACAO_COERENTE',
        impedimentos: [], ressalvas: [], criteriosAtendidos: [] } } } as unknown as AnaliseParedeConjunto];
    const cena = { elementos: [
      { id: 'principal:parede', tipo: 'PAREDE', resultados: [] },
      { id: 'laje-compartilhada', tipo: 'LAJE', rotulo: 'Laje compartilhada', resultados: [
        { rotulo: 'Carga solicitante', valor: '47,25 kN' },
        { rotulo: 'Limite resistente', valor: '6,75 kN', estadoVerificacao: 'NAO_ATENDIDO' },
      ] },
    ] } as unknown as CenaAnalise;
    const avaliacao = avaliarConjunto(analises, cena);
    expect(avaliacao.estado).toBe('CONFIGURACAO_INADEQUADA');
    expect(avaliacao.secoes[0].impedimentos).toEqual([{
      texto: 'Laje compartilhada: solicitação 47,25 kN > limite resistente 6,75 kN.',
      elementoId: 'laje-compartilhada',
    }]);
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
});
