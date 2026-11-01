import {
  AnaliseGeometricaResponse,
  ResultadoPilar,
  ResultadoViga,
} from '../../../core/api/analise-geometrica.models';
import { formatarDimensoes } from '../../../shared/formatacao/dimensao-linear';
import { ResultadoCena } from './modelo-cena';
import {
  converterMetrosCubicosParaLitros as litros,
  criarResultadoCena as resultado,
  criarResultadoConsumoMaterial as resultadoConsumoMaterial,
  formatarMetrosCubicos,
  formatarResultado as formatar,
} from './criar-resultado-cena';

export function criarResultadosViga(
  viga: ResultadoViga,
  indice: number,
  analise: AnaliseGeometricaResponse,
): ResultadoCena[] {
  const resultados: ResultadoCena[] = [
    resultado(
      'Dimensões da viga',
      formatarDimensoes(
        { nome: 'Altura', metros: viga.alturaAdotada },
        { nome: 'Largura', metros: viga.largura },
        { nome: 'Comprimento', metros: viga.vao },
      ),
      'GEOMETRIA',
      viga.estadoVerificacaoEstrutural,
      `Vão ${formatar(viga.vao)} m e fck ${formatar(viga.fck)} MPa.`,
      viga.memoriaCalculo,
      viga.fonte,
      viga.limitacoes,
    ),
    resultado(
      'Volume geométrico de concreto',
      litros(viga.largura * viga.alturaAdotada * viga.vao),
      'QUANTITATIVO',
      'NAO_SE_APLICA',
      `Seção adotada e vão ${formatar(viga.vao)} m.`,
      `V = b × h × L = ${formatarMetrosCubicos(viga.largura * viga.alturaAdotada * viga.vao)} m³ × 1000 L/m³.`,
      'Geometria derivada da seção adotada.',
      'Não inclui perdas, armadura, formas ou detalhamento executivo.',
    ),
    ...resultadoConsumoMaterial(
      analise,
      'Concreto usinado bombeável C25',
      `Viga ${indice}`,
      'Consumo estimado de concreto C25',
    ),
    ...viga.parcelasCarga.map((parcela) =>
      resultado(
        parcela.descricao,
        `${formatar(parcela.valor)} ${parcela.unidade}`,
        'SOLICITACAO',
        viga.estadoVerificacaoEstrutural,
        parcela.natureza ?? 'Natureza não informada.',
        parcela.memoriaCalculo,
        viga.fonte,
        viga.limitacoes,
        {
          interpretacao: `Parcela de carga por metro (${parcela.natureza === 'VARIAVEL' ? 'variável' : 'permanente'}), antes da combinação de cálculo. É somada às demais parcelas em kN/m para formar a carga distribuída total.`,
        },
      ),
    ),
    resultado(
      'Carga distribuída total',
      `${formatar(viga.cargaCaracteristicaTotal)} kN/m`,
      'SOLICITACAO',
      viga.estadoVerificacaoEstrutural,
      'Soma das cargas características distribuídas ao longo de cada metro da viga.',
      'q_total,k = soma das parcelas características.',
      viga.fonte,
      viga.limitacoes,
      {
        interpretacao:
          'Indica quanto a viga recebe em cada metro. Multiplicada pelo vão, dá a carga total característica aplicada; ainda não inclui os coeficientes de cálculo.',
      },
    ),
    resultado(
      'Momento máximo',
      `${formatar(viga.momentoFletorCaracteristicoMaximo)} kN·m`,
      'SOLICITACAO',
      viga.estadoVerificacaoEstrutural,
      `Efeito da carga distribuída no vão de ${formatar(viga.vao)} m.`,
      'Mmax = qL²/8.',
      viga.fonte,
      viga.limitacoes,
      {
        interpretacao:
          'Mede o efeito que tende a curvar a viga; não é um peso nem uma força em kN.',
      },
    ),
    resultado(
      'Cortante máximo',
      `${formatar(viga.cortanteCaracteristicoMaximo)} kN`,
      'SOLICITACAO',
      viga.estadoVerificacaoEstrutural,
      `Efeito interno da carga distribuída em vão de ${formatar(viga.vao)} m.`,
      'Vmax = qL/2.',
      viga.fonte,
      viga.limitacoes,
      {
        interpretacao:
          'É a força cortante interna máxima perto dos apoios. Neste modelo biapoiado e simétrico, tem o mesmo valor numérico da reação em cada apoio.',
      },
    ),
    resultado(
      'Reação no apoio A',
      `${formatar(viga.reacaoApoioA)} kN`,
      'SOLICITACAO',
      viga.estadoVerificacaoEstrutural,
      'Força que a viga transmite ao apoio A.',
      'RA = qL/2 no modelo simétrico.',
      viga.fonte,
      viga.limitacoes,
      {
        interpretacao:
          'É a parcela da carga da viga recebida por este apoio; segue para o pilar ou estrutura que o sustenta.',
      },
    ),
    resultado(
      'Reação no apoio B',
      `${formatar(viga.reacaoApoioB)} kN`,
      'SOLICITACAO',
      viga.estadoVerificacaoEstrutural,
      'Força que a viga transmite ao apoio B.',
      'RB = qL/2 no modelo simétrico.',
      viga.fonte,
      viga.limitacoes,
      {
        interpretacao:
          'É a parcela da carga da viga recebida por este apoio; segue para o pilar ou estrutura que o sustenta.',
      },
    ),
  ];
  if (viga.avisoCargaLaje)
    resultados.push(
      resultado(
        'Aviso sobre a laje',
        viga.avisoCargaLaje,
        'VERIFICACAO',
        viga.estadoVerificacaoEstrutural,
        'Dados informados para a laje.',
        'Verificação de completude da entrada.',
        viga.fonte,
        viga.limitacoes,
      ),
    );
  if (
    viga.resistenciaFlexao?.estado === 'CALCULADO_COMPARAVEL' &&
    viga.resistenciaFlexao.cargaSolicitanteEquivalenteKN != null &&
    viga.resistenciaFlexao.limiteCargaEquivalenteKN != null
  ) {
    const resistencia = viga.resistenciaFlexao;
    resultados.push(
      resultado(
        'Carga solicitante',
        `${formatar(resistencia.cargaSolicitanteEquivalenteKN!)} kN`,
        'VERIFICACAO',
        'NAO_VERIFICADO',
        'Carga total equivalente uniformemente distribuída no vão.',
        `M_d convertido para força equivalente no vão de ${formatar(viga.vao)} m.`,
        resistencia.fonte,
        resistencia.limitacoes,
        {
          interpretacao:
            'É uma força total de cálculo, já com coeficientes, convertida do momento para comparar com o limite resistente. Não é a soma direta das cargas em kN/m acima.',
        },
      ),
    );
    resultados.push(
      resultado(
        'Limite resistente',
        `${formatar(resistencia.limiteCargaEquivalenteKN!)} kN`,
        'VERIFICACAO',
        resistencia.secaoAtende ? 'ATENDIDO' : 'NAO_ATENDIDO',
        'Limite do perfil interno de referência.',
        'M_Rd convertido para força equivalente no mesmo vão.',
        resistencia.fonte,
        resistencia.limitacoes,
      ),
    );
  }
  return resultados;
}

