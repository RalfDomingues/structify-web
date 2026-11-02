import { firstValueFrom, of } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';
import type {
  AnaliseGeometricaRequest,
  AnaliseGeometricaResponse,
} from '../../../core/api/analise-geometrica.models';
import type { AnaliseGeometricaService } from '../../../core/api/analise-geometrica.service';
import { analisarParedesConjunto } from './analisar-parede-conjunto';

describe('análise em lote das paredes do conjunto', () => {
  it('agrupa 500 sondagens de apoio em um lote, sem criar 500 chamadas HTTP', async () => {
    const requests = Array.from({ length: 50 }, () => ({
      comprimento: 8,
      altura: 2.8,
      espessura: 0.1,
      codigoMaterial: 'TABUA_E_MATA_JUNTA',
      aberturas: [],
      viga: null,
      posicoesApoiosIntermediarios: Array.from({ length: 10 }, (_, indice) => indice + 1),
    })) as AnaliseGeometricaRequest[];
    const tamanhosLotes: number[] = [];
    let etapa = 0;
    const api = {
      analisarLote: vi.fn((lote: AnaliseGeometricaRequest[]) => {
        tamanhosLotes.push(lote.length);
        const erroInicial = etapa === 0;
        etapa++;
        return of(
          lote.map(() => ({
            status: erroInicial ? 400 : 200,
            mensagem: erroInicial ? 'Um apoio intermediário coincide com uma abertura' : null,
            resultado: erroInicial ? null : ({ areaLiquida: 10 } as AnaliseGeometricaResponse),
            campos: [],
          })),
        );
      }),
    } as unknown as AnaliseGeometricaService;

    const resultado = await firstValueFrom(analisarParedesConjunto(api, requests));

    expect(resultado).toHaveLength(50);
    expect(tamanhosLotes).toEqual([50, 500, 50]);
    expect(api.analisarLote).toHaveBeenCalledTimes(3);
  });

  it('omite só os apoios em conflito e refaz a análise da parede dentro de um lote', async () => {
    const request = {
      comprimento: 8,
      altura: 2.8,
      espessura: 0.19,
      codigoMaterial: 'BLOCO_CERAMICO',
      aberturas: [],
      viga: null,
      posicoesApoiosIntermediarios: [2, 4, 6],
    } as AnaliseGeometricaRequest;
    const respostaParede = { areaLiquida: 21 } as AnaliseGeometricaResponse;
    let etapa = 0;
    const analisarLote = vi.fn((lote: AnaliseGeometricaRequest[]) => {
      etapa++;
      if (etapa === 1)
        return of([
          {
            status: 400,
            mensagem: 'Um apoio intermediário coincide com uma abertura',
            resultado: null,
            campos: [],
          },
        ]);
      if (etapa === 2)
        return of([
          { status: 200, mensagem: null, resultado: respostaParede, campos: [] },
          {
            status: 400,
            mensagem: 'Um apoio intermediário coincide com uma abertura',
            resultado: null,
            campos: [],
          },
          { status: 200, mensagem: null, resultado: respostaParede, campos: [] },
        ]);
      return of([{ status: 200, mensagem: null, resultado: respostaParede, campos: [] }]);
    });
    const api = { analisarLote } as unknown as AnaliseGeometricaService;

    const [resultado] = await firstValueFrom(analisarParedesConjunto(api, [request]));

    expect(
      analisarLote.mock.calls.map(([lote]) =>
        lote.map((item) => item.posicoesApoiosIntermediarios),
      ),
    ).toEqual([[[2, 4, 6]], [[2], [4], [6]], [[2, 6]]]);
    expect(resultado.request.posicoesApoiosIntermediarios).toEqual([2, 6]);
    expect(resultado.resultado.areaLiquida).toBe(21);
    expect(resultado.avisos).toEqual([
      'Apoio intermediário em 4 m omitido após conflito com abertura; a ligação nesse ponto não foi verificada.',
    ]);
  });

  it('interrompe o lote quando uma parede falha por erro que não é de apoio', async () => {
    const erro = { status: 500, error: { mensagem: 'Falha no serviço de análise' } };
    const api = {
      analisarLote: vi.fn(() =>
        of([
          {
            status: 500,
            mensagem: 'Falha no serviço de análise',
            resultado: null,
            campos: [],
          },
        ]),
      ),
    } as unknown as AnaliseGeometricaService;
    const request = {
      comprimento: 8,
      altura: 2.8,
      espessura: 0.19,
      codigoMaterial: 'BLOCO_CERAMICO',
      aberturas: [],
      viga: null,
      posicoesApoiosIntermediarios: [4],
    } as AnaliseGeometricaRequest;

    await expect(firstValueFrom(analisarParedesConjunto(api, [request]))).rejects.toMatchObject(
      erro,
    );
    expect(api.analisarLote).toHaveBeenCalledTimes(1);
  });
});
