import { AnaliseGeometricaResponse, ResultadoPilar, ResultadoViga } from '../../../core/api/analise-geometrica.models';
import { formatarDimensoes } from '../../../shared/formatacao/dimensao-linear';
import { ResultadoCena } from './modelo-cena';
import {
  converterMetrosCubicosParaLitros as litros,
  criarResultadoCena as resultado,
  criarResultadoConsumoMaterial as resultadoConsumoMaterial,
  formatarMetrosCubicos,
  formatarResultado as formatar,
} from './criar-resultado-cena';

export function criarResultadosViga(viga: ResultadoViga, indice: number, analise: AnaliseGeometricaResponse): ResultadoCena[] {
  const resultados: ResultadoCena[] = [
    resultado('Dimensões da viga', formatarDimensoes(
      { nome: 'Altura', metros: viga.alturaAdotada }, { nome: 'Largura', metros: viga.largura },
      { nome: 'Comprimento', metros: viga.vao }), 'GEOMETRIA', viga.estadoVerificacaoEstrutural,
      `Vão ${formatar(viga.vao)} m e fck ${formatar(viga.fck)} MPa.`, viga.memoriaCalculo, viga.fonte, viga.limitacoes),
    resultado('Volume geométrico de concreto', litros(viga.largura * viga.alturaAdotada * viga.vao), 'QUANTITATIVO', 'NAO_SE_APLICA',
      `Seção adotada e vão ${formatar(viga.vao)} m.`,
      `V = b × h × L = ${formatarMetrosCubicos(viga.largura * viga.alturaAdotada * viga.vao)} m³ × 1000 L/m³.`, 'Geometria derivada da seção adotada.',
      'Não inclui perdas, armadura, formas ou detalhamento executivo.'),
    ...resultadoConsumoMaterial(analise, 'Concreto usinado bombeável C25', `Viga ${indice}`, 'Consumo estimado de concreto C25'),
    ...viga.parcelasCarga.map((parcela) => resultado(parcela.descricao, `${formatar(parcela.valor)} ${parcela.unidade}`, 'SOLICITACAO', viga.estadoVerificacaoEstrutural,
      parcela.natureza ?? 'Natureza não informada.', parcela.memoriaCalculo, viga.fonte, viga.limitacoes)),
    resultado('Carga total', `${formatar(viga.cargaCaracteristicaTotal)} kN/m`, 'SOLICITACAO', viga.estadoVerificacaoEstrutural,
      'Parcelas presentes neste painel.', 'Soma das parcelas características.', viga.fonte, viga.limitacoes),
    resultado('Momento máximo', `${formatar(viga.momentoFletorCaracteristicoMaximo)} kN·m`, 'SOLICITACAO', viga.estadoVerificacaoEstrutural,
      `Carga distribuída em vão de ${formatar(viga.vao)} m.`, 'Mmax = qL²/8.', viga.fonte, viga.limitacoes),
    resultado('Cortante máximo', `${formatar(viga.cortanteCaracteristicoMaximo)} kN`, 'SOLICITACAO', viga.estadoVerificacaoEstrutural,
      `Carga distribuída em vão de ${formatar(viga.vao)} m.`, 'Vmax = qL/2.', viga.fonte, viga.limitacoes),
    resultado('Reação no apoio A', `${formatar(viga.reacaoApoioA)} kN`, 'SOLICITACAO', viga.estadoVerificacaoEstrutural,
      'Carga total desta viga.', 'RA = qL/2 no modelo simétrico.', viga.fonte, viga.limitacoes),
    resultado('Reação no apoio B', `${formatar(viga.reacaoApoioB)} kN`, 'SOLICITACAO', viga.estadoVerificacaoEstrutural,
      'Carga total desta viga.', 'RB = qL/2 no modelo simétrico.', viga.fonte, viga.limitacoes),
  ];
  if (viga.avisoCargaLaje) resultados.push(resultado('Aviso sobre a laje', viga.avisoCargaLaje, 'VERIFICACAO', viga.estadoVerificacaoEstrutural,
    'Dados informados para a laje.', 'Verificação de completude da entrada.', viga.fonte, viga.limitacoes));
  if (viga.resistenciaFlexao?.estado === 'CALCULADO_COMPARAVEL'
    && viga.resistenciaFlexao.cargaSolicitanteEquivalenteKN != null
    && viga.resistenciaFlexao.limiteCargaEquivalenteKN != null) {
    const resistencia = viga.resistenciaFlexao;
    resultados.push(resultado('Carga solicitante equivalente', `${formatar(resistencia.cargaSolicitanteEquivalenteKN!)} kN`,
      'SOLICITACAO', 'NAO_VERIFICADO', 'Carga total equivalente uniformemente distribuída no vão.',
      `M_d convertido para força equivalente no vão de ${formatar(viga.vao)} m.`, resistencia.fonte, resistencia.limitacoes));
    resultados.push(resultado('Limite de carga do perfil', `${formatar(resistencia.limiteCargaEquivalenteKN!)} kN`,
      'VERIFICACAO', resistencia.secaoAtende ? 'ATENDIDO' : 'NAO_ATENDIDO',
      'Limite do perfil interno de referência.', 'M_Rd convertido para força equivalente no mesmo vão.',
      resistencia.fonte, resistencia.limitacoes));
  }
  return resultados;
}

