import type { TipoAbertura } from '../../../core/api/analise-geometrica.models';
import type { ParedeAdicionalProjeto } from '../../../core/api/perfis-locais.service';

export interface AberturaCenario {
  tipo: TipoAbertura;
  largura: number;
  altura: number;
  centroHorizontal: number;
  distanciaPiso?: number;
}

export function valoresFormularioLimpo(codigoMaterial: string) {
  return {
    comprimento: null, unidadeComprimento: 'm' as const,
    altura: null, unidadeAltura: 'm' as const,
    espessura: null, unidadeEspessura: 'cm' as const, codigoMaterial,
    viga: {
      largura: null, unidadeLargura: 'cm' as const, fck: null, cargaLajePorArea: null,
      comprimentoLaje: null, unidadeComprimentoLaje: 'm' as const,
      larguraLaje: null, unidadeLarguraLaje: 'm' as const,
      espessuraLaje: null, unidadeEspessuraLaje: 'cm' as const, tipoUsoLaje: null,
      sobrecargaPersonalizadaLaje: null, cargaAdicionalLinear: null, naturezaCargaAdicional: null,
    },
    pilar: {
      alturaLivre: null, unidadeAlturaLivre: 'm' as const, incluir: false,
      menorDimensao: null, unidadeMenorDimensao: 'cm' as const,
    },
  };
}

export function criarCenarioDemonstracao(codigoMaterial: string) {
  const madeira = codigoMaterial === 'TABUA_E_MATA_JUNTA';
  return {
    valores: {
      comprimento: 8, unidadeComprimento: 'm' as const,
      altura: 2.8, unidadeAltura: 'm' as const,
      espessura: madeira ? 10 : 9, unidadeEspessura: 'cm' as const, codigoMaterial,
      viga: {
        largura: madeira ? null : 60, unidadeLargura: 'cm' as const, fck: madeira ? null : 25,
        cargaLajePorArea: madeira ? null : 4, comprimentoLaje: madeira ? null : 8,
        unidadeComprimentoLaje: 'm' as const, larguraLaje: madeira ? 3 : 2,
        unidadeLarguraLaje: 'm' as const, espessuraLaje: madeira ? 2.5 : 10,
        unidadeEspessuraLaje: 'cm' as const, tipoUsoLaje: 'RESIDENCIAL_GERAL',
        sobrecargaPersonalizadaLaje: null, cargaAdicionalLinear: null, naturezaCargaAdicional: null,
      },
      pilar: {
        alturaLivre: 2.8, unidadeAlturaLivre: 'm' as const, incluir: true,
        menorDimensao: 19, unidadeMenorDimensao: 'cm' as const,
      },
    },
    aberturas: [
      { tipo: 'JANELA', largura: 1.2, altura: 1.2, centroHorizontal: 1.775, distanciaPiso: 0.8 },
      { tipo: 'PORTA', largura: 0.9, altura: 2.1, centroHorizontal: 4.697 },
      { tipo: 'JANELA', largura: 1.2, altura: 1.2, centroHorizontal: 6.30, distanciaPiso: 0.8 },
    ] satisfies AberturaCenario[],
  };
}

export function criarParedesCasaDemonstracao(codigoMaterial: string): ParedeAdicionalProjeto[] {
  const cenario = criarCenarioDemonstracao(codigoMaterial);
  const paredes = [
    { id: 1, eixo: 'X' as const, inicioX: 8, inicioZ: 0, fimX: 8, fimZ: -6, comprimento: 6 },
    { id: 2, eixo: 'Z' as const, inicioX: 8, inicioZ: -6, fimX: 0, fimZ: -6, comprimento: 8 },
    { id: 3, eixo: 'X' as const, inicioX: 0, inicioZ: -6, fimX: 0, fimZ: 0, comprimento: 6 },
  ];
  return paredes.map(({ comprimento, ...geometria }) => {
    const valores = { ...structuredClone(cenario.valores), comprimento,
      viga: { ...structuredClone(cenario.valores.viga), largura: codigoMaterial === 'TABUA_E_MATA_JUNTA' ? null : 19,
        comprimentoLaje: null,
        larguraLaje: null, espessuraLaje: null, cargaLajePorArea: null, tipoUsoLaje: null } };
    const aberturas: Array<Record<string, unknown>> = geometria.id === 2
      ? [{ tipo: 'PORTA', largura: 0.9, altura: 2.1, centroHorizontal: 2.5,
        distanciaPiso: 0, unidadeLargura: 'm', unidadeAltura: 'm', unidadeDistanciaPiso: 'm' }]
      : [{ tipo: 'JANELA', largura: 1.2, altura: 1.2, centroHorizontal: comprimento / 2,
        distanciaPiso: 0.8, unidadeLargura: 'm', unidadeAltura: 'm', unidadeDistanciaPiso: 'm' }];
    return { ...geometria, baseY: 0, altura: 2.8, espessura: cenario.valores.espessura / 100,
      sentido: (geometria.eixo === 'X' ? Math.sign(geometria.fimZ - geometria.inicioZ)
        : Math.sign(geometria.fimX - geometria.inicioX)) as -1 | 1,
      valores, aberturas };
  });
}

export function criarCenarioCasa3d(codigoMaterial: string) {
  const cenario = criarCenarioDemonstracao(codigoMaterial);
  return { valores: { ...cenario.valores, viga: { ...cenario.valores.viga,
    largura: codigoMaterial === 'TABUA_E_MATA_JUNTA' ? null : 19,
    larguraLaje: 6, comprimentoLaje: codigoMaterial === 'TABUA_E_MATA_JUNTA' ? null : 8 } },
    aberturas: cenario.aberturas };
}
