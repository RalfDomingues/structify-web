export function valoresFormularioLimpo(codigoMaterial: string) {
  return {
    comprimento: null,
    unidadeComprimento: 'm' as const,
    altura: null,
    unidadeAltura: 'm' as const,
    espessura: null,
    unidadeEspessura: 'cm' as const,
    codigoMaterial,
    viga: {
      largura: null,
      unidadeLargura: 'cm' as const,
      fck: null,
      cargaLajePorArea: null,
      comprimentoLaje: null,
      unidadeComprimentoLaje: 'm' as const,
      larguraLaje: null,
      unidadeLarguraLaje: 'm' as const,
      espessuraLaje: null,
      unidadeEspessuraLaje: 'cm' as const,
      tipoUsoLaje: null,
      sobrecargaPersonalizadaLaje: null,
      cargaAdicionalLinear: null,
      naturezaCargaAdicional: null,
    },
    pilar: {
      alturaLivre: null,
      unidadeAlturaLivre: 'm' as const,
      incluir: false,
      menorDimensao: null,
      unidadeMenorDimensao: 'cm' as const,
    },
  };
}
