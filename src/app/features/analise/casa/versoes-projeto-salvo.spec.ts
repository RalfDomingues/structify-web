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

function metros(valor: unknown, unidade: unknown): number {
  const divisor = unidade === 'cm' ? 100 : unidade === 'mm' ? 1000 : 1;
  return Number(valor ?? 0) / divisor;
}

describe('mapeamento das versões salvas do projeto de referência', () => {
  it.each(versoes.map(versao => [versao.numeroVersao, versao]))(
    'preserva dimensões e associações da versão v%s ao montar os requests',
    (_numeroVersao, versao) => {
      const valores = versao.snapshot.valores;
      const material = String(valores['codigoMaterial'] ?? '');
      const principal = mapearAnalise(valores as unknown as ValoresFormularioAnalise,
        [], material, false);
      const requestsParedes = versao.snapshot.paredesAdicionais.map(parede =>
        mapearParedeAdicionalParaAnalise(parede, material));
      const viga = valores['viga'] as Record<string, unknown>;
      const malha = detectarMalhaApoiosLaje(
        valores['comprimento'] as number,
        viga['larguraLaje'] as number,
        versao.snapshot.paredesAdicionais,
        false,
        0.09,
      );
      expect(principal.configuracao.comprimento).toBeCloseTo(
        metros(valores['comprimento'], valores['unidadeComprimento']), 8);
      expect(principal.configuracao.altura).toBeCloseTo(metros(valores['altura'], valores['unidadeAltura']), 8);
      expect(principal.configuracao.espessura).toBeCloseTo(metros(valores['espessura'], valores['unidadeEspessura']), 8);
      expect(principal.configuracao.material).toBe(material);
      expect(principal.request.codigoMaterial).toBe(material);
      expect(principal.request.viga?.areaInfluenciaLaje).toBeCloseTo(
        metros(valores['comprimento'], valores['unidadeComprimento'])
          * metros(viga['larguraLaje'], viga['unidadeLarguraLaje']), 8);
      expect(requestsParedes).toHaveLength(versao.snapshot.paredesAdicionais.length);
      expect(requestsParedes.every(({ request }, indice) => request.comprimento > 0
        && request.altura > 0 && request.espessura > 0
        && request.aberturas.length === (versao.snapshot.paredesAdicionais[indice].aberturas ?? []).length)).toBe(true);
      expect(malha).not.toBeNull();
      expect(malha?.maiorDesvioEncontro).toBeCloseTo(0, 8);
    },
  );
});
