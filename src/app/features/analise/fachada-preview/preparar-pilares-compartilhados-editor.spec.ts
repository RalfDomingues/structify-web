import { describe, expect, it } from 'vitest';
import type { ParedeAdicionalProjeto } from '../../../core/api/perfis-locais.service';
import type { ModeloFachadaPreview } from './projetar-fachada';
import { posicaoPilarAdicionalEditor } from './geometria-pilares-adicionais-editor';
import { prepararPilaresCompartilhadosEditor } from './preparar-pilares-compartilhados-editor';

describe('pilares compartilhados no editor da fachada', () => {
  it('reprojeta apoios no encontro e abandona a posição ao afastar a parede', () => {
    const modelo = {
      comprimentoParede: 16,
      alturaParede: 2.8,
      espessuraMetros: 0.09,
      pilarConfigurado: true,
      pilares: [
        { estilo: { left: '0', width: '1.1875' } },
        { estilo: { left: '49.40625', width: '1.1875' } },
        { estilo: { left: '98.8125', width: '1.1875' } },
      ],
      aberturas: [],
    } as unknown as ModeloFachadaPreview;
    const parede = {
      id: 1,
      eixo: 'X',
      inicioX: 5,
      fimX: 5,
      inicioZ: 0,
      fimZ: -3,
      baseY: 0,
      altura: 2.8,
      espessura: 0.09,
      valores: { pilar: { incluir: true, menorDimensao: 19, unidadeMenorDimensao: 'cm' } },
      aberturas: [],
    } as unknown as ParedeAdicionalProjeto;
    const alinhada = prepararPilaresCompartilhadosEditor(
      modelo,
      [parede],
      posicaoPilarAdicionalEditor,
    );
    expect(
      alinhada.faixasPrincipais.slice(1, -1).map((faixa) => (faixa.inicio + faixa.fim) / 2),
    ).toEqual([5, 10.5]);
    const afastada = prepararPilaresCompartilhadosEditor(
      modelo,
      [{ ...parede, inicioZ: -2, fimZ: -5 }],
      posicaoPilarAdicionalEditor,
    );
    expect(
      afastada.faixasPrincipais.slice(1, -1).map((faixa) => (faixa.inicio + faixa.fim) / 2),
    ).toEqual([8]);

    const reaproximada = prepararPilaresCompartilhadosEditor(
      modelo,
      [structuredClone(parede)],
      posicaoPilarAdicionalEditor,
    );
    expect(
      reaproximada.faixasPrincipais.slice(1, -1).map((faixa) => (faixa.inicio + faixa.fim) / 2),
    ).toEqual([5, 10.5]);
  });

  it('mantém apoios extremos e intermediários de parede longa isolada após recarregar os dados', () => {
    const modelo = {
      comprimentoParede: 8,
      alturaParede: 2.8,
      espessuraMetros: 0.09,
      pilares: [],
      aberturas: [],
    } as unknown as ModeloFachadaPreview;
    const parede = {
      id: 8,
      eixo: 'Z',
      inicioX: 0,
      fimX: 8,
      inicioZ: 0,
      fimZ: 0,
      baseY: 0,
      altura: 2.8,
      espessura: 0.09,
      valores: { pilar: { incluir: true, menorDimensao: 19, unidadeMenorDimensao: 'cm' } },
      aberturas: [],
    } as unknown as ParedeAdicionalProjeto;

    const resultado = prepararPilaresCompartilhadosEditor(
      modelo,
      [structuredClone(parede)],
      posicaoPilarAdicionalEditor,
    );
    const faixas = resultado.configuracoesAdicionais.get(8)!.faixas;

    expect(faixas).toHaveLength(3);
    const centros = faixas.map((faixa) => (faixa.inicio + faixa.fim) / 2);
    expect(centros[0]).toBeCloseTo(0.095);
    expect(centros[1]).toBeCloseTo(4);
    expect(centros[2]).toBeCloseTo(7.905);
    expect(resultado.encontros).toHaveLength(0);
  });

  it('reconhece um único apoio físico no encontro em L de duas paredes', () => {
    const modelo = {
      comprimentoParede: 8,
      alturaParede: 2.8,
      espessuraMetros: 0.09,
      pilarConfigurado: true,
      pilares: [
        { estilo: { left: '0%', width: '2.375%' } },
        { estilo: { left: '97.625%', width: '2.375%' } },
      ],
      aberturas: [],
    } as unknown as ModeloFachadaPreview;
    const parede = {
      id: 9,
      eixo: 'X',
      inicioX: 0,
      fimX: 0,
      inicioZ: 0,
      fimZ: -3,
      baseY: 0,
      altura: 2.8,
      espessura: 0.09,
      valores: { pilar: { incluir: true, menorDimensao: 19, unidadeMenorDimensao: 'cm' } },
      aberturas: [],
    } as unknown as ParedeAdicionalProjeto;

    const resultado = prepararPilaresCompartilhadosEditor(
      modelo,
      [parede],
      posicaoPilarAdicionalEditor,
    );

    expect(resultado.indicesPrincipaisCompartilhados.has(0)).toBe(true);
    expect(resultado.configuracoesAdicionais.get(9)?.compartilhados.has(0)).toBe(true);
    expect(resultado.encontros).toEqual([
      expect.objectContaining({ x: 0, z: 0, base: 0, altura: 2.8 }),
    ]);
  });

  it('projeta no plano da parede hospedeira o pilar da ponta de uma parede transversal em T', () => {
    const valores = {
      codigoMaterial: 'BLOCO_CERAMICO',
      pilar: { incluir: true, menorDimensao: 25, unidadeMenorDimensao: 'cm' },
    };
    const paredeHospedeira = {
      id: 2,
      eixo: 'Z',
      inicioX: 8,
      inicioZ: -6,
      fimX: 0,
      fimZ: -6,
      baseY: 0,
      altura: 2.8,
      espessura: 0.09,
      sentido: -1,
      valores,
      aberturas: [
        {
          tipo: 'JANELA',
          largura: 1.2,
          altura: 1.2,
          centroHorizontal: 1.8,
          distanciaPiso: 0.8,
          unidadeLargura: 'm',
          unidadeAltura: 'm',
          unidadeDistanciaPiso: 'm',
        },
      ],
    };
    const paredeTransversal = {
      id: 6,
      eixo: 'X',
      inicioX: 6,
      inicioZ: -3,
      fimX: 6,
      fimZ: -6,
      baseY: 0,
      altura: 2.8,
      espessura: 0.09,
      sentido: -1,
      valores: { ...valores, pilar: { ...valores.pilar, menorDimensao: 19 } },
      aberturas: [],
    };
    const modelo = {
      comprimentoParede: 8,
      alturaParede: 2.8,
      espessuraMetros: 0.09,
      pilares: [],
      aberturas: [],
    } as unknown as ModeloFachadaPreview;

    const resultado = prepararPilaresCompartilhadosEditor(
      modelo,
      [paredeHospedeira, paredeTransversal] as ParedeAdicionalProjeto[],
      posicaoPilarAdicionalEditor,
    );

    expect(resultado.configuracoesAdicionais.get(6)?.compartilhados.has(1)).toBe(true);
    const faixasHospedeiras = resultado.configuracoesAdicionais.get(2)!;
    expect(
      faixasHospedeiras.faixas.some((faixa) => faixa.inicio <= 1.875 && faixa.fim >= 2.125),
    ).toBe(true);
    expect(
      [...faixasHospedeiras.compartilhados].some((indice) => {
        const faixa = faixasHospedeiras.faixas[indice];
        return faixa.inicio <= 1.875 && faixa.fim >= 2.125;
      }),
    ).toBe(true);
    expect(resultado.encontros).toHaveLength(1);
    expect(resultado.encontros).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ x: 6, z: -6, secao: 0.25, base: 0, altura: 2.8 }),
      ]),
    );
  });

  it('substitui pilares centrais por apoios compartilhados quando a parede encosta pelas faces (snapshot v27)', () => {
    const modelo = {
      comprimentoParede: 8,
      alturaParede: 2.8,
      espessuraMetros: 0.09,
      pilarConfigurado: true,
      pilares: [
        { estilo: { left: '0%', width: '2.375%' } },
        { estilo: { left: '48.8125%', width: '2.375%' } },
        { estilo: { left: '97.625%', width: '2.375%' } },
      ],
      aberturas: [],
    } as unknown as ModeloFachadaPreview;
    const valores = {
      codigoMaterial: 'BLOCO_CERAMICO',
      pilar: { incluir: true, menorDimensao: 19, unidadeMenorDimensao: 'cm' },
    };
    const parede1 = {
      id: 1,
      eixo: 'X',
      inicioX: 8,
      inicioZ: 0,
      fimX: 8,
      fimZ: -6,
      baseY: 0,
      altura: 2.8,
      espessura: 0.09,
      sentido: -1,
      valores,
      aberturas: [],
    };
    const parede2 = {
      id: 2,
      eixo: 'Z',
      inicioX: 8,
      inicioZ: -6,
      fimX: 0,
      fimZ: -6,
      baseY: 0,
      altura: 2.8,
      espessura: 0.09,
      sentido: -1,
      valores,
      aberturas: [
        {
          tipo: 'PORTA',
          largura: 0.9,
          altura: 2.1,
          centroHorizontal: 2.5,
          distanciaPiso: 0,
          unidadeLargura: 'm',
          unidadeAltura: 'm',
          unidadeDistanciaPiso: 'm',
        },
      ],
    };
    const parede3 = {
      id: 3,
      eixo: 'X',
      inicioX: 0,
      inicioZ: -6,
      fimX: 0,
      fimZ: 0,
      baseY: 0,
      altura: 2.8,
      espessura: 0.09,
      sentido: 1,
      valores,
      aberturas: [],
    };
    const parede4 = {
      id: 4,
      eixo: 'X',
      inicioX: 3.5333738085,
      inicioZ: -0.045,
      fimX: 3.5333738085,
      fimZ: -5.955,
      baseY: 0,
      altura: 2.795,
      espessura: 0.09,
      sentido: -1,
      valores,
      aberturas: [],
    };

    const resultado = prepararPilaresCompartilhadosEditor(
      modelo,
      [parede1, parede2, parede3, parede4] as ParedeAdicionalProjeto[],
      posicaoPilarAdicionalEditor,
    );

    const centrosPrincipais = resultado.faixasPrincipais.map(
      (faixa) => (faixa.inicio + faixa.fim) / 2,
    );
    expect(centrosPrincipais).toHaveLength(3);
    expect(centrosPrincipais[1]).toBeCloseTo(3.5333738, 5);
    expect(centrosPrincipais).not.toContain(4);
    const faixasParede2 = resultado.configuracoesAdicionais.get(2)!.faixas;
    const centrosParede2 = faixasParede2.map((faixa) => (faixa.inicio + faixa.fim) / 2);
    expect(centrosParede2).toHaveLength(3);
    expect(centrosParede2[1]).toBeCloseTo(8 - 3.5333738, 5);
    expect(centrosParede2).not.toContain(4);
    expect(resultado.encontros).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ x: 3.5333738085, z: 0 }),
        expect.objectContaining({ x: 3.5333738085, z: -6 }),
      ]),
    );
  });
});
