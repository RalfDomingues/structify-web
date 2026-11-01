import { FormBuilder } from '@angular/forms';

import { mapearParedeAdicionalParaAnalise } from './analise-conjunto';
import { criarFormularioAnalise } from './formulario-analise';
import { mapearAnalise } from './mapear-analise';

describe('mapeamento da análise de parede', () => {
  it('solicita seção automática para pilar de concreto independentemente da largura salva no formulário', () => {
    const formulario = criarFormularioAnalise(new FormBuilder());
    formulario.patchValue({
      comprimento: 4,
      altura: 2.8,
      espessura: 9,
      codigoMaterial: 'BLOCO_CERAMICO',
      pilar: { incluir: true, menorDimensao: 40 },
    });

    const { request } = mapearAnalise(formulario.getRawValue(), [], 'Bloco cerâmico', false);

    expect(request.pilar).toMatchObject({ alturaLivre: 2.8, menorDimensao: null });
  });

  it('converte unidades, conta aberturas e preserva cargas e natureza no request', () => {
    const formulario = criarFormularioAnalise(new FormBuilder());
    formulario.patchValue({
      comprimento: 350,
      unidadeComprimento: 'cm',
      altura: 280,
      unidadeAltura: 'cm',
      espessura: 90,
      unidadeEspessura: 'mm',
      codigoMaterial: 'BLOCO_CERAMICO',
      viga: {
        fck: 25,
        larguraLaje: 250,
        unidadeLarguraLaje: 'cm',
        espessuraLaje: 12,
        unidadeEspessuraLaje: 'cm',
        tipoUsoLaje: 'PERSONALIZADO',
        sobrecargaPersonalizadaLaje: 3.2,
        cargaAdicionalLinear: 0.6,
        naturezaCargaAdicional: 'VARIAVEL',
      },
    });
    const aberturas = [
      { tipo: 'PORTA' as const, largura: 0.9, altura: 2.1, quantidade: 2 },
      { tipo: 'JANELA' as const, largura: 1.2, altura: 1, quantidade: 1 },
    ];

    const { configuracao, request } = mapearAnalise(
      formulario.getRawValue(),
      aberturas,
      'Bloco cerâmico',
      false,
    );

    expect(configuracao).toMatchObject({
      comprimento: 3.5,
      altura: 2.8,
      espessura: 0.09,
      portas: 2,
      janelas: 1,
      areaLaje: 8.75,
      comprimentoLaje: 3.5,
      larguraLaje: 2.5,
      espessuraLaje: 0.12,
    });
    expect(request).toEqual({
      comprimento: 3.5,
      altura: 2.8,
      espessura: 0.09,
      codigoMaterial: 'BLOCO_CERAMICO',
      aberturas,
      viga: {
        largura: null,
        fck: 25,
        cargaLajePorArea: null,
        areaInfluenciaLaje: 8.75,
        vaoLaje: 2.5,
        espessuraLaje: 0.12,
        tipoUsoLaje: 'PERSONALIZADO',
        sobrecargaPersonalizadaLaje: 3.2,
        cargaAdicionalLinear: 0.6,
        naturezaCargaAdicional: 'VARIAVEL',
      },
    });

    formulario.patchValue({ viga: { tipoUsoLaje: 'RESIDENCIAL_GERAL' } });
    const semSobrecargaPersonalizada = mapearAnalise(
      formulario.getRawValue(),
      aberturas,
      'Bloco cerâmico',
      false,
    ).request;
    expect(semSobrecargaPersonalizada.viga?.sobrecargaPersonalizadaLaje).toBeNull();
  });

  it('converte medidas e abertura da parede adicional antes de montar o request', () => {
    const parede = {
      id: 2,
      eixo: 'X' as const,
      inicioX: 0,
      inicioZ: 0,
      fimX: 0,
      fimZ: 5,
      baseY: 0,
      altura: 2.8,
      espessura: 0.13,
      sentido: 1 as const,
      valores: {
        comprimento: 500,
        unidadeComprimento: 'cm',
        altura: 280,
        unidadeAltura: 'cm',
        espessura: 130,
        unidadeEspessura: 'mm',
        codigoMaterial: 'BLOCO_CERAMICO',
        viga: {},
        pilar: { incluir: false },
      },
      aberturas: [
        {
          tipo: 'JANELA',
          largura: 120,
          unidadeLargura: 'cm',
          altura: 100,
          unidadeAltura: 'cm',
          centroHorizontal: 2.2,
          distanciaPiso: 90,
          unidadeDistanciaPiso: 'cm',
        },
      ],
    };

    const { configuracao, request } = mapearParedeAdicionalParaAnalise(parede, 'Bloco cerâmico');

    expect(configuracao).toMatchObject({
      comprimento: 5,
      altura: 2.8,
      espessura: 0.13,
      janelas: 1,
    });
    expect(request).toMatchObject({
      comprimento: 5,
      altura: 2.8,
      espessura: 0.13,
      aberturas: [
        {
          tipo: 'JANELA',
          largura: 1.2,
          altura: 1,
          quantidade: 1,
          centroHorizontal: 2.2,
          distanciaPiso: 0.9,
        },
      ],
      viga: null,
    });
  });

  it('envia estrutura de madeira sem campos de viga ou pilar de concreto', () => {
    const formulario = criarFormularioAnalise(new FormBuilder());
    formulario.patchValue({
      comprimento: 5,
      altura: 2.8,
      espessura: 2.5,
      unidadeEspessura: 'cm',
      codigoMaterial: 'TABUA_E_MATA_JUNTA',
      pilar: { incluir: true, menorDimensao: 19 },
      viga: {
        larguraLaje: 4,
        espessuraLaje: 2.5,
        tipoUsoLaje: 'PERSONALIZADO',
        sobrecargaPersonalizadaLaje: 2.4,
      },
    });

    const { request } = mapearAnalise(formulario.getRawValue(), [], 'Tábua e mata-junta', true);

    expect(request.viga).toBeNull();
    expect(request.pilar).toBeUndefined();
    expect(request.estruturaMadeira).toEqual({
      pisoSuperior: {
        profundidade: 4,
        espessura: 0.025,
        tipoUso: 'PERSONALIZADO',
        sobrecargaPersonalizada: 2.4,
      },
    });
  });
});
