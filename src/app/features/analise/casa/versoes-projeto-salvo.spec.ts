import { mapearAnalise } from '../formulario-analise/mapear-analise';
import { mapearParedeAdicionalParaAnalise } from '../formulario-analise/analise-conjunto';
import { detectarMalhaApoiosLaje } from './apoios-laje-casa';
import type { ParedeAdicionalProjeto } from '../../../core/api/perfis-locais.service';
import type { ValoresFormularioAnalise } from '../formulario-analise/formulario-analise';
import { versoesProjetoSalvo } from './versoes-projeto-salvo-dados';

interface VersaoProjetoSalvo {
  numeroVersao: number;
  snapshot: {
    valores: Record<string, unknown>;
    paredesAdicionais: ParedeAdicionalProjeto[];
  };
}

const versoes: VersaoProjetoSalvo[] = [...versoesProjetoSalvo] as unknown as VersaoProjetoSalvo[];
const dimensoesEmMetrosPorVersao = new Map<
  number,
  { comprimento: number; altura: number; espessura: number; areaInfluencia: number }
>([
  [17, { comprimento: 8, altura: 2.8, espessura: 0.09, areaInfluencia: 48 }],
  [18, { comprimento: 4.468, altura: 2.364, espessura: 0.09, areaInfluencia: 8.936 }],
  [19, { comprimento: 8, altura: 2.8, espessura: 0.09, areaInfluencia: 48 }],
  [20, { comprimento: 4.468, altura: 2.364, espessura: 0.09, areaInfluencia: 8.936 }],
  [21, { comprimento: 8, altura: 2.8, espessura: 0.09, areaInfluencia: 48 }],
]);

describe('mapeamento das versões salvas do projeto de referência', () => {
  it.each(versoes.map((versao) => [versao.numeroVersao, versao]))(
    'preserva dimensões e associações da versão v%s ao montar os requests',
    (_numeroVersao, versao) => {
      const valores = versao.snapshot.valores;
      const material = String(valores['codigoMaterial'] ?? '');
      const principal = mapearAnalise(
        valores as unknown as ValoresFormularioAnalise,
        [],
        material,
        false,
      );
      const requestsParedes = versao.snapshot.paredesAdicionais.map((parede) =>
        mapearParedeAdicionalParaAnalise(parede, material),
      );
      const malha = detectarMalhaApoiosLaje(
        valores['comprimento'] as number,
        (valores['viga'] as Record<string, unknown>)['larguraLaje'] as number,
        versao.snapshot.paredesAdicionais,
        false,
        0.09,
      );
      // Valores em metros derivados manualmente dos números literais de cada snapshot.
      const esperado = dimensoesEmMetrosPorVersao.get(versao.numeroVersao)!;
      expect(principal.configuracao.comprimento).toBe(esperado.comprimento);
      expect(principal.configuracao.altura).toBe(esperado.altura);
      expect(principal.configuracao.espessura).toBe(esperado.espessura);
      expect(principal.configuracao.material).toBe(material);
      expect(principal.request.codigoMaterial).toBe(material);
      expect(principal.request.viga?.areaInfluenciaLaje).toBe(esperado.areaInfluencia);
      expect(requestsParedes).toHaveLength(versao.snapshot.paredesAdicionais.length);
      expect(
        requestsParedes.every(
          ({ request }, indice) =>
            request.comprimento > 0 &&
            request.altura > 0 &&
            request.espessura > 0 &&
            request.aberturas.length ===
              (versao.snapshot.paredesAdicionais[indice].aberturas ?? []).length,
        ),
      ).toBe(true);
      expect(malha).not.toBeNull();
      expect(malha?.maiorDesvioEncontro).toBeCloseTo(0, 8);
    },
  );
});
