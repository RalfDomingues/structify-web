import type { AnaliseParedeConjunto } from '../../analise/formulario-analise/analise-conjunto';
import type { LajeCompartilhada } from './laje-compartilhada';
import type { ResultadoCena } from './modelo-cena';
import {
  adicionarResultadoAreaTributaria,
  adicionarResultadoJuntasGeometricas,
  adicionarResultadosGeometriaPanos,
} from './adicionar-resultados-geometria-piso';

describe('resultados geométricos do piso compartilhado', () => {
  it('descreve juntas candidatas sem afirmar ligação estrutural', () => {
    const resultados: ResultadoCena[] = [];

    adicionarResultadoJuntasGeometricas(resultados, [], []);

    expect(resultados[0].rotulo).toBe('Juntas geométricas candidatas');
    expect(resultados[0].valor).toBe('Nenhuma junta candidata detectada.');
    expect(resultados[0].rastreabilidade.limitacao).toContain('não confirma identidade física');
  });

  it('relata a conservação de área e a geometria da malha de apoios', () => {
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

    adicionarResultadoAreaTributaria(resultados, laje, [] as AnaliseParedeConjunto[], 20);
    adicionarResultadosGeometriaPanos(resultados, laje);

    expect(resultados.map(({ rotulo }) => rotulo)).toEqual([
      'Área tributária atribuída aos apoios',
      'Panos e vão de referência',
    ]);
    expect(resultados[0].valor).toBe(
      'Parede principal: 20,00 m² · soma 20,00 m² / piso 20,00 m² · área conservada',
    );
    expect(resultados[1].valor).toContain('1 panos · vão máximo 4,00 m');
  });
});
