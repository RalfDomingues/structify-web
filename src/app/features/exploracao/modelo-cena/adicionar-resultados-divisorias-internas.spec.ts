import type { ParedeAdicionalProjeto } from '../../../core/api/perfis-locais.service';
import type { AnaliseParedeConjunto } from '../../analise/formulario-analise/analise-conjunto';
import type { LajeCompartilhada } from './laje-compartilhada';
import type { ResultadoCena } from './modelo-cena';
import { adicionarResultadoDivisoriasSemApoio } from './adicionar-resultados-divisorias-internas';

describe('adicionarResultadoDivisoriasSemApoio', () => {
  const divisoria = {
    id: 2,
    eixo: 'Z',
    inicioX: 1,
    inicioZ: -3,
    fimX: 7,
    fimZ: -3,
    espessura: 0.1,
  } as ParedeAdicionalProjeto;
  const laje = (areasPorParede: Map<number | null, number>) =>
    ({
      madeira: false,
      comprimento: 8,
      profundidade: 6,
      malhaApoios: { areasPorParede, areasPorParedeMadeira: new Map() },
    }) as unknown as LajeCompartilhada;

  it('apresenta estimativa sem afirmar transferência de carga para a laje', () => {
    const resultados: ResultadoCena[] = [];
    const analises = [
      {
        id: 2,
        rotulo: 'Divisória interna',
        configuracao: { comprimento: 6 },
        resultado: {
          resultadosRegrasTecnicas: [{ codigoRegra: 'CARGA_LINEAR_PAREDE_001', valor: 0.8 }],
        },
      },
    ] as unknown as AnaliseParedeConjunto[];

    adicionarResultadoDivisoriasSemApoio(
      resultados,
      laje(new Map([[null, 24]])),
      [divisoria],
      analises,
    );

    expect(resultados).toHaveLength(1);
    expect(resultados[0].valor).toContain('1 parede(s) interna(s) sem carga atribuída à laje');
    expect(resultados[0].valor).toContain('soma 4,80 kN');
    expect(resultados[0].rastreabilidade.regra).toContain('ainda não foi aplicado');
  });

  it('omite paredes já reconhecidas como apoio', () => {
    const resultados: ResultadoCena[] = [];

    adicionarResultadoDivisoriasSemApoio(
      resultados,
      laje(
        new Map([
          [null, 18],
          [2, 6],
        ]),
      ),
      [divisoria],
      [],
    );

    expect(resultados).toEqual([]);
  });
});
