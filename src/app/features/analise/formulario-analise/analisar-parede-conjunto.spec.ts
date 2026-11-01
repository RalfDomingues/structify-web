import { firstValueFrom, of, throwError } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';
import type {
  AnaliseGeometricaRequest,
  AnaliseGeometricaResponse,
} from '../../../core/api/analise-geometrica.models';
import type { AnaliseGeometricaService } from '../../../core/api/analise-geometrica.service';
import { analisarParedeConjunto } from './analisar-parede-conjunto';

describe('análise individual das paredes do conjunto', () => {
  it('omite só o apoio que conflita com abertura e preserva os demais e a análise', async () => {
    const request = {
      comprimento: 8,
      altura: 2.8,
      espessura: 0.19,
      codigoMaterial: 'BLOCO_CERAMICO',
      aberturas: [],
      viga: null,
      posicoesApoiosIntermediarios: [2, 4, 6],
    } as AnaliseGeometricaRequest;
    const chamadas: AnaliseGeometricaRequest[] = [];
    const api = {
      analisar: vi.fn((pedido: AnaliseGeometricaRequest) => {
        chamadas.push(pedido);
        if (
          pedido.posicoesApoiosIntermediarios?.length === 3 ||
          pedido.posicoesApoiosIntermediarios?.[0] === 4
        ) {
          return throwError(() => ({
            error: { mensagem: 'Um apoio intermediário coincide com uma abertura' },
          }));
        }
        return of({ areaLiquida: 21 } as AnaliseGeometricaResponse);
      }),
    } as unknown as AnaliseGeometricaService;

    const resultado = await firstValueFrom(analisarParedeConjunto(api, request));

    expect(chamadas.map((pedido) => pedido.posicoesApoiosIntermediarios)).toEqual([
      [2, 4, 6],
      [2],
      [4],
      [6],
      [2, 6],
    ]);
    expect(resultado.request.posicoesApoiosIntermediarios).toEqual([2, 6]);
    expect(resultado.resultado.areaLiquida).toBe(21);
    expect(resultado.avisos).toEqual([
      'Apoio intermediário em 4 m omitido após conflito com abertura; a ligação nesse ponto não foi verificada.',
    ]);
  });

  it('propaga falha sem relação com apoio sem repetir a chamada por apoio', async () => {
    const request = {
      comprimento: 8,
      altura: 2.8,
      espessura: 0.19,
      codigoMaterial: 'BLOCO_CERAMICO',
      aberturas: [],
      viga: null,
      posicoesApoiosIntermediarios: [4],
    } as AnaliseGeometricaRequest;
    const erro = { status: 500, error: { mensagem: 'Falha no serviço de análise' } };
    const api = {
      analisar: vi.fn(() => throwError(() => erro)),
    } as unknown as AnaliseGeometricaService;

    await expect(firstValueFrom(analisarParedeConjunto(api, request))).rejects.toBe(erro);
    expect(api.analisar).toHaveBeenCalledTimes(1);
  });
});
