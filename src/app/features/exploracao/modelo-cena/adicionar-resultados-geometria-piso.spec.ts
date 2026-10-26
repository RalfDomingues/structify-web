import type { LajeCompartilhada } from './laje-compartilhada';
import type { ResultadoCena } from './modelo-cena';
import { adicionarResultadosGeometriaPanos } from './adicionar-resultados-geometria-piso';

describe('resultados geométricos do piso compartilhado', () => {
  it('mantém um resumo curto dos panos e do vão', () => {
    const resultados: ResultadoCena[] = [];
    const laje = {
      madeira: false,
      malhaApoios: {
        areasPorParede: new Map([[null, 20]]),
        areasPorParedeMadeira: new Map(),
        panos: [{ largura: 4, profundidade: 5 }],
        vaoMaximo: 4,
        tipo: 'PERIMETRO',
        maiorDesvioEncontro: 0,
      },
    } as unknown as LajeCompartilhada;

    adicionarResultadosGeometriaPanos(resultados, laje);

    expect(resultados.map(({ rotulo }) => rotulo)).toEqual(['Panos e vão de referência']);
    expect(resultados[0].valor).toContain('1 pano · vão máximo 4,00 m');
  });
});
