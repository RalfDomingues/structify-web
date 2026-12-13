import type { AnaliseGeometricaResponse } from '../../../core/api/analise-geometrica.models';
import type { ParedeAdicionalProjeto } from '../../../core/api/perfis-locais.service';
import type { AnaliseParedeConjunto } from '../../analise/formulario-analise/analise-conjunto';
import { adaptarAnaliseParaCena } from './adaptar-analise-para-cena';
import { distinguirExtremidadesCoincidentes2D, montarConjuntoCena, projetarBarroteNaVistaDaParede, recomporResultadosLajeCompartilhada } from './montar-conjunto-cena';
import { pilarNoPlano } from './pilares-compartilhados';
import type { MalhaApoiosLaje } from '../../analise/casa/apoios-laje-casa';
import { detectarMalhaApoiosLaje } from '../../analise/casa/apoios-laje-casa';
import { criarParedesCasaDemonstracao } from '../../analise/formulario-analise/cenarios-formulario';
import { auditarCamposCena } from './auditar-campos-cena';
import { adicionarPisoMadeiraCompartilhado } from './montar-piso-madeira-compartilhado';
import type { ElementoCena } from './modelo-cena';
import type { LajeCompartilhada } from './laje-compartilhada';
import { avaliarConjunto } from '../../analise/resultados-analise/avaliacao-conjunto';

it('projeta apenas a secao do barrote no apoio da parede', () => {
  const parede = {
    id: 'principal:parede', tipo: 'PAREDE', paredeConjuntoId: 'principal',
    transformacaoConjunto: { x: 0, z: 0, rotacaoY: 0 },
    geometriaEspacial: { x: 0, y: 0, z: -0.05, comprimento: 8, altura: 2.8, profundidade: 0.1 },
    posicao: { x: 8, y: 18, largura: 84, altura: 50 },
  } as ElementoCena;
  const laje = {
    geometriaEspacial: { x: 0, y: 2.8, z: -6, comprimento: 8, altura: 0.025, profundidade: 6 },
  } as ElementoCena;
  const barrote = {
    id: 'barrote-compartilhado-1', paredesConjuntoIds: ['principal', '4'],
    geometriaEspacial: { x: 0.21, y: 2.6, z: -6, comprimento: 0.08, altura: 0.2, profundidade: 6 },
  } as ElementoCena;
  const frechal = { posicao: { x: 8, y: 15, largura: 84, altura: 4 } } as ElementoCena;
  const secao = projetarBarroteNaVistaDaParede(barrote, parede, [parede], laje, [frechal]);

  expect(secao.paredesConjuntoIds).toEqual(['principal']);
  expect(secao.posicao.x).toBeCloseTo(10.205);
  expect(secao.posicao.largura).toBeCloseTo(0.84);
  expect(secao.posicao.altura).toBeCloseTo(50 * 0.2 / 2.8);
  expect(secao.posicao.y + secao.posicao.altura).toBeCloseTo(15);
});

it('distingue as duas extremidades projetadas na mesma posição sem mover a altura da cena', () => {
  const secao = (id: number, parede: string, x: number): ElementoCena => ({
    id: `barrote-compartilhado-${id}`,
    tipo: 'VIGA',
    rotulo: `Barrote ${id}`,
    paredesConjuntoIds: [parede],
    posicao: { x, y: 11, largura: 0.84, altura: 3.57 },
  }) as ElementoCena;
  const secoes = [secao(1, '4', 20), secao(17, '4', 20), secao(2, '4', 26), secao(1, 'principal', 20)];

  distinguirExtremidadesCoincidentes2D(secoes);

  expect(secoes).toHaveLength(4);
  expect(secoes[0].posicao.x).toBeCloseTo(19.62);
  expect(secoes[1].posicao.x).toBeCloseTo(20.42);
  expect(secoes[0].posicao.largura).toBeCloseTo(0.8);
  expect(secoes[1].posicao.largura).toBeCloseTo(0.8);
  expect(secoes.every((item) => item.posicao.y === 11 && item.posicao.altura === 3.57)).toBe(true);
  expect(secoes[2].posicao.x).toBe(26);
  expect(secoes[3].posicao.x).toBe(20);
  expect(secoes[0].rotulo).toContain('apoio 1 de 2');
  expect(secoes[1].rotulo).toContain('apoio 2 de 2');
  expect(secoes[0].secaoApoioCoincidente2D).toBe(true);
  expect(secoes[1].ladoApoioCoincidente2D).toBe(1);
  expect(secoes[2].secaoApoioCoincidente2D).toBeUndefined();
});

