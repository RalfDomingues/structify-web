import { avaliarConjunto } from '../resultados-analise/avaliacao-conjunto';
import { mapearAnalise } from '../formulario-analise/mapear-analise';
import { mapearParedeAdicionalParaAnalise } from '../formulario-analise/analise-conjunto';
import type { AnaliseParedeConjunto } from '../formulario-analise/analise-conjunto';
import type { CenaAnalise } from '../../exploracao/modelo-cena/modelo-cena';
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

function criarAnaliseAprovada(id: number | null, material: string): AnaliseParedeConjunto {
  return {
    id,
    rotulo: id === null ? 'Parede principal' : `Parede ${id}`,
    funcao: 'APOIO',
    configuracao: { material } as AnaliseParedeConjunto['configuracao'],
    resultado: { avaliacaoConfiguracao: {
      estado: 'CONFIGURACAO_COERENTE', titulo: 'Configuração coerente',
      resumo: 'Todos os filtros de pré-dimensionamento aplicáveis foram atendidos.',
      impedimentos: [], ressalvas: [], criteriosAtendidos: ['Filtros aplicáveis atendidos'],
    } } as unknown as AnaliseParedeConjunto['resultado'],
  };
}

describe('versões salvas do projeto de referência', () => {
  it.each(versoes.map(versao => [versao.numeroVersao, versao]))(
    'mantém a versão v%s coerente quando as análises passam pelos filtros aplicáveis',
    (_numeroVersao, versao) => {
      const valores = versao.snapshot.valores;
      const material = String(valores['codigoMaterial'] ?? '');
      const principal = mapearAnalise(valores as unknown as ValoresFormularioAnalise,
        [], material, false);
      const requestsParedes = versao.snapshot.paredesAdicionais.map(parede =>
        mapearParedeAdicionalParaAnalise(parede, material));
      const analises = [criarAnaliseAprovada(null, material), ...versao.snapshot.paredesAdicionais
        .map(parede => criarAnaliseAprovada(parede.id, material))];
      const viga = valores['viga'] as Record<string, unknown>;
      const malha = detectarMalhaApoiosLaje(
        valores['comprimento'] as number,
        viga['larguraLaje'] as number,
        versao.snapshot.paredesAdicionais,
        false,
        0.09,
      );
      const cena = {
        elementos: [
          { id: 'principal:parede', tipo: 'PAREDE', rotulo: 'Parede principal', resultados: [] },
          ...versao.snapshot.paredesAdicionais.map(parede => ({
            id: `${parede.id}:parede`, tipo: 'PAREDE', rotulo: `Parede ${parede.id}`, resultados: [],
          })),
          { id: 'laje-compartilhada', tipo: 'LAJE', rotulo: 'Laje compartilhada', resultados: [] },
          { id: 'viga-topo-1', tipo: 'VIGA', rotulo: 'Viga superior 1', resultados: [] },
        ],
      } as unknown as CenaAnalise;

      const avaliacao = avaliarConjunto(analises, cena);

      expect(analises).toHaveLength(versao.snapshot.paredesAdicionais.length + 1);
      expect(principal.request.viga?.areaInfluenciaLaje).toBeCloseTo(
        principal.configuracao.comprimento * (principal.configuracao.larguraLaje ?? 0), 8);
      expect(requestsParedes).toHaveLength(versao.snapshot.paredesAdicionais.length);
      expect(requestsParedes.every(({ request }) => request.comprimento > 0
        && request.altura > 0 && request.espessura > 0)).toBe(true);
      expect(malha).not.toBeNull();
      expect(malha?.maiorDesvioEncontro).toBeCloseTo(0, 8);
      expect(avaliacao.estado).toBe('CONFIGURACAO_COERENTE');
      expect(avaliacao.secoes.every(secao => secao.impedimentos.length === 0
        && secao.ressalvas.length === 0)).toBe(true);
    },
  );
});
