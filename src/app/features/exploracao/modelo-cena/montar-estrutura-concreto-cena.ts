import {
  AnaliseGeometricaResponse,
  ResultadoViga,
} from '../../../core/api/analise-geometrica.models';
import { formatarDimensoes } from '../../../shared/formatacao/dimensao-linear';
import { ConfiguracaoCena } from './configuracao-cena';
import {
  converterMetrosCubicosParaLitros as litros,
  criarResultadoCena as resultado,
  criarResultadoConsumoMaterial as resultadoConsumoMaterial,
  formatarMetrosCubicos,
  formatarResultado as formatar,
} from './criar-resultado-cena';
import { CenaAnalise, ElementoCena, ResultadoCena } from './modelo-cena';
import { criarResultadosViga } from './resultados-estrutura';
import { ConstrutorVinculosCena } from './construtor-vinculos-cena';

export function adicionarEstruturaConcretoCena(
  elementos: ElementoCena[],
  vinculos: ConstrutorVinculosCena,
  parcelasCarga: CenaAnalise['parcelasCarga'],
  vigas: ResultadoViga[],
  quantidadePaineis: number,
  configuracao: ConfiguracaoCena,
  analise: AnaliseGeometricaResponse,
): void {
  const possuiLaje = vigas[0].parcelasCarga.some((parcela) => parcela.codigo.startsWith('LAJE_'));
  if (possuiLaje) elementos.push(criarElementoLaje(configuracao, analise, vigas[0]));

  vigas.forEach((viga, indice) => {
    const vigaId = `viga-${indice + 1}`;
    const painelId = quantidadePaineis === 1 ? 'parede' : `painel-${indice + 1}`;
    const painelDaViga = analise.distribuicaoEstrutural?.paineis[indice];
    const inicioVao =
      painelDaViga?.inicio ?? (indice * configuracao.comprimento) / Math.max(1, quantidadePaineis);
    const fimVao =
      painelDaViga?.fim ??
      ((indice + 1) * configuracao.comprimento) / Math.max(1, quantidadePaineis);
    const elementoViga: ElementoCena = {
      id: vigaId,
      tipo: 'VIGA',
      rotulo: `Viga de apoio da parede ${indice + 1}`,
      rotuloCurto: quantidadePaineis >= 8 ? `V${indice + 1}` : undefined,
      posicao: {
        x: 8 + (inicioVao / configuracao.comprimento) * 84,
        y: 70,
        largura: Math.max(0.35, ((fimVao - inicioVao) / configuracao.comprimento) * 84 - 0.35),
        altura: 8,
      },
      geometriaEspacial: {
        x: inicioVao,
        y: -viga.alturaAdotada,
        z: -viga.largura / 2,
        comprimento: viga.vao,
        altura: viga.alturaAdotada,
        profundidade: viga.largura,
        esquematica: false,
      },
      resultados: criarResultadosViga(viga, indice + 1, analise),
    };
    elementos.push(elementoViga);
    vinculos.adicionar(painelId, vigaId, 'transfere peso');
    if (possuiLaje) vinculos.adicionar('laje', vigaId, 'transfere carga');
    parcelasCarga.push(
      ...viga.parcelasCarga.map((parcela) => ({
        id: `carga-${indice + 1}-${parcela.codigo.toLowerCase()}`,
        origemId: parcela.codigo.startsWith('LAJE_') ? 'laje' : painelId,
        destinoId: vigaId,
        rotulo: `Painel ${indice + 1}: ${parcela.descricao}`,
        valor: `${formatar(parcela.valor)} ${parcela.unidade}`,
        natureza: parcela.natureza ?? ('NAO_INFORMADA' as const),
      })),
    );
  });
}