export function criarResultadosPilar(
  pilar: ResultadoPilar,
  paineis: number[],
  indice: number,
  analise: AnaliseGeometricaResponse,
): ResultadoCena[] {
  const resultados: ResultadoCena[] = [
    resultado(
      'Dimensões do pilar',
      formatarDimensoes(
        { nome: 'Altura', metros: pilar.alturaLivre },
        { nome: 'Largura', metros: pilar.menorDimensao },
        { nome: 'Profundidade', metros: pilar.maiorDimensao },
      ),
      'GEOMETRIA',
      pilar.estadoVerificacaoEstrutural,
      `Painéis conectados: ${paineis.join(' e ')}.`,
      pilar.memoriaCalculo,
      pilar.fonte,
      pilar.limitacoes,
    ),
    resultado(
      'Volume geométrico de concreto',
      litros(pilar.areaAdotada * pilar.alturaLivre),
      'QUANTITATIVO',
      'NAO_SE_APLICA',
      `Área adotada ${formatar(pilar.areaAdotada)} m² e altura livre ${formatar(pilar.alturaLivre)} m.`,
      `V = A × H = ${formatarMetrosCubicos(pilar.areaAdotada * pilar.alturaLivre)} m³ × 1000 L/m³.`,
      'Geometria derivada da seção adotada.',
      'Não inclui perdas, armadura, formas ou detalhamento executivo.',
    ),
    ...resultadoConsumoMaterial(
      analise,
      'Concreto usinado bombeável C25',
      `Pilar ${indice}`,
      'Consumo estimado de concreto C25',
    ),
    ...pilar.parcelasSolicitacao.map((parcela) =>
      resultado(
        parcela.codigo.startsWith('PESO_PROPRIO_PILAR')
          ? 'Peso próprio do pilar (majorado para cálculo)'
          : `Reação recebida da viga — ${parcela.descricao}`,
        `${formatar(parcela.valorDeCalculo)} ${parcela.unidade}`,
        'SOLICITACAO',
        pilar.estadoVerificacaoEstrutural,
        `${formatar(parcela.valorCaracteristico)} ${parcela.unidade} × ${formatar(parcela.coeficientePonderacao)}.`,
        pilar.memoriaCalculo,
        pilar.fonte,
        pilar.limitacoes,
        {
          interpretacao: parcela.codigo.startsWith('PESO_PROPRIO_PILAR')
            ? 'Peso próprio do pilar após aplicar o coeficiente para cálculo; a parcela caracteriza a carga que o pilar acrescenta à solicitação total.'
            : 'Parcela de carga da viga transmitida a este pilar pela reação no apoio, já com o coeficiente de cálculo. O peso da viga é recebido pelo pilar neste caminho.',
        },
      ),
    ),
    resultado(
      'Carga recebida das vigas',
      `${formatar(pilar.solicitacaoVigaDeCalculo)} kN`,
      'SOLICITACAO',
      pilar.estadoVerificacaoEstrutural,
      `Reações recebidas dos painéis ${paineis.join(' e ')}.`,
      pilar.memoriaCalculo,
      pilar.fonte,
      pilar.limitacoes,
      {
        interpretacao:
          'Soma das forças que as vigas transmitem a este pilar pelos apoios. Inclui a parcela do peso próprio de cada viga; não significa que o pilar esteja apoiado sobre a viga.',
      },
    ),
    resultado(
      'Peso próprio do pilar (característico)',
      `${formatar(pilar.pesoProprioPilarCaracteristico)} kN`,
      'SOLICITACAO',
      pilar.estadoVerificacaoEstrutural,
      `Peso estimado do trecho com altura livre de ${formatar(pilar.alturaLivre)} m, antes do coeficiente de cálculo.`,
      pilar.memoriaCalculo,
      pilar.fonte,
      pilar.limitacoes,
      {
        interpretacao:
          'É o peso do próprio pilar. Para calcular a solicitação, esse valor recebe o coeficiente indicado na memória.',
      },
    ),
  ];
  if (
    pilar.limiteCarga?.estado === 'CALCULADO_COMPARAVEL' &&
    pilar.limiteCarga.cargaSolicitanteKN != null &&
    pilar.limiteCarga.limiteResistenteKN != null
  ) {
    resultados.push(
      resultado(
        'Carga solicitante',
        `${formatar(pilar.limiteCarga.cargaSolicitanteKN)} kN`,
        'VERIFICACAO',
        'NAO_VERIFICADO',
        `Pilar ${indice}; painéis ${paineis.join(' e ')}.`,
        'Carga axial de cálculo.',
        pilar.limiteCarga.fonte,
        pilar.limiteCarga.limitacoes,
        {
          interpretacao:
            'Total de cálculo que comprime a seção: carga recebida das vigas mais o peso próprio do pilar com os coeficientes aplicados. Este mesmo valor é usado na comparação com o limite resistente.',
        },
      ),
    );
    resultados.push(
      resultado(
        'Limite resistente',
        `${formatar(pilar.limiteCarga.limiteResistenteKN)} kN`,
        'VERIFICACAO',
        pilar.limiteCarga.capacidadeSuficiente ? 'ATENDIDO' : 'NAO_ATENDIDO',
        'Perfil interno de referência.',
        pilar.limiteCarga.perfil,
        pilar.limiteCarga.fonte,
        pilar.limiteCarga.limitacoes,
      ),
    );
  }
  return resultados;
}
