import type { SolicitacoesVigasCompartilhadasResponse } from '../../../core/api/analise-geometrica.models';
import type { PreparacaoVigasSuperiores } from '../../analise/casa/vigas-superiores-conjunto';
import { adicionarVigasSuperioresCompartilhadas } from './montar-vigas-superiores-compartilhadas';
import type { LajeCompartilhada } from './laje-compartilhada';
import type { CenaAnalise, ElementoCena } from './modelo-cena';

const esforco = { cargaTotal: 20, reacaoA: 10, reacaoB: 10, momentoMaximo: 12, cortanteMaximo: 10 };

function montarViga(
  estados: Array<{
    md: number | null;
    mrd: number | null;
    atende: boolean;
    estado?: string;
    versaoAntiga?: boolean;
  }>,
) {
  const elementos: ElementoCena[] = [];
  const preparacao = {
    vigas: [
      {
        identificador: 'viga-topo-1',
        nome: 'frente',
        x: 0,
        z: 0,
        comprimento: 8,
        eixo: 'Z',
        largura: 0.35,
        altura: 0.4,
        idParedeApoio: null,
        areaAtribuida: 12,
        vaos: estados.map((_, i) => ({
          identificador: `tramo-${i}`,
          inicio: i * 4,
          fim: (i + 1) * 4,
          area: 6,
        })),
      },
    ],
    acoesPorArea: { permanente: 4, variavel: 1.5, fck: 25 },
    request: null,
  } as PreparacaoVigasSuperiores;
  const solicitacoesVigasCompartilhadas = {
    tramos: estados.map((item, i) => ({
      identificador: `tramo-${i}`,
      permanente: esforco,
      variavel: esforco,
      total: esforco,
      resistenciaFlexao: {
        ...(item.versaoAntiga ? {} : { versaoMetodo: 'CA50_MD_DUAS_CAMADAS_1' }),
        estado: item.estado ?? 'CALCULADO_COMPARAVEL',
        perfil: 'PERFIL_PROPOSTO_CA50_CAAII',
        momentoSolicitanteKNm: item.md,
        momentoResistenteKNm: item.mrd,
        secaoAtende: item.atende,
        areaAcoMm2: 400,
        diametroBarrasMm: 10,
        quantidadeBarras: 4,
        camadas: 1,
        profundidadeEfetivaMm: 350,
        fcdMPa: 17.86,
        fydMPa: 434.78,
        areaMinimaMm2: 300,
        profundidadeLinhaNeutraMm: 30,
        cargaSolicitanteEquivalenteKN: null,
        limiteCargaEquivalenteKN: null,
        fonte: 'API',
        limitacoes: 'Modelo preliminar.',
      },
    })),
  } as SolicitacoesVigasCompartilhadasResponse;
  const laje = {
    comprimento: 8,
    profundidade: 6,
    espessura: 0.15,
    altura: 2.8,
    espessuraParede: 0.09,
    madeira: false,
    malhaApoios: { tipo: 'GRADE_INTERNA', panos: [{}, {}] },
    solicitacoesVigasCompartilhadas,
  } as unknown as LajeCompartilhada;

  adicionarVigasSuperioresCompartilhadas(
    elementos,
    [] as CenaAnalise['vinculos'],
    [],
    [],
    laje,
    2.8,
    preparacao,
    preparacao.acoesPorArea,
  );
  return elementos[0].resultados;
}

