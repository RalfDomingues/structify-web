export const versaoProjetoSalvoV18 = {
  "schemaVersion": 1,
  "nomeProjeto": "teste 1",
  "criadoEm": "2026-10-15T01:28:45.419581Z",
  "numeroVersao": 18,
  "versaoPaiId": "2cb8a9ad-4ebc-4e00-87ce-ee9bec33aa13",
  "snapshot": {
    "valores": {
      "viga": {
        "fck": 25,
        "largura": 60,
        "larguraLaje": 2,
        "tipoUsoLaje": "RESIDENCIAL_GERAL",
        "espessuraLaje": 10,
        "unidadeLargura": "cm",
        "comprimentoLaje": 4.468,
        "cargaLajePorArea": 4,
        "unidadeLarguraLaje": "m",
        "cargaAdicionalLinear": null,
        "unidadeEspessuraLaje": "cm",
        "naturezaCargaAdicional": null,
        "unidadeComprimentoLaje": "m",
        "sobrecargaPersonalizadaLaje": null
      },
      "pilar": {
        "incluir": true,
        "alturaLivre": 2.8,
        "menorDimensao": 19,
        "unidadeAlturaLivre": "m",
        "unidadeMenorDimensao": "cm"
      },
      "altura": 2.364,
      "espessura": 9,
      "comprimento": 4.468,
      "unidadeAltura": "m",
      "codigoMaterial": "BLOCO_CERAMICO",
      "unidadeEspessura": "cm",
      "unidadeComprimento": "m"
    },
    "aberturas": [
      {
        "tipo": "PORTA",
        "altura": 2.1,
        "largura": 0.9,
        "distanciaPiso": null,
        "unidadeAltura": "m",
        "unidadeLargura": "m",
        "centroHorizontal": 0.8,
        "unidadeDistanciaPiso": "m"
      }
    ],
    "schemaVersion": 3,
    "paredesAdicionais": [
      {
        "id": 1,
        "eixo": "X",
        "fimX": 4.468,
        "fimZ": -2,
        "baseY": 0,
        "altura": 2.378,
        "inicioX": 4.468,
        "inicioZ": 0,
        "sentido": -1,
        "valores": {
          "viga": {
            "fck": null,
            "largura": 60,
            "larguraLaje": null,
            "tipoUsoLaje": null,
            "espessuraLaje": null,
            "unidadeLargura": "cm",
            "comprimentoLaje": null,
            "cargaLajePorArea": null,
            "unidadeLarguraLaje": "m",
            "cargaAdicionalLinear": null,
            "unidadeEspessuraLaje": "cm",
            "naturezaCargaAdicional": null,
            "unidadeComprimentoLaje": "m",
            "sobrecargaPersonalizadaLaje": null
          },
          "pilar": {
            "incluir": true,
            "alturaLivre": null,
            "menorDimensao": 19,
            "unidadeAlturaLivre": "m",
            "unidadeMenorDimensao": "cm"
          },
          "altura": 2.378,
          "espessura": 9,
          "comprimento": 2,
          "unidadeAltura": "m",
          "codigoMaterial": "BLOCO_CERAMICO",
          "unidadeEspessura": "cm",
          "unidadeComprimento": "m"
        },
        "aberturas": [],
        "espessura": 0.09
      },
      {
        "id": 2,
        "eixo": "X",
        "fimX": 0,
        "fimZ": -2,
        "baseY": 0,
        "altura": 2.41,
        "inicioX": 0,
        "inicioZ": 0,
        "sentido": -1,
        "valores": {
          "viga": {
            "fck": null,
            "largura": 60,
            "larguraLaje": null,
            "tipoUsoLaje": null,
            "espessuraLaje": null,
            "unidadeLargura": "cm",
            "comprimentoLaje": null,
            "cargaLajePorArea": null,
            "unidadeLarguraLaje": "m",
            "cargaAdicionalLinear": null,
            "unidadeEspessuraLaje": "cm",
            "naturezaCargaAdicional": null,
            "unidadeComprimentoLaje": "m",
            "sobrecargaPersonalizadaLaje": null
          },
          "pilar": {
            "incluir": true,
            "alturaLivre": null,
            "menorDimensao": 19,
            "unidadeAlturaLivre": "m",
            "unidadeMenorDimensao": "cm"
          },
          "altura": 2.41,
          "espessura": 9,
          "comprimento": 2,
          "unidadeAltura": "m",
          "codigoMaterial": "BLOCO_CERAMICO",
          "unidadeEspessura": "cm",
          "unidadeComprimento": "m"
        },
        "aberturas": [],
        "espessura": 0.09
      },
      {
        "id": 3,
        "eixo": "Z",
        "fimX": 4.468,
        "fimZ": -2,
        "baseY": 0,
        "altura": 2.339,
        "inicioX": 0,
        "inicioZ": -2,
        "sentido": -1,
        "valores": {
          "viga": {
            "fck": null,
            "largura": 60,
            "larguraLaje": null,
            "tipoUsoLaje": null,
            "espessuraLaje": null,
            "unidadeLargura": "cm",
            "comprimentoLaje": null,
            "cargaLajePorArea": null,
            "unidadeLarguraLaje": "m",
            "cargaAdicionalLinear": null,
            "unidadeEspessuraLaje": "cm",
            "naturezaCargaAdicional": null,
            "unidadeComprimentoLaje": "m",
            "sobrecargaPersonalizadaLaje": null
          },
          "pilar": {
            "incluir": true,
            "alturaLivre": null,
            "menorDimensao": 19,
            "unidadeAlturaLivre": "m",
            "unidadeMenorDimensao": "cm"
          },
          "altura": 2.339,
          "espessura": 9,
          "comprimento": 4.468,
          "unidadeAltura": "m",
          "codigoMaterial": "BLOCO_CERAMICO",
          "unidadeEspessura": "cm",
          "unidadeComprimento": "m"
        },
        "aberturas": [],
        "espessura": 0.09
      }
    ]
  }
} as const;
