import { aplicarMatrizApresentacao, completarGruposResultados } from './apresentacao-resultados';
import { ElementoCena, NaturezaResultadoCena, ResultadoCena } from './modelo-cena';

function resultado(rotulo: string, natureza: NaturezaResultadoCena): ResultadoCena {
  return {
    rotulo, valor: '1', natureza,
    grupo: natureza === 'GEOMETRIA' ? 'GEOMETRIA' : 'ACOES_SOLICITACOES',
    estadoVerificacao: 'NAO_VERIFICADO', ordem: 0, destaque: 'COMPLEMENTAR',
    rastreabilidade: { entrada: '', regra: '', fonte: '', hipotese: '', limitacao: '' },
  };
}

describe('aplicarMatrizApresentacao', () => {
  it('ordena os resultados conhecidos e destaca a grandeza principal do elemento', () => {
    const elemento: ElementoCena = {
      id: 'viga-1', tipo: 'VIGA', rotulo: 'Viga 1',
      posicao: { x: 0, y: 0, largura: 1, altura: 1 },
      resultados: [
        resultado('Momento máximo', 'SOLICITACAO'),
        resultado('Carga total', 'SOLICITACAO'),
      ],
    };

    aplicarMatrizApresentacao(elemento);

    expect(elemento.resultados[0]).toEqual(expect.objectContaining({ ordem: 8, destaque: 'COMPLEMENTAR' }));
    expect(elemento.resultados[1]).toEqual(expect.objectContaining({ ordem: 13, destaque: 'COMPLEMENTAR' }));
  });

  it('coloca resultados desconhecidos depois da matriz conhecida', () => {
    const elemento: ElementoCena = {
      id: 'parede', tipo: 'PAREDE', rotulo: 'Parede', posicao: { x: 0, y: 0, largura: 1, altura: 1 },
      resultados: [resultado('Outro resultado', 'GEOMETRIA')],
    };
    aplicarMatrizApresentacao(elemento);
    expect(elemento.resultados[0].ordem).toBe(8);
    expect(elemento.resultados[0].destaque).toBe('COMPLEMENTAR');
  });

  it('explica grupos indisponíveis sem duplicar resultados ao completar novamente', () => {
    const elemento: ElementoCena = {
      id: 'pilar-sem-resultado', tipo: 'PILAR', rotulo: 'Pilar',
      posicao: { x: 0, y: 0, largura: 1, altura: 1 }, resultados: [],
    };

    completarGruposResultados([elemento]);
    const primeiroResultado = elemento.resultados.length;
    completarGruposResultados([elemento]);

    expect(elemento.resultados.length).toBe(primeiroResultado);
    expect(elemento.resultados.filter(item => item.grupo === 'VERIFICACAO').map(item => item.rotulo))
      .toEqual(['Carga solicitante', 'Limite resistente']);
    expect(elemento.resultados.every(item => item.valor === 'Indisponível'
      && item.estadoVerificacao === 'NAO_VERIFICADO' && item.rastreabilidade.regra.length > 0
      && item.rastreabilidade.limitacao.length > 0)).toBe(true);
  });

  it('preserva uma solicitação existente e informa apenas o limite resistente ausente', () => {
    const elemento: ElementoCena = {
      id: 'viga-parcial', tipo: 'VIGA', rotulo: 'Viga',
      posicao: { x: 0, y: 0, largura: 1, altura: 1 },
      resultados: [{ ...resultado('Carga solicitante', 'SOLICITACAO'), grupo: 'VERIFICACAO' }],
    };

    completarGruposResultados([elemento]);

    expect(elemento.resultados.filter(item => item.grupo === 'VERIFICACAO').map(item => item.rotulo))
      .toEqual(['Carga solicitante', 'Limite resistente']);
  });
});
