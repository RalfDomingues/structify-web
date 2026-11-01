import type { AnaliseGeometricaResponse } from '../../../core/api/analise-geometrica.models';
import type { ParedeAdicionalProjeto } from '../../../core/api/perfis-locais.service';
import type { AnaliseParedeConjunto } from '../formulario-analise/analise-conjunto';
import { prepararVigasSuperioresConjunto } from './vigas-superiores-conjunto';
import type { MalhaApoiosLaje } from './apoios-laje-casa';
import { detectarMalhaApoiosLaje } from './apoios-laje-casa';
import { criarParedesCasaDemonstracao } from '../formulario-analise/cenarios-formulario';
import { versaoProjetoSalvoV21 } from './versao-projeto-salvo-v21';

describe('preparação de perfis das vigas superiores', () => {
  it('usa os apoios efetivos da parede 2 do snapshot v21 e não cria viga na parede 6 sem pilares', () => {
    const paredes = versaoProjetoSalvoV21.snapshot
      .paredesAdicionais as unknown as ParedeAdicionalProjeto[];
    const malha = detectarMalhaApoiosLaje(8, 6, paredes, false, 0.09)!;
    expect(malha.apoiosIntermediariosPorParede.get(2)).toEqual([4]);
    // Variação do v21: encontro em x=6 planejado, mas omitido após rejeição da API.
    malha.apoiosIntermediariosPorParede.set(2, [2, 4]);
    const resultado = {
      distribuicaoEstrutural: {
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
    const resultadoParede2 = {
      distribuicaoEstrutural: {
        pilares: [
          { posicaoLongitudinal: 0.095, classificacao: 'EXTREMIDADE' },
          { posicaoLongitudinal: 4, classificacao: 'INTERMEDIARIO' },
          { posicaoLongitudinal: 7.905, classificacao: 'EXTREMIDADE' },
        ],
      },
    } as unknown as AnaliseGeometricaResponse;
    const analises = [
      { id: null, resultado },
      ...paredes.map((parede) => ({
        id: parede.id,
        resultado: parede.id === 2 ? resultadoParede2 : resultado,
      })),
    ] as unknown as AnaliseParedeConjunto[];

    const preparacao = prepararVigasSuperioresConjunto(analises, paredes, {
      comprimento: 8,
      profundidade: 6,
      fck: 25,
      malhaApoios: malha,
      resultado,
    });
    const vigaParede2 = preparacao?.vigas.find((viga) => viga.idParedeApoio === 2);

    expect(preparacao?.vigas).toHaveLength(6);
    expect(vigaParede2?.vaos.map((vao) => [vao.inicio, vao.fim])).toEqual([
      [0, 4],
      [4, 8],
    ]);
    expect(
      preparacao?.request?.tramos.filter((tramo) =>
        tramo.identificador.startsWith(`${vigaParede2?.identificador}:`),
      ),
    ).toHaveLength(2);
  });

  it('converte o apoio local de uma parede invertida para a posição global da viga', () => {
    const paredes = criarParedesCasaDemonstracao('BLOCO_CERAMICO');
    const parede2 = paredes.find((parede) => parede.id === 2)!;
    parede2.valores = { ...parede2.valores, viga: { largura: 12, unidadeLargura: 'cm' } };
    const malha = detectarMalhaApoiosLaje(8, 6, paredes, false, 0.09)!;
    const resultado = {
      distribuicaoEstrutural: {
        pilares: [
          {
            posicaoLongitudinal: 2,
            classificacao: 'INTERMEDIARIO',
          },
        ],
      },
    } as unknown as AnaliseGeometricaResponse;
    const analises = [{ id: 2, resultado }] as unknown as AnaliseParedeConjunto[];

    const preparacao = prepararVigasSuperioresConjunto(analises, paredes, {
      comprimento: 8,
      profundidade: 6,
      fck: 25,
      malhaApoios: malha,
      resultado,
    });
    expect(
      preparacao?.vigas
        .find((viga) => viga.idParedeApoio === 2)
        ?.vaos.map((vao) => [vao.inicio, vao.fim]),
    ).toEqual([
      [0, 6],
      [6, 8],
    ]);
    expect(preparacao?.vigas.find((viga) => viga.idParedeApoio === 2)?.altura).toBe(0.6);
    expect(preparacao?.vigas.find((viga) => viga.idParedeApoio === 2)?.largura).toBe(0.19);
  });
  it('monta os perfis G/Q por vão e conserva a área tributária do contorno', () => {
    const malha: MalhaApoiosLaje = {
      tipo: 'PERIMETRO',
      largura: 8,
      profundidade: 6,
      eixoVerticalX: null,
      eixoHorizontalZ: null,
      vaoMaximo: 6,
      maiorDesvioEncontro: 0,
      areasPorParede: new Map([
        [null, 15],
        [1, 15],
        [2, 9],
        [3, 9],
      ]),
      areasPorParedeMadeira: new Map([
        [null, 12],
        [1, 12],
        [2, 12],
        [3, 12],
      ]),
      apoiosIntermediariosPorParede: new Map(),
      panos: [
        { largura: 8, profundidade: 6, area: 48, inicioX: 0, inicioZ: -6, eixoBarrotes: 'Z' },
      ],
    };
    const resultado = {
      distribuicaoEstrutural: {
        paineis: Array.from({ length: 4 }, () => ({
          comprimento: 8,
          resultadoViga: {
            parcelasCarga: [
              { codigo: 'LAJE_PERMANENTE_ADICIONAL', natureza: 'PERMANENTE', valor: 1.5 },
              { codigo: 'LAJE_SOBRECARGA', natureza: 'VARIAVEL', valor: 2.25 },
            ],
          },
        })),
      },
    } as unknown as AnaliseGeometricaResponse;
    const analises = [
      { id: null, rotulo: 'Parede principal', configuracao: { comprimento: 8 }, resultado },
    ] as unknown as AnaliseParedeConjunto[];

    const preparacao = prepararVigasSuperioresConjunto(analises, [] as ParedeAdicionalProjeto[], {
      comprimento: 8,
      profundidade: 6,
      fck: 25,
      malhaApoios: malha,
      resultado,
    });

    expect(preparacao?.vigas).toHaveLength(4);
    expect(preparacao?.vigas.every((viga) => viga.altura >= 0.6)).toBe(true);
    expect(preparacao?.request?.tramos[0].altura).toBe(0.8);
    expect(
      preparacao?.vigas.reduce(
        (total, viga) => total + viga.vaos.reduce((soma, vao) => soma + vao.area, 0),
        0,
      ),
    ).toBeCloseTo(48);
    // Integração das faixas a 45° no retângulo: bordas de 8 m recebem 15 m²;
    // bordas de 6 m, 9 m². A soma é 2×15 + 2×9 = 48 m².
    expect(
      preparacao?.vigas.map((viga) => viga.vaos.reduce((soma, vao) => soma + vao.area, 0)),
    ).toEqual([15, 15, 9, 9]);
    expect(preparacao?.request?.tramos).toHaveLength(4);
    const primeiroTrecho = preparacao?.request?.tramos[0].trechos[0];
    expect(primeiroTrecho).toMatchObject({
      inicio: 0,
      fim: 3,
      variavelInicio: 0,
      variavelFim: 4.5,
    });
    expect(primeiroTrecho?.permanenteInicio).toBeCloseTo(7);
    expect(primeiroTrecho?.permanenteFim).toBeCloseTo(10);
  });

  it('conserva as áreas dos quatro panos de concreto com apoios internos', () => {
    const parede = (
      id: number,
      eixo: 'X' | 'Z',
      inicioX: number,
      inicioZ: number,
      fimX: number,
      fimZ: number,
    ): ParedeAdicionalProjeto =>
      ({ id, eixo, inicioX, inicioZ, fimX, fimZ }) as ParedeAdicionalProjeto;
    const paredes = [
      parede(1, 'Z', 0, 0, 8, 0),
      parede(2, 'Z', 0, -6, 8, -6),
      parede(3, 'X', 0, 0, 0, -6),
      parede(4, 'X', 8, 0, 8, -6),
      parede(5, 'X', 4, 0, 4, -6),
      parede(6, 'Z', 0, -3, 8, -3),
    ];
    const malha: MalhaApoiosLaje = {
      tipo: 'GRADE_INTERNA',
      largura: 8,
      profundidade: 6,
      eixoVerticalX: 4,
      eixoHorizontalZ: -3,
      vaoMaximo: 4,
      maiorDesvioEncontro: 0,
      areasPorParede: new Map([
        [null, 7.5],
        [1, 4.5],
        [2, 7.5],
        [3, 4.5],
        [4, 15],
        [5, 9],
      ]),
      areasPorParedeMadeira: new Map(),
      apoiosIntermediariosPorParede: new Map([
        [null, [4]],
        [2, [4]],
        [5, [2, 4, 6]],
        [3, [3]],
        [4, [3]],
        [1, [3]],
      ]),
      panos: [0, 1, 2, 3].map((indice) => ({
        largura: 4,
        profundidade: 3,
        area: 12,
        inicioX: indice % 2 === 0 ? 0 : 4,
        inicioZ: indice < 2 ? -3 : -6,
        eixoBarrotes: 'Z' as const,
      })),
    };
    const resultado = {
      distribuicaoEstrutural: {
        paineis: Array.from({ length: 4 }, () => ({
          comprimento: 8,
          resultadoViga: {
            parcelasCarga: [
              { codigo: 'LAJE_PERMANENTE_ADICIONAL', natureza: 'PERMANENTE', valor: 1.5 },
              { codigo: 'LAJE_SOBRECARGA', natureza: 'VARIAVEL', valor: 2.25 },
            ],
          },
        })),
      },
    } as unknown as AnaliseGeometricaResponse;
    const analises = [
      { id: null, rotulo: 'Parede principal', configuracao: { comprimento: 8 }, resultado },
      ...paredes.map((item) => ({
        id: item.id,
        rotulo: `Parede ${item.id}`,
        configuracao: { comprimento: 8 },
        resultado,
      })),
    ] as unknown as AnaliseParedeConjunto[];

    const preparacao = prepararVigasSuperioresConjunto(analises, paredes, {
      comprimento: 8,
      profundidade: 6,
      fck: 25,
      malhaApoios: malha,
      resultado,
    });

    expect(preparacao?.vigas).toHaveLength(6);
    expect(preparacao?.vigas.flatMap((viga) => viga.vaos)).not.toHaveLength(0);
    expect(
      preparacao?.vigas.reduce(
        (total, viga) => total + viga.vaos.reduce((soma, vao) => soma + vao.area, 0),
        0,
      ),
    ).toBeCloseTo(48);
    const tramos = preparacao?.request?.tramos ?? [];
    const quantidadeVaos = preparacao?.vigas.flatMap((viga) => viga.vaos).length ?? 0;
    expect(tramos).toHaveLength(quantidadeVaos);
    expect(tramos.every((tramo) => tramo.trechos.length > 0)).toBe(true);
  });

  it('gera viga superior carregada no apoio parcial da parede 6 sem duplicar a área da laje', () => {
    const paredes = criarParedesCasaDemonstracao('BLOCO_CERAMICO');
    const malha = detectarMalhaApoiosLaje(8, 6, paredes, false, 0.09)!;
    const resultado = {
      distribuicaoEstrutural: {
        paineis: Array.from({ length: 4 }, () => ({
          comprimento: 8,
          resultadoViga: {
            parcelasCarga: [
              { codigo: 'LAJE_PERMANENTE_ADICIONAL', natureza: 'PERMANENTE', valor: 1.5 },
              { codigo: 'LAJE_SOBRECARGA', natureza: 'VARIAVEL', valor: 2.25 },
            ],
          },
        })),
      },
    } as unknown as AnaliseGeometricaResponse;
    const analises = [
      { id: null, rotulo: 'Parede principal', configuracao: { comprimento: 8 }, resultado },
      ...paredes.map((parede) => ({
        id: parede.id,
        rotulo: `Parede ${parede.id}`,
        configuracao: { comprimento: 8 },
        resultado,
      })),
    ] as unknown as AnaliseParedeConjunto[];

    const preparacao = prepararVigasSuperioresConjunto(analises, paredes, {
      comprimento: 8,
      profundidade: 6,
      fck: 25,
      malhaApoios: malha,
      resultado,
    });
    const vigaParede6 = preparacao?.vigas.find((viga) => viga.idParedeApoio === 6);

    expect(preparacao?.vigas).toHaveLength(7);
    expect(vigaParede6).toMatchObject({
      x: 6,
      z: -6,
      comprimento: 3,
      largura: 0.3,
      altura: 0.4,
      areaAtribuida: 4,
    });
    expect(vigaParede6?.vaos.map((vao) => [vao.inicio, vao.fim])).toEqual([[0, 3]]);
    expect(vigaParede6?.vaos.reduce((total, vao) => total + vao.area, 0)).toBeCloseTo(4);
    expect(
      preparacao?.vigas.reduce(
        (total, viga) => total + viga.vaos.reduce((soma, vao) => soma + vao.area, 0),
        0,
      ),
    ).toBeCloseTo(48);
    expect(
      preparacao?.request?.tramos.some((tramo) => tramo.identificador.startsWith('viga-topo-7:')),
    ).toBe(true);
  });

  it('gera viga para apoio parcial horizontal em qualquer trecho apoiado da malha', () => {
    const paredes = criarParedesCasaDemonstracao('BLOCO_CERAMICO');
    paredes.push({
      id: 7,
      eixo: 'Z',
      inicioX: 0,
      fimX: 4,
      inicioZ: -1.5,
      fimZ: -1.5,
      espessura: 0.09,
      baseY: 0,
      altura: 2.8,
      sentido: 1,
      valores: { pilar: { incluir: true }, viga: { largura: 30, unidadeLargura: 'cm' } },
    } as ParedeAdicionalProjeto);
    const malha = detectarMalhaApoiosLaje(8, 6, paredes, false, 0.09)!;
    const resultado = {
      distribuicaoEstrutural: {
        paineis: Array.from({ length: 4 }, () => ({
          comprimento: 8,
          resultadoViga: {
            parcelasCarga: [
              { codigo: 'LAJE_PERMANENTE_ADICIONAL', natureza: 'PERMANENTE', valor: 1.5 },
              { codigo: 'LAJE_SOBRECARGA', natureza: 'VARIAVEL', valor: 2.25 },
            ],
          },
        })),
      },
    } as unknown as AnaliseGeometricaResponse;
    const analises = [
      { id: null, rotulo: 'Parede principal', configuracao: { comprimento: 8 }, resultado },
      ...paredes.map((parede) => ({
        id: parede.id,
        rotulo: `Parede ${parede.id}`,
        configuracao: { comprimento: 8 },
        resultado,
      })),
    ] as unknown as AnaliseParedeConjunto[];

    const preparacao = prepararVigasSuperioresConjunto(analises, paredes, {
      comprimento: 8,
      profundidade: 6,
      fck: 25,
      malhaApoios: malha,
      resultado,
    });
    const vigaParede7 = preparacao?.vigas.find((viga) => viga.idParedeApoio === 7);

    expect(preparacao?.vigas).toHaveLength(8);
    expect(vigaParede7).toMatchObject({ x: 0, z: -1.5, comprimento: 4, eixo: 'Z', largura: 0.3 });
    expect(vigaParede7?.vaos.reduce((total, vao) => total + vao.area, 0)).toBeGreaterThan(0);
    expect(
      preparacao?.vigas.reduce(
        (total, viga) => total + viga.vaos.reduce((soma, vao) => soma + vao.area, 0),
        0,
      ),
    ).toBeCloseTo(48);
  });
});
