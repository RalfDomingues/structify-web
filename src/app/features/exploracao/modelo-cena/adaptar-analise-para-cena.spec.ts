import { AnaliseGeometricaResponse } from '../../../core/api/analise-geometrica.models';
import { adaptarAnaliseParaCena } from './adaptar-analise-para-cena';
import { criarResultadosParede } from './resultados-parede';
import { alocarMaterialPaineis } from './alocar-material-paineis';
import { auditarCamposCena } from './auditar-campos-cena';

describe('adaptarAnaliseParaCena', () => {
  it('usa no modelo a espessura efetiva informada pela API', () => {
    const analise = criarAnaliseCompleta();
    analise.estimativaMaterial.espessuraReferenciaMetros = 0.14;
    const cena = adaptarAnaliseParaCena(
      {
        comprimento: 8,
        altura: 2.8,
        espessura: 0.13,
        material: 'Bloco cerâmico',
        portas: 0,
        janelas: 0,
        areaLaje: 0,
        comprimentoLaje: 0,
        larguraLaje: 0,
        espessuraLaje: 0,
        aberturas: [],
      },
      analise,
    );

    expect(
      cena.elementos.find((elemento) => elemento.id === 'parede')?.geometriaEspacial,
    ).toMatchObject({ z: -0.07, profundidade: 0.14 });
  });

  it('adiciona geometria espacial da parede, do vazio, da viga, do pilar e da faixa de laje sem alterar resultados', () => {
    const analise = criarAnaliseCompleta();
    const cena = adaptarAnaliseParaCena(
      {
        comprimento: 8,
        altura: 2.8,
        espessura: 0.09,
        material: 'Bloco cerâmico',
        portas: 1,
        janelas: 1,
        areaLaje: 8,
        comprimentoLaje: 4,
        larguraLaje: 2,
        espessuraLaje: 0.1,
        aberturas: [
          { tipo: 'PORTA', largura: 0.9, altura: 2.1, quantidade: 1, centroHorizontal: 4.7 },
          {
            tipo: 'JANELA',
            largura: 1.2,
            altura: 1,
            quantidade: 1,
            centroHorizontal: 2,
            distanciaPiso: 0.9,
          },
        ],
      },
      analise,
    );
    expect(auditarCamposCena(cena)).toEqual([]);
    const geometria = (id: string) =>
      cena.elementos.find((elemento) => elemento.id === id)?.geometriaEspacial;

    expect(geometria('parede')).toEqual({
      x: 0,
      y: 0,
      z: -0.045,
      comprimento: 8,
      altura: 2.8,
      profundidade: 0.09,
      esquematica: false,
    });
    expect(geometria('porta-1')).toEqual({
      x: 4.25,
      y: 0,
      z: -0.045,
      comprimento: 0.9,
      altura: 2.1,
      profundidade: 0.09,
      esquematica: false,
    });
    expect(geometria('janela-2')).toEqual({
      x: 1.4,
      y: 0.9,
      z: -0.045,
      comprimento: 1.2,
      altura: 1,
      profundidade: 0.09,
      esquematica: false,
    });
    expect(geometria('viga-1')).toMatchObject({
      x: 0,
      y: -0.8,
      comprimento: 8,
      altura: 0.8,
      profundidade: 0.12,
      esquematica: false,
    });
    expect(geometria('pilar-1')).toMatchObject({
      y: 0,
      altura: 2.8,
      profundidade: 0.19,
      esquematica: false,
    });
    expect(geometria('laje')).toMatchObject({
      x: 0,
      z: -0.045 - 2,
      comprimento: 8,
      altura: 0.1,
      profundidade: 2,
      esquematica: true,
    });
    expect(geometria('laje')?.y).toBeCloseTo(2.7);
    expect(cena.elementos.find((elemento) => elemento.id === 'laje')?.posicao).toEqual({
      x: 8,
      y: 2,
      largura: 84,
      altura: 12,
    });
    expect(
      cena.elementos.find((elemento) => elemento.id === 'porta-1')?.resultados[0].valor,
    ).toContain('90 cm');
  });

  it.each([
    ['MODELO TEORICO CONDICIONAL', 7.705, true],
    ['REFERENCIA BRUTA FORA DA FAIXA DE ESBELTEZ', 79.9474, false],
    ['ESTIMATIVA PARAMETRICA', 39.9013, false],
    ['DADOS INSUFICIENTES', null, false],
  ] as const)(
    'padroniza o título do limite da parede para %s',
    (confiabilidade, valor, madeira) => {
      const analise = criarAnaliseCompleta();
      analise.resultadosRegrasTecnicas[1] = {
        ...analise.resultadosRegrasTecnicas[1],
        valor,
        confiabilidadeRegra: confiabilidade,
      };
      const vedacao = madeira
        ? {
            areaTabuas: 10,
            metrosMataJuntas: 30,
            volumeTabuas: 0.25,
            volumeMataJuntas: 0.02,
            volumeTotal: 0.27,
            pesoProprio: 1.45,
            cargaLinearMedia: 0.36,
            memoriaCalculo: '',
            fonte: '',
            limitacoes: '',
          }
        : null;
      const resultados = criarResultadosParede(
        {
          comprimento: 4,
          altura: 2.8,
          espessura: madeira ? 0.1 : 0.09,
          material: madeira ? 'Casa de Araucária' : 'Bloco cerâmico',
          portas: 0,
          janelas: 0,
        },
        analise,
        0,
        4,
        true,
        vedacao,
      );
      expect(resultados.filter((r) => r.rotulo === 'Limite resistente')).toHaveLength(1);
      expect(
        resultados.filter((r) =>
          /Limite axial|Resistência axial|Limite resistente da vedação/.test(r.rotulo),
        ),
      ).toHaveLength(0);
    },
  );
  it('reproduz os valores dos painéis da fachada demonstrativa sem confundir carga e limite', () => {
    const analise = criarAnaliseCompleta();
    const resistencia = analise.resultadosRegrasTecnicas[1];
    analise.resultadosRegrasTecnicas[0] = {
      ...analise.resultadosRegrasTecnicas[0],
      codigoRegra: 'CARGA_LINEAR_MADEIRA_001',
      valor: 0.3268,
    };
    analise.resultadosRegrasTecnicas[1] = {
      ...resistencia,
      valor: 7.705,
      confiabilidadeRegra: 'MODELO TEORICO CONDICIONAL',
    };
    const configuracaoMadeira = {
      comprimento: 8,
      altura: 2.8,
      espessura: 0.1,
      material: 'Casa de Araucária',
      portas: 1,
      janelas: 2,
      aberturas: [
        {
          tipo: 'JANELA' as const,
          largura: 1.2,
          altura: 1.2,
          quantidade: 1,
          centroHorizontal: 1.775,
          distanciaPiso: 0.8,
        },
        {
          tipo: 'PORTA' as const,
          largura: 0.9,
          altura: 2.1,
          quantidade: 1,
          centroHorizontal: 4.697,
        },
        {
          tipo: 'JANELA' as const,
          largura: 1.2,
          altura: 1.2,
          quantidade: 1,
          centroHorizontal: 6.3,
          distanciaPiso: 0.8,
        },
      ],
    };
    const perfilMadeira = {
      memoriaCalculo: 'Inventário do painel.',
      fonte: 'Batista.',
      limitacoes: 'Hipótese.',
    };
    const madeira1 = criarResultadosParede(configuracaoMadeira, analise, 0.19, 3.905, true, {
      ...perfilMadeira,
      areaTabuas: 8.962,
      metrosMataJuntas: 63.2,
      quantidadeTabuas: 11,
      quantidadeMataJuntas: 34,
      volumeTabuas: 0.22405,
      volumeMataJuntas: 0.045504,
      volumeTotal: 0.269554,
      pesoProprio: 1.454378607,
      cargaLinearMedia: 0.36359465175,
    });
    const madeira2 = criarResultadosParede(configuracaoMadeira, analise, 4.095, 7.81, true, {
      ...perfilMadeira,
      areaTabuas: 7.072,
      metrosMataJuntas: 53,
      quantidadeTabuas: 9,
      quantidadeMataJuntas: 32,
      volumeTabuas: 0.1768,
      volumeMataJuntas: 0.03816,
      volumeTotal: 0.21496,
      pesoProprio: 1.15981668,
      cargaLinearMedia: 0.28995417,
    });
    const porRotulo = (resultados: typeof madeira1, rotulo: string) =>
      resultados.find((r) => r.rotulo === rotulo);
    const rotuloMadeira = 'Limite resistente';
    expect(porRotulo(madeira1, rotuloMadeira)?.valor).toBe('7,71 kN/m');
    expect(porRotulo(madeira2, rotuloMadeira)?.valor).toBe(
      porRotulo(madeira1, rotuloMadeira)?.valor,
    );
    expect(porRotulo(madeira2, rotuloMadeira)?.interpretacao).toContain('comum aos painéis');
    expect(porRotulo(madeira1, 'Carga solicitante')?.valor).toBe('0,37 kN/m');
    expect(porRotulo(madeira2, 'Carga solicitante')?.valor).toBe('0,29 kN/m');
    expect(porRotulo(madeira1, 'Peso próprio total da vedação')?.valor).toBe('1,46 kN');
    expect(porRotulo(madeira2, 'Peso próprio total da vedação')?.valor).toBe('1,16 kN');

    analise.resultadosRegrasTecnicas[0] = {
      ...analise.resultadosRegrasTecnicas[0],
      codigoRegra: 'CARGA_LINEAR_PAREDE_001',
      valor: 1.542625,
    };
    analise.resultadosRegrasTecnicas[1] = {
      ...resistencia,
      valor: 79.9539,
      confiabilidadeRegra: 'REFERENCIA BRUTA FORA DA FAIXA DE ESBELTEZ',
    };
    const configuracaoAlvenaria = {
      ...configuracaoMadeira,
      espessura: 0.09,
      material: 'Bloco cerâmico',
    };
    const alvenaria1 = criarResultadosParede(
      configuracaoAlvenaria,
      analise,
      0,
      4,
      true,
      null,
      undefined,
      1.708,
    );
    const alvenaria2 = criarResultadosParede(
      configuracaoAlvenaria,
      analise,
      4,
      8,
      true,
      null,
      undefined,
      1.37725,
    );
    const rotuloAlvenaria = 'Limite resistente';
    expect(porRotulo(alvenaria1, rotuloAlvenaria)?.valor).toBe('79,96 kN/m');
    expect(porRotulo(alvenaria2, rotuloAlvenaria)?.valor).toBe(
      porRotulo(alvenaria1, rotuloAlvenaria)?.valor,
    );
    expect(porRotulo(alvenaria2, rotuloAlvenaria)?.interpretacao).toContain('comum aos painéis');
    expect(porRotulo(alvenaria1, 'Carga solicitante')?.valor).toBe('2,40 kN/m');
    expect(porRotulo(alvenaria2, 'Carga solicitante')?.valor).toBe('1,93 kN/m');
    expect(porRotulo(alvenaria1, 'Peso próprio total da vedação')?.valor).toBe('6,84 kN');
    expect(porRotulo(alvenaria2, 'Peso próprio total da vedação')?.valor).toBe('5,51 kN');
  });
  it('reconcilia blocos inteiros com as aberturas e peças locais de cada painel', () => {
    const analise = criarAnaliseCompleta();
    analise.areaLiquida = 17.63;
    analise.estimativaMaterial = { ...analise.estimativaMaterial, quantidade: 477, unidade: 'un' };
    const peca = {
      indiceAbertura: 1,
      tipoAbertura: 'JANELA' as const,
      tipoElemento: 'VERGA' as const,
      inicioHorizontal: 1.075,
      fimHorizontal: 2.475,
      base: 2.1,
      topo: 2.2,
      comprimento: 1.4,
      altura: 0.1,
      espessuraAdotada: 0.09,
      traspasse: 0.1,
      aplicavel: true,
      cabeNaParede: true,
      estadoVerificacaoEstrutural: 'NAO_VERIFICADO',
      memoriaCalculo: '',
      fonte: '',
      limitacoes: '',
    };
    analise.elementosVao = [
      peca,
      {
        ...peca,
        tipoElemento: 'CONTRAVERGA',
        inicioHorizontal: 0.775,
        fimHorizontal: 2.775,
        comprimento: 2,
      },
      {
        ...peca,
        indiceAbertura: 2,
        tipoAbertura: 'PORTA',
        inicioHorizontal: 4.147,
        fimHorizontal: 5.247,
        comprimento: 1.1,
      },
      { ...peca, indiceAbertura: 3, inicioHorizontal: 5.6, fimHorizontal: 7, comprimento: 1.4 },
      {
        ...peca,
        indiceAbertura: 3,
        tipoElemento: 'CONTRAVERGA',
        inicioHorizontal: 5.3,
        fimHorizontal: 7.3,
        comprimento: 2,
      },
    ];
    const configuracao = {
      comprimento: 8,
      altura: 2.8,
      espessura: 0.09,
      material: 'Bloco cerâmico',
      portas: 1,
      janelas: 2,
      aberturas: [
        {
          tipo: 'JANELA' as const,
          largura: 1.2,
          altura: 1.2,
          quantidade: 1,
          centroHorizontal: 1.775,
          distanciaPiso: 0.8,
        },
        {
          tipo: 'PORTA' as const,
          largura: 0.9,
          altura: 2.1,
          quantidade: 1,
          centroHorizontal: 4.697,
        },
        {
          tipo: 'JANELA' as const,
          largura: 1.2,
          altura: 1.2,
          quantidade: 1,
          centroHorizontal: 6.3,
          distanciaPiso: 0.8,
        },
      ],
    };
    const paineis = [
      { indice: 1, inicio: 0, fim: 4, comprimento: 4, resultadoViga: null },
      { indice: 2, inicio: 4, fim: 8, comprimento: 4, resultadoViga: null },
    ];
    const quantidades = alocarMaterialPaineis(configuracao, analise, paineis);
    expect(quantidades).toEqual([267, 210]);
    expect(quantidades.reduce((soma, quantidade) => soma + quantidade, 0)).toBe(477);
    const painel1 = criarResultadosParede(configuracao, analise, 0, 4, true, null, quantidades[0]);
    const painel2 = criarResultadosParede(configuracao, analise, 4, 8, true, null, quantidades[1]);
    expect(painel1.find((r) => r.rotulo === 'Material estimado')?.valor).toBe('267 un');
    expect(painel2.find((r) => r.rotulo === 'Material estimado')?.valor).toBe('210 un');
    analise.distribuicaoEstrutural = {
      ...analise.distribuicaoEstrutural!,
      quantidadePaineis: 2,
      quantidadePilares: 0,
      paineis,
      pilares: [],
    };
    const cena = adaptarAnaliseParaCena(configuracao, analise);
    expect(
      cena.elementos
        .find((e) => e.id === 'painel-1')
        ?.resultados.find((r) => r.rotulo === 'Material estimado')?.valor,
    ).toBe('267 un');
    expect(
      cena.elementos
        .find((e) => e.id === 'painel-2')
        ?.resultados.find((r) => r.rotulo === 'Material estimado')?.valor,
    ).toBe('210 un');
  });
  it('usa a carga de alvenaria específica de cada viga na parede exibida', () => {
    const analise = criarAnaliseCompleta();
    analise.resultadosRegrasTecnicas[0] = {
      ...analise.resultadosRegrasTecnicas[0],
      valor: 1.542625,
    };
    analise.resultadosRegrasTecnicas[1] = {
      ...analise.resultadosRegrasTecnicas[1],
      valor: 79.9474,
    };
    const base = analise.distribuicaoEstrutural!.paineis[0];
    const viga = base.resultadoViga!;
    const painel = (indice: number, carga: number) => ({
      ...base,
      indice,
      inicio: (indice - 1) * 4,
      fim: indice * 4,
      comprimento: 4,
      resultadoViga: {
        ...viga,
        vao: 4,
        parcelasCarga: viga.parcelasCarga.map((parcela) =>
          parcela.codigo === 'PAREDE' ? { ...parcela, valor: carga } : parcela,
        ),
      },
    });
    analise.distribuicaoEstrutural = {
      ...analise.distribuicaoEstrutural!,
      quantidadePaineis: 2,
      quantidadePilares: 0,
      paineis: [painel(1, 1.708), painel(2, 1.37725)],
      pilares: [],
    };
    const cena = adaptarAnaliseParaCena(
      {
        comprimento: 8,
        altura: 2.8,
        espessura: 0.09,
        material: 'Bloco cerâmico',
        portas: 1,
        janelas: 2,
        aberturas: [
          {
            tipo: 'JANELA',
            largura: 1.2,
            altura: 1.2,
            quantidade: 1,
            centroHorizontal: 1.775,
            distanciaPiso: 0.8,
          },
          { tipo: 'PORTA', largura: 0.9, altura: 2.1, quantidade: 1, centroHorizontal: 4.697 },
          {
            tipo: 'JANELA',
            largura: 1.2,
            altura: 1.2,
            quantidade: 1,
            centroHorizontal: 6.3,
            distanciaPiso: 0.8,
          },
        ],
      },
      analise,
    );
    const resultado = (indice: number, rotulo: string) =>
      cena.elementos
        .find((elemento) => elemento.id === `painel-${indice}`)
        ?.resultados.find((item) => item.rotulo === rotulo)?.valor;
    expect(resultado(1, 'Carga solicitante')).toBe('2,40 kN/m');
    expect(resultado(2, 'Carga solicitante')).toBe('1,93 kN/m');
    expect(resultado(1, 'Peso próprio total da vedação')).toBe('6,84 kN');
    expect(resultado(2, 'Peso próprio total da vedação')).toBe('5,51 kN');
    expect(resultado(1, 'Limite resistente')).toBe(resultado(2, 'Limite resistente'));
  });
  it('mostra o novo limite enviado pela API quando a espessura altera a bitola da tábua', () => {
    const analise = criarAnaliseCompleta();
    analise.resultadosRegrasTecnicas = [
      {
        ...analise.resultadosRegrasTecnicas[0],
        codigoRegra: 'CARGA_LINEAR_MADEIRA_001',
        valor: 0.229,
      },
      {
        ...analise.resultadosRegrasTecnicas[1],
        valor: 7.705,
        confiabilidadeRegra: 'MODELO TEORICO CONDICIONAL',
      },
    ];
    const vedacao = {
      areaTabuas: 5.7,
      metrosMataJuntas: 38,
      volumeTabuas: 0.1425,
      volumeMataJuntas: 0.02736,
      volumeTotal: 0.16986,
      pesoProprio: 0.916,
      cargaLinearMedia: 0.229,
      memoriaCalculo: 'Inventário.',
      fonte: 'Perfil físico de tábua.',
      limitacoes: 'Perfil de referência.',
    };
    const configuracao = {
      comprimento: 4,
      altura: 2.8,
      espessura: 0.1,
      material: 'Casa de Araucária',
      portas: 0,
      janelas: 0,
    };
    const dez = criarResultadosParede(configuracao, analise, 0, 4, true, vedacao);
    const analiseQuinze = {
      ...analise,
      resultadosRegrasTecnicas: analise.resultadosRegrasTecnicas.map((regra) =>
        regra.codigoRegra === 'RESISTENCIA_PAREDE_001' ? { ...regra, valor: 26.0044 } : regra,
      ),
    };
    const quinze = criarResultadosParede(
      { ...configuracao, espessura: 0.15 },
      analiseQuinze,
      0,
      4,
      true,
      vedacao,
    );
    const limite = (resultados: typeof dez) =>
      resultados.find((item) => item.rotulo === 'Limite resistente');

    expect(limite(dez)?.valor).toBe('7,71 kN/m');
    expect(limite(quinze)?.valor).toBe('26,01 kN/m');
    expect(quinze.find((item) => item.rotulo === 'Dimensões do painel')?.valor).toContain(
      'Profundidade 15 cm',
    );
    const comAbertura = criarResultadosParede(
      {
        ...configuracao,
        aberturas: [
          {
            tipo: 'JANELA',
            largura: 1,
            altura: 1,
            quantidade: 1,
            centroHorizontal: 2,
            distanciaPiso: 1,
          },
        ],
      },
      analise,
      0,
      4,
      true,
      vedacao,
    );
    expect(limite(comAbertura)?.interpretacao).toContain('não pode ser comparada diretamente');
  });
  it('liga painel, baldrame, frechal, barrote e esteios sem converter o piso em concreto', () => {
    const analise = criarAnaliseCompleta();
    analise.resultadosRegrasTecnicas = [
      {
        ...analise.resultadosRegrasTecnicas[0],
        codigoRegra: 'CARGA_LINEAR_MADEIRA_001',
        valor: 0.229,
        nome: 'Ação linear média do peso próprio da parede de madeira',
      },
      {
        ...analise.resultadosRegrasTecnicas[1],
        valor: 7.705,
        confiabilidadeRegra: 'MODELO TEORICO CONDICIONAL',
        elementoAnalisado: 'Faixa íntegra de tábuas C14, apoio biarticulado hipotético',
      },
    ];
    const vedacao = {
      areaTabuas: 5.7,
      metrosMataJuntas: 38,
      volumeTabuas: 0.1425,
      volumeMataJuntas: 0.02736,
      volumeTotal: 0.16986,
      pesoProprio: 0.916,
      cargaLinearMedia: 0.229,
      memoriaCalculo: 'Inventário recortado.',
      fonte: 'Batista; IPT.',
      limitacoes: 'Preliminar.',
    };
    const viga = {
      vao: 4,
      largura: 0.06,
      altura: 0.16,
      cargaLinearPesoProprio: 0.052,
      parcelasCarga: [
        {
          codigo: 'PESO_PROPRIO',
          descricao: 'Peso próprio',
          valorLinear: 0.052,
          natureza: 'PERMANENTE',
          memoriaCalculo: 'Seção × peso específico.',
        },
      ],
      cargaLinearTotal: 0.052,
      cargaTotal: 0.208,
      momentoFletorMaximo: 0.104,
      cortanteMaximo: 0.104,
      reacaoApoioA: 0.104,
      reacaoApoioB: 0.104,
      resistenciaFlexao: {
        estado: 'CALCULADO_COMPARAVEL',
        perfil: 'PERFIL_INTERNO_PROPOSTO_C14',
        moduloResistenteM3: 0.000256,
        resistenciaCalculoMPa: 4.9,
        momentoSolicitanteKNm: 0.14,
        momentoResistenteKNm: 1.2544,
        indiceUtilizacao: 0.11,
        cargaSolicitanteEquivalenteKN: 0.28,
        limiteCargaEquivalenteKN: 2.5088,
        secaoAtende: true,
        fonte: 'NBR 7190-1:2022.',
        limitacoes: 'Flexão da seção C14.',
      },
      estadoVerificacaoEstrutural: 'NAO_VERIFICADO',
      memoriaCalculo: 'qL²/8.',
      fonte: 'Melo.',
      limitacoes: 'Sem resistência.',
    };
    analise.casaAraucaria = {
      paineis: [{ indice: 1, inicio: 0, fim: 4, inicioVedacao: 0.19, fimVedacao: 3.905, vedacao }],
      inventarioEstrutura: {
        pecas: [
          {
            tipo: 'BALDRAME',
            indice: 1,
            inicioHorizontal: 0,
            fimHorizontal: 4,
            comprimento: 4,
            altura: 0,
            larguraSecao: 0.06,
            alturaOuProfundidadeSecao: 0.16,
            volume: 0.0384,
            pesoProprio: 0.207,
          },
          {
            tipo: 'FRECHAL',
            indice: 1,
            inicioHorizontal: 0,
            fimHorizontal: 4,
            comprimento: 4,
            altura: 0,
            larguraSecao: 0.06,
            alturaOuProfundidadeSecao: 0.46,
            volume: 0.1104,
            pesoProprio: 0.207,
          },
          ...([0, 4] as const).map((eixo, indice) => ({
            tipo: 'PILAR' as const,
            indice: indice + 1,
            inicioHorizontal: eixo,
            fimHorizontal: eixo,
            comprimento: 0,
            altura: 3,
            larguraSecao: 0.19,
            alturaOuProfundidadeSecao: 0.19,
            volume: 0.1083,
            pesoProprio: 0.584,
          })),
        ],
        volumeTotal: 0.2934,
        pesoProprioTotal: 1.582,
        memoriaCalculo: 'Peças independentes.',
        fonte: 'Batista.',
        limitacoes: 'Hipótese.',
      },
      solicitacoes: {
        baldrames: [viga],
        frechais: [viga],
        cargasAxiaisPilares: [1.1, 1.1],
        limitesCargaPilares: [1, 2].map(() => ({
          estado: 'CALCULADO_COMPARAVEL',
          cargaSolicitanteKN: 1.5,
          limiteResistenteKN: 202.16,
          capacidadeSuficiente: true,
          perfil: 'PERFIL_INTERNO_C14_COMPRIMIDO',
          fonte: 'NBR 7190-1:2022.',
          limitacoes: 'Compressão axial da seção.',
        })),
        estadoVerificacaoEstrutural: 'NAO_VERIFICADO',
        memoriaCalculo: 'Reações.',
        limitacoes: 'Sem resistência.',
      },
      pisoSuperior: {
        area: 12,
        espessuraAssoalho: 0.025,
        profundidade: 3,
        volumeAssoalho: 0.3,
        volumeBarrotes: 0.018,
        volumeTotal: 0.318,
        pesoAssoalhoPorArea: 0.135,
        sobrecargaUsoPorArea: 1.5,
        barrotes: [
          {
            indice: 1,
            posicaoHorizontal: 2,
            larguraTributaria: 4,
            indicePainel: 1,
            volume: 0.018,
            solicitacao: viga,
            reacaoApoioExterno: 0.104,
          },
        ],
        reacoesNoFrechalPorPainel: [0.104],
        estadoVerificacaoEstrutural: 'NAO_VERIFICADO',
        memoriaCalculo: 'Área tributária.',
        fonte: 'Batista.',
        limitacoes: 'Apoio externo.',
      },
      volumeVedacao: 0.16986,
      volumeTotalMadeira: 0.78126,
      fonte: 'Batista.',
      hipotese: 'Vãos preliminares.',
      limitacoes: 'Sem verificação.',
    };
    const cena = adaptarAnaliseParaCena(
      {
        comprimento: 4,
        altura: 3,
        espessura: 0.1,
        material: 'Casa de Araucária',
        portas: 1,
        janelas: 0,
        aberturas: [
          {
            tipo: 'PORTA',
            largura: 0.8,
            altura: 2.1,
            quantidade: 1,
            centroHorizontal: 2,
            distanciaPiso: 0,
          },
        ],
      },
      analise,
    );
    const esteio = cena.elementos.find((elemento) => elemento.id === 'pilar-1')!;
    expect(cena.elementos.find((elemento) => elemento.id === 'frechal-1')?.geometriaEspacial)
      .toMatchObject({ y: 2.54, altura: 0.46 });
    expect(cena.elementos.find((elemento) => elemento.id === 'painel-1')?.geometriaEspacial)
      .toMatchObject({ altura: 2.38 });
    expect(esteio.geometriaEspacial).toMatchObject({ comprimento: 0.19, profundidade: 0.19 });
    expect(
      esteio.resultados.find((resultado) => resultado.rotulo === 'Dimensões da peça')?.valor,
    ).toContain('Largura 19 cm');
    expect(auditarCamposCena(cena)).toEqual([]);
    const ids = new Set(cena.elementos.map((elemento) => elemento.id));
    expect(
      [
        'painel-1',
        'baldrame-1',
        'frechal-1',
        'pilar-1',
        'pilar-2',
        'piso-superior',
        'barrote-1',
      ].every((id) => ids.has(id)),
    ).toBe(true);
    expect(ids.has('apoio-externo-piso')).toBe(false);
    expect(cena.vinculos).toContainEqual({
      origemId: 'painel-1',
      destinoId: 'baldrame-1',
      rotulo: 'peso da vedação',
    });
    expect(cena.vinculos).toContainEqual({
      origemId: 'barrote-1',
      destinoId: 'frechal-1',
      rotulo: 'reação nesta parede',
    });
    expect(
      cena.vinculos.every((vinculo) => ids.has(vinculo.origemId) && ids.has(vinculo.destinoId)),
    ).toBe(true);
    expect(cena.elementos.find((elemento) => elemento.id === 'painel-1')?.rotulo).toBe('Painel 1');
    expect(
      cena.elementos
        .find((elemento) => elemento.id === 'piso-superior')
        ?.resultados.some((resultado) => resultado.rotulo.includes('concreto')),
    ).toBe(false);
    for (const id of ['baldrame-1', 'frechal-1']) {
      expect(
        cena.elementos
          .find((elemento) => elemento.id === id)
          ?.resultados.map((resultado) => resultado.rotulo),
      ).toEqual(expect.arrayContaining(['Carga solicitante', 'Limite resistente']));
    }
    expect(
      cena.elementos
        .find((elemento) => elemento.id === 'barrote-1')
        ?.resultados.map((resultado) => resultado.rotulo),
    ).toEqual(expect.arrayContaining(['Carga linear', 'Carga recebida']));
    expect(
      cena.elementos
        .find((elemento) => elemento.id === 'pilar-1')
        ?.resultados.map((resultado) => resultado.rotulo),
    ).toEqual(expect.arrayContaining(['Carga solicitante', 'Limite resistente']));
    expect(cena.elementos.find((elemento) => elemento.id === 'painel-1')?.resultados).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ rotulo: 'Carga solicitante', valor: '0,23 kN/m' }),
        expect.objectContaining({
          rotulo: 'Limite resistente',
          valor: '7,71 kN/m',
          estadoVerificacao: 'NAO_VERIFICADO',
        }),
      ]),
    );
    expect(
      cena.elementos
        .find((elemento) => elemento.id === 'piso-superior')
        ?.resultados.map((resultado) => resultado.rotulo),
    ).toEqual(expect.arrayContaining(['Carga solicitante', 'Limite resistente']));
    for (const id of [
      'painel-1',
      'baldrame-1',
      'frechal-1',
      'pilar-1',
      'barrote-1',
      'piso-superior',
    ]) {
      const solicitacoes = cena.elementos
        .find((elemento) => elemento.id === id)!
        .resultados.filter((resultado) => resultado.natureza === 'SOLICITACAO');
      expect(solicitacoes.length).toBeGreaterThan(0);
      for (const solicitacao of solicitacoes) {
        expect(solicitacao.valor).toMatch(/(?:kN\/m³|kN\/m²|kN\/m|kN·m|kN)$/);
        expect(
          Boolean(solicitacao.interpretacao),
          `${id}: ${solicitacao.rotulo} deve explicar tipo de grandeza e destino/uso`,
        ).toBe(true);
      }
    }
    const porta = cena.elementos.find((elemento) => elemento.id === 'porta-1')!;
    expect(porta.posicao.y + porta.posicao.altura).toBeCloseTo(66, 6);
    expect(
      cena.elementos
        .flatMap((elemento) => elemento.resultados)
        .filter((resultado) => resultado.natureza === 'GEOMETRIA')
        .every((resultado) => !resultado.valor.includes('m²') && !resultado.valor.includes('m³')),
    ).toBe(true);
  });
  it('mostra quantitativos e carga reais de cada painel de madeira sem rateio da parede inteira', () => {
    const analise = criarAnaliseCompleta();
    analise.areaLiquida = 22.8;
    analise.estimativaMaterial = {
      ...analise.estimativaMaterial,
      codigoMaterial: 'TABUA_E_MATA_JUNTA',
      nomeMaterial: 'Casa de Araucária',
      quantidade: 22.8,
      unidade: 'm²',
    };
    analise.distribuicaoEstrutural!.quantidadePaineis = 2;
    analise.distribuicaoEstrutural!.paineis = [
      {
        indice: 1,
        inicio: 0,
        fim: 4,
        comprimento: 4,
        resultadoViga: null,
        resultadoVedacaoMadeira: {
          areaTabuas: 12,
          metrosMataJuntas: 78,
          quantidadeTabuas: 14,
          quantidadeMataJuntas: 26,
          volumeTabuas: 0.3,
          volumeMataJuntas: 0.05616,
          volumeTotal: 0.35616,
          pesoProprio: 1.92,
          cargaLinearMedia: 0.48,
          memoriaCalculo: 'Inventário do painel esquerdo.',
          fonte: 'Batista (2007); IPT.',
          limitacoes: 'Não verificado.',
        },
      },
      {
        indice: 2,
        inicio: 4,
        fim: 8,
        comprimento: 4,
        resultadoViga: null,
        resultadoVedacaoMadeira: {
          areaTabuas: 10.8,
          metrosMataJuntas: 70,
          quantidadeTabuas: 12,
          quantidadeMataJuntas: 24,
          volumeTabuas: 0.27,
          volumeMataJuntas: 0.0504,
          volumeTotal: 0.3204,
          pesoProprio: 1.73,
          cargaLinearMedia: 0.4325,
          memoriaCalculo: 'Inventário do painel direito.',
          fonte: 'Batista (2007); IPT.',
          limitacoes: 'Não verificado.',
        },
      },
    ];
    analise.distribuicaoEstrutural!.pilares = [];
    const cena = adaptarAnaliseParaCena(
      {
        comprimento: 8,
        altura: 3,
        espessura: 0.1,
        material: 'Casa de Araucária',
        portas: 0,
        janelas: 1,
        aberturas: [
          {
            tipo: 'JANELA',
            largura: 1.2,
            altura: 1,
            quantidade: 1,
            centroHorizontal: 5,
            distanciaPiso: 1.8,
          },
        ],
      },
      analise,
    );
    const esquerdo = cena.elementos.find((elemento) => elemento.id === 'painel-1')!;
    const direito = cena.elementos.find((elemento) => elemento.id === 'painel-2')!;
    expect(
      esquerdo.resultados.find((r) => r.rotulo === 'Mata-juntas das faces interna e externa')
        ?.valor,
    ).toBe('26 un');
    expect(
      direito.resultados.find((r) => r.rotulo === 'Mata-juntas das faces interna e externa')?.valor,
    ).toBe('24 un');
    expect(direito.resultados.find((r) => r.rotulo === 'Peso próprio da vedação')?.valor).toBe(
      '1,73 kN',
    );
    expect(direito.resultados.find((r) => r.rotulo === 'Material estimado')).toBeUndefined();
    expect(direito.resultados.find((r) => r.rotulo === 'Dimensões do painel')?.valor).toBe(
      'Altura 3 m × Largura 4 m × Profundidade 10 cm',
    );
    expect(esquerdo.posicaoRotulo).not.toEqual(direito.posicaoRotulo);
  });

  it('deve apresentar em cada peça o consumo exato usado no total da API', () => {
    const analise = criarAnaliseCompleta();
    analise.consolidacaoMateriais = {
      totais: [
        {
          material: 'Concreto usinado bombeável C25',
          unidade: 'L',
          quantidade: 1876.203,
          parcelas: [
            {
              origem: 'Viga 1',
              quantidade: 847.104,
              memoriaCalculo: '0,768 m³ × 1,103 × 1000.',
              fonte: 'SINAPI',
              politicaPerdas: '10,3% incorporados.',
            },
            {
              origem: 'Pilar 1',
              quantidade: 146.699,
              memoriaCalculo: '0,133 m³ × 1,103 × 1000.',
              fonte: 'SINAPI',
              politicaPerdas: '10,3% incorporados.',
            },
            {
              origem: 'Laje (faixa de influência)',
              quantidade: 882.4,
              memoriaCalculo: '0,8 m³ × 1,103 × 1000.',
              fonte: 'SINAPI',
              politicaPerdas: '10,3% incorporados.',
            },
          ],
        },
      ],
      volumesSemComposicao: [],
      limitacao: 'Estimativa preliminar.',
    };
    const cena = adaptarAnaliseParaCena(
      {
        comprimento: 8,
        altura: 2.8,
        espessura: 0.09,
        material: 'Bloco cerâmico',
        portas: 0,
        janelas: 0,
        areaLaje: 8,
        comprimentoLaje: 4,
        larguraLaje: 2,
        espessuraLaje: 0.1,
      },
      analise,
    );
    expect(
      cena.elementos
        .flatMap((elemento) => elemento.resultados)
        .filter((resultado) => resultado.natureza === 'GEOMETRIA')
        .every((resultado) => !resultado.valor.includes('m²') && !resultado.valor.includes('m³')),
    ).toBe(true);
    for (const [id, valor] of [
      ['viga-1', '847,11 L'],
      ['pilar-1', '146,70 L'],
      ['laje', '882,40 L'],
    ]) {
      const consumo = cena.elementos
        .find((elemento) => elemento.id === id)
        ?.resultados.find((resultado) => resultado.rotulo === 'Consumo estimado de concreto C25');
      expect(consumo?.valor).toBe(valor);
      expect(consumo?.rastreabilidade.regra).toContain('m³');
    }
  });

  it('deve representar o caminho completo sem depender do renderizador', () => {
    const cena = adaptarAnaliseParaCena(
      {
        comprimento: 8,
        altura: 2.8,
        espessura: 0.09,
        material: 'Bloco cerâmico',
        portas: 1,
        janelas: 2,
        areaLaje: 24,
        comprimentoLaje: 8,
        larguraLaje: 3,
        espessuraLaje: 0.12,
        aberturas: [
          { tipo: 'PORTA', largura: 0.9, altura: 2.1, quantidade: 1 },
          { tipo: 'JANELA', largura: 1.2, altura: 1.2, quantidade: 2 },
        ],
      },
      criarAnaliseCompleta(),
    );

    expect(cena.elementos.map((elemento) => elemento.id)).toEqual([
      'parede',
      'porta-1',
      'janela-2',
      'janela-3',
      'laje',
      'viga-1',
      'pilar-1',
    ]);
    expect(
      cena.elementos
        .filter((elemento) => elemento.tipo === 'ABERTURA')
        .map((elemento) => elemento.rotulo),
    ).toEqual(['Porta 1', 'Janela 2', 'Janela 3']);
    expect(cena.vinculos).toEqual(
      expect.arrayContaining([
        { origemId: 'parede', destinoId: 'viga-1', rotulo: 'transfere peso' },
        { origemId: 'viga-1', destinoId: 'pilar-1', rotulo: 'transfere reação' },
      ]),
    );
    expect(cena.parcelasCarga).toHaveLength(2);
    expect(cena.elementos.find((elemento) => elemento.id === 'viga-1')?.resultados).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ rotulo: 'Momento máximo', natureza: 'SOLICITACAO' }),
      ]),
    );
    expect(
      cena.elementos
        .find((elemento) => elemento.id === 'viga-1')
        ?.resultados.map((resultado) => resultado.rotulo),
    ).toEqual(
      expect.arrayContaining(['Cortante máximo', 'Reação no apoio A', 'Reação no apoio B']),
    );
    expect(
      cena.elementos
        .find((elemento) => elemento.id === 'laje')
        ?.resultados.find((resultado) => resultado.rotulo === 'Dimensões da laje')?.valor,
    ).toBe('Altura 12 cm × Profundidade 3 m × Comprimento 8 m');
    const viga = cena.elementos.find((elemento) => elemento.id === 'viga-1')!;
    expect(viga.resultados.find((resultado) => resultado.destaque === 'PRINCIPAL')?.rotulo).toBe(
      'Carga solicitante',
    );
    expect([...viga.resultados].sort((a, b) => a.ordem - b.ordem)[0].rotulo).toBe(
      'Carga solicitante',
    );
    const pilar = cena.elementos.find((elemento) => elemento.id === 'pilar-1')!;
    expect(pilar.resultados.find((resultado) => resultado.destaque === 'PRINCIPAL')?.rotulo).toBe(
      'Carga solicitante',
    );
    expect(
      cena.elementos
        .find((elemento) => elemento.id === 'parede')
        ?.resultados.map((resultado) => resultado.rotulo),
    ).toEqual(expect.arrayContaining(['Dimensões da parede', 'Material estimado']));
    expect(viga.resultados.map((resultado) => resultado.rotulo)).toEqual(
      expect.arrayContaining(['Dimensões da viga', 'Volume geométrico de concreto']),
    );
    expect(
      viga.resultados.find((resultado) => resultado.rotulo === 'Volume geométrico de concreto')
        ?.valor,
    ).toContain('L');
    expect(
      viga.resultados.find((resultado) => resultado.rotulo === 'Volume geométrico de concreto')
        ?.rastreabilidade.regra,
    ).toContain('m³ × 1000 L/m³');
    expect(pilar.resultados.map((resultado) => resultado.rotulo)).toEqual(
      expect.arrayContaining(['Dimensões do pilar', 'Volume geométrico de concreto']),
    );
    expect(
      cena.elementos
        .find((elemento) => elemento.id === 'laje')
        ?.resultados.map((resultado) => resultado.rotulo),
    ).toEqual(
      expect.arrayContaining([
        'Dimensões da laje',
        'Volume geométrico de concreto',
        'Sobrecarga da laje',
      ]),
    );
  });

  it('deve manter uma cena válida quando a análise possuir somente a parede', () => {
    const analise = criarAnaliseCompleta();
    analise.distribuicaoEstrutural = undefined;

    const cena = adaptarAnaliseParaCena(
      {
        comprimento: 4,
        altura: 3,
        espessura: 0.09,
        material: 'Bloco cerâmico',
        portas: 0,
        janelas: 0,
      },
      analise,
    );

    expect(cena.elementos.map((elemento) => elemento.id)).toEqual(['parede']);
    expect(cena.vinculos).toEqual([]);
    expect(cena.parcelasCarga).toEqual([]);
  });

  it('deve preservar na cena de resultado a geometria configurada para a abertura', () => {
    const cena = adaptarAnaliseParaCena(
      {
        comprimento: 8,
        altura: 4,
        espessura: 0.09,
        material: 'Bloco cerâmico',
        portas: 0,
        janelas: 1,
        aberturas: [
          {
            tipo: 'JANELA',
            largura: 2,
            altura: 1,
            quantidade: 1,
            centroHorizontal: 6,
            distanciaPiso: 2,
          },
        ],
      },
      criarAnaliseCompleta(),
    );

    const janela = cena.elementos.find((elemento) => elemento.id === 'janela-1')!;
    expect(janela.posicao).toEqual({ x: 60.5, y: 30.5, largura: 21, altura: 12.5 });
    expect(janela.resultados[0].rastreabilidade.entrada).toContain('Centro em 6 m');
    expect(janela.resultados[0].rastreabilidade.entrada).toContain('base em 2 m');
  });

  it('deve representar verga e contraverga derivadas como elementos selecionaveis', () => {
    const analise = criarAnaliseCompleta();
    analise.consolidacaoMateriais = {
      totais: [
        {
          material: 'Peça pré-moldada de concreto armado',
          unidade: 'L',
          quantidade: 34,
          parcelas: [
            {
              origem: 'Verga 1',
              quantidade: 14,
              memoriaCalculo: '1,4 m × 0,010 m³/m × 1000.',
              fonte: 'SINAPI',
              politicaPerdas: 'Sem perda adicional.',
            },
            {
              origem: 'Contraverga 1',
              quantidade: 20,
              memoriaCalculo: '2 m × 0,010 m³/m × 1000.',
              fonte: 'SINAPI',
              politicaPerdas: 'Sem perda adicional.',
            },
          ],
        },
      ],
      volumesSemComposicao: [],
      limitacao: 'Estimativa preliminar.',
    };
    analise.elementosVao = [
      {
        indiceAbertura: 1,
        tipoAbertura: 'JANELA',
        tipoElemento: 'VERGA',
        inicioHorizontal: 0.9,
        fimHorizontal: 2.3,
        base: 2,
        topo: 2.1,
        comprimento: 1.4,
        altura: 0.1,
        espessuraAdotada: 0.1,
        traspasse: 0.1,
        aplicavel: true,
        cabeNaParede: true,
        estadoVerificacaoEstrutural: 'NAO_VERIFICADO',
        memoriaCalculo: 'L + 2t.',
        fonte: 'SINAPI.',
        limitacoes: 'Preliminar.',
        solicitacao: {
          codigoRegra: 'VERGA-SOL-001',
          aplicavel: true,
          areaTributaria: 1.08,
          pesoPorArea: 0.7,
          cargaCaracteristicaTotal: 0.756,
          reacaoEsquerda: 0.378,
          reacaoDireita: 0.378,
          limiteCarga: {
            estado: 'CALCULADO_COMPARAVEL',
            cargaSolicitanteKN: 1.5,
            limiteResistenteKN: 12,
            capacidadeSuficiente: true,
            perfil: 'PERFIL_INTERNO_VERGA_C20_2X6.3_CA50',
            fonte: 'NBR 6118; SINAPI.',
            limitacoes: 'Flexão simples.',
          },
          memoriaCalculo: 'P = 0,756 kN; R = P/2.',
          fonte: 'NBR 6120, Tabela 2.',
          hipotese: 'Faixa retangular acima do vão.',
          limitacao: 'Parcela já contada na parede.',
        },
      },
      {
        indiceAbertura: 1,
        tipoAbertura: 'JANELA',
        tipoElemento: 'CONTRAVERGA',
        inicioHorizontal: 0.6,
        fimHorizontal: 2.6,
        base: 0.7,
        topo: 0.8,
        comprimento: 2,
        altura: 0.1,
        espessuraAdotada: 0.1,
        traspasse: 0.4,
        aplicavel: true,
        cabeNaParede: true,
        estadoVerificacaoEstrutural: 'NAO_VERIFICADO',
        memoriaCalculo: 'L + 2t.',
        fonte: 'SINAPI.',
        limitacoes: 'Preliminar.',
        solicitacao: {
          codigoRegra: 'CONTRAVERGA-SOL-001',
          aplicavel: true,
          areaTributaria: 0.2,
          pesoPorArea: 2.5,
          cargaCaracteristicaTotal: 0.5,
          reacaoEsquerda: null,
          reacaoDireita: null,
          limiteCarga: {
            estado: 'DADOS_INSUFICIENTES',
            cargaSolicitanteKN: null,
            limiteResistenteKN: null,
            capacidadeSuficiente: false,
            perfil: 'CONTRAVERGA_EM_APOIO_CONTINUO_SEM_MODELO_RESISTENTE',
            fonte: 'SINAPI.',
            limitacoes: 'Apoio contínuo.',
          },
          memoriaCalculo: 'P = 2 × 0,1 × 0,1 × 25 = 0,5 kN; p = 2,5 kN/m².',
          fonte: 'NBR 6120.',
          hipotese: 'Apoio contínuo.',
          limitacao: 'Sem momentos ou cortantes.',
        },
      },
    ];

    const cena = adaptarAnaliseParaCena(
      {
        comprimento: 4,
        altura: 3,
        espessura: 0.09,
        material: 'Bloco cerâmico',
        portas: 0,
        janelas: 1,
        aberturas: [
          {
            tipo: 'JANELA',
            largura: 1.2,
            altura: 1.2,
            quantidade: 1,
            centroHorizontal: 1.6,
            distanciaPiso: 0.8,
          },
        ],
      },
      analise,
    );

    expect(
      cena.elementos.filter(
        (elemento) => elemento.tipo === 'VERGA' || elemento.tipo === 'CONTRAVERGA',
      ),
    ).toHaveLength(2);
    expect(cena.vinculos).toEqual(
      expect.arrayContaining([
        { origemId: 'janela-1', destinoId: 'verga-1', rotulo: 'gera elemento local' },
        { origemId: 'janela-1', destinoId: 'contraverga-1', rotulo: 'gera elemento local' },
        {
          origemId: 'verga-1',
          destinoId: 'parede',
          rotulo: 'distribui reações à alvenaria lateral',
        },
      ]),
    );
    expect(
      cena.elementos
        .find((elemento) => elemento.id === 'verga-1')
        ?.resultados.map((resultado) => resultado.rotulo),
    ).toEqual(
      expect.arrayContaining([
        'Carga solicitante',
        'Limite resistente',
        'Carga da alvenaria acima do vão',
        'Reação lateral esquerda',
        'Reação lateral direita',
      ]),
    );
    expect(
      cena.elementos.find((elemento) => elemento.id === 'contraverga-1')?.resultados[0]
        .rastreabilidade.fonte,
    ).toBe('SINAPI.');
    expect(
      cena.elementos
        .find((elemento) => elemento.id === 'contraverga-1')
        ?.resultados.map((resultado) => resultado.rotulo),
    ).toEqual(
      expect.arrayContaining([
        'Dimensões da peça',
        'Volume geométrico da peça',
        'Peso próprio da contraverga',
        'Pressão média na base',
        'Limite resistente',
      ]),
    );
    expect(
      cena.elementos
        .find((elemento) => elemento.id === 'contraverga-1')
        ?.resultados.find((resultado) => resultado.rotulo === 'Limite resistente')?.valor,
    ).toBe('Dados insuficientes');
    expect(
      cena.elementos
        .find((elemento) => elemento.id === 'verga-1')
        ?.resultados.find(
          (resultado) => resultado.rotulo === 'Consumo estimado da peça pré-moldada',
        )?.valor,
    ).toBe('14,00 L');
    expect(
      cena.elementos
        .find((elemento) => elemento.id === 'contraverga-1')
        ?.resultados.find(
          (resultado) => resultado.rotulo === 'Consumo estimado da peça pré-moldada',
        )?.valor,
    ).toBe('20,00 L');
  });

  it('deve reposicionar o rotulo do painel quando o texto da verga ocupar a faixa preferida', () => {
    const analise = criarAnaliseCompleta();
    analise.distribuicaoEstrutural = undefined;
    analise.elementosVao = [
      {
        indiceAbertura: 1,
        tipoAbertura: 'JANELA',
        tipoElemento: 'VERGA',
        inicioHorizontal: 1.3,
        fimHorizontal: 2.7,
        base: 2.4,
        topo: 2.5,
        comprimento: 1.4,
        altura: 0.1,
        espessuraAdotada: 0.1,
        traspasse: 0.1,
        aplicavel: true,
        cabeNaParede: true,
        estadoVerificacaoEstrutural: 'NAO_VERIFICADO',
        memoriaCalculo: 'L + 2t.',
        fonte: 'SINAPI.',
        limitacoes: 'Preliminar.',
      },
    ];

    const cena = adaptarAnaliseParaCena(
      {
        comprimento: 4,
        altura: 3,
        espessura: 0.09,
        material: 'Bloco cerâmico',
        portas: 0,
        janelas: 1,
        aberturas: [
          {
            tipo: 'JANELA',
            largura: 1.2,
            altura: 1,
            quantidade: 1,
            centroHorizontal: 2,
            distanciaPiso: 1.4,
          },
        ],
      },
      analise,
    );

    expect(cena.elementos.find((elemento) => elemento.id === 'parede')?.posicaoRotulo).toEqual({
      x: 50,
      y: 85,
      externo: false,
    });
  });

  it('deve posicionar o rotulo do painel em uma faixa livre das aberturas', () => {
    const cena = adaptarAnaliseParaCena(
      {
        comprimento: 4,
        altura: 3,
        espessura: 0.09,
        material: 'Bloco cerâmico',
        portas: 1,
        janelas: 0,
        aberturas: [
          {
            tipo: 'PORTA',
            largura: 2,
            altura: 2.4,
            quantidade: 1,
            centroHorizontal: 2,
            distanciaPiso: 0,
          },
        ],
      },
      criarAnaliseCompleta(),
    );

    expect(cena.elementos.find((elemento) => elemento.id === 'parede')?.posicaoRotulo).toEqual({
      x: 50,
      y: 15,
      externo: false,
    });
  });

  it('deve usar rotulo externo quando as aberturas ocuparem todas as faixas candidatas', () => {
    const analise = criarAnaliseCompleta();
    analise.distribuicaoEstrutural = undefined;
    const cena = adaptarAnaliseParaCena(
      {
        comprimento: 4,
        altura: 3,
        espessura: 0.09,
        material: 'Bloco cerâmico',
        portas: 0,
        janelas: 1,
        aberturas: [
          {
            tipo: 'JANELA',
            largura: 4,
            altura: 3,
            quantidade: 1,
            centroHorizontal: 2,
            distanciaPiso: 0,
          },
        ],
      },
      analise,
    );

    expect(cena.elementos.find((elemento) => elemento.id === 'parede')?.posicaoRotulo).toEqual({
      x: 50,
      y: -8,
      externo: true,
    });
  });

  it('deve reposicionar cada rotulo de painel conforme as aberturas do seu trecho', () => {
    const analise = criarAnaliseCompleta();
    analise.distribuicaoEstrutural = {
      codigoRegra: 'PAINEL-GEO-001',
      quantidadePaineis: 2,
      quantidadePilares: 0,
      comprimentoAlvo: 4.5,
      comprimentoMinimoReferencia: 3,
      comprimentoMaximoReferencia: 7,
      paineis: [
        { indice: 1, inicio: 0, fim: 4, comprimento: 4, resultadoViga: null },
        { indice: 2, inicio: 4, fim: 8, comprimento: 4, resultadoViga: null },
      ],
      pilares: [],
      estadoVerificacaoEstrutural: 'NAO_VERIFICADO',
      memoriaCalculo: 'Dois painéis.',
      fonte: 'Melo (2013).',
      limitacoes: 'Preliminar.',
    };
    const cena = adaptarAnaliseParaCena(
      {
        comprimento: 8,
        altura: 3,
        espessura: 0.09,
        material: 'Bloco cerâm',
        portas: 1,
        janelas: 0,
        aberturas: [
          {
            tipo: 'PORTA',
            largura: 2,
            altura: 2.5,
            quantidade: 1,
            centroHorizontal: 1,
            distanciaPiso: 0,
          },
        ],
      },
      analise,
    );

    const posicoes = cena.elementos
      .filter((elemento) => elemento.tipo === 'PAREDE')
      .map((elemento) => elemento.posicaoRotulo);
    expect(posicoes).toEqual([
      { x: 75, y: 15, externo: false },
      { x: 50, y: 15, externo: false },
    ]);
  });

  it('deve desenhar cada painel, viga e pilar retornado pela distribuição', () => {
    const analise = criarAnaliseCompleta();
    const viga = analise.distribuicaoEstrutural!.paineis[0].resultadoViga!;
    const pilar = analise.distribuicaoEstrutural!.pilares[0].resultadoPilar!;
    analise.distribuicaoEstrutural = {
      codigoRegra: 'PAINEL-GEO-001',
      quantidadePaineis: 2,
      quantidadePilares: 3,
      comprimentoAlvo: 4.5,
      comprimentoMinimoReferencia: 3,
      comprimentoMaximoReferencia: 7,
      paineis: [
        { indice: 1, inicio: 0, fim: 4, comprimento: 4, resultadoViga: viga },
        { indice: 2, inicio: 4, fim: 8, comprimento: 4, resultadoViga: viga },
      ],
      pilares: [
        {
          indice: 1,
          posicaoLongitudinal: 0.095,
          inicioHorizontal: 0,
          fimHorizontal: 0.19,
          dimensaoLongitudinal: 0.19,
          classificacao: 'EXTREMIDADE',
          paineisConectados: [1],
          resultadoPilar: pilar,
        },
        {
          indice: 2,
          posicaoLongitudinal: 4,
          inicioHorizontal: 3.905,
          fimHorizontal: 4.095,
          dimensaoLongitudinal: 0.19,
          classificacao: 'INTERMEDIARIO',
          paineisConectados: [1, 2],
          resultadoPilar: pilar,
        },
        {
          indice: 3,
          posicaoLongitudinal: 7.905,
          inicioHorizontal: 7.81,
          fimHorizontal: 8,
          dimensaoLongitudinal: 0.19,
          classificacao: 'EXTREMIDADE',
          paineisConectados: [2],
          resultadoPilar: pilar,
        },
      ],
      estadoVerificacaoEstrutural: 'NAO_VERIFICADO',
      memoriaCalculo: 'Divisão próxima de 4,5 m.',
      fonte: 'Melo (2013).',
      limitacoes: 'Preliminar.',
    };

    const cena = adaptarAnaliseParaCena(
      {
        comprimento: 8,
        altura: 2.8,
        espessura: 0.09,
        material: 'Bloco cerâmico',
        portas: 0,
        janelas: 0,
      },
      analise,
    );

    expect(cena.elementos.filter((elemento) => elemento.tipo === 'PAREDE')).toHaveLength(2);
    expect(cena.elementos.filter((elemento) => elemento.tipo === 'VIGA')).toHaveLength(2);
    expect(cena.elementos.filter((elemento) => elemento.tipo === 'PILAR')).toHaveLength(3);
    expect(
      cena.elementos
        .find((elemento) => elemento.id === 'pilar-2')
        ?.resultados.find((resultado) => resultado.rotulo === 'Carga recebida das vigas')
        ?.rastreabilidade.entrada,
    ).toContain('Reações recebidas dos painéis');
    const posicoesPilares = cena.elementos
      .filter((elemento) => elemento.tipo === 'PILAR')
      .map((elemento) => elemento.posicao);
    expect(posicoesPilares.map((posicao) => posicao.x)).toEqual([8, 49.0025, 90.005]);
    expect(posicoesPilares).toHaveLength(3);
    posicoesPilares.forEach((posicao) => {
      expect(posicao.largura).toBeCloseTo(1.995, 10);
      expect(posicao.y).toBe(18);
      expect(posicao.altura).toBe(50);
    });
  });

  it('nao deve representar laje ou pilar quando esses elementos nao foram informados', () => {
    const analise = criarAnaliseCompleta();
    const viga = analise.distribuicaoEstrutural!.paineis[0].resultadoViga!;
    viga.parcelasCarga = viga.parcelasCarga.filter(
      (parcela) => !parcela.codigo.startsWith('LAJE_'),
    );
    analise.distribuicaoEstrutural = {
      codigoRegra: 'PAINEL-GEO-001',
      quantidadePaineis: 1,
      quantidadePilares: 0,
      comprimentoAlvo: 4.5,
      comprimentoMinimoReferencia: 3,
      comprimentoMaximoReferencia: 7,
      paineis: [{ indice: 1, inicio: 0, fim: 8, comprimento: 8, resultadoViga: viga }],
      pilares: [],
      estadoVerificacaoEstrutural: 'NAO_VERIFICADO',
      memoriaCalculo: 'Sem pilares.',
      fonte: 'Melo (2013).',
      limitacoes: 'Preliminar.',
    };

    const cena = adaptarAnaliseParaCena(
      {
        comprimento: 8,
        altura: 2.8,
        espessura: 0.09,
        material: 'Bloco cerâmico',
        portas: 0,
        janelas: 0,
      },
      analise,
    );

    expect(cena.elementos.some((elemento) => elemento.tipo === 'VIGA')).toBe(true);
    expect(cena.elementos.some((elemento) => elemento.tipo === 'LAJE')).toBe(false);
    expect(cena.elementos.some((elemento) => elemento.tipo === 'PILAR')).toBe(false);
  });

  it('deve individualizar area volume e material de cada painel', () => {
    const analise = criarAnaliseCompleta();
    analise.areaLiquida = 22;
    analise.volume = 1.98;
    analise.estimativaMaterial.quantidade = 220;
    analise.distribuicaoEstrutural = {
      codigoRegra: 'PAINEL-GEO-001',
      quantidadePaineis: 2,
      quantidadePilares: 0,
      comprimentoAlvo: 4.5,
      comprimentoMinimoReferencia: 3,
      comprimentoMaximoReferencia: 7,
      paineis: [
        { indice: 1, inicio: 0, fim: 4, comprimento: 4, resultadoViga: null },
        { indice: 2, inicio: 4, fim: 8, comprimento: 4, resultadoViga: null },
      ],
      pilares: [],
      estadoVerificacaoEstrutural: 'NAO_VERIFICADO',
      memoriaCalculo: 'Dois painéis.',
      fonte: 'Melo (2013).',
      limitacoes: 'Preliminar.',
    };

    const cena = adaptarAnaliseParaCena(
      {
        comprimento: 8,
        altura: 3,
        espessura: 0.09,
        material: 'Bloco cerâmico',
        portas: 1,
        janelas: 0,
        aberturas: [
          {
            tipo: 'PORTA',
            largura: 1,
            altura: 2,
            quantidade: 1,
            centroHorizontal: 2,
            distanciaPiso: 0,
          },
        ],
      },
      analise,
    );

    const painel1 = cena.elementos.find((elemento) => elemento.id === 'painel-1')!;
    const painel2 = cena.elementos.find((elemento) => elemento.id === 'painel-2')!;
    expect(
      painel1.resultados.find((resultado) => resultado.rotulo === 'Dimensões do painel')?.valor,
    ).toBe('Altura 3 m × Largura 4 m × Profundidade 9 cm');
    expect(
      painel2.resultados.find((resultado) => resultado.rotulo === 'Dimensões do painel')?.valor,
    ).toBe('Altura 3 m × Largura 4 m × Profundidade 9 cm');
    expect(
      painel1.resultados.find((resultado) => resultado.rotulo === 'Material estimado')?.valor,
    ).toBe('100 un');
    expect(
      painel2.resultados.find((resultado) => resultado.rotulo === 'Material estimado')?.valor,
    ).toBe('120 un');
  });

  it('deve distinguir apoio posicionado de pilar com secao calculada', () => {
    const analise = criarAnaliseCompleta();
    analise.distribuicaoEstrutural!.pilares[0].resultadoPilar = null;

    const cena = adaptarAnaliseParaCena(
      {
        comprimento: 8,
        altura: 2.8,
        espessura: 0.09,
        material: 'Bloco cerâmico',
        portas: 0,
        janelas: 0,
      },
      analise,
    );

    expect(cena.elementos.find((elemento) => elemento.id === 'pilar-1')).toEqual(
      expect.objectContaining({ tipo: 'APOIO', rotulo: 'Apoio 1' }),
    );
    expect(cena.elementos.find((elemento) => elemento.id === 'pilar-1')?.resultados).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          rotulo: 'Carga e limite resistente',
          valor: 'Dados insuficientes',
          estadoVerificacao: 'NAO_VERIFICADO',
        }),
      ]),
    );
  });

  it('deve apresentar os pares calculados de viga laje e pilar e os estados dos objetos sem capacidade', () => {
    const analise = criarAnaliseCompleta();
    const viga = analise.distribuicaoEstrutural!.paineis[0].resultadoViga!;
    viga.resistenciaFlexao = {
      estado: 'CALCULADO_COMPARAVEL',
      perfil: 'PERFIL_CA50',
      momentoSolicitanteKNm: 40,
      momentoResistenteKNm: 30,
      cargaSolicitanteEquivalenteKN: 40,
      limiteCargaEquivalenteKN: 30,
      areaAcoMm2: 100,
      diametroBarrasMm: 8,
      quantidadeBarras: 2,
      camadas: 1,
      profundidadeEfetivaMm: 360,
      fcdMPa: 17.86,
      fydMPa: 434.78,
      areaMinimaMm2: 72,
      profundidadeLinhaNeutraMm: 20,
      secaoAtende: false,
      fonte: 'NBR 6118.',
      limitacoes: 'Flexão simples.',
    };
    viga.limiteCargaLaje = {
      estado: 'CALCULADO_COMPARAVEL',
      cargaSolicitanteKN: 18,
      limiteResistenteKN: 27,
      capacidadeSuficiente: true,
      perfil: 'FAIXA_1M_CA50',
      fonte: 'NBR 6118.',
      limitacoes: 'Faixa unidirecional.',
    };
    analise.distribuicaoEstrutural!.pilares[0].resultadoPilar!.limiteCarga = {
      estado: 'CALCULADO_COMPARAVEL',
      cargaSolicitanteKN: 32.2,
      limiteResistenteKN: 900,
      capacidadeSuficiente: true,
      perfil: 'CONCRETO_CA50_2%',
      fonte: 'NBR 6118.',
      limitacoes: 'Compressão axial.',
    };

    const cena = adaptarAnaliseParaCena(
      {
        comprimento: 8,
        altura: 2.8,
        espessura: 0.09,
        material: 'Bloco cerâmico',
        portas: 0,
        janelas: 1,
        areaLaje: 24,
        comprimentoLaje: 8,
        larguraLaje: 3,
        espessuraLaje: 0.12,
        aberturas: [
          {
            tipo: 'JANELA',
            largura: 1.2,
            altura: 1,
            quantidade: 1,
            centroHorizontal: 2,
            distanciaPiso: 1,
          },
        ],
      },
      analise,
    );

    expect(cena.elementos.find((e) => e.id === 'viga-1')?.resultados).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ rotulo: 'Carga solicitante', valor: '40,00 kN' }),
        expect.objectContaining({
          rotulo: 'Limite resistente',
          valor: '30,00 kN',
          estadoVerificacao: 'NAO_ATENDIDO',
        }),
      ]),
    );
    expect(cena.elementos.find((e) => e.id === 'laje')?.resultados).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ rotulo: 'Carga solicitante', valor: '18,00 kN' }),
        expect.objectContaining({
          rotulo: 'Limite resistente',
          valor: '27,00 kN',
          estadoVerificacao: 'ATENDIDO',
        }),
      ]),
    );
    expect(cena.elementos.find((e) => e.id === 'pilar-1')?.resultados).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ rotulo: 'Carga solicitante', valor: '32,20 kN' }),
        expect.objectContaining({
          rotulo: 'Limite resistente',
          valor: '900,00 kN',
          estadoVerificacao: 'ATENDIDO',
        }),
      ]),
    );
    expect(cena.elementos.find((e) => e.id === 'parede')?.resultados).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ rotulo: 'Carga solicitante', valor: '24,00 kN' }),
        expect.objectContaining({
          rotulo: 'Limite resistente',
          valor: 'Dados insuficientes',
          estadoVerificacao: 'NAO_VERIFICADO',
        }),
      ]),
    );
    expect(cena.elementos.find((e) => e.id === 'janela-1')?.resultados).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          rotulo: 'Carga e limite resistente',
          valor: 'Não se aplica',
          estadoVerificacao: 'NAO_SE_APLICA',
        }),
      ]),
    );
  });

  it('posiciona trechos de viga inferior pelos vãos reais de painéis desiguais', () => {
    const analise = criarAnaliseCompleta();
    const viga = analise.distribuicaoEstrutural!.paineis[0].resultadoViga!;
    analise.distribuicaoEstrutural!.quantidadePaineis = 2;
    analise.distribuicaoEstrutural!.paineis = [
      { indice: 1, inicio: 0, fim: 2, comprimento: 2, resultadoViga: { ...viga, vao: 2 } },
      { indice: 2, inicio: 2, fim: 8, comprimento: 6, resultadoViga: { ...viga, vao: 6 } },
    ];

    const cena = adaptarAnaliseParaCena(
      {
        comprimento: 8,
        altura: 2.8,
        espessura: 0.09,
        material: 'Bloco cerâmico',
        portas: 0,
        janelas: 0,
        aberturas: [],
      },
      analise,
    );
    const trechos = cena.elementos.filter((elemento) => elemento.tipo === 'VIGA');
    const paineis = cena.elementos.filter((elemento) => elemento.tipo === 'PAREDE');

    expect(trechos.map((trecho) => trecho.posicao.x)).toEqual([8, 29]);
    expect(paineis.map((painel) => painel.posicao.x)).toEqual([8, 29]);
    expect(paineis.map((painel) => painel.posicao.largura)).toEqual([20.65, 62.65]);
    expect(trechos.map((trecho) => trecho.posicao.largura)).toEqual([20.65, 62.65]);
    expect(trechos.map((trecho) => trecho.geometriaEspacial?.comprimento)).toEqual([2, 6]);
  });

  it('deve manter elementos e vinculos validos em uma parede completa de oitenta metros', () => {
    const analise = criarAnaliseCompleta();
    const quantidadePaineis = 18;
    const comprimentoPainel = 80 / quantidadePaineis;
    const viga = analise.distribuicaoEstrutural!.paineis[0].resultadoViga!;
    const pilar = analise.distribuicaoEstrutural!.pilares[0].resultadoPilar!;
    analise.distribuicaoEstrutural = {
      codigoRegra: 'PAINEL-GEO-001',
      quantidadePaineis,
      quantidadePilares: quantidadePaineis + 1,
      comprimentoAlvo: 4.5,
      comprimentoMinimoReferencia: 3,
      comprimentoMaximoReferencia: 7,
      paineis: Array.from({ length: quantidadePaineis }, (_, indice) => ({
        indice: indice + 1,
        inicio: indice * comprimentoPainel,
        fim: (indice + 1) * comprimentoPainel,
        comprimento: comprimentoPainel,
        resultadoViga: { ...viga, vao: comprimentoPainel },
      })),
      pilares: Array.from({ length: quantidadePaineis + 1 }, (_, indice) => ({
        indice: indice + 1,
        posicaoLongitudinal: indice * comprimentoPainel,
        classificacao:
          indice === 0 || indice === quantidadePaineis
            ? ('EXTREMIDADE' as const)
            : ('INTERMEDIARIO' as const),
        paineisConectados: [indice, indice + 1].filter(
          (painel) => painel >= 1 && painel <= quantidadePaineis,
        ),
        resultadoPilar: pilar,
      })),
      estadoVerificacaoEstrutural: 'NAO_VERIFICADO',
      memoriaCalculo: 'Dezoito painéis.',
      fonte: 'Melo (2013).',
      limitacoes: 'Preliminar.',
    };
    analise.elementosVao = [
      {
        indiceAbertura: 1,
        tipoAbertura: 'JANELA',
        tipoElemento: 'VERGA',
        inicioHorizontal: 1.3,
        fimHorizontal: 2.7,
        base: 1.9,
        topo: 2,
        comprimento: 1.4,
        altura: 0.1,
        espessuraAdotada: 0.1,
        traspasse: 0.1,
        aplicavel: true,
        cabeNaParede: true,
        estadoVerificacaoEstrutural: 'NAO_VERIFICADO',
        memoriaCalculo: 'L + 2t.',
        fonte: 'SINAPI.',
        limitacoes: 'Preliminar.',
      },
      {
        indiceAbertura: 1,
        tipoAbertura: 'JANELA',
        tipoElemento: 'CONTRAVERGA',
        inicioHorizontal: 1,
        fimHorizontal: 3,
        base: 0.8,
        topo: 0.9,
        comprimento: 2,
        altura: 0.1,
        espessuraAdotada: 0.1,
        traspasse: 0.4,
        aplicavel: true,
        cabeNaParede: true,
        estadoVerificacaoEstrutural: 'NAO_VERIFICADO',
        memoriaCalculo: 'L + 2t.',
        fonte: 'SINAPI.',
        limitacoes: 'Preliminar.',
      },
    ];

    const cena = adaptarAnaliseParaCena(
      {
        comprimento: 80,
        altura: 3,
        espessura: 0.09,
        material: 'Bloco cerâmico',
        portas: 0,
        janelas: 1,
        aberturas: [
          {
            tipo: 'JANELA',
            largura: 1.2,
            altura: 1,
            quantidade: 1,
            centroHorizontal: 2,
            distanciaPiso: 0.9,
          },
        ],
      },
      analise,
    );

    expect(cena.elementos.filter((elemento) => elemento.tipo === 'PAREDE')).toHaveLength(18);
    expect(cena.elementos.filter((elemento) => elemento.tipo === 'VIGA')).toHaveLength(18);
    expect(cena.elementos.filter((elemento) => elemento.tipo === 'PILAR')).toHaveLength(19);
    expect(cena.elementos.find((elemento) => elemento.id === 'painel-18')?.rotuloCurto).toBe('P18');
    expect(cena.elementos.find((elemento) => elemento.id === 'viga-18')?.rotuloCurto).toBe('V18');
    expect(cena.elementos.find((elemento) => elemento.id === 'pilar-19')?.rotuloCurto).toBe('Pi19');
    expect(new Set(cena.elementos.map((elemento) => elemento.id)).size).toBe(cena.elementos.length);
    expect(
      cena.elementos.every((elemento) => Object.values(elemento.posicao).every(Number.isFinite)),
    ).toBe(true);
    const ids = new Set(cena.elementos.map((elemento) => elemento.id));
    expect(
      cena.vinculos.every((vinculo) => ids.has(vinculo.origemId) && ids.has(vinculo.destinoId)),
    ).toBe(true);
  });
});

