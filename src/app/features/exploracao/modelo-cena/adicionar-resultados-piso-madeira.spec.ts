import type { LajeCompartilhada } from './laje-compartilhada';
import type { ResultadoCena } from './modelo-cena';
import { adicionarResultadosPisoMadeira } from './adicionar-resultados-piso-madeira';

describe('adicionarResultadosPisoMadeira', () => {
  it('registra reações e solicitações dos trechos retornados pela referência', () => {
    const resultados: ResultadoCena[] = [];
    const laje = {
      madeira: true,
      malhaApoios: null,
      resultado: {
        casaAraucaria: {
          pisoSuperior: {
            solicitacaoAssoalho: {
              momentoPermanenteCaracteristico: 0.004,
              momentoVariavelCaracteristico: 0.047,
              resistenciaFlexao: {
                estado: 'CALCULADO_COMPARAVEL',
                perfil: 'PERFIL_INTERNO_PROPOSTO_C14',
                cargaSolicitanteEquivalenteKN: 1.14,
                limiteCargaEquivalenteKN: 8.17,
                momentoSolicitanteKNm: 0.071,
                momentoResistenteKNm: 0.51,
                secaoAtende: true,
                fonte: 'NBR 7190-1:2022',
                limitacoes: 'Faixa hipotética; não verifica flecha nem ligações.',
              },
            },
            posicoesApoios: [0, 2],
            reacoesPermanentesPorApoio: [1.2, 1.4],
            reacoesVariaveisPorApoio: [0.5, 0.6],
            reacoesPorApoio: [1.7, 2],
            barrotes: [
              { trechos: [{ inicio: 0, fim: 2, solicitacao: { momentoFletorMaximo: 3.4 } }] },
            ],
          },
        },
      },
    } as unknown as LajeCompartilhada;

    adicionarResultadosPisoMadeira(resultados, laje);

    expect(resultados.map(({ rotulo }) => rotulo)).toEqual([
      'Reações dos barrotes por posição no eixo de referência',
      'Solicitações dos trechos de barrote',
    ]);
    expect(
      resultados.find(
        ({ rotulo }) => rotulo === 'Reações dos barrotes por posição no eixo de referência',
      )?.valor,
    ).toContain('s=2,00 m: G 1,40 kN + Q 0,60 kN = 2,00 kN');
    expect(
      resultados.find(({ rotulo }) => rotulo === 'Solicitações dos trechos de barrote')?.valor,
    ).toContain('1 trechos · vãos 2,00 m · M máx. 3,40 kN·m');
    expect(
      resultados.every(({ estadoVerificacao }) => estadoVerificacao === 'NAO_VERIFICADO'),
    ).toBe(true);
  });

  it('não acrescenta resultados de madeira para uma laje de concreto', () => {
    const resultados: ResultadoCena[] = [];

    adicionarResultadosPisoMadeira(resultados, { madeira: false } as LajeCompartilhada);

    expect(resultados).toEqual([]);
  });
});