export function criarResultadosPilar(pilar: ResultadoPilar, paineis: number[], indice: number,
  analise: AnaliseGeometricaResponse): ResultadoCena[] {
  const resultados: ResultadoCena[] = [
    resultado('Dimensões do pilar', formatarDimensoes(
      { nome: 'Altura', metros: pilar.alturaLivre }, { nome: 'Largura', metros: pilar.menorDimensao },
      { nome: 'Profundidade', metros: pilar.maiorDimensao }), 'GEOMETRIA', pilar.estadoVerificacaoEstrutural,
      `Painéis conectados: ${paineis.join(' e ')}.`, pilar.memoriaCalculo, pilar.fonte, pilar.limitacoes),
    resultado('Volume geométrico de concreto', litros(pilar.areaAdotada * pilar.alturaLivre), 'QUANTITATIVO', 'NAO_SE_APLICA',
      `Área adotada ${formatar(pilar.areaAdotada)} m² e altura livre ${formatar(pilar.alturaLivre)} m.`,
      `V = A × H = ${formatarMetrosCubicos(pilar.areaAdotada * pilar.alturaLivre)} m³ × 1000 L/m³.`,
      'Geometria derivada da seção adotada.', 'Não inclui perdas, armadura, formas ou detalhamento executivo.'),
    ...resultadoConsumoMaterial(analise, 'Concreto usinado bombeável C25', `Pilar ${indice}`, 'Consumo estimado de concreto C25'),
    ...pilar.parcelasSolicitacao.map((parcela) => resultado(parcela.descricao, `${formatar(parcela.valorDeCalculo)} ${parcela.unidade}`, 'SOLICITACAO', pilar.estadoVerificacaoEstrutural,
      `${formatar(parcela.valorCaracteristico)} ${parcela.unidade} × ${formatar(parcela.coeficientePonderacao)}.`, pilar.memoriaCalculo, pilar.fonte, pilar.limitacoes)),
    resultado('Solicitação da viga', `${formatar(pilar.solicitacaoVigaDeCalculo)} kN`, 'SOLICITACAO', pilar.estadoVerificacaoEstrutural,
      `Reações dos painéis ${paineis.join(' e ')}.`, pilar.memoriaCalculo, pilar.fonte, pilar.limitacoes),
    resultado('Peso próprio do pilar', `${formatar(pilar.pesoProprioPilarCaracteristico)} kN`, 'SOLICITACAO', pilar.estadoVerificacaoEstrutural,
      `Altura livre ${formatar(pilar.alturaLivre)} m.`, pilar.memoriaCalculo, pilar.fonte, pilar.limitacoes),
    resultado('Solicitação total de cálculo', `${formatar(pilar.solicitacaoTotalDeCalculo)} kN`, 'SOLICITACAO', pilar.estadoVerificacaoEstrutural,
      'Reações das vigas conectadas e peso próprio.', pilar.memoriaCalculo, pilar.fonte, pilar.limitacoes),
  ];
  if (pilar.limiteCarga?.estado === 'CALCULADO_COMPARAVEL'
    && pilar.limiteCarga.cargaSolicitanteKN != null && pilar.limiteCarga.limiteResistenteKN != null) {
    resultados.push(resultado('Carga solicitante', `${formatar(pilar.limiteCarga.cargaSolicitanteKN)} kN`, 'SOLICITACAO', 'NAO_VERIFICADO',
      `Pilar ${indice}; painéis ${paineis.join(' e ')}.`, 'Carga axial de cálculo.', pilar.limiteCarga.fonte, pilar.limiteCarga.limitacoes));
    resultados.push(resultado('Limite resistente do perfil', `${formatar(pilar.limiteCarga.limiteResistenteKN)} kN`, 'VERIFICACAO',
      pilar.limiteCarga.capacidadeSuficiente ? 'ATENDIDO' : 'NAO_ATENDIDO', 'Perfil interno de referência.',
      pilar.limiteCarga.perfil, pilar.limiteCarga.fonte, pilar.limiteCarga.limitacoes));
  }
  return resultados;
}