function criarAnaliseCompleta(): AnaliseGeometricaResponse {
  return {
    area: 18,
    volume: 1.62,
    areaBruta: 22.4,
    areaPortas: 1.89,
    areaJanelas: 2.88,
    areaAberturas: 4.77,
    areaLiquida: 17.63,
    memoriaCalculoAberturas: '22,4 - 4,77 = 17,63 m²',
    estimativaMaterial: {
      codigoMaterial: 'BLOCO_CERAMICO',
      nomeMaterial: 'Bloco cerâmico',
      quantidade: 250,
      unidade: 'un',
      percentualPerda: 5,
      memoriaCalculo: 'Área líquida × consumo.',
      aplicavel: true,
      motivoNaoAplicabilidade: '',
      aviso: '',
    },
    resultadosRegrasTecnicas: [
      {
        codigoRegra: 'CARGA_LINEAR_PAREDE_001',
        nome: 'Ação linear preliminar da parede sobre eventual viga',
        nivel: 'INFORMACAO',
        aplicavel: true,
        mensagem: 'Carga calculada.',
        valor: 3,
        unidade: 'kN/m',
        memoriaCalculo: 'q = 3 kN/m.',
        fonte: 'NBR 6120.',
        limitacoes: 'Peso próprio sem revestimento.',
        versao: '1',
        interpretacao: 'Ação permanente linear característica.',
        motivoAplicabilidade: 'Material coberto.',
        referenciaAtualRelacionada: 'NBR 6120.',
        confiabilidadeRegra: 'REFERÊNCIA EXATA',
        estadoVerificacaoEstrutural: 'NÃO VERIFICADO',
        grandeza: 'Ação permanente linear média',
        elementoAnalisado: 'Parede como carga sobre eventual viga',
        trechoAtuacao: 'Comprimento total',
        naturezaResultado: 'SOLICITAÇÃO',
      },
      {
        codigoRegra: 'RESISTENCIA_PAREDE_001',
        nome: 'Resistência da vedação',
        nivel: 'ATENCAO',
        aplicavel: false,
        mensagem: 'Dados insuficientes.',
        valor: null,
        unidade: 'kN/m',
        memoriaCalculo: 'A resistência do bloco isolado não define a parede.',
        fonte: 'NBR 15270-1.',
        limitacoes: 'Sem limite numérico.',
        versao: '1.1',
        interpretacao: 'Não há limite compatível.',
        motivoAplicabilidade: 'Faltam dados do conjunto.',
        referenciaAtualRelacionada: 'NBR 15270-1.',
        confiabilidadeRegra: 'DADOS INSUFICIENTES',
        estadoVerificacaoEstrutural: 'NAO_VERIFICADO',
        grandeza: 'Capacidade resistente da vedação',
        elementoAnalisado: 'Parede de blocos cerâmicos',
        trechoAtuacao: 'Base da vedação',
        naturezaResultado: 'RESISTENCIA — DADOS INSUFICIENTES',
      },
    ],
    distribuicaoEstrutural: {
      codigoRegra: 'PAINEL-GEO-001',
      quantidadePaineis: 1,
      quantidadePilares: 1,
      comprimentoAlvo: 4.5,
      comprimentoMinimoReferencia: 3,
      comprimentoMaximoReferencia: 7,
      paineis: [
        {
          indice: 1,
          inicio: 0,
          fim: 8,
          comprimento: 8,
          resultadoViga: {
            codigoRegraGeometrica: 'VIGA-GEO-001',
            codigoRegraCarga: 'VIGA-CARGA-001',
            vao: 8,
            largura: 0.12,
            alturaEstimadaSemArredondamento: 0.8,
            alturaAdotada: 0.8,
            fck: 25,
            parcelasCarga: [
              {
                codigo: 'PAREDE',
                descricao: 'Parede',
                valor: 3,
                unidade: 'kN/m',
                natureza: 'PERMANENTE',
                memoriaCalculo: 'Peso / comprimento.',
              },
              {
                codigo: 'LAJE_SOBRECARGA',
                descricao: 'Sobrecarga da laje',
                valor: 2,
                unidade: 'kN/m',
                natureza: 'VARIAVEL',
                memoriaCalculo: 'Carga × influência.',
              },
            ],
            cargaCaracteristicaTotal: 5,
            momentoFletorCaracteristicoMaximo: 40,
            cortanteCaracteristicoMaximo: 20,
            reacaoApoioA: 20,
            reacaoApoioB: 20,
            avisoCargaLaje: null,
            estadoVerificacaoEstrutural: 'NAO_VERIFICADO',
            memoriaCalculo: 'h = L/10.',
            fonte: 'Melo (2013).',
            limitacoes: 'Não verifica resistência.',
          },
        },
      ],
      pilares: [
        {
          indice: 1,
          posicaoLongitudinal: 0.095,
          classificacao: 'EXTREMIDADE',
          paineisConectados: [1],
          resultadoPilar: {
            codigoRegra: 'PILAR-GEO-001',
            alturaLivre: 2.8,
            posicao: 'EXTREMIDADE',
            menorDimensao: 0.19,
            maiorDimensao: 0.25,
            areaTeorica: 0.04,
            areaAdotada: 0.0475,
            coeficienteCorrecaoPosicao: 1.5,
            coeficienteAdicionalGammaN: 1,
            solicitacaoVigaDeCalculo: 28,
            pesoProprioPilarCaracteristico: 3,
            solicitacaoTotalDeCalculo: 32.2,
            parcelasSolicitacao: [],
            estadoVerificacaoEstrutural: 'NAO_VERIFICADO',
            memoriaCalculo: 'Reação + peso próprio.',
            fonte: 'Melo (2013).',
            limitacoes: 'Não verifica resistência.',
          },
        },
      ],
      estadoVerificacaoEstrutural: 'NAO_VERIFICADO',
      memoriaCalculo: 'Distribuição preliminar.',
      fonte: 'Melo (2013).',
      limitacoes: 'Não verifica resistência.',
    },
  };
}
