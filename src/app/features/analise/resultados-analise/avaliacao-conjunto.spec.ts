import {
  avaliarConjunto,
  eFalhaDeCriterioResistente,
  somenteFalhasResistentes,
} from './avaliacao-conjunto';
import type { AnaliseParedeConjunto } from '../formulario-analise/analise-conjunto';
import type { CenaAnalise } from '../../exploracao/modelo-cena/modelo-cena';

describe('avaliação global localizada', () => {
  it('aponta a viga superior reprovada mesmo com outro vão sem cálculo', () => {
    const analises = [
      {
        id: null,
        rotulo: 'Parede principal',
        resultado: {
          avaliacaoConfiguracao: {
            estado: 'CONFIGURACAO_COERENTE',
            impedimentos: [],
            ressalvas: [],
            criteriosAtendidos: [],
          },
        },
      },
    ] as unknown as AnaliseParedeConjunto[];
    const cena = {
      elementos: [
        { id: 'principal:parede', tipo: 'PAREDE', resultados: [] },
        {
          id: 'viga-topo-1',
          tipo: 'VIGA',
          rotulo: 'Viga superior da laje',
          paredeConjuntoId: 'principal',
          resultados: [
            { rotulo: 'Carga solicitante', valor: 'vão 1: 38,00 kN·m; vão 2: Não calculado' },
            {
              rotulo: 'Limite resistente',
              valor: 'vão 1: 35,76 kN·m; vão 2: Não calculado',
              estadoVerificacao: 'NAO_ATENDIDO',
            },
          ],
        },
      ],
    } as unknown as CenaAnalise;

    const avaliacao = avaliarConjunto(analises, cena);

    expect(avaliacao.estado).toBe('CONFIGURACAO_INADEQUADA');
    expect(avaliacao.secoes[0].impedimentos).toHaveLength(1);
    expect(avaliacao.secoes[0].impedimentos[0].elementoId).toBe('viga-topo-1');
  });

  it('não repete a falha de um frechal já identificada pela API', () => {
    const analises = [
      {
        id: 4,
        rotulo: 'Parede 4',
        resultado: {
          avaliacaoConfiguracao: {
            estado: 'CONFIGURACAO_INADEQUADA',
            impedimentos: [
              'Frechal 1 não atende: solicitação 22,57 kN > limite resistente 19,62 kN.',
            ],
            ressalvas: [],
            criteriosAtendidos: [],
          },
        },
      },
    ] as unknown as AnaliseParedeConjunto[];
    const cena = {
      elementos: [
        { id: '4:painel-1', tipo: 'PAREDE', paredeConjuntoId: '4', resultados: [] },
        {
          id: '4:frechal-1',
          tipo: 'VIGA',
          paredeConjuntoId: '4',
          resultados: [
            { rotulo: 'Carga solicitante', valor: '22,58 kN' },
            { rotulo: 'Limite resistente', valor: '19,62 kN', estadoVerificacao: 'NAO_ATENDIDO' },
          ],
        },
      ],
    } as unknown as CenaAnalise;
    const impedimentos = avaliarConjunto(analises, cena).secoes[0].impedimentos;
    expect(impedimentos).toHaveLength(1);
    expect(impedimentos[0].elementoId).toBe('4:frechal-1');
  });
  it('marca o vão da parede invertida quando o pilar transversal termina junto à sua face', () => {
    const analises = [null, 2, 6].map((id) => ({
      id,
      rotulo: id === null ? 'Principal' : `Parede ${id}`,
      resultado: {
        avaliacaoConfiguracao: {
          estado: 'CONFIGURACAO_COERENTE',
          impedimentos: [],
          ressalvas: [],
          criteriosAtendidos: [],
        },
      },
    })) as unknown as AnaliseParedeConjunto[];
    const abertura = {
      id: '2:janela-1',
      tipo: 'ABERTURA',
      rotulo: 'Parede 2 · Janela 1',
      paredeConjuntoId: '2',
      transformacaoConjunto: { x: 8, z: -6, rotacaoY: Math.PI },
      geometriaEspacial: {
        x: 1.2,
        y: 0.8,
        z: -0.045,
        comprimento: 1.2,
        altura: 1.2,
        profundidade: 0.09,
        esquematica: false,
      },
      resultados: [],
    };
    const pilar = {
      id: '6:pilar-1',
      tipo: 'PILAR',
      rotulo: 'Parede 6 · Pilar 1',
      paredeConjuntoId: '6',
      transformacaoConjunto: { x: 6, z: -3, rotacaoY: Math.PI / 2 },
      geometriaEspacial: {
        x: 2.7,
        y: 0,
        z: -0.125,
        comprimento: 0.25,
        altura: 2.8,
        profundidade: 0.25,
        esquematica: false,
      },
      resultados: [],
    };
    const cena = {
      modeloConjunto: true,
      elementos: [{ id: '2:parede', tipo: 'PAREDE', resultados: [] }],
      elementosVista2D: [abertura, pilar],
    } as unknown as CenaAnalise;

    const avaliacao = avaliarConjunto(analises, cena);

    expect(avaliacao.estado).toBe('CONFIGURACAO_INADEQUADA');
    expect(avaliacao.secoes[1].impedimentos).toHaveLength(1);
    expect(avaliacao.secoes[1].impedimentos[0]).toMatchObject({ elementoId: '2:janela-1' });
    expect(avaliacao.secoes[1].impedimentos[0].texto).toContain('6:pilar-1');
    expect(avaliacao.secoes[1].impedimentos[0].texto).toContain('x=6');
    expect(avaliacao.secoes[0].impedimentos).toEqual([]);
    expect(avaliacao.secoes[2].impedimentos).toEqual([]);
  });

  it('não indica conflito com pilar distante ou fora da altura da abertura', () => {
    const analises = [
      {
        id: null,
        rotulo: 'Principal',
        resultado: {
          avaliacaoConfiguracao: {
            estado: 'CONFIGURACAO_COERENTE',
            impedimentos: [],
            ressalvas: [],
            criteriosAtendidos: [],
          },
        },
      },
    ] as unknown as AnaliseParedeConjunto[];
    const abertura = {
      id: 'principal:janela-1',
      tipo: 'ABERTURA',
      rotulo: 'Janela 1',
      paredeConjuntoId: 'principal',
      geometriaEspacial: {
        x: 1,
        y: 1,
        z: -0.045,
        comprimento: 1,
        altura: 1,
        profundidade: 0.09,
        esquematica: false,
      },
    };
    const pilarLateral = {
      id: '6:pilar-1',
      tipo: 'PILAR',
      rotulo: 'Pilar lateral',
      paredeConjuntoId: '6',
      geometriaEspacial: {
        x: 1.4,
        y: 0,
        z: 0.25,
        comprimento: 0.2,
        altura: 2.8,
        profundidade: 0.2,
        esquematica: false,
      },
    };
    const pilarBaixo = {
      ...pilarLateral,
      id: '6:pilar-2',
      geometriaEspacial: {
        ...pilarLateral.geometriaEspacial,
        y: 0,
        z: -0.1,
        altura: 0.8,
      },
    };
    const cena = {
      modeloConjunto: true,
      elementos: [],
      elementosVista2D: [abertura, pilarLateral, pilarBaixo],
    } as unknown as CenaAnalise;

    expect(avaliarConjunto(analises, cena).secoes[0].impedimentos).toEqual([]);
  });
  it('identifica excesso no critério resistente sem confundir com impedimento geométrico', () => {
    const falhaResistente =
      'Viga do painel 1 não atende: solicitação 79,57 kN > limite resistente 45,68 kN.';

    expect(eFalhaDeCriterioResistente(falhaResistente)).toBe(true);
    expect(somenteFalhasResistentes([falhaResistente])).toBe(true);
    expect(somenteFalhasResistentes([falhaResistente, 'Porta fora da parede'])).toBe(false);
    expect(somenteFalhasResistentes([])).toBe(false);
  });

  it('não trata como falha da laje compartilhada a verificação de referência por painel', () => {
    const analises: AnaliseParedeConjunto[] = [
      {
        id: null,
        rotulo: 'Parede principal',
        resultado: {
          avaliacaoConfiguracao: {
            estado: 'CONFIGURACAO_INADEQUADA',
            impedimentos: [
              'Laje do painel 1 não atende: solicitação 47,25 kN > limite resistente 6,75 kN.',
            ],
            ressalvas: [],
            criteriosAtendidos: [],
          },
        },
      } as unknown as AnaliseParedeConjunto,
    ];
    const cena = {
      elementos: [
        { id: 'principal:parede', tipo: 'PAREDE', resultados: [] },
        {
          id: 'laje-compartilhada',
          tipo: 'LAJE',
          rotulo: 'Laje compartilhada',
          resultados: [
            {
              rotulo: 'Carga solicitante',
              valor: 'Não calculada',
              estadoVerificacao: 'NAO_VERIFICADO',
            },
            {
              rotulo: 'Limite resistente',
              valor: 'Não calculado',
              estadoVerificacao: 'NAO_VERIFICADO',
            },
            {
              rotulo: 'Referência da faixa isolada de 1 m',
              valor: 'Solicitação 47,25 kN · limite 6,75 kN',
              estadoVerificacao: 'NAO_VERIFICADO',
            },
          ],
        },
      ],
    } as unknown as CenaAnalise;
    const avaliacao = avaliarConjunto(analises, cena);
    expect(avaliacao.estado).toBe('CONFIGURACAO_COM_RESSALVAS');
    expect(avaliacao.secoes[0].impedimentos).toEqual([]);
  });

  it('fica verde quando a falha isolada por painel é substituída pela verificação aprovada da laje compartilhada', () => {
    const analises: AnaliseParedeConjunto[] = [
      {
        id: null,
        rotulo: 'Parede principal',
        resultado: {
          avaliacaoConfiguracao: {
            estado: 'CONFIGURACAO_INADEQUADA',
            impedimentos: [
              'Laje do painel 1 não atende: solicitação 47,25 kN > limite resistente 6,75 kN.',
            ],
            ressalvas: [],
            criteriosAtendidos: [],
          },
        },
      } as unknown as AnaliseParedeConjunto,
    ];
    const cena = {
      elementos: [
        { id: 'principal:parede', tipo: 'PAREDE', resultados: [] },
        {
          id: 'laje-compartilhada',
          tipo: 'LAJE',
          rotulo: 'Laje compartilhada',
          resultados: [
            { rotulo: 'Carga solicitante', valor: '47,25 kN', estadoVerificacao: 'NAO_VERIFICADO' },
            { rotulo: 'Limite resistente', valor: '60,00 kN', estadoVerificacao: 'ATENDIDO' },
          ],
        },
      ],
    } as unknown as CenaAnalise;

    const avaliacao = avaliarConjunto(analises, cena);

    expect(avaliacao.estado).toBe('CONFIGURACAO_COERENTE');
    expect(avaliacao.secoes[0].impedimentos).toEqual([]);
    expect(avaliacao.secoes[0].ressalvas).toEqual([]);
  });

  it('considera coerente a laje atendida com a armadura proposta no pré-dimensionamento', () => {
    const analises = [
      {
        id: null,
        rotulo: 'Parede principal',
        resultado: {
          avaliacaoConfiguracao: {
            estado: 'CONFIGURACAO_INADEQUADA',
            impedimentos: [
              'Laje do painel 1 não atende: solicitação 47,25 kN > limite resistente 6,75 kN.',
            ],
            ressalvas: [],
            criteriosAtendidos: [],
          },
        },
      },
    ] as unknown as AnaliseParedeConjunto[];
    const cena = {
      elementos: [
        { id: 'principal:parede', tipo: 'PAREDE', resultados: [] },
        {
          id: 'laje-compartilhada',
          tipo: 'LAJE',
          rotulo: 'Laje compartilhada',
          resultados: [
            { rotulo: 'Carga solicitante', valor: '16,05 kN·m/m' },
            {
              rotulo: 'Limite resistente',
              valor: '18,35 kN·m/m (armadura proposta)',
              estadoVerificacao: 'ATENDIDO',
            },
          ],
        },
      ],
    } as unknown as CenaAnalise;

    const avaliacao = avaliarConjunto(analises, cena);

    expect(avaliacao.estado).toBe('CONFIGURACAO_COERENTE');
    expect(avaliacao.secoes[0].impedimentos).toEqual([]);
    expect(avaliacao.secoes[0].ressalvas).toEqual([]);
  });

  it('reprova o conjunto quando a laje compartilhada não comporta a solicitação', () => {
    const analises = [
      {
        id: null,
        rotulo: 'Parede principal',
        resultado: {
          avaliacaoConfiguracao: {
            estado: 'CONFIGURACAO_COERENTE',
            impedimentos: [],
            ressalvas: [],
            criteriosAtendidos: [],
          },
        },
      },
    ] as unknown as AnaliseParedeConjunto[];
    const cena = {
      elementos: [
        {
          id: 'laje-compartilhada',
          tipo: 'LAJE',
          rotulo: 'Laje compartilhada',
          resultados: [
            { rotulo: 'Carga solicitante', valor: '120,00 kN·m/m' },
            {
              rotulo: 'Limite resistente',
              valor: '18,35 kN·m/m (armadura proposta)',
              estadoVerificacao: 'NAO_ATENDIDO',
            },
          ],
        },
      ],
    } as unknown as CenaAnalise;

    const avaliacao = avaliarConjunto(analises, cena);

    expect(avaliacao.estado).toBe('CONFIGURACAO_INADEQUADA');
    expect(avaliacao.secoes[0].impedimentos).toEqual([
      expect.objectContaining({
        elementoId: 'laje-compartilhada',
        texto: expect.stringContaining('120,00 kN·m/m'),
      }),
    ]);
  });

  it('considera coerente a viga superior atendida com seção proposta no pré-dimensionamento', () => {
    const analises = [
      {
        id: null,
        rotulo: 'Parede principal',
        resultado: {
          avaliacaoConfiguracao: {
            estado: 'CONFIGURACAO_COERENTE',
            impedimentos: [],
            ressalvas: [],
            criteriosAtendidos: [],
          },
        },
      },
    ] as unknown as AnaliseParedeConjunto[];
    const cena = {
      elementos: [
        { id: 'principal:parede', tipo: 'PAREDE', resultados: [] },
        {
          id: 'viga-topo-1',
          tipo: 'VIGA',
          resultados: [
            { rotulo: 'Carga solicitante', valor: 'vão 1: 43,90 kN·m' },
            {
              rotulo: 'Limite resistente',
              valor: 'vão 1: 48,00 kN·m',
              estadoVerificacao: 'ATENDIDO',
            },
          ],
        },
      ],
    } as unknown as CenaAnalise;

    const avaliacao = avaliarConjunto(analises, cena);

    expect(avaliacao.estado).toBe('CONFIGURACAO_COERENTE');
    expect(avaliacao.secoes[0].impedimentos).toEqual([]);
    expect(avaliacao.secoes[0].ressalvas).toEqual([]);
  });

  it('não transforma a coexistência de vigas de níveis distintos em ressalva estrutural', () => {
    const analises = [
      {
        id: null,
        rotulo: 'Parede principal',
        resultado: {
          avaliacaoConfiguracao: {
            estado: 'CONFIGURACAO_COERENTE',
            impedimentos: [],
            ressalvas: [],
            criteriosAtendidos: ['Filtros preliminares atendidos'],
          },
        },
      },
    ] as unknown as AnaliseParedeConjunto[];
    const cena = {
      elementos: [
        { id: 'principal:parede', tipo: 'PAREDE', resultados: [] },
        {
          id: 'laje-compartilhada',
          tipo: 'LAJE',
          resultados: [
            {
              rotulo: 'Sobreposição de representação da carga da laje',
              valor: 'A ação aparece nas vigas por parede e nas vigas superiores propostas.',
              estadoVerificacao: 'NAO_VERIFICADO',
            },
          ],
        },
        { id: 'viga-topo-1', tipo: 'VIGA', resultados: [] },
      ],
    } as unknown as CenaAnalise;

    const avaliacao = avaliarConjunto(analises, cena);

    expect(avaliacao.estado).toBe('CONFIGURACAO_COERENTE');
    expect(avaliacao.secoes[0].ressalvas).toEqual([]);
    expect(avaliacao.secoes[0].impedimentos).toEqual([]);
  });
  it('aponta somente a parede com erro e preserva os critérios da parede correta', () => {
    const analises = [
      {
        id: null,
        rotulo: 'Parede principal',
        resultado: {
          avaliacaoConfiguracao: {
            estado: 'CONFIGURACAO_COERENTE',
            impedimentos: [],
            ressalvas: [],
            criteriosAtendidos: ['Aberturas sem conflito'],
          },
        },
      },
      {
        id: 2,
        rotulo: 'Parede 2',
        resultado: {
          avaliacaoConfiguracao: {
            estado: 'CONFIGURACAO_INADEQUADA',
            impedimentos: ['Porta 1 sobre o pilar central'],
            ressalvas: [],
            criteriosAtendidos: ['Área calculada'],
          },
        },
      },
    ] as unknown as AnaliseParedeConjunto[];
    const cena = {
      elementos: [
        { id: 'principal:painel-1', tipo: 'PAREDE', resultados: [] },
        { id: '2:painel-1', tipo: 'PAREDE', resultados: [] },
        { id: '2:porta-1', tipo: 'ABERTURA', resultados: [] },
      ],
    } as unknown as CenaAnalise;
    const resultado = avaliarConjunto(analises, cena);
    expect(resultado.estado).toBe('CONFIGURACAO_INADEQUADA');
    expect(resultado.secoes[0].impedimentos).toEqual([]);
    expect(resultado.secoes[0].criteriosAtendidos).toEqual(['Aberturas sem conflito']);
    expect(resultado.secoes[1].impedimentos).toEqual([
      {
        texto: 'Porta 1 sobre o pilar central',
        elementoId: '2:porta-1',
      },
    ]);
  });

  it('consolida a falha da laje no elemento compartilhado sem apagar falhas das vigas', () => {
    const resultadoParede = {
      avaliacaoConfiguracao: {
        estado: 'CONFIGURACAO_INADEQUADA',
        impedimentos: [
          `Laje do painel 1 não atende: solicitação 47,25 kN > limite resistente 6,74 kN.`,
          `Viga do painel 1 não atende: solicitação 67,76 kN > limite resistente 45,68 kN.`,
        ],
        ressalvas: [],
        criteriosAtendidos: [],
      },
    };
    const analises = [
      { id: null, rotulo: 'Parede principal', resultado: resultadoParede },
      { id: 1, rotulo: 'Parede 1', resultado: resultadoParede },
    ] as unknown as AnaliseParedeConjunto[];
    const cena = {
      elementos: [
        { id: 'principal:viga-1', tipo: 'VIGA', resultados: [] },
        {
          id: 'principal:laje',
          tipo: 'LAJE',
          resultados: [
            { rotulo: 'Carga solicitante', valor: '47,25 kN' },
            { rotulo: 'Limite resistente', valor: '6,74 kN', estadoVerificacao: 'NAO_ATENDIDO' },
          ],
        },
        { id: '1:painel-1', tipo: 'PAREDE', resultados: [] },
        { id: '1:viga-1', tipo: 'VIGA', resultados: [] },
        {
          id: '1:laje',
          tipo: 'LAJE',
          resultados: [
            { rotulo: 'Carga solicitante', valor: '47,25 kN' },
            { rotulo: 'Limite resistente', valor: '6,74 kN', estadoVerificacao: 'NAO_ATENDIDO' },
          ],
        },
        {
          id: 'laje-compartilhada',
          tipo: 'LAJE',
          rotulo: 'Laje compartilhada',
          resultados: [
            { rotulo: 'Carga solicitante', valor: '47,25 kN' },
            { rotulo: 'Limite resistente', valor: '6,74 kN', estadoVerificacao: 'NAO_ATENDIDO' },
          ],
        },
      ],
    } as unknown as CenaAnalise;

    const avaliacao = avaliarConjunto(analises, cena);
    expect(avaliacao.secoes[0].impedimentos).toHaveLength(2);
    expect(avaliacao.secoes[1].impedimentos).toEqual([
      {
        texto: 'Viga do painel 1 não atende: solicitação 67,76 kN > limite resistente 45,68 kN.',
        elementoId: '1:viga-1',
      },
    ]);
    expect(avaliacao.secoes[1].estado).toBe('CONFIGURACAO_INADEQUADA');
  });

  it('não repete a falha da viga quando API e cena arredondam a solicitação de forma diferente', () => {
    const analises = [
      {
        id: null,
        rotulo: 'Parede principal',
        resultado: {
          avaliacaoConfiguracao: {
            estado: 'CONFIGURACAO_INADEQUADA',
            impedimentos: [
              'Viga do painel 1 não atende: solicitação 79,57 kN > limite resistente 45,68 kN.',
            ],
            ressalvas: [],
            criteriosAtendidos: [],
          },
        },
      },
    ] as unknown as AnaliseParedeConjunto[];
    const cena = {
      elementos: [
        {
          id: 'principal:viga-1',
          tipo: 'VIGA',
          rotulo: 'Viga 1',
          resultados: [
            { rotulo: 'Carga solicitante', valor: '79,58 kN' },
            { rotulo: 'Limite resistente', valor: '45,68 kN', estadoVerificacao: 'NAO_ATENDIDO' },
          ],
        },
      ],
    } as unknown as CenaAnalise;

    const avaliacao = avaliarConjunto(analises, cena);

    expect(avaliacao.secoes[0].impedimentos).toEqual([
      {
        texto: 'Viga do painel 1 não atende: solicitação 79,57 kN > limite resistente 45,68 kN.',
        elementoId: 'principal:viga-1',
      },
    ]);
  });

  it('classifica divisória sem apoio como vedação sem criar pendência global fora do escopo', () => {
    const analises = [
      {
        id: null,
        rotulo: 'Parede principal',
        funcao: 'APOIO',
        resultado: {
          avaliacaoConfiguracao: {
            estado: 'CONFIGURACAO_COERENTE',
            impedimentos: [],
            ressalvas: [],
            criteriosAtendidos: [],
          },
        },
      },
      {
        id: 6,
        rotulo: 'Parede 6',
        funcao: 'VEDACAO',
        resultado: {
          avaliacaoConfiguracao: {
            estado: 'CONFIGURACAO_COM_RESSALVAS',
            impedimentos: [],
            ressalvas: ['A análise não inclui vigas e pilares pré-dimensionados.'],
            criteriosAtendidos: [],
          },
        },
      },
    ] as unknown as AnaliseParedeConjunto[];
    const cena = {
      elementos: [
        { id: 'principal:parede', tipo: 'PAREDE', resultados: [] },
        { id: '6:parede', tipo: 'PAREDE', resultados: [] },
        { id: 'laje-compartilhada', tipo: 'LAJE', resultados: [] },
        { id: 'viga-topo-1', tipo: 'VIGA', resultados: [] },
      ],
    } as unknown as CenaAnalise;
    const avaliacao = avaliarConjunto(analises, cena);
    expect(avaliacao.secoes[1]).toMatchObject({
      vedacao: true,
      estado: 'CONFIGURACAO_COERENTE',
      ressalvas: [],
    });
    expect(avaliacao.secoes[0]).toMatchObject({ estado: 'CONFIGURACAO_COERENTE', ressalvas: [] });
    expect(avaliacao.estado).toBe('CONFIGURACAO_COERENTE');
  });

  it('aponta a viga superior compartilhada quando qualquer vão excede o limite', () => {
    const analises = [
      {
        id: null,
        rotulo: 'Parede principal',
        resultado: {
          avaliacaoConfiguracao: {
            estado: 'CONFIGURACAO_COERENTE',
            impedimentos: [],
            ressalvas: [],
            criteriosAtendidos: [],
          },
        },
      },
    ] as unknown as AnaliseParedeConjunto[];
    const cena = {
      elementos: [
        { id: 'principal:parede', tipo: 'PAREDE', resultados: [] },
        {
          id: 'viga-topo-1',
          tipo: 'VIGA',
          rotulo: 'Viga superior da laje',
          resultados: [
            { rotulo: 'Carga solicitante', valor: 'vão 1: 38,00 kN·m; vão 2: 20,00 kN·m' },
            {
              rotulo: 'Limite resistente',
              valor: 'vão 1: 35,76 kN·m; vão 2: 35,76 kN·m',
              estadoVerificacao: 'NAO_ATENDIDO',
            },
          ],
        },
      ],
    } as unknown as CenaAnalise;

    const avaliacao = avaliarConjunto(analises, cena);

    expect(avaliacao.estado).toBe('CONFIGURACAO_INADEQUADA');
    expect(avaliacao.secoes[0].impedimentos).toEqual([
      expect.objectContaining({
        elementoId: 'viga-topo-1',
        texto: expect.stringContaining('38,00 kN·m'),
      }),
    ]);
  });

  it('atribui a falha de uma viga superior à parede de apoio correspondente', () => {
    const resposta = {
      avaliacaoConfiguracao: {
        estado: 'CONFIGURACAO_COERENTE',
        impedimentos: [],
        ressalvas: [],
        criteriosAtendidos: [],
      },
    };
    const analises = [
      { id: null, rotulo: 'Parede principal', resultado: resposta },
      { id: 2, rotulo: 'Parede 2', resultado: resposta },
    ] as unknown as AnaliseParedeConjunto[];
    const cena = {
      elementos: [
        {
          id: 'viga-topo-3',
          tipo: 'VIGA',
          paredeConjuntoId: '2',
          rotulo: 'Viga superior lateral',
          resultados: [
            { rotulo: 'Carga solicitante', valor: '42,00 kN·m' },
            { rotulo: 'Limite resistente', valor: '35,00 kN·m', estadoVerificacao: 'NAO_ATENDIDO' },
          ],
        },
      ],
    } as unknown as CenaAnalise;

    const avaliacao = avaliarConjunto(analises, cena);

    expect(avaliacao.secoes[0].impedimentos).toEqual([]);
    expect(avaliacao.secoes[1].impedimentos).toEqual([
      expect.objectContaining({
        elementoId: 'viga-topo-3',
      }),
    ]);
  });

  it('sinaliza a API antiga sem transformar o resultado da V27 em reprovação estrutural', () => {
    const analises = [
      {
        id: null,
        rotulo: 'Parede principal',
        resultado: {
          avaliacaoConfiguracao: {
            estado: 'CONFIGURACAO_COERENTE',
            impedimentos: [],
            ressalvas: [],
            criteriosAtendidos: [],
          },
        },
      },
      {
        id: 4,
        rotulo: 'Parede 4',
        resultado: {
          avaliacaoConfiguracao: {
            estado: 'CONFIGURACAO_COERENTE',
            impedimentos: [],
            ressalvas: [],
            criteriosAtendidos: [],
          },
        },
      },
    ] as unknown as AnaliseParedeConjunto[];
    const cena = {
      elementos: [
        {
          id: 'viga-topo-2',
          tipo: 'VIGA',
          paredeConjuntoId: '4',
          rotulo: 'Viga superior',
          resultados: [
            { rotulo: 'Carga solicitante', valor: 'vão 1: 142,92 kN·m' },
            {
              rotulo: 'Limite resistente',
              valor: 'vão 1: Não calculado (atualizar API)',
              estadoVerificacao: 'NAO_VERIFICADO',
            },
          ],
        },
      ],
    } as unknown as CenaAnalise;

    const avaliacao = avaliarConjunto(analises, cena);

    expect(avaliacao.estado).toBe('CONFIGURACAO_COM_RESSALVAS');
    expect(avaliacao.secoes[1].impedimentos).toEqual([]);
    expect(avaliacao.secoes[1].estado).toBe('CONFIGURACAO_COM_RESSALVAS');
    expect(avaliacao.secoes[1].ressalvas).toEqual([expect.stringContaining('Reinicie a API')]);
  });

  it('não omite a falha resistente de outro elemento compartilhado', () => {
    const analises = [
      {
        id: null,
        rotulo: 'Parede principal',
        resultado: {
          avaliacaoConfiguracao: {
            estado: 'CONFIGURACAO_COERENTE',
            impedimentos: [],
            ressalvas: [],
            criteriosAtendidos: [],
          },
        },
      },
    ] as unknown as AnaliseParedeConjunto[];
    const cena = {
      elementos: [
        {
          id: 'barrote-compartilhado-1',
          tipo: 'VIGA',
          rotulo: 'Barrote do piso',
          resultados: [
            { rotulo: 'Carga solicitante', valor: '12,00 kN' },
            { rotulo: 'Limite resistente', valor: '10,00 kN', estadoVerificacao: 'NAO_ATENDIDO' },
          ],
        },
      ],
    } as unknown as CenaAnalise;

    const avaliacao = avaliarConjunto(analises, cena);

    expect(avaliacao.secoes[0].impedimentos).toEqual([
      expect.objectContaining({
        elementoId: 'barrote-compartilhado-1',
      }),
    ]);
  });
});
