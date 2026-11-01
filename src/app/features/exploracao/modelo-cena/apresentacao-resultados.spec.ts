import { aplicarMatrizApresentacao, completarGruposResultados } from './apresentacao-resultados';
import { auditarCamposCena, listarCamposNaoCalculados } from './auditar-campos-cena';
import { ElementoCena, NaturezaResultadoCena, ResultadoCena } from './modelo-cena';

function resultado(rotulo: string, natureza: NaturezaResultadoCena): ResultadoCena {
  return {
    rotulo,
    valor: '1',
    natureza,
    grupo: natureza === 'GEOMETRIA' ? 'GEOMETRIA' : 'ACOES_SOLICITACOES',
    estadoVerificacao: 'NAO_VERIFICADO',
    ordem: 0,
    destaque: 'COMPLEMENTAR',
    rastreabilidade: { entrada: '', regra: '', fonte: '', hipotese: '', limitacao: '' },
  };
}

describe('aplicarMatrizApresentacao', () => {
  it('ordena os resultados conhecidos e destaca a grandeza principal do elemento', () => {
    const elemento: ElementoCena = {
      id: 'viga-1',
      tipo: 'VIGA',
      rotulo: 'Viga 1',
      posicao: { x: 0, y: 0, largura: 1, altura: 1 },
      resultados: [
        resultado('Momento máximo', 'SOLICITACAO'),
        resultado('Carga total', 'SOLICITACAO'),
        resultado('Carga solicitante', 'SOLICITACAO'),
      ],
    };

    aplicarMatrizApresentacao(elemento);

    expect(elemento.resultados[0]).toEqual(
      expect.objectContaining({ ordem: 8, destaque: 'COMPLEMENTAR' }),
    );
    expect(elemento.resultados[1]).toEqual(
      expect.objectContaining({ ordem: 13, destaque: 'COMPLEMENTAR' }),
    );
    expect(elemento.resultados[2]).toEqual(
      expect.objectContaining({ ordem: 0, destaque: 'PRINCIPAL' }),
    );
  });

  it('coloca resultados desconhecidos depois da matriz conhecida', () => {
    const elemento: ElementoCena = {
      id: 'parede',
      tipo: 'PAREDE',
      rotulo: 'Parede',
      posicao: { x: 0, y: 0, largura: 1, altura: 1 },
      resultados: [resultado('Outro resultado', 'GEOMETRIA')],
    };
    aplicarMatrizApresentacao(elemento);
    expect(elemento.resultados[0].ordem).toBe(8);
    expect(elemento.resultados[0].destaque).toBe('COMPLEMENTAR');
  });

  it('explica grupos indisponíveis sem duplicar resultados ao completar novamente', () => {
    const elemento: ElementoCena = {
      id: 'pilar-sem-resultado',
      tipo: 'PILAR',
      rotulo: 'Pilar',
      posicao: { x: 0, y: 0, largura: 1, altura: 1 },
      resultados: [],
    };

    completarGruposResultados([elemento]);
    const primeiroResultado = elemento.resultados.length;
    completarGruposResultados([elemento]);

    expect(elemento.resultados.length).toBe(primeiroResultado);
    expect(
      elemento.resultados.filter((item) => item.grupo === 'VERIFICACAO').map((item) => item.rotulo),
    ).toEqual(['Carga solicitante', 'Limite resistente']);
    expect(
      elemento.resultados.every(
        (item) =>
          item.valor === 'Indisponível' &&
          item.estadoVerificacao === 'NAO_VERIFICADO' &&
          item.rastreabilidade.regra.length > 0 &&
          item.rastreabilidade.limitacao.length > 0,
      ),
    ).toBe(true);
  });

  it('preserva uma solicitação existente e informa apenas o limite resistente ausente', () => {
    const elemento: ElementoCena = {
      id: 'viga-parcial',
      tipo: 'VIGA',
      rotulo: 'Viga',
      posicao: { x: 0, y: 0, largura: 1, altura: 1 },
      resultados: [{ ...resultado('Carga solicitante', 'SOLICITACAO'), grupo: 'VERIFICACAO' }],
    };

    completarGruposResultados([elemento]);

    expect(
      elemento.resultados.filter((item) => item.grupo === 'VERIFICACAO').map((item) => item.rotulo),
    ).toEqual(['Carga solicitante', 'Limite resistente']);
  });

  it('explica que a viga superior tem esforços por vão sem capacidade resistente calculada', () => {
    const elemento: ElementoCena = {
      id: 'viga-topo-3',
      tipo: 'VIGA',
      rotulo: 'Viga superior da laje',
      posicao: { x: 0, y: 0, largura: 1, altura: 1 },
      resultados: [resultado('Esforços característicos preliminares por vão', 'SOLICITACAO')],
    };

    completarGruposResultados([elemento]);

    const comparacao = elemento.resultados.filter((item) => item.grupo === 'VERIFICACAO');
    expect(comparacao.map((item) => item.rotulo)).toEqual([
      'Carga solicitante',
      'Limite resistente',
    ]);
    expect(comparacao[0].rastreabilidade.limitacao).toContain('reações, momentos e cortantes');
    expect(comparacao[1].rastreabilidade.limitacao).toContain('Não há limite resistente calculado');
  });

  it('aponta o elemento e a vista quando falta um dos quatro campos essenciais', () => {
    const elemento: ElementoCena = {
      id: 'apoio-2',
      tipo: 'APOIO',
      rotulo: 'Apoio 2',
      posicao: { x: 0, y: 0, largura: 1, altura: 1 },
      resultados: [resultado('Posição proposta', 'GEOMETRIA')],
    };
    const cena = {
      elementos: [elemento],
      elementosVista2D: [elemento],
      vinculos: [],
      parcelasCarga: [],
      elementoInicialSelecionadoId: elemento.id,
    };
    expect(auditarCamposCena(cena)).toEqual(
      expect.arrayContaining([
        '3D · apoio-2 (APOIO) · dimensões: campo ausente',
        '2D · apoio-2 (APOIO) · quantidade de materiais: campo ausente',
      ]),
    );

    completarGruposResultados([elemento]);
    expect(auditarCamposCena(cena)).toEqual([]);
    expect(
      elemento.resultados.find((item) => item.rotulo === 'Dimensões')?.rastreabilidade.limitacao,
    ).toContain('posição ou área isolada');
    expect(listarCamposNaoCalculados(cena)).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          elementoId: 'apoio-2',
          campo: 'dimensões',
          valor: 'Indisponível',
        }),
        expect.objectContaining({
          elementoId: 'apoio-2',
          campo: 'quantidade de materiais',
          valor: 'Indisponível',
        }),
      ]),
    );
  });

  it('identifica a abertura como vazio sem atribuir material inexistente', () => {
    const abertura: ElementoCena = {
      id: 'janela-1',
      tipo: 'ABERTURA',
      rotulo: 'Janela 1',
      posicao: { x: 0, y: 0, largura: 1, altura: 1 },
      resultados: [resultado('Dimensões da abertura', 'GEOMETRIA')],
    };
    completarGruposResultados([abertura]);
    expect(
      abertura.resultados.find((item) => item.rotulo === 'Quantidade de materiais'),
    ).toMatchObject({ valor: 'Não se aplica', estadoVerificacao: 'NAO_SE_APLICA' });
    expect(
      auditarCamposCena({
        elementos: [abertura],
        vinculos: [],
        parcelasCarga: [],
        elementoInicialSelecionadoId: abertura.id,
      }),
    ).toEqual([]);
  });
});