function criarElementoLaje(
  configuracao: ConfiguracaoCena,
  analise: AnaliseGeometricaResponse,
  vigaReferencia: ResultadoViga,
): ElementoCena {
  const resultados: ResultadoCena[] = [];
  if (configuracao.larguraLaje != null)
    resultados.push(
      resultado(
        'Dimensões da laje',
        formatarDimensoes(
          { nome: 'Altura', metros: configuracao.espessuraLaje ?? 0 },
          { nome: 'Profundidade', metros: configuracao.larguraLaje },
          { nome: 'Comprimento', metros: configuracao.comprimento },
        ),
        'GEOMETRIA',
        'NAO_SE_APLICA',
        'Espessura e profundidade informadas; comprimento igual ao da parede.',
        'A laje acompanha toda a parede; a área usa o comprimento da parede vezes a profundidade informada.',
        'Geometria informada pelo usuário e comprimento derivado da parede.',
        'Representação esquemática, sem detalhamento executivo.',
      ),
    );
  if (configuracao.areaLaje != null && configuracao.espessuraLaje != null)
    resultados.push(
      resultado(
        'Volume geométrico de concreto',
        litros(configuracao.areaLaje * configuracao.espessuraLaje),
        'QUANTITATIVO',
        'NAO_SE_APLICA',
        `Área ${formatar(configuracao.areaLaje)} m² e espessura ${formatar(configuracao.espessuraLaje)} m.`,
        `V = A × e = ${formatarMetrosCubicos(configuracao.areaLaje * configuracao.espessuraLaje)} m³ × 1000 L/m³.`,
        'Geometria informada pelo usuário.',
        'Não inclui perdas, armadura, formas ou detalhamento executivo.',
      ),
    );
  resultados.push(
    ...resultadoConsumoMaterial(
      analise,
      'Concreto usinado bombeável C25',
      'Laje (faixa de influência)',
      'Consumo estimado de concreto C25',
    ),
  );
  resultados.push(
    ...vigaReferencia.parcelasCarga
      .filter((parcela) => parcela.codigo.startsWith('LAJE_'))
      .map((parcela) =>
        resultado(
          parcela.descricao,
          `${formatar(parcela.valor)} ${parcela.unidade}`,
          'SOLICITACAO',
          vigaReferencia.estadoVerificacaoEstrutural,
          'Dimensões, espessura/carga e uso da laje.',
          parcela.memoriaCalculo,
          '',
          vigaReferencia.limitacoes,
          {
            interpretacao:
              'Esta parcela está convertida em carga por metro de viga (kN/m). A comparação da laje usa outra referência: a força de cálculo sobre uma faixa de 1 m, em kN.',
          },
        ),
      ),
  );
  const limite = vigaReferencia.limiteCargaLaje;
  if (
    limite?.estado === 'CALCULADO_COMPARAVEL' &&
    limite.cargaSolicitanteKN != null &&
    limite.limiteResistenteKN != null
  ) {
    resultados.push(
      resultado(
        'Carga solicitante',
        `${formatar(limite.cargaSolicitanteKN)} kN`,
        'VERIFICACAO',
        'NAO_VERIFICADO',
        'Faixa de 1 m da laje.',
        'Carga de cálculo total sobre a faixa unidirecional de referência.',
        limite.fonte,
        limite.limitacoes,
        {
          interpretacao:
            'Força total de cálculo sobre a faixa de 1 m da laje, já com os coeficientes. Compare com o limite resistente logo abaixo; não some diretamente às cargas lineares da viga.',
        },
      ),
    );
    resultados.push(
      resultado(
        'Limite resistente',
        `${formatar(limite.limiteResistenteKN)} kN`,
        'VERIFICACAO',
        limite.capacidadeSuficiente ? 'ATENDIDO' : 'NAO_ATENDIDO',
        'Perfil interno de referência da faixa de 1 m.',
        limite.perfil,
        limite.fonte,
        limite.limitacoes,
      ),
    );
  } else if (limite?.estado === 'DADOS_INSUFICIENTES') {
    resultados.push(
      resultado(
        'Limite resistente',
        'Dados insuficientes',
        'VERIFICACAO',
        'NAO_VERIFICADO',
        'Faixa de 1 m da laje.',
        limite.perfil,
        limite.fonte,
        limite.limitacoes,
      ),
    );
  }
  const dimensoesCompletas =
    configuracao.comprimento > 0 &&
    configuracao.larguraLaje != null &&
    configuracao.espessuraLaje != null;
  return {
    id: 'laje',
    tipo: 'LAJE',
    rotulo: 'Laje',
    posicao: { x: 8, y: 2, largura: 84, altura: 12 },
    ...(dimensoesCompletas
      ? {
          geometriaEspacial: {
            x: 0,
            y: configuracao.altura - configuracao.espessuraLaje!,
            z: -configuracao.espessura / 2 - configuracao.larguraLaje!,
            comprimento: configuracao.comprimento,
            altura: configuracao.espessuraLaje!,
            profundidade: configuracao.larguraLaje!,
            esquematica: true,
          },
        }
      : {}),
    resultados,
  };
}
