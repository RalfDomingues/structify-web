import { aplicarMatrizApresentacao } from './apresentacao-resultados';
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
});
