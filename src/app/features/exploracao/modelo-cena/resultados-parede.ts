import { AnaliseGeometricaResponse, ResultadoVedacaoMadeiraPainel } from '../../../core/api/analise-geometrica.models';
import { formatarDimensaoLinear, formatarDimensoes } from '../../../shared/formatacao/dimensao-linear';
import { ConfiguracaoCena } from './configuracao-cena';
import { criarResultadoCena as resultado, formatarMetrosCubicos, formatarResultado as formatar } from './criar-resultado-cena';
import { ResultadoCena } from './modelo-cena';

export function criarResultadosParede(configuracao: ConfiguracaoCena, analise: AnaliseGeometricaResponse,
  inicioPainel: number, fimPainel: number, painelIndividual: boolean,
  madeira?: ResultadoVedacaoMadeiraPainel | null): ResultadoCena[] {
  const comprimento = fimPainel - inicioPainel;
  const areaAberturas = (configuracao.aberturas ?? []).reduce((total, abertura) => {
    const centro = abertura.centroHorizontal;
    if (centro == null) return total;
    const inicio = centro - abertura.largura / 2;
    const fim = centro + abertura.largura / 2;
    const larguraNoPainel = Math.max(0, Math.min(fimPainel, fim) - Math.max(inicioPainel, inicio));
    return total + larguraNoPainel * abertura.altura;
  }, 0);
  const areaLiquida = madeira ? madeira.areaTabuas
    : painelIndividual ? comprimento * configuracao.altura - areaAberturas : analise.areaLiquida;
  const proporcaoMaterial = analise.areaLiquida > 0 ? areaLiquida / analise.areaLiquida : 0;
  const quantidadeMaterial = painelIndividual ? analise.estimativaMaterial.quantidade * proporcaoMaterial : analise.estimativaMaterial.quantidade;
  const regraCarga = analise.resultadosRegrasTecnicas.find((regra) => regra.codigoRegra === 'CARGA_LINEAR_PAREDE_001'
    || regra.codigoRegra === 'CARGA_LINEAR_MADEIRA_001');
  const regraResistencia = analise.resultadosRegrasTecnicas.find((regra) => regra.codigoRegra === 'RESISTENCIA_PAREDE_001');
  const cargaLinear = madeira?.cargaLinearMedia ?? regraCarga?.valor ?? null;
  const cargaTotal = cargaLinear == null ? null : cargaLinear * comprimento;
  const limiteTotal = regraResistencia?.valor == null ? null : regraResistencia.valor * comprimento;
  return [
    resultado(painelIndividual ? 'Dimensões do painel' : 'Dimensões da parede', formatarDimensoes(
      { nome: 'Altura', metros: configuracao.altura }, { nome: 'Largura', metros: comprimento },
      { nome: 'Profundidade', metros: configuracao.espessura }), 'GEOMETRIA', 'NAO_SE_APLICA',
      `Trecho de ${formatarDimensaoLinear(inicioPainel)} a ${formatarDimensaoLinear(fimPainel)}; aberturas descontadas no quantitativo.`,
      painelIndividual ? 'Área bruta do painel menos a área das aberturas contidas no trecho.' : analise.memoriaCalculoAberturas,
      'Aberturas são descontadas da área bruta.', 'Geometria simplificada de uma única parede.'),
    ...(madeira ? [
      resultado('Tábuas de fechamento', `${madeira.quantidadeTabuas ?? Math.ceil(madeira.areaTabuas / (configuracao.altura * .3))} un`, 'QUANTITATIVO', 'NAO_SE_APLICA',
        `Painel de ${formatar(inicioPainel)} a ${formatar(fimPainel)} m.`, madeira.memoriaCalculo, madeira.fonte, madeira.limitacoes),
      resultado('Mata-juntas das faces interna e externa', `${madeira.quantidadeMataJuntas ?? Math.ceil(madeira.metrosMataJuntas / configuracao.altura)} un`, 'QUANTITATIVO', 'NAO_SE_APLICA',
        'Trechos nas duas faces, fora dos vãos.', madeira.memoriaCalculo, madeira.fonte, madeira.limitacoes),
      resultado('Peso próprio da vedação', `${formatar(madeira.pesoProprio)} kN`, 'SOLICITACAO', 'NAO_VERIFICADO',
        `Volume instalado ${formatarMetrosCubicos(madeira.volumeTotal)} m³.`, madeira.memoriaCalculo, madeira.fonte, madeira.limitacoes,
        { interpretacao: 'É o peso total estimado deste painel de vedação, transmitido às peças de apoio abaixo.' }),
      resultado('Carga linear média do painel', `${formatar(madeira.cargaLinearMedia)} kN/m`, 'SOLICITACAO', 'NAO_VERIFICADO',
        `Peso ${formatar(madeira.pesoProprio)} kN / comprimento ${formatar(comprimento)} m.`, madeira.memoriaCalculo, madeira.fonte, madeira.limitacoes,
        { interpretacao: 'É a carga distribuída que a vedação entrega ao baldrame, por metro de parede.' }),
    ] : []),
    ...(!madeira ? [resultado('Material estimado', analise.estimativaMaterial.aplicavel
      ? `${analise.estimativaMaterial.unidade === 'un' ? Math.ceil(quantidadeMaterial) : formatar(quantidadeMaterial)} ${analise.estimativaMaterial.unidade}` : 'Não aplicável', 'QUANTITATIVO', 'NAO_SE_APLICA',
      configuracao.material, painelIndividual
        ? `Rateio da estimativa total pela participação da área líquida do painel (${formatar(proporcaoMaterial * 100)}%).`
        : analise.estimativaMaterial.memoriaCalculo,
      analise.estimativaMaterial.componentes?.[0]?.fontePerda || 'Composição controlada.',
      analise.estimativaMaterial.aviso || analise.estimativaMaterial.motivoNaoAplicabilidade || 'Estimativa preliminar.')] : []),
    ...analise.resultadosRegrasTecnicas.filter((regra) => regra.codigoRegra === 'CARGA_LINEAR_PAREDE_001'
      || (regra.codigoRegra === 'CARGA_LINEAR_MADEIRA_001' && !painelIndividual)).map((regra) => ({
      ...resultado(regra.nome, regra.valor === null ? 'Não aplicável' : `${formatar(regra.valor)} ${regra.unidade}`,
        'SOLICITACAO', regra.estadoVerificacaoEstrutural, regra.elementoAnalisado,
        regra.memoriaCalculo ?? regra.mensagem, regra.fonte, regra.limitacoes),
      aplicabilidade: regra.motivoAplicabilidade,
      confiabilidade: regra.confiabilidadeRegra,
      interpretacao: regra.interpretacao,
    })),
    ...(cargaTotal != null && regraCarga ? [
      resultado('Peso próprio total da vedação', `${formatar(cargaTotal)} kN`, 'SOLICITACAO', 'NAO_VERIFICADO',
        `Trecho analisado com ${formatar(comprimento)} m; destino: ${madeira ? 'baldrame de madeira' : 'viga ou apoio inferior'}.`,
        `${formatar(cargaLinear ?? 0)} kN/m × ${formatar(comprimento)} m = ${formatar(cargaTotal)} kN. Combinação característica Gk, coeficiente 1,0.`,
        regraCarga.fonte, regraCarga.limitacoes,
        { interpretacao: 'Força característica total do peso próprio transferida pela vedação às peças inferiores, apresentada como Gk sem majoração.' }),
    ] : []),
    ...(cargaTotal != null && regraCarga ? [
      resultado('Carga solicitante da vedação', `${formatar(cargaTotal)} kN`, 'VERIFICACAO', 'NAO_VERIFICADO',
        `Base do trecho de ${formatar(comprimento)} m; combinação característica Gk, coeficiente 1,0.`,
        `${formatar(cargaLinear ?? 0)} kN/m × ${formatar(comprimento)} m = ${formatar(cargaTotal)} kN.`,
        regraCarga.fonte, regraCarga.limitacoes,
        { interpretacao: 'Peso próprio característico do trecho transmitido ao apoio inferior.' }),
    ] : []),
    ...(cargaTotal != null && limiteTotal != null && regraResistencia ? [
      resultado('Limite resistente da vedação', `${formatar(limiteTotal)} kN`, 'VERIFICACAO',
        limiteTotal >= cargaTotal ? 'ATENDIDO' : 'NAO_ATENDIDO',
        `Perfil interno: ${regraResistencia.elementoAnalisado}.`, regraResistencia.memoriaCalculo ?? regraResistencia.mensagem,
        regraResistencia.fonte, regraResistencia.limitacoes,
        { interpretacao: 'Limite característico do perfil interno para o mesmo comprimento analisado. É uma comparação preliminar de seção, não aprovação estrutural completa da parede.' }),
    ] : [resultado('Limite resistente da vedação', 'Dados insuficientes', 'VERIFICACAO', 'NAO_VERIFICADO',
      'O peso próprio foi calculado, mas não há dados para formar uma capacidade resistente compatível da parede.',
      regraResistencia?.memoriaCalculo ?? 'Sem regra resistente aplicável.',
      regraResistencia?.fonte ?? 'Modelo de caminho de cargas do Structify.',
      regraResistencia?.limitacoes ?? 'Sem dados suficientes para uma comparação numérica.')]),
  ];
}
