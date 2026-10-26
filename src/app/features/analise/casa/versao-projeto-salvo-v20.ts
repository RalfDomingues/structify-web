export const versaoProjetoSalvoV20 = {
  "schemaVersion": 1,
  "nomeProjeto": "teste 1",
  "criadoEm": "2026-10-16T02:54:02.2434Z",
  "numeroVersao": 20,
  "versaoPaiId": "d02c5191-c433-4af0-ac46-93b1b133f234",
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
        "altura": 2.264,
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
          "altura": 2.264,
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
        "altura": 2.264,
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
          "altura": 2.264,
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
        "altura": 2.264,
        "inicioX": 0,
        "inicioZ": -2,
        "sentido": 1,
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
          "altura": 2.264,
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
