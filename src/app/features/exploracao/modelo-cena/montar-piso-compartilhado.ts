import type { ParedeAdicionalProjeto } from '../../../core/api/perfis-locais.service';
import type { AnaliseParedeConjunto } from '../../analise/formulario-analise/analise-conjunto';
import { formatarNumeroResultado } from '../../../shared/formatacao/numero-resultado';
import { formatarDimensoes } from '../../../shared/formatacao/dimensao-linear';
import { adaptarAnaliseParaCena } from './adaptar-analise-para-cena';
import { criarResultadoCena } from './criar-resultado-cena';
import type { CenaAnalise, ElementoCena } from './modelo-cena';
import { recortarPlantaLaje, secaoPilarNaPlanta } from './recortes-laje';
import { pilarNoPlano } from './pilares-compartilhados';
import { prepararVigasSuperioresConjunto } from '../../analise/casa/vigas-superiores-conjunto';
import { adicionarVigasSuperioresCompartilhadas } from './montar-vigas-superiores-compartilhadas';
import { adicionarPisoMadeiraCompartilhado } from './montar-piso-madeira-compartilhado';
import { adicionarResultadosPisoCompartilhado } from './resultados-piso-compartilhado';
import type { LajeCompartilhada } from './laje-compartilhada';
import { calcularVerificacaoLajeCompartilhada } from './calcular-verificacao-laje-compartilhada';

export type { LajeCompartilhada } from './laje-compartilhada';
export { recomporResultadosLajeCompartilhada } from './recompor-resultados-laje-compartilhada';

function comparacaoAssoalho(laje: LajeCompartilhada) {
  if (!laje.madeira) return null;
  const assoalho = laje.resultado?.casaAraucaria?.pisoSuperior?.solicitacaoAssoalho;
  const resistencia = assoalho?.resistenciaFlexao;
  if (
    resistencia?.cargaSolicitanteEquivalenteKN == null ||
    resistencia.limiteCargaEquivalenteKN == null
  )
    return null;
  const formato = formatarNumeroResultado;
  return [
    criarResultadoCena(
      'Carga solicitante',
      `${formato(resistencia.cargaSolicitanteEquivalenteKN)} kN`,
      'VERIFICACAO',
      'NAO_VERIFICADO',
      'Flexão da faixa hipotética de 1 m do assoalho, com vão de 0,50 m.',
      `Momento de cálculo ${formato(resistencia.momentoSolicitanteKNm ?? 0)} kN·m; ` +
        `G ${formato(assoalho?.momentoPermanenteCaracteristico ?? 0)} + ` +
        `Q ${formato(assoalho?.momentoVariavelCaracteristico ?? 0)} kN·m.`,
      resistencia.fonte,
      'A solicitação equivalente representa somente a faixa hipotética; não caracteriza o assoalho instalado.',
    ),
    criarResultadoCena(
      'Limite resistente',
      `${formato(resistencia.limiteCargaEquivalenteKN)} kN`,
      'VERIFICACAO',
      resistencia.secaoAtende ? 'ATENDIDO' : 'NAO_ATENDIDO',
      'Resistência equivalente à flexão simples da faixa de 1 m.',
      `Perfil hipotético ${resistencia.perfil}; momento resistente ` +
        `${formato(resistencia.momentoResistenteKNm ?? 0)} kN·m. ` +
        `A flexão simples ${resistencia.secaoAtende ? 'atende' : 'não atende'} à comparação preliminar.`,
      resistencia.fonte,
      resistencia.limitacoes,
    ),
  ];
}

