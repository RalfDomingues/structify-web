import { consolidarMateriaisConjunto, resumirConjunto, semDistribuirCargaDaLaje, type AnaliseParedeConjunto } from './analise-conjunto';

describe('resumo do conjunto', () => {
  it('retira cargas de laje e piso das análises individuais sem retirar a viga', () => {
    const concreto = semDistribuirCargaDaLaje({ comprimento: 8, altura: 2.8,
      espessura: .09, codigoMaterial: 'BLOCO_CERAMICO', aberturas: [], pilar: null,
      viga: { largura: .6, fck: 25, cargaLajePorArea: 4, areaInfluenciaLaje: 48,
        vaoLaje: 6, espessuraLaje: .1, tipoUsoLaje: 'RESIDENCIAL_GERAL',
        sobrecargaPersonalizadaLaje: null, cargaAdicionalLinear: null, naturezaCargaAdicional: null } });
    expect(concreto.viga).toMatchObject({ largura: .6, fck: 25,
      cargaLajePorArea: null, areaInfluenciaLaje: null, vaoLaje: null });
    const madeira = semDistribuirCargaDaLaje({ comprimento: 8, altura: 2.8,
      espessura: .1, codigoMaterial: 'TABUA_E_MATA_JUNTA', aberturas: [], viga: null,
      estruturaMadeira: { larguraPilar: .19, pisoSuperior: { profundidade: 6,
        espessura: .025, tipoUso: 'RESIDENCIAL_GERAL', sobrecargaPersonalizada: null } } });
    expect(madeira.estruturaMadeira?.pisoSuperior).toBeNull();
  });
  it('soma áreas e materiais da API sem misturar unidades', () => {
    const analises = [
      { id: null, rotulo: 'Parede principal', resultado: {
        areaBruta: 20, areaLiquida: 17, areaAberturas: 3,
        consolidacaoMateriais: { totais: [
          { material: 'Bloco', unidade: 'un', quantidade: 100 },
          { material: 'Argamassa', unidade: 'm³', quantidade: 0.2 },
        ] },
      } },
      { id: 1, rotulo: 'Parede 1', resultado: {
        areaBruta: 10, areaLiquida: 9, areaAberturas: 1,
        consolidacaoMateriais: { totais: [
          { material: 'Bloco', unidade: 'un', quantidade: 50 },
          { material: 'Argamassa', unidade: 'L', quantidade: 100 },
        ] },
      } },
    ] as unknown as AnaliseParedeConjunto[];
    expect(resumirConjunto(analises)).toEqual({ areaBruta: 30, areaLiquida: 26,
      areaAberturas: 4, materiais: [
        { material: 'Bloco', unidade: 'un', quantidade: 150 },
        { material: 'Argamassa', unidade: 'm³', quantidade: 0.2 },
        { material: 'Argamassa', unidade: 'L', quantidade: 100 },
      ] });
  });
  it('leva as parcelas de todas as paredes ao quantitativo final com origem rastreável', () => {
    const analises = [
      { id: null, rotulo: 'Parede principal', resultado: { consolidacaoMateriais: {
        totais: [{ material: 'Bloco', unidade: 'un', quantidade: 100,
          parcelas: [{ origem: 'Vedação', quantidade: 100, memoriaCalculo: 'A', fonte: 'API', politicaPerdas: '5%' }] }],
        volumesSemComposicao: [], limitacao: 'Sem laje compartilhada' } } },
      { id: 1, rotulo: 'Parede 1', resultado: { consolidacaoMateriais: {
        totais: [{ material: 'Bloco', unidade: 'un', quantidade: 50,
          parcelas: [{ origem: 'Vedação', quantidade: 50, memoriaCalculo: 'B', fonte: 'API', politicaPerdas: '5%' }] }],
        volumesSemComposicao: [], limitacao: 'Sem laje compartilhada' } } },
    ] as unknown as AnaliseParedeConjunto[];
    const consolidacao = consolidarMateriaisConjunto(analises);
    expect(consolidacao?.totais[0].quantidade).toBe(150);
    expect(consolidacao?.totais[0].parcelas.map(parcela => parcela.origem))
      .toEqual(['Parede principal · Vedação', 'Parede 1 · Vedação']);
    expect(consolidacao?.limitacao).toBe('Sem laje compartilhada');
  });
});
