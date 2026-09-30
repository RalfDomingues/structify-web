import { AberturaRequest, AnaliseGeometricaRequest } from '../../../core/api/analise-geometrica.models';
import { converterParaMetros } from '../../../shared/unidades/comprimento';
import { ValoresFormularioAnalise } from './formulario-analise';

export interface ConfiguracaoAnalisada {
  comprimento: number;
  altura: number;
  espessura: number;
  material: string;
  portas: number;
  janelas: number;
  aberturas: AberturaRequest[];
  areaLaje?: number | null;
  comprimentoLaje?: number | null;
  larguraLaje?: number | null;
  espessuraLaje?: number | null;
}

export function mapearAnalise(
  dimensoes: ValoresFormularioAnalise,
  aberturas: AberturaRequest[],
  nomeMaterial: string,
  estruturaMadeira: boolean,
): { configuracao: ConfiguracaoAnalisada; request: AnaliseGeometricaRequest } {
  const viga = dimensoes.viga;
  const pilar = dimensoes.pilar;
  const comprimentoLaje = viga.comprimentoLaje == null ? null
    : converterParaMetros(viga.comprimentoLaje, viga.unidadeComprimentoLaje ?? 'm');
  const larguraLaje = viga.larguraLaje == null ? null
    : converterParaMetros(viga.larguraLaje, viga.unidadeLarguraLaje ?? 'm');
  const espessuraLaje = viga.espessuraLaje == null ? null
    : converterParaMetros(viga.espessuraLaje, viga.unidadeEspessuraLaje ?? 'cm');
  const possuiViga = viga.largura != null || viga.fck != null;
  const possuiPilar = pilar.incluir === true;
  const configuracao: ConfiguracaoAnalisada = {
    comprimento: converterParaMetros(dimensoes.comprimento ?? 0, dimensoes.unidadeComprimento ?? 'm'),
    altura: converterParaMetros(dimensoes.altura ?? 0, dimensoes.unidadeAltura ?? 'm'),
    espessura: converterParaMetros(dimensoes.espessura ?? 0, dimensoes.unidadeEspessura ?? 'cm'),
    material: nomeMaterial,
    portas: contarAberturas(aberturas, 'PORTA'),
    janelas: contarAberturas(aberturas, 'JANELA'),
    aberturas,
    areaLaje: comprimentoLaje !== null && larguraLaje !== null ? comprimentoLaje * larguraLaje : null,
    comprimentoLaje,
    larguraLaje,
    espessuraLaje,
  };

  const request: AnaliseGeometricaRequest = {
    comprimento: configuracao.comprimento,
    altura: configuracao.altura,
    espessura: configuracao.espessura,
    codigoMaterial: dimensoes.codigoMaterial ?? '',
    aberturas,
    viga: !estruturaMadeira && possuiViga ? {
      largura: converterParaMetros(viga.largura ?? 0, viga.unidadeLargura ?? 'cm'),
      fck: viga.fck ?? 25,
      cargaLajePorArea: viga.cargaLajePorArea ?? null,
      areaInfluenciaLaje: comprimentoLaje !== null && larguraLaje !== null
        ? comprimentoLaje * larguraLaje : null,
      vaoLaje: larguraLaje,
      espessuraLaje,
      tipoUsoLaje: viga.tipoUsoLaje ?? null,
      sobrecargaPersonalizadaLaje: viga.tipoUsoLaje === 'PERSONALIZADO'
        ? viga.sobrecargaPersonalizadaLaje : null,
      cargaAdicionalLinear: viga.cargaAdicionalLinear ?? null,
      naturezaCargaAdicional: viga.cargaAdicionalLinear == null ? null : viga.naturezaCargaAdicional,
    } : null,
    ...(!estruturaMadeira && possuiPilar ? { pilar: {
      alturaLivre: configuracao.altura,
      menorDimensao: pilar.menorDimensao == null ? null
        : converterParaMetros(pilar.menorDimensao, pilar.unidadeMenorDimensao ?? 'cm'),
    } } : {}),
    ...(estruturaMadeira && possuiPilar ? { estruturaMadeira: {
      larguraPilar: converterParaMetros(pilar.menorDimensao ?? 0, pilar.unidadeMenorDimensao ?? 'cm'),
      pisoSuperior: viga.larguraLaje != null && viga.espessuraLaje != null ? {
        profundidade: converterParaMetros(viga.larguraLaje, viga.unidadeLarguraLaje ?? 'm'),
        espessura: converterParaMetros(viga.espessuraLaje, viga.unidadeEspessuraLaje ?? 'cm'),
        tipoUso: viga.tipoUsoLaje ?? null,
        sobrecargaPersonalizada: viga.tipoUsoLaje === 'PERSONALIZADO'
          ? viga.sobrecargaPersonalizadaLaje : null,
      } : null,
    } } : {}),
  };
  return { configuracao, request };
}

function contarAberturas(aberturas: AberturaRequest[], tipo: AberturaRequest['tipo']): number {
  return aberturas.filter((abertura) => abertura.tipo === tipo)
    .reduce((total, abertura) => total + abertura.quantidade, 0);
}