describe('comparação das vigas superiores por vão', () => {
  it('resume ação, esforços e área por vão e deixa o detalhamento na memória', () => {
    const resultados = montarViga([
      { md: 20, mrd: 35.76, atende: true },
      { md: 25, mrd: 35.76, atende: true },
    ]);
    const acao = resultados.find(
      (item) => item.rotulo === 'Ação característica equivalente por vão',
    );
    const esforcos = resultados.find(
      (item) => item.rotulo === 'Esforços característicos preliminares por vão',
    );
    const area = resultados.find((item) => item.rotulo === 'Área tributária geométrica');

    expect(acao?.valor).toBe('2 vãos · G 48,00 kN + Q 18,00 kN = 66,00 kN · q média 8,25 kN/m');
    expect(acao?.rastreabilidade.regra).toContain('vão 1: G 24,00 kN + Q 9,00 kN = 33,00 kN');
    expect(esforcos?.valor).toBe(
      '2 vãos · M máx. 12,00 kN·m · V máx. 10,00 kN · reação máx. 10,00 kN',
    );
    expect(esforcos?.rastreabilidade.regra).toContain('R_A,G 10,00 kN');
    expect(area?.valor).toBe('2 vãos · área total 12,00 m²');
    expect(area?.rastreabilidade.regra).toContain('vão 1 (0,00–4,00 m): 6,00 m²');
  });

  it('mostra na peça o mesmo consumo C25 incluído no montante global', () => {
    const resultados = montarViga([{ md: 20, mrd: 35.76, atende: true }]);
    expect(resultados.find((item) => item.rotulo === 'Volume geométrico de concreto')?.valor).toBe(
      '1,12 m³',
    );
    expect(
      resultados.find((item) => item.rotulo === 'Consumo de concreto por composição')?.valor,
    ).toBe('1.235,36 L');
  });
  it('descreve os dois panos reais na memória do apoio proposto', () => {
    const apoio = montarViga([{ md: 20, mrd: 35.76, atende: true }]).find(
      (item) => item.rotulo === 'Apoio proposto',
    );
    expect(apoio?.rastreabilidade.regra).toContain('2 panos');
    expect(apoio?.rastreabilidade.regra).not.toContain('quatro panos');
  });

  it('propaga a reprovação informada pela API em um dos dois vãos', () => {
    const resultados = montarViga([
      { md: 38, mrd: 35.76, atende: false },
      { md: 20, mrd: 35.76, atende: true },
    ]);
    expect(resultados.find((item) => item.rotulo === 'Carga solicitante')?.valor).toBe(
      'vão 1: 38,00 kN·m; vão 2: 20,00 kN·m',
    );
    expect(resultados.find((item) => item.rotulo === 'Limite resistente')).toMatchObject({
      valor: 'vão 1: 35,76 kN·m; vão 2: 35,76 kN·m',
      estadoVerificacao: 'NAO_ATENDIDO',
    });
  });

  it('propaga a aprovação informada pela API para todos os vãos calculados', () => {
    expect(
      montarViga([
        { md: 20, mrd: 35.76, atende: true },
        { md: 35.76, mrd: 35.76, atende: true },
      ]).find((item) => item.rotulo === 'Limite resistente')?.estadoVerificacao,
    ).toBe('ATENDIDO');
  });

  it('não publica aprovação nem falha quando a API não calculou uma seção', () => {
    const resultados = montarViga([
      { md: 20, mrd: 35.76, atende: true },
      { md: null, mrd: null, atende: false, estado: 'DADOS_INSUFICIENTES' },
    ]);
    const limite = resultados.find((item) => item.rotulo === 'Limite resistente');
    expect(resultados.find((item) => item.rotulo === 'Carga solicitante')?.valor).toBe(
      'vão 1: 20,00 kN·m; vão 2: Não calculado',
    );
    expect(limite?.valor).toBe('vão 1: 35,76 kN·m; vão 2: Não calculado');
    expect(limite?.estadoVerificacao).toBe('NAO_VERIFICADO');
  });

  it('mantém a reprovação conhecida mesmo quando outro vão não tem cálculo', () => {
    const limite = montarViga([
      { md: 38, mrd: 35.76, atende: false },
      { md: null, mrd: null, atende: false, estado: 'DADOS_INSUFICIENTES' },
    ]).find((item) => item.rotulo === 'Limite resistente');
    expect(limite?.valor).toBe('vão 1: 35,76 kN·m; vão 2: Não calculado');
    expect(limite?.estadoVerificacao).toBe('NAO_ATENDIDO');
  });

  it('não mostra como reprovação o limite calculado pela API antiga', () => {
    const resultados = montarViga([{ md: 142.92, mrd: 47.6, atende: false, versaoAntiga: true }]);
    const limite = resultados.find((item) => item.rotulo === 'Limite resistente');
    expect(resultados.find((item) => item.rotulo === 'Carga solicitante')?.valor).toBe(
      'vão 1: 142,92 kN·m',
    );
    expect(limite?.valor).toBe('vão 1: Não calculado (atualizar API)');
    expect(limite?.estadoVerificacao).toBe('NAO_VERIFICADO');
    expect(limite?.rastreabilidade.regra).toContain('reinicie a API');
  });
});