describe('cena de análise do conjunto', () => {
  it('mostra solicitação e limite resistente do barrote somente no trecho associado', () => {
    const solicitacao = {
      vao: 6,
      largura: 0.08,
      altura: 0.3,
      momentoPermanenteCaracteristico: 0.3,
      momentoVariavelCaracteristico: 1.2,
      resistenciaFlexao: {
        cargaSolicitanteEquivalenteKN: null,
        limiteCargaEquivalenteKN: 2.4,
        momentoSolicitanteKNm: 2.85,
        momentoResistenteKNm: 1.8,
        secaoAtende: false,
        estado: 'CALCULADO_COMPARAVEL',
        perfil: 'PERFIL_INTERNO_PROPOSTO_C14',
        fonte: 'ABNT NBR 7190-1:2022',
        limitacoes: 'Flecha e ligações não verificadas.',
      },
    };
    const laje = {
      comprimento: 8,
      profundidade: 6,
      madeira: true,
      malhaApoios: null,
      resultado: {
        casaAraucaria: {
          pisoSuperior: {
            barrotes: [
              {
                posicaoHorizontal: 0.25,
                solicitacao,
                trechos: [{ inicio: 0, fim: 6, solicitacao }],
              },
            ],
          },
        },
      },
    } as unknown as LajeCompartilhada;
    const elementos: ElementoCena[] = [];

    adicionarPisoMadeiraCompartilhado(elementos, [], [], laje, 0);

    const resultados = elementos[0].resultados;
    expect(elementos[0].geometriaEspacial).toMatchObject({ altura: 0.3, y: -0.3 });
    expect(resultados.find((item) => item.rotulo === 'Dimensões do barrote')?.valor).toContain(
      '0,08 × 0,30 m',
    );
    expect(resultados.find((item) => item.rotulo === 'Carga solicitante')?.valor).toBe('3,80 kN');
    expect(resultados.find((item) => item.rotulo === 'Limite resistente')?.valor).toBe('2,40 kN');
    expect(
      resultados.filter((item) => item.grupo === 'VERIFICACAO').map((item) => item.rotulo),
    ).toEqual(['Carga solicitante', 'Limite resistente']);
    expect(resultados.find((item) => item.rotulo === 'Limite resistente')?.estadoVerificacao).toBe(
      'NAO_ATENDIDO',
    );
  });

  it('exibe a faixa de assoalho no grupo padrão de comparação com limite', () => {
    const resultado = {
      casaAraucaria: {
        pisoSuperior: {
          solicitacaoAssoalho: {
            momentoPermanenteCaracteristico: 0.004215234375,
            momentoVariavelCaracteristico: 0.046875,
            resistenciaFlexao: {
              cargaSolicitanteEquivalenteKN: 1.14,
              limiteCargaEquivalenteKN: 8.17,
              momentoSolicitanteKNm: 0.0711,
              momentoResistenteKNm: 0.5104,
              secaoAtende: true,
              perfil: 'PERFIL_INTERNO_PROPOSTO_C14',
              fonte: 'ABNT NBR 7190-1:2022',
              limitacoes: 'Faixa hipotética; não verifica ligações.',
            },
          },
          barrotes: [],
        },
      },
    } as unknown as AnaliseGeometricaResponse;
    const cena = montarConjuntoCena([], [], {
      comprimento: 8,
      profundidade: 6,
      espessura: 0.025,
      altura: 2.8,
      espessuraParede: 0.09,
      madeira: true,
      resultado,
      malhaApoios: null,
    });
    const piso = cena.elementos.find((elemento) => elemento.id === 'laje-compartilhada')!;
    const comparacao = piso.resultados.filter((item) => item.grupo === 'VERIFICACAO');

    expect(comparacao.map((item) => [item.rotulo, item.valor])).toEqual([
      ['Carga solicitante', '1,14 kN'],
      ['Limite resistente', '8,17 kN'],
    ]);
    expect(comparacao[0].valor).not.toMatch(/Não calculad[oa]|Indisponível/);
  });

  it('liga a armadura proposta da versão 27 à avaliação coerente do conjunto', () => {
    const paredes = [
      { id: 1, eixo: 'X', inicioX: 8, inicioZ: 0, fimX: 8, fimZ: -6 },
      { id: 2, eixo: 'Z', inicioX: 8, inicioZ: -6, fimX: 0, fimZ: -6 },
      { id: 3, eixo: 'X', inicioX: 0, inicioZ: -6, fimX: 0, fimZ: 0 },
      {
        id: 4,
        eixo: 'X',
        inicioX: 3.5333738085379514,
        inicioZ: -0.045,
        fimX: 3.5333738085379514,
        fimZ: -5.955,
      },
    ].map((parede) => ({
      ...parede,
      espessura: 0.09,
      baseY: 0,
      altura: 2.795,
      sentido: -1 as const,
      valores: { pilar: { incluir: true } },
      aberturas: [],
    })) as unknown as ParedeAdicionalProjeto[];
    const malha = detectarMalhaApoiosLaje(8, 6, paredes, false, 0.09)!;
    const resultado = {
      areaLiquida: 20,
      memoriaCalculoAberturas: '',
      estimativaMaterial: {
        quantidade: 0,
        unidade: 'un',
        aplicavel: false,
        memoriaCalculo: '',
        componentes: [],
      },
      resultadosRegrasTecnicas: [],
      avaliacaoConfiguracao: {
        estado: 'CONFIGURACAO_COERENTE',
        impedimentos: [],
        ressalvas: [],
        criteriosAtendidos: [],
      },
      distribuicaoEstrutural: {
        paineis: [
          {
            comprimento: 8,
            resultadoViga: {
              fck: 25,
              parcelasCarga: [
                { codigo: 'LAJE_PERMANENTE_ADICIONAL', natureza: 'PERMANENTE', valor: 24 },
                { codigo: 'LAJE_SOBRECARGA', natureza: 'VARIAVEL', valor: 9 },
              ],
            },
          },
        ],
      },
    } as unknown as AnaliseGeometricaResponse;
    const analises = [
      {
        id: null,
        rotulo: 'Parede principal',
        configuracao: {
          comprimento: 8,
          altura: 2.8,
          espessura: 0.09,
          material: 'Bloco cerâmico',
          portas: 0,
          janelas: 0,
          aberturas: [],
        },
        resultado,
      },
    ] as unknown as AnaliseParedeConjunto[];

    const cena = montarConjuntoCena(analises, paredes, {
      comprimento: 8,
      profundidade: 6,
      espessura: 0.1,
      altura: 2.8,
      espessuraParede: 0.09,
      madeira: false,
      malhaApoios: malha,
      resultado,
    });
    const laje = cena.elementos.find((elemento) => elemento.id === 'laje-compartilhada')!;

    expect(laje.resultados.find((item) => item.rotulo === 'Carga solicitante')?.valor).toBe(
      '16,05 kN·m/m',
    );
    expect(
      laje.resultados.find((item) => item.rotulo === 'Limite resistente')?.estadoVerificacao,
    ).toBe('ATENDIDO');
    const avaliacao = avaliarConjunto(analises, cena);
    expect(avaliacao.estado).toBe('CONFIGURACAO_COERENTE');
    expect(avaliacao.secoes[0].impedimentos).toEqual([]);
    expect(avaliacao.secoes[0].ressalvas).toEqual([]);
  });
  it('alinha a viga superior às paredes horizontal invertida e transversal na casa composta', () => {
    const paredes = criarParedesCasaDemonstracao('BLOCO_CERAMICO');
    const malhaApoios = detectarMalhaApoiosLaje(8, 6, paredes, false, 0.09)!;
    const resultado = {
      areaLiquida: 20,
      memoriaCalculoAberturas: '',
      estimativaMaterial: {
        quantidade: 0,
        unidade: 'un',
        aplicavel: false,
        memoriaCalculo: '',
        componentes: [],
      },
      resultadosRegrasTecnicas: [],
    } as unknown as AnaliseGeometricaResponse;
    const configuracao = {
      comprimento: 8,
      altura: 2.8,
      espessura: 0.09,
      material: 'Bloco cerâmico',
      portas: 0,
      janelas: 0,
      aberturas: [],
    };
    const analises = [
      { id: null, rotulo: 'Parede principal', configuracao, resultado },
      ...paredes.map((parede) => ({
        id: parede.id,
        rotulo: `Parede ${parede.id}`,
        configuracao: {
          ...configuracao,
          comprimento:
            parede.eixo === 'X'
              ? Math.abs(parede.fimZ - parede.inicioZ)
              : Math.abs(parede.fimX - parede.inicioX),
        },
        resultado,
      })),
    ] as unknown as AnaliseParedeConjunto[];

    const cena = montarConjuntoCena(analises, paredes, {
      comprimento: 8,
      profundidade: 6,
      espessura: 0.15,
      altura: 2.8,
      espessuraParede: 0.09,
      madeira: false,
      malhaApoios,
      resultado,
    });
    expect(auditarCamposCena(cena)).toEqual([]);
    const vigaParede2 = cena.elementos.find(
      (elemento) =>
        elemento.tipo === 'VIGA' &&
        elemento.paredeConjuntoId === '2' &&
        elemento.id.startsWith('viga-topo-'),
    )!;
    const vigaParede6 = cena.elementos.find(
      (elemento) =>
        elemento.tipo === 'VIGA' &&
        elemento.paredeConjuntoId === '6' &&
        elemento.id.startsWith('viga-topo-'),
    )!;

    expect(vigaParede2.geometriaEspacial).toMatchObject({ x: 0, comprimento: 8 });
    expect(
      vigaParede2.geometriaEspacial!.z + vigaParede2.geometriaEspacial!.profundidade / 2,
    ).toBeCloseTo(-6);
    expect(vigaParede6.geometriaEspacial).toMatchObject({ z: -6, profundidade: 3 });
    expect(
      vigaParede6.geometriaEspacial!.x + vigaParede6.geometriaEspacial!.comprimento / 2,
    ).toBeCloseTo(6);
    expect([vigaParede2, vigaParede6].map((viga) => viga.posicao.y)).toEqual([9, 9]);
    expect(
      cena.elementosVista2D?.filter(
        (elemento) => elemento.id === vigaParede2.id || elemento.id === vigaParede6.id,
      ),
    ).toHaveLength(2);
  });

  it('posiciona no encontro global o apoio local devolvido pela análise de parede invertida', () => {
    const resultadoPilar = {
      alturaLivre: 2.8,
      menorDimensao: 0.19,
      maiorDimensao: 0.19,
      areaAdotada: 0.0361,
      parcelasSolicitacao: [],
      estadoVerificacaoEstrutural: 'NAO_VERIFICADO',
      memoriaCalculo: 'Resposta da análise HTTP.',
      fonte: 'PILAR-GEO-001',
      limitacoes: 'Preliminar.',
      solicitacaoVigaDeCalculo: 0,
      pesoProprioPilarCaracteristico: 0,
    };
    const apoios = [0.095, 2, 4, 7.905].map((posicao, indice) => ({
      indice: indice + 1,
      posicaoLongitudinal: posicao,
      inicioHorizontal: Math.max(0, posicao - 0.095),
      fimHorizontal: Math.min(8, posicao + 0.095),
      dimensaoLongitudinal: 0.19,
      classificacao: indice === 0 || indice === 3 ? 'EXTREMIDADE' : 'INTERMEDIARIO',
      paineisConectados: [],
      resultadoPilar,
    }));
    const analise = {
      areaBruta: 22.4,
      areaLiquida: 16,
      volume: 1.44,
      memoriaCalculoAberturas: 'Parede de referência.',
      estimativaMaterial: {
        quantidade: 517,
        unidade: 'un',
        aplicavel: true,
        memoriaCalculo: 'Estimativa da API.',
        componentes: [],
      },
      resultadosRegrasTecnicas: [],
      distribuicaoEstrutural: {
        quantidadePaineis: 3,
        quantidadePilares: 4,
        pilares: apoios,
        paineis: [0, 2, 4].map((inicio, indice) => ({
          indice: indice + 1,
          inicio,
          fim: [2, 4, 8][indice],
          comprimento: [2, 2, 4][indice],
          resultadoViga: null,
        })),
      },
    } as unknown as AnaliseGeometricaResponse;
    const configuracao = {
      comprimento: 8,
      altura: 2.8,
      espessura: 0.09,
      material: 'Bloco cerâmico',
      portas: 0,
      janelas: 3,
      aberturas: [],
    };
    const paredeInvertida = {
      id: 2,
      eixo: 'Z' as const,
      inicioX: 8,
      inicioZ: -6,
      fimX: 0,
      fimZ: -6,
      baseY: 0,
      altura: 2.8,
      espessura: 0.09,
      sentido: -1 as const,
      valores: {},
      aberturas: [],
    } as unknown as ParedeAdicionalProjeto;

    const requestEfetivo = {
      comprimento: 8,
      altura: 2.8,
      espessura: 0.09,
      codigoMaterial: 'CERAMICO',
      aberturas: [],
      viga: null,
      pilar: null,
      posicoesApoiosIntermediarios: [2, 4],
    };
    const cena = montarConjuntoCena(
      [
        {
          id: 2,
          rotulo: 'Parede 2',
          configuracao,
          resultado: analise,
          requestEfetivo,
          avisos: ['Apoio extremo estimado.'],
        },
      ],
      [paredeInvertida],
      null,
    );
    const pilares = cena.elementos.filter((elemento) => elemento.tipo === 'PILAR');
    const centrosGlobais = pilares.map(
      (pilar) => pilarNoPlano(pilar.geometriaEspacial!, pilar.transformacaoConjunto).x,
    );

    [7.905, 6, 4, 0.095].forEach((esperado, indice) => {
      expect(centrosGlobais[indice]).toBeCloseTo(esperado, 6);
      expect(
        pilarNoPlano(pilares[indice].geometriaEspacial!, pilares[indice].transformacaoConjunto).z,
      ).toBeCloseTo(-6, 6);
    });
    const apoioCorrelacionado = pilares[1].correlacoesAnaliseParede?.[0];
    expect(apoioCorrelacionado).toMatchObject({
      idParede: 2,
      rotuloParede: 'Parede 2',
      requestEfetivo,
      avisos: ['Apoio extremo estimado.'],
      apoioCorrespondente: {
        indice: 2,
        posicaoLocal: 2,
        coordenadaGlobal: { x: '6,00', z: '-6,00' },
      },
    });
    expect(apoioCorrelacionado?.resposta).toBe(analise);
  });

  it('preserva a faixa isolada como referência e mantém a verificação da laje compartilhada não verificada', () => {
    const rastreabilidade = {
      entrada: '',
      regra: '',
      fonte: 'Perfil didático de faixa 1 m',
      hipotese: '',
      limitacao: '',
    };
    const referencia = [
      {
        rotulo: 'Carga solicitante',
        valor: '47,25 kN',
        natureza: 'VERIFICACAO' as const,
        grupo: 'VERIFICACAO' as const,
        estadoVerificacao: 'NAO_VERIFICADO',
        ordem: 1,
        destaque: 'COMPLEMENTAR' as const,
        rastreabilidade,
      },
      {
        rotulo: 'Limite resistente',
        valor: '6,75 kN',
        natureza: 'VERIFICACAO' as const,
        grupo: 'VERIFICACAO' as const,
        estadoVerificacao: 'NAO_ATENDIDO',
        ordem: 2,
        destaque: 'COMPLEMENTAR' as const,
        rastreabilidade,
      },
      {
        rotulo: 'Dimensões da laje',
        valor: 'Altura 10 cm × Profundidade 6 m × Comprimento 8 m',
        natureza: 'GEOMETRIA' as const,
        grupo: 'GEOMETRIA' as const,
        estadoVerificacao: 'NAO_SE_APLICA',
        ordem: 3,
        destaque: 'COMPLEMENTAR' as const,
        rastreabilidade,
      },
    ];
    const compartilhados = [
      { ...referencia[0], valor: 'Não calculada', estadoVerificacao: 'NAO_VERIFICADO' },
      { ...referencia[1], valor: 'Não calculado', estadoVerificacao: 'NAO_VERIFICADO' },
      { ...referencia[2], valor: 'Geometria da laje única', grupo: 'GEOMETRIA' as const },
    ];

    const resultados = recomporResultadosLajeCompartilhada(referencia, compartilhados);

    expect(resultados.find((resultado) => resultado.rotulo === 'Carga solicitante')?.valor).toBe(
      'Não calculada',
    );
    expect(
      resultados.find((resultado) => resultado.rotulo === 'Limite resistente')?.estadoVerificacao,
    ).toBe('NAO_VERIFICADO');
    expect(
      resultados.find((resultado) => resultado.rotulo === 'Referência da faixa isolada de 1 m'),
    ).toMatchObject({
      valor: 'Solicitação 47,25 kN · limite 6,75 kN',
      estadoVerificacao: 'NAO_VERIFICADO',
    });
    expect(resultados.filter((resultado) => resultado.rotulo === 'Dimensões da laje')).toHaveLength(
      1,
    );
    expect(resultados.find((resultado) => resultado.rotulo === 'Dimensões da laje')?.valor).toBe(
      'Geometria da laje única',
    );
  });

  it('posiciona resultados por parede e inclui uma única laje compartilhada', () => {
    const resultado = {
      areaLiquida: 20,
      memoriaCalculoAberturas: 'área líquida',
      estimativaMaterial: {
        quantidade: 100,
        unidade: 'un',
        aplicavel: true,
        memoriaCalculo: 'estimativa',
        componentes: [],
      },
      resultadosRegrasTecnicas: [],
    } as unknown as AnaliseGeometricaResponse;
    const configuracao = {
      comprimento: 8,
      altura: 2.8,
      espessura: 0.09,
      material: 'Bloco cerâmico',
      portas: 0,
      janelas: 0,
      aberturas: [],
    };
    const analises = [
      { id: null, rotulo: 'Parede principal', configuracao, resultado },
      { id: 1, rotulo: 'Parede 1', configuracao: { ...configuracao, comprimento: 6 }, resultado },
    ] as AnaliseParedeConjunto[];
    const paredes = [
      { id: 1, eixo: 'X', inicioX: 8, inicioZ: 0, fimX: 8, fimZ: -6 },
    ] as ParedeAdicionalProjeto[];
    const cena = montarConjuntoCena(analises, paredes, {
      comprimento: 8,
      profundidade: 6,
      espessura: 0.1,
      altura: 2.8,
      espessuraParede: 0.09,
      madeira: false,
    });
    expect(auditarCamposCena(cena)).toEqual([]);
    expect(cena.modeloConjunto).toBe(true);
    expect(cena.elementos.filter((elemento) => elemento.tipo === 'LAJE')).toHaveLength(1);
    expect(
      cena.elementosVista2D?.filter((elemento) => elemento.id === 'laje-compartilhada'),
    ).toHaveLength(1);
    expect(
      cena.elementos.find((elemento) => elemento.id === '1:parede')?.transformacaoConjunto,
    ).toEqual({ x: 8, z: 0, rotacaoY: Math.PI / 2 });
    expect(
      cena.elementos.find((elemento) => elemento.id === 'laje-compartilhada')?.resultados[0].valor,
    ).toBe('Não calculada');
    const resultadosLaje = cena.elementos.find(
      (elemento) => elemento.id === 'laje-compartilhada',
    )!.resultados;
    expect(
      Object.fromEntries(resultadosLaje.map((item) => [item.rotulo, item.valor])),
    ).toMatchObject({
      'Carga solicitante': 'Não calculada',
      'Limite resistente': 'Não calculado',
      'Dimensões da laje': 'Altura 10 cm × Profundidade 6 m × Comprimento 8 m',
      'Área compartilhada': '48,00 m²',
      'Volume geométrico de concreto': '4.800,00 L',
      'Consumo estimado de concreto C25': 'Não calculado',
    });
    expect(
      cena.elementos.find((elemento) => elemento.id === 'laje-compartilhada')?.geometriaEspacial?.y,
    ).toBeCloseTo(2.7);
    for (const analise of analises) {
      const prefixo = analise.id === null ? 'principal' : String(analise.id);
      const individual = adaptarAnaliseParaCena(analise.configuracao, analise.resultado);
      for (const elemento of individual.elementos.filter((item) => item.tipo !== 'PILAR')) {
        const id = `${prefixo}:${elemento.id}`;
        const resultadosVista3D = cena.elementos.find((item) => item.id === id)?.resultados ?? [];
        for (const resultadoIndividual of elemento.resultados)
          expect(resultadosVista3D).toContainEqual(resultadoIndividual);
        expect(cena.elementosVista2D?.find((item) => item.id === id)?.resultados).toEqual(
          elemento.resultados,
        );
      }
    }
  });

  it('apresenta geometria, volume e lacunas de verificação nas vigas superiores da laje', () => {
    const analise = {
      areaLiquida: 10,
      memoriaCalculoAberturas: '',
      estimativaMaterial: {
        quantidade: 0,
        unidade: 'un',
        aplicavel: false,
        memoriaCalculo: '',
        componentes: [],
      },
      resultadosRegrasTecnicas: [],
    } as unknown as AnaliseGeometricaResponse;
    const configuracao = {
      comprimento: 4,
      altura: 2.8,
      espessura: 0.1,
      material: 'Bloco cerâmico',
      portas: 0,
      janelas: 0,
      aberturas: [],
    };
    const linhasApoio: NonNullable<MalhaApoiosLaje['linhasApoio']> = [
      { idParede: null, eixo: 'Z', coordenada: 0, inicio: 0, fim: 4, largura: 0.35 },
      { idParede: 1, eixo: 'Z', coordenada: -3, inicio: 0, fim: 4, largura: 0.12 },
      { idParede: 2, eixo: 'X', coordenada: 0, inicio: -3, fim: 0, largura: 0.12 },
      { idParede: 3, eixo: 'X', coordenada: 4, inicio: -3, fim: 0, largura: 0.12 },
    ];
    const malha = {
      tipo: 'PERIMETRO',
      largura: 4,
      profundidade: 3,
      eixoVerticalX: null,
      eixoHorizontalZ: null,
      vaoMaximo: 4,
      maiorDesvioEncontro: 0,
      areasPorParede: new Map([
        [null, 3],
        [1, 3],
        [2, 3],
        [3, 3],
      ]),
      apoiosIntermediariosPorParede: new Map([
        [null, []],
        [1, []],
        [2, []],
        [3, []],
      ]),
      areasPorParedeMadeira: new Map(),
      linhasApoio,
      panos: [
        { largura: 4, profundidade: 3, area: 12, inicioX: 0, inicioZ: -3, eixoBarrotes: 'X' },
      ],
    } as MalhaApoiosLaje;
    const cena = montarConjuntoCena(
      [
        { id: null, rotulo: 'Parede principal', configuracao, resultado: analise },
      ] as AnaliseParedeConjunto[],
      [],
      {
        comprimento: 4,
        profundidade: 3,
        espessura: 0.1,
        altura: 2.8,
        espessuraParede: 0.1,
        madeira: false,
        malhaApoios: malha,
      },
    );
    const viga = cena.elementos.find((elemento) => elemento.id === 'viga-topo-1')!;

    expect(viga.rotulo).toBe('Viga superior da laje · linha visual contínua · frente');
    expect(
      cena.elementos
        .filter((elemento) => elemento.id.startsWith('viga-topo-'))
        .every((elemento) => elemento.posicao.y === 9),
    ).toBe(true);
    expect(viga.paredeConjuntoId).toBe('principal');
    expect(
      cena.elementosVista2D?.find((elemento) => elemento.id === viga.id)?.paredeConjuntoId,
    ).toBe('principal');
    expect(viga.resultados).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          rotulo: 'Dimensões da viga',
          valor: expect.stringContaining('Comprimento 4 m'),
        }),
        expect.objectContaining({ rotulo: 'Volume geométrico de concreto', valor: '0,56 m³' }),
        expect.objectContaining({
          rotulo: 'Consumo de concreto por composição',
          valor: 'Indisponível',
        }),
        expect.objectContaining({ rotulo: 'Carga solicitante', valor: 'Indisponível' }),
        expect.objectContaining({ rotulo: 'Limite resistente', valor: 'Indisponível' }),
      ]),
    );
  });

  it('apresenta a conferência de conservação da área tributária da laje de concreto', () => {
    const resultado = {
      areaLiquida: 48,
      memoriaCalculoAberturas: '',
      estimativaMaterial: {
        quantidade: 100,
        unidade: 'un',
        aplicavel: true,
        memoriaCalculo: 'estimativa',
        componentes: [],
      },
      resultadosRegrasTecnicas: [],
      distribuicaoEstrutural: {
        fonte: 'Análise estrutural de referência',
        paineis: [
          {
            comprimento: 8,
            resultadoViga: {
              parcelasCarga: [
                { codigo: 'LAJE_PERMANENTE_ADICIONAL', natureza: 'PERMANENTE', valor: 1.5 },
                { codigo: 'LAJE_SOBRECARGA', natureza: 'VARIAVEL', valor: 2.25 },
              ],
            },
          },
        ],
      },
    } as unknown as AnaliseGeometricaResponse;
    const configuracao = {
      comprimento: 8,
      altura: 2.8,
      espessura: 0.1,
      material: 'Bloco cerâmico',
      portas: 0,
      janelas: 0,
      aberturas: [],
    };
    const malha: MalhaApoiosLaje = {
      tipo: 'PERIMETRO',
      largura: 8,
      profundidade: 6,
      eixoVerticalX: null,
      eixoHorizontalZ: null,
      vaoMaximo: 6,
      maiorDesvioEncontro: 0,
      areasPorParede: new Map([[null, 48]]),
      areasPorParedeMadeira: new Map(),
      apoiosIntermediariosPorParede: new Map([[null, []]]),
      linhasApoio: [{ idParede: null, eixo: 'Z', coordenada: 0, inicio: 0, fim: 8, largura: 0.35 }],
      panos: [
        { largura: 8, profundidade: 6, area: 48, inicioX: 0, inicioZ: -6, eixoBarrotes: 'Z' },
      ],
    };
    const cena = montarConjuntoCena(
      [
        { id: null, rotulo: 'Parede principal', configuracao, resultado },
      ] as AnaliseParedeConjunto[],
      [],
      {
        comprimento: 8,
        profundidade: 6,
        espessura: 0.1,
        altura: 2.8,
        espessuraParede: 0.1,
        madeira: false,
        malhaApoios: malha,
        resultado,
      },
    );
    const laje = cena.elementos.find((elemento) => elemento.id === 'laje-compartilhada');
    expect(cena.elementos.find((elemento) => elemento.id === 'principal:viga-1')?.rotulo).toBe(
      'Parede principal · Viga inferior · trecho 1',
    );

    expect(laje?.resultados.map(({ rotulo }) => rotulo)).not.toEqual(
      expect.arrayContaining([
        'Área tributária atribuída aos apoios',
        'Reações características agrupadas por coordenada de apoio',
        'Juntas geométricas candidatas',
      ]),
    );
  });

  it('desenha barrotes do piso compartilhado de madeira sem atribuir cargas', () => {
    const resultado = {
      areaLiquida: 10,
      memoriaCalculoAberturas: '',
      resultadosRegrasTecnicas: [],
      casaAraucaria: { paineis: [], inventarioEstrutura: { pecas: [] }, solicitacoes: {} },
    } as unknown as AnaliseGeometricaResponse;
    const configuracao = {
      comprimento: 8,
      altura: 2.8,
      espessura: 0.1,
      material: 'Madeira',
      portas: 0,
      janelas: 0,
      aberturas: [],
    };
    const cena = montarConjuntoCena(
      [
        { id: null, rotulo: 'Parede principal', configuracao, resultado },
      ] as AnaliseParedeConjunto[],
      [],
      {
        comprimento: 8,
        profundidade: 6,
        espessura: 0.025,
        altura: 2.8,
        espessuraParede: 0.1,
        madeira: true,
      },
    );
    const barrotes = cena.elementos.filter((elemento) =>
      elemento.id.startsWith('barrote-compartilhado-'),
    );
    expect(barrotes).toHaveLength(16);
    expect(
      cena.elementosVista2D?.filter((elemento) => elemento.id.startsWith('barrote-compartilhado-')),
    ).toHaveLength(0);
    expect(barrotes[0].posicao.largura).toBeLessThan(2);
    expect(barrotes[0].posicao.altura).toBeGreaterThan(0);
    expect(barrotes[0].geometriaEspacial).toMatchObject({
      comprimento: 0.08,
      altura: 0.2,
      profundidade: 6,
      x: 0.21,
    });
    expect(barrotes[0].geometriaEspacial?.y).toBeCloseTo(2.6);
    const assoalho = cena.elementos.find((elemento) => elemento.id === 'laje-compartilhada');
    expect(assoalho?.geometriaEspacial?.y).toBeCloseTo(2.8);
    expect(barrotes[0].geometriaEspacial!.y + barrotes[0].geometriaEspacial!.altura).toBeCloseTo(
      assoalho!.geometriaEspacial!.y,
    );
    expect(barrotes[0].resultados[0].rastreabilidade.limitacao).toContain(
      'Flecha, estabilidade e ligações não estão verificadas',
    );
    expect(
      barrotes[0].resultados.find((resultado) => resultado.rotulo === 'Quantidade de peças')?.valor,
    ).toBe('1 un');
    expect(
      assoalho?.resultados.find((resultado) => resultado.rotulo === 'Dimensões da laje')?.valor,
    ).toBe('Altura 2,5 cm × Profundidade 6 m × Comprimento 8 m');
    expect(
      assoalho?.resultados.find((resultado) => resultado.rotulo === 'Tábuas de assoalho')?.valor,
    ).toBe('20 un');
    expect(cena.parcelasCarga).toHaveLength(0);
  });

  it('associa cada barrote compartilhado às paredes nos extremos do trecho', () => {
    const elementos = [
      {
        id: 'principal:parede',
        tipo: 'PAREDE',
        rotulo: 'Parede principal',
        paredeConjuntoId: 'principal',
        posicao: { x: 8, y: 18, largura: 84, altura: 50 },
        geometriaEspacial: {
          x: 0,
          y: 0,
          z: -0.05,
          comprimento: 8,
          altura: 2.8,
          profundidade: 0.1,
          esquematica: false,
        },
        transformacaoConjunto: { x: 0, z: 0, rotacaoY: 0 },
        resultados: [],
      },
      {
        id: '1:parede',
        tipo: 'PAREDE',
        rotulo: 'Parede 1',
        paredeConjuntoId: '1',
        posicao: { x: 8, y: 18, largura: 42, altura: 50 },
        geometriaEspacial: {
          x: 0,
          y: 0,
          z: -0.05,
          comprimento: 4,
          altura: 2.8,
          profundidade: 0.1,
          esquematica: false,
        },
        transformacaoConjunto: { x: 0, z: -6, rotacaoY: 0 },
        resultados: [],
      },
    ] as unknown as ElementoCena[];
    const parede = {
      id: 1,
      eixo: 'Z',
      inicioX: 0,
      inicioZ: -6,
      fimX: 4,
      fimZ: -6,
      baseY: 0,
      altura: 2.8,
      espessura: 0.1,
      sentido: 1,
      valores: {},
      aberturas: [],
    } as unknown as ParedeAdicionalProjeto;
    const laje = {
      comprimento: 8,
      profundidade: 6,
      madeira: true,
      malhaApoios: null,
      resultado: null,
    } as unknown as import('./laje-compartilhada').LajeCompartilhada;

    adicionarPisoMadeiraCompartilhado(elementos, [], [parede], laje, 2.8);

    const barrotes = elementos.filter((elemento) =>
      elemento.id.startsWith('barrote-compartilhado-'),
    );
    expect(barrotes).toHaveLength(16);
    expect(
      barrotes.filter((barrote) => barrote.paredesConjuntoIds?.includes('principal')),
    ).toHaveLength(16);
    expect(barrotes.filter((barrote) => barrote.paredesConjuntoIds?.includes('1'))).toHaveLength(8);
    expect(
      barrotes.find((barrote) => barrote.id === 'barrote-compartilhado-9')?.paredesConjuntoIds,
    ).toEqual(['principal']);
  });

  it('associa os barrotes orientados no eixo X às paredes de apoio dos extremos', () => {
    const paredeCena = (id: number, x: number): ElementoCena => ({
      id: `${id}:parede`,
      tipo: 'PAREDE',
      rotulo: `Parede ${id}`,
      paredeConjuntoId: String(id),
      posicao: { x: 8, y: 18, largura: 42, altura: 50 },
      geometriaEspacial: {
        x: 0,
        y: 0,
        z: -0.05,
        comprimento: 6,
        altura: 2.8,
        profundidade: 0.1,
        esquematica: false,
      },
      transformacaoConjunto: { x, z: 0, rotacaoY: Math.PI / 2 },
      resultados: [],
    });
    const elementos = [paredeCena(2, 0), paredeCena(3, 4)];
    const paredes = [0, 4].map((x, indice) => ({
      id: indice + 2,
      eixo: 'X' as const,
      inicioX: x,
      inicioZ: 0,
      fimX: x,
      fimZ: -6,
      baseY: 0,
      altura: 2.8,
      espessura: 0.1,
      sentido: -1,
      valores: {},
      aberturas: [],
    })) as unknown as ParedeAdicionalProjeto[];
    const laje = {
      comprimento: 4,
      profundidade: 6,
      madeira: true,
      malhaApoios: null,
      resultado: null,
    } as unknown as import('./laje-compartilhada').LajeCompartilhada;

    adicionarPisoMadeiraCompartilhado(elementos, [], paredes, laje, 2.8);

    const barrotes = elementos.filter((elemento) =>
      elemento.id.startsWith('barrote-compartilhado-'),
    );
    expect(barrotes).toHaveLength(12);
    expect(
      barrotes.every(
        (barrote) =>
          barrote.paredesConjuntoIds?.includes('2') && barrote.paredesConjuntoIds.includes('3'),
      ),
    ).toBe(true);
  });

  it('apresenta juntas candidatas na laje sem inferir transferência de carga', () => {
    const resultado = {
      areaLiquida: 20,
      memoriaCalculoAberturas: '',
      estimativaMaterial: {
        quantidade: 100,
        unidade: 'un',
        aplicavel: true,
        memoriaCalculo: 'estimativa',
        componentes: [],
      },
      resultadosRegrasTecnicas: [],
    } as unknown as AnaliseGeometricaResponse;
    const configuracao = {
      comprimento: 8,
      altura: 2.8,
      espessura: 0.1,
      material: 'Bloco cerâmico',
      portas: 0,
      janelas: 0,
      aberturas: [],
    };
    const paredes = [
      { id: 1, eixo: 'Z', inicioX: 0, fimX: 4, inicioZ: 0, fimZ: 0, espessura: 0.1 },
      { id: 2, eixo: 'X', inicioX: 2, fimX: 2, inicioZ: -1, fimZ: 1, espessura: 0.1 },
    ] as ParedeAdicionalProjeto[];
    const analises = [
      { id: null, rotulo: 'Parede principal', configuracao, resultado },
      ...paredes.map((parede) => ({
        id: parede.id,
        rotulo: `Parede ${parede.id}`,
        configuracao,
        resultado,
      })),
    ] as AnaliseParedeConjunto[];

    const cena = montarConjuntoCena(analises, paredes, {
      comprimento: 8,
      profundidade: 6,
      espessura: 0.1,
      altura: 2.8,
      espessuraParede: 0.1,
      madeira: false,
    });
    const rotulos =
      cena.elementos
        .find((elemento) => elemento.id === 'laje-compartilhada')
        ?.resultados.map(({ rotulo }) => rotulo) ?? [];

    expect(rotulos).not.toContain('Juntas geométricas candidatas');
    expect(rotulos).not.toContain('Área tributária atribuída aos apoios');
  });

  it('mantém explícito o trecho de madeira no eixo X sem reutilizar resultado do eixo Z', () => {
    const resultado = {
      areaLiquida: 12,
      memoriaCalculoAberturas: '',
      resultadosRegrasTecnicas: [],
      casaAraucaria: { paineis: [], inventarioEstrutura: { pecas: [] }, solicitacoes: {} },
    } as unknown as AnaliseGeometricaResponse;
    const configuracao = {
      comprimento: 3,
      altura: 2.8,
      espessura: 0.1,
      material: 'Madeira',
      portas: 0,
      janelas: 0,
      aberturas: [],
    };
    const malha: MalhaApoiosLaje = {
      tipo: 'PERIMETRO',
      largura: 3,
      profundidade: 4,
      eixoVerticalX: null,
      eixoHorizontalZ: null,
      vaoMaximo: 3,
      maiorDesvioEncontro: 0,
      areasPorParede: new Map([[null, 12]]),
      areasPorParedeMadeira: new Map([[null, 12]]),
      apoiosIntermediariosPorParede: new Map(),
      panos: [
        {
          largura: 3,
          profundidade: 4,
          area: 12,
          inicioX: 0,
          inicioZ: -4,
          eixoBarrotes: 'X' as const,
        },
      ],
    };
    const analises = [
      { id: null, rotulo: 'Parede principal', configuracao, resultado },
    ] as unknown as AnaliseParedeConjunto[];
    const cena = montarConjuntoCena(analises, [], {
      comprimento: 3,
      profundidade: 4,
      espessura: 0.025,
      altura: 2.8,
      espessuraParede: 0.1,
      madeira: true,
      malhaApoios: malha,
    });
    const barrote = cena.elementos.find((elemento) => elemento.id === 'barrote-compartilhado-1');

    expect(barrote?.geometriaEspacial).toMatchObject({ comprimento: 3, profundidade: 0.08 });
    expect(barrote?.posicao.largura).toBe(84);
    expect(barrote?.posicao.altura).toBeLessThan(2);
    expect(
      barrote?.resultados.find(
        (resultado) => resultado.rotulo === 'Reações características do trecho',
      )?.valor,
    ).toBe('Não associadas');
    expect(
      barrote?.resultados.find(
        (resultado) => resultado.rotulo === 'Reações características do trecho',
      )?.rastreabilidade.regra,
    ).toContain('orientação deste pano é X');
    expect(
      barrote?.resultados.some(
        (resultado) => resultado.rotulo === 'Reações características do trecho (G/Q)',
      ),
    ).toBe(false);
  });
});
