import type { AnaliseGeometricaResponse } from '../../../core/api/analise-geometrica.models';
import type { ParedeAdicionalProjeto } from '../../../core/api/perfis-locais.service';
import type { AnaliseParedeConjunto } from '../../analise/formulario-analise/analise-conjunto';
import { montarConjuntoCena } from './montar-conjunto-cena';

describe('cena de análise do conjunto', () => {
  it('posiciona resultados por parede e inclui uma única laje compartilhada', () => {
    const resultado = { areaLiquida: 20, memoriaCalculoAberturas: 'área líquida',
      estimativaMaterial: { quantidade: 100, unidade: 'un', aplicavel: true,
        memoriaCalculo: 'estimativa', componentes: [] }, resultadosRegrasTecnicas: [],
    } as unknown as AnaliseGeometricaResponse;
    const configuracao = { comprimento: 8, altura: 2.8, espessura: .09,
      material: 'Bloco cerâmico', portas: 0, janelas: 0, aberturas: [] };
    const analises = [
      { id: null, rotulo: 'Parede principal', configuracao, resultado },
      { id: 1, rotulo: 'Parede 1', configuracao: { ...configuracao, comprimento: 6 }, resultado },
    ] as AnaliseParedeConjunto[];
    const paredes = [{ id: 1, eixo: 'X', inicioX: 8, inicioZ: 0,
      fimX: 8, fimZ: -6 }] as ParedeAdicionalProjeto[];
    const cena = montarConjuntoCena(analises, paredes, { comprimento: 8,
      profundidade: 6, espessura: .1, altura: 2.8, espessuraParede: .09, madeira: false });
    expect(cena.modeloConjunto).toBe(true);
    expect(cena.elementos.filter(elemento => elemento.tipo === 'LAJE')).toHaveLength(1);
    expect(cena.elementos.find(elemento => elemento.id === '1:parede')?.transformacaoConjunto)
      .toEqual({ x: 8, z: 0, rotacaoY: Math.PI / 2 });
    expect(cena.elementos.find(elemento => elemento.id === 'laje-compartilhada')?.resultados[0].valor)
      .toBe('48,00 m²');
  });
  it('desenha barrotes do piso compartilhado de madeira sem atribuir cargas', () => {
    const resultado = { areaLiquida: 10, memoriaCalculoAberturas: '', resultadosRegrasTecnicas: [],
      casaAraucaria: { paineis: [], inventarioEstrutura: { pecas: [] },
        solicitacoes: {} } } as unknown as AnaliseGeometricaResponse;
    const configuracao = { comprimento: 8, altura: 2.8, espessura: .1,
      material: 'Madeira', portas: 0, janelas: 0, aberturas: [] };
    const cena = montarConjuntoCena([{ id: null, rotulo: 'Parede principal', configuracao,
      resultado }] as AnaliseParedeConjunto[], [], { comprimento: 8,
      profundidade: 6, espessura: .025, altura: 2.8, espessuraParede: .1, madeira: true });
    const barrotes = cena.elementos.filter(elemento => elemento.id.startsWith('barrote-compartilhado-'));
    expect(barrotes).toHaveLength(16);
    expect(barrotes[0].geometriaEspacial).toMatchObject({ comprimento: .08, altura: .2,
      profundidade: 6, x: .21 });
    expect(barrotes[0].resultados[0].rastreabilidade.limitacao)
      .toContain('Sem distribuição de cargas');
    expect(cena.parcelasCarga).toHaveLength(0);
  });
});