export function adicionarPisoCompartilhado(
  elementos: ElementoCena[],
  vinculos: CenaAnalise['vinculos'],
  analises: AnaliseParedeConjunto[],
  paredes: ParedeAdicionalProjeto[],
  laje: LajeCompartilhada | null,
): void {
  if (laje) {
    const area = laje.comprimento * laje.profundidade;
    const volume = area * laje.espessura;
    // O assoalho repousa sobre os frechais; a laje de concreto conserva a posição anterior.
    const basePiso = laje.madeira ? laje.altura : laje.altura - laje.espessura;
    const preparacaoVigas = prepararVigasSuperioresConjunto(analises, paredes, laje);
    const acoesPorArea = preparacaoVigas?.acoesPorArea ?? null;
    const verificacaoLaje =
      calcularVerificacaoLajeCompartilhada(laje, acoesPorArea) ?? comparacaoAssoalho(laje);
    const configuracaoPrincipal = analises.find((analise) => analise.id === null)?.configuracao;
    const cenaReferencia =
      laje.resultado && configuracaoPrincipal
        ? adaptarAnaliseParaCena(configuracaoPrincipal, laje.resultado)
        : null;
    const atribuicaoVigas = adicionarVigasSuperioresCompartilhadas(
      elementos,
      vinculos,
      analises,
      paredes,
      laje,
      basePiso,
      preparacaoVigas,
      acoesPorArea,
    );
    if (laje.madeira)
      adicionarPisoMadeiraCompartilhado(elementos, vinculos, paredes, laje, basePiso);
    const pilaresQueAtravessamPiso = elementos
      .filter((elemento) => elemento.tipo === 'PILAR')
      .flatMap((elemento) => [
        ...(elemento.geometriaEspacial
          ? [
              {
                geometria: elemento.geometriaEspacial,
                transformacao: elemento.transformacaoConjunto,
              },
            ]
          : []),
        ...(elemento.volumesCompartilhados ?? []),
      ])
      .filter(
        (volume) =>
          volume.geometria.y < basePiso + laje.espessura &&
          volume.geometria.y + volume.geometria.altura > basePiso,
      );
    const recortesPlanta = pilaresQueAtravessamPiso.map((volume) =>
      secaoPilarNaPlanta(pilarNoPlano(volume.geometria, volume.transformacao)),
    );
    const apoiosSemFolgaVisual = pilaresQueAtravessamPiso.map((volume) =>
      secaoPilarNaPlanta(pilarNoPlano(volume.geometria, volume.transformacao), 0),
    );
    const plantaBruta = {
      inicioX: 0,
      fimX: laje.comprimento,
      inicioZ: -laje.profundidade,
      fimZ: 0,
    };
    const areaLiquida = recortarPlantaLaje(plantaBruta, apoiosSemFolgaVisual).reduce(
      (total, parte) => total + (parte.fimX - parte.inicioX) * (parte.fimZ - parte.inicioZ),
      0,
    );
    const volumeAposRecortes = Math.max(0, areaLiquida * laje.espessura);
    elementos.push({
      id: 'laje-compartilhada',
      tipo: 'LAJE',
      rotulo: laje.madeira ? 'Piso superior compartilhado' : 'Laje compartilhada',
      posicao: {
        x: 8,
        y: 1,
        largura: 84 + ((1.5 * laje.espessuraParede) / laje.comprimento) * 84,
        altura: laje.madeira ? 16 : 8,
      },
      // Comprimento medido entre eixos: a laje avança meia espessura para
      // cada lado para alcançar as faces externas das paredes laterais.
      geometriaEspacial: {
        x: -laje.espessuraParede / 2,
        y: basePiso,
        z: -laje.espessuraParede / 2 - laje.profundidade,
        comprimento: laje.comprimento + laje.espessuraParede,
        altura: laje.espessura,
        profundidade: laje.profundidade,
        esquematica: true,
      },
      recortesPlanta,
      resultados: [
        ...(verificacaoLaje ?? [
          criarResultadoCena(
            'Carga solicitante',
            'Não calculada',
            'VERIFICACAO',
            'NAO_VERIFICADO',
            'Laje única apoiada em quatro paredes.',
            'A área tributária distribui ações às vigas e aos apoios reconhecidos, mas não calcula uma solicitação resistente do pano compartilhado.',
            'Distribuição geométrica preliminar do conjunto; análise independente de cada parede.',
            'O valor da faixa de uma parede isolada não representa a laje compartilhada.',
          ),
          criarResultadoCena(
            'Limite resistente',
            'Não calculado',
            'VERIFICACAO',
            'NAO_VERIFICADO',
            'Laje única apoiada em quatro paredes.',
            'Não há regra de resistência implementada para comparar o pano compartilhado às solicitações distribuídas.',
            'Análise independente de cada parede; a referência de faixa isolada não verifica a laje compartilhada.',
            'Não há comparação válida de resistência para este elemento.',
          ),
        ]),
        criarResultadoCena(
          'Dimensões da laje',
          formatarDimensoes(
            { nome: 'Altura', metros: laje.espessura },
            { nome: 'Profundidade', metros: laje.profundidade },
            { nome: 'Comprimento', metros: laje.comprimento },
          ),
          'GEOMETRIA',
          'NAO_SE_APLICA',
          'Dimensões da laje única informadas no projeto.',
          'Espessura × profundidade × comprimento entre eixos das paredes.',
          'Geometria informada no projeto.',
          'A representação visual avança até as faces externas e tem recortes nos pilares; estes não entram nos quantitativos.',
        ),
        criarResultadoCena(
          'Área compartilhada',
          `${formatarNumeroResultado(area)} m²`,
          'GEOMETRIA',
          'NAO_SE_APLICA',
          'Comprimento e profundidade do modelo 3D.',
          'Área = comprimento × profundidade.',
          'Geometria informada no projeto.',
          'A área não define a distribuição de carga entre as paredes.',
        ),
        criarResultadoCena(
          laje.madeira ? 'Volume geométrico bruto' : 'Volume geométrico de concreto',
          laje.madeira
            ? `${formatarNumeroResultado(volume)} m³`
            : `${formatarNumeroResultado(volume * 1000)} L`,
          'QUANTITATIVO',
          'NAO_SE_APLICA',
          'Área e espessura do elemento compartilhado.',
          `Volume bruto = ${formatarNumeroResultado(area)} m² × ${formatarNumeroResultado(laje.espessura)} m = ${formatarNumeroResultado(volume)} m³${laje.madeira ? '.' : ' × 1000 L/m³.'} Sem descontar os recortes nos apoios.`,
          'Geometria informada no projeto.',
          'Não inclui barrotes, apoios, encontros nem perdas de material; os recortes visuais ainda não entram neste volume.',
        ),
        criarResultadoCena(
          'Volume após recortes dos apoios',
          laje.madeira
            ? `${formatarNumeroResultado(volumeAposRecortes)} m³`
            : `${formatarNumeroResultado(volumeAposRecortes * 1000)} L`,
          'QUANTITATIVO',
          'NAO_SE_APLICA',
          'Volume bruto da laje menos a interseção em planta com pilares/esteios que atravessam sua espessura.',
          `V = (${formatarNumeroResultado(area)} m² − ${formatarNumeroResultado(area - areaLiquida)} m² de apoios) × ${formatarNumeroResultado(laje.espessura)} m = ${formatarNumeroResultado(volumeAposRecortes)} m³.`,
          'Geometria informada no projeto e seções geométricas dos apoios desenhados.',
          'Quantitativo geométrico preliminar: não desconta vazios, juntas, armaduras, perdas ou elementos de apoio além dos pilares/esteios modelados. Não altera o volume bruto nem verifica a estrutura.',
        ),
      ],
      quantitativoLajeCompartilhada: {
        comprimento: laje.comprimento,
        profundidade: laje.profundidade,
        espessura: laje.espessura,
        materialMadeira: laje.madeira,
      },
    });
    const pisoCompartilhado = elementos[elementos.length - 1];
    adicionarResultadosPisoCompartilhado(
      pisoCompartilhado,
      laje,
      analises,
      paredes,
      area,
      cenaReferencia,
      atribuicaoVigas,
      acoesPorArea,
    );
  }
}
