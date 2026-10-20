import { describe, expect, it } from 'vitest';
import type { ParedeAdicionalProjeto } from '../../../core/api/perfis-locais.service';
import type { ModeloFachadaPreview } from './projetar-fachada';
import { posicaoPilarAdicionalEditor } from './geometria-pilares-adicionais-editor';
import { prepararPilaresCompartilhadosEditor } from './preparar-pilares-compartilhados-editor';

describe('pilares compartilhados no editor da fachada', () => {
  it('reprojeta apoios no encontro e abandona a posição ao afastar a parede', () => {
    const modelo = { comprimentoParede: 16, alturaParede: 2.8, espessuraMetros: .09,
      pilarConfigurado: true, pilares: [
        { estilo: { left: '0', width: '1.1875' } },
        { estilo: { left: '49.40625', width: '1.1875' } },
        { estilo: { left: '98.8125', width: '1.1875' } },
      ], aberturas: [] } as unknown as ModeloFachadaPreview;
    const parede = { id: 1, eixo: 'X', inicioX: 5, fimX: 5, inicioZ: 0, fimZ: -3,
      baseY: 0, altura: 2.8, espessura: .09,
      valores: { pilar: { incluir: true, menorDimensao: 19, unidadeMenorDimensao: 'cm' } },
      aberturas: [] } as unknown as ParedeAdicionalProjeto;
    const alinhada = prepararPilaresCompartilhadosEditor(modelo, [parede], posicaoPilarAdicionalEditor);
    expect(alinhada.faixasPrincipais.slice(1, -1).map(faixa =>
      (faixa.inicio + faixa.fim) / 2)).toEqual([5, 10.5]);
    const afastada = prepararPilaresCompartilhadosEditor(modelo,
      [{ ...parede, inicioZ: -2, fimZ: -5 }], posicaoPilarAdicionalEditor);
    expect(afastada.faixasPrincipais.slice(1, -1).map(faixa =>
      (faixa.inicio + faixa.fim) / 2)).toEqual([8]);
  });

  it('projeta no plano da parede hospedeira o pilar da ponta de uma parede transversal em T', () => {
    const valores = { codigoMaterial: 'BLOCO_CERAMICO',
      pilar: { incluir: true, menorDimensao: 25, unidadeMenorDimensao: 'cm' } };
    const paredeHospedeira = { id: 2, eixo: 'Z', inicioX: 8, inicioZ: -6,
      fimX: 0, fimZ: -6, baseY: 0, altura: 2.8, espessura: .09,
      sentido: -1, valores, aberturas: [{ tipo: 'JANELA', largura: 1.2,
        altura: 1.2, centroHorizontal: 1.8, distanciaPiso: .8,
        unidadeLargura: 'm', unidadeAltura: 'm', unidadeDistanciaPiso: 'm' }] };
    const paredeTransversal = { id: 6, eixo: 'X', inicioX: 6, inicioZ: -3,
      fimX: 6, fimZ: -6, baseY: 0, altura: 2.8, espessura: .09,
      sentido: -1, valores: { ...valores,
        pilar: { ...valores.pilar, menorDimensao: 19 } }, aberturas: [] };
    const modelo = { comprimentoParede: 8, alturaParede: 2.8, espessuraMetros: .09,
      pilares: [], aberturas: [] } as unknown as ModeloFachadaPreview;

    const resultado = prepararPilaresCompartilhadosEditor(modelo,
      [paredeHospedeira, paredeTransversal] as ParedeAdicionalProjeto[], posicaoPilarAdicionalEditor);

    expect(resultado.configuracoesAdicionais.get(6)?.compartilhados.has(1)).toBe(true);
    const faixasHospedeiras = resultado.configuracoesAdicionais.get(2)!;
    expect(faixasHospedeiras.faixas.some(faixa => faixa.inicio <= 1.875
      && faixa.fim >= 2.125)).toBe(true);
    expect([...faixasHospedeiras.compartilhados].some(indice => {
      const faixa = faixasHospedeiras.faixas[indice];
      return faixa.inicio <= 1.875 && faixa.fim >= 2.125;
    })).toBe(true);
    expect(resultado.encontros).toHaveLength(1);
    expect(resultado.encontros).toEqual(expect.arrayContaining([
      expect.objectContaining({ x: 6, z: -6, secao: .25, base: 0, altura: 2.8 }),
    ]));
  });
});
