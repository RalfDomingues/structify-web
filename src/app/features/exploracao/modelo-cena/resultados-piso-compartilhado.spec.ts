import type { PreparacaoVigasSuperiores } from '../../analise/casa/vigas-superiores-conjunto';
import type { MalhaApoiosLaje } from '../../analise/casa/apoios-laje-casa';
import type { ElementoCena } from './modelo-cena';
import type { LajeCompartilhada } from './laje-compartilhada';
import type { ResultadoVigasCompartilhadas } from './montar-vigas-superiores-compartilhadas';
import { adicionarResultadosPisoCompartilhado } from './resultados-piso-compartilhado';

describe('adicionarResultadosPisoCompartilhado', () => {
  const laje: LajeCompartilhada = {
    comprimento: 8,
    profundidade: 6,
    espessura: 0.1,
    altura: 2.8,
    espessuraParede: 0.1,
    madeira: false,
    malhaApoios: {
      tipo: 'PERIMETRO',
      largura: 8,
      profundidade: 6,
      eixoVerticalX: null,
      eixoHorizontalZ: null,
      vaoMaximo: 6,
      maiorDesvioEncontro: 0,
      areasPorParede: new Map([[null, 48]]),
      areasPorParedeMadeira: new Map(),
      apoiosIntermediariosPorParede: new Map(),
      linhasApoio: [],
      panos: [
        { largura: 8, profundidade: 6, area: 48, inicioX: 0, inicioZ: -6, eixoBarrotes: 'Z' },
      ],
    } as MalhaApoiosLaje,
  };

  function resultadoConservacao(
    atribuicao: ResultadoVigasCompartilhadas,
    acoes: NonNullable<PreparacaoVigasSuperiores['acoesPorArea']>,
  ): string | undefined {
    const piso = {
      id: 'laje-compartilhada',
      tipo: 'LAJE',
      rotulo: 'Laje',
      posicao: { x: 0, y: 0, largura: 0, altura: 0 },
      resultados: [],
    } as ElementoCena;
    adicionarResultadosPisoCompartilhado(piso, laje, [], [], 48, null, atribuicao, acoes);
    return piso.resultados.find(
      (resultado) => resultado.rotulo === 'Conservação geométrica das ações nos vãos superiores',
    )?.valor;
  }

  it('confirma a conservação de área e resultantes G/Q com intensidades independentes', () => {
    const atribuicao: ResultadoVigasCompartilhadas = {
      areaAtribuidaPorVaos: 48,
      permanenteAtribuidaPorVaos: 12,
      variavelAtribuidaPorVaos: 18,
      descricaoReacoesAgrupadas: null,
    };

    // 8 × 6 = 48 m²; 0,25 × 48 = 12 kN (G); 0,375 × 48 = 18 kN (Q).
    expect(resultadoConservacao(atribuicao, { permanente: 0.25, variavel: 0.375, fck: 25 })).toBe(
      'Área 48,00 / 48,00 m² · G 12,00 / 12,00 kN · Q 18,00 / 18,00 kN · resultantes conservadas',
    );
  });

  it('sinaliza divergência quando Q não fecha apesar da área e de G conservarem', () => {
    const atribuicao: ResultadoVigasCompartilhadas = {
      areaAtribuidaPorVaos: 48,
      permanenteAtribuidaPorVaos: 12,
      variavelAtribuidaPorVaos: 17.99,
      descricaoReacoesAgrupadas: null,
    };

    // O desvio de 0,01 kN excede a tolerância absoluta usada para área 48 m².
    expect(resultadoConservacao(atribuicao, { permanente: 0.25, variavel: 0.375, fck: 25 })).toBe(
      'Área 48,00 / 48,00 m² · G 12,00 / 12,00 kN · Q 17,99 / 18,00 kN · divergência na atribuição',
    );
  });
});
