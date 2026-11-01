import type { AnaliseGeometricaRequest } from '../../../core/api/analise-geometrica.models';
import type { SnapshotParedeProjeto } from '../../../core/api/perfis-locais.service';
import { criarParedesCasaDemonstracao } from './cenarios-formulario';
import { detectarMalhaApoiosLaje } from '../casa/apoios-laje-casa';
import type { ConfiguracaoAnalisada } from '../modelos-analise';
import {
  prepararAnaliseConjunto,
  prepararRequestReferenciaLaje,
} from './preparar-analise-conjunto';

describe('preparar análise do conjunto', () => {
  it('converte o comprimento salvo da parede principal para metros e preserva seu request ativo', () => {
    const snapshot: SnapshotParedeProjeto = {
      schemaVersion: 1,
      valores: { comprimento: 800, unidadeComprimento: 'cm' },
      aberturas: [],
    };
    const configuracao: ConfiguracaoAnalisada = {
      comprimento: 8,
      altura: 2.8,
      espessura: 0.09,
      material: 'Bloco cerâmico',
      portas: 0,
      janelas: 0,
      aberturas: [],
    };
    const request: AnaliseGeometricaRequest = {
      comprimento: 8,
      altura: 2.8,
      espessura: 0.09,
      codigoMaterial: 'BLOCO_CERAMICO',
      aberturas: [],
      viga: null,
      pilar: null,
    };

    const preparada = prepararAnaliseConjunto(snapshot, [], null, [], { configuracao, request });

    expect(preparada.requisicoes).toHaveLength(1);
    expect(preparada.requisicoes[0].parede).toMatchObject({
      inicioX: 0,
      inicioZ: 0,
      fimX: 8,
      fimZ: 0,
    });
    expect(preparada.principalRequest).toBe(request);
    expect(preparada.haLaje).toBe(false);
    expect(preparada.malhaApoios).toBeNull();
  });

  it('transfere os apoios da malha e o vão governante para o request da laje de concreto', () => {
    const paredes = criarParedesCasaDemonstracao('BLOCO_CERAMICO');
    const malha = detectarMalhaApoiosLaje(8, 6, paredes, false, 0.09);
    expect(malha).not.toBeNull();

    const request: AnaliseGeometricaRequest = {
      comprimento: 8,
      altura: 2.8,
      espessura: 0.09,
      codigoMaterial: 'BLOCO_CERAMICO',
      aberturas: [],
      pilar: null,
      viga: {
        largura: 0.19,
        fck: 25,
        cargaLajePorArea: 4,
        areaInfluenciaLaje: 48,
        vaoLaje: 6,
        espessuraLaje: 0.1,
        tipoUsoLaje: 'RESIDENCIAL_GERAL',
        sobrecargaPersonalizadaLaje: null,
        cargaAdicionalLinear: null,
        naturezaCargaAdicional: null,
      },
    };

    const efetivo = prepararRequestReferenciaLaje(request, malha!);

    expect(efetivo.posicoesApoiosIntermediarios).toEqual([4]);
    expect(efetivo.viga).toMatchObject({ vaoLaje: 3, areaInfluenciaLaje: 48 });
    expect(request.posicoesApoiosIntermediarios).toBeUndefined();
    expect(request.viga?.vaoLaje).toBe(6);
  });

  it('transfere a linha horizontal da malha para os apoios intermediários do piso de madeira', () => {
    const paredes = criarParedesCasaDemonstracao('TABUA_E_MATA_JUNTA');
    const malha = detectarMalhaApoiosLaje(8, 6, paredes, true, 0.09);
    expect(malha?.eixoHorizontalZ).toBe(-3);
    const request: AnaliseGeometricaRequest = {
      comprimento: 8,
      altura: 2.8,
      espessura: 0.09,
      codigoMaterial: 'TABUA_E_MATA_JUNTA',
      aberturas: [],
      viga: null,
      pilar: null,
      estruturaMadeira: {
        larguraPilar: 0.19,
        pisoSuperior: {
          profundidade: 6,
          espessura: 0.025,
          tipoUso: 'RESIDENCIAL_GERAL',
          sobrecargaPersonalizada: null,
        },
      },
    };

    const efetivo = prepararRequestReferenciaLaje(request, malha!);

    expect(efetivo.estruturaMadeira?.pisoSuperior?.apoiosIntermediarios).toEqual([3]);
    expect(request.estruturaMadeira?.pisoSuperior?.apoiosIntermediarios).toBeUndefined();
  });
});
