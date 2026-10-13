import type { ParedeAdicionalProjeto } from '../../../core/api/perfis-locais.service';
import type { AnaliseGeometricaResponse } from '../../../core/api/analise-geometrica.models';
import type { AnaliseParedeConjunto } from '../../analise/formulario-analise/analise-conjunto';
import { formatarNumeroResultado } from '../../../shared/formatacao/numero-resultado';
import { formatarDimensoes } from '../../../shared/formatacao/dimensao-linear';
import { adaptarAnaliseParaCena } from './adaptar-analise-para-cena';
import { aplicarMatrizApresentacao } from './apresentacao-resultados';
import { criarResultadoCena } from './criar-resultado-cena';
import type { CenaAnalise, ElementoCena } from './modelo-cena';
import { deduplicarPilaresCena, pilarNoPlano } from './pilares-compartilhados';
import { secaoPilarNaPlanta } from './recortes-laje';

export interface LajeCompartilhada {
  comprimento: number;
  profundidade: number;
  espessura: number;
  altura: number;
  espessuraParede: number;
  madeira: boolean;
  resultado?: AnaliseGeometricaResponse | null;
}

function transformacaoParede(parede: ParedeAdicionalProjeto | undefined) {
  if (!parede) return { x: 0, z: 0, rotacaoY: 0 };
  const sentido = parede.eixo === 'X'
    ? Math.sign(parede.fimZ - parede.inicioZ) : Math.sign(parede.fimX - parede.inicioX);
  return { x: parede.inicioX, z: parede.inicioZ,
    rotacaoY: parede.eixo === 'X' ? -sentido * Math.PI / 2 : sentido < 0 ? Math.PI : 0 };
}

export function montarConjuntoCena(
  analises: AnaliseParedeConjunto[], paredes: ParedeAdicionalProjeto[],
  laje: LajeCompartilhada | null,
): CenaAnalise {
  const elementos: ElementoCena[] = [];
  const vinculos: CenaAnalise['vinculos'] = [];
  const parcelasCarga: CenaAnalise['parcelasCarga'] = [];
  for (const analise of analises) {
    const idParede = analise.id === null ? 'principal' : String(analise.id);
    const parede = paredes.find(item => item.id === analise.id);
    const transformacao = transformacaoParede(parede);
    const cena = adaptarAnaliseParaCena(analise.configuracao, analise.resultado);
    elementos.push(...cena.elementos.filter(elemento => elemento.tipo !== 'LAJE').map(elemento => ({ ...elemento,
      id: `${idParede}:${elemento.id}`, rotulo: rotuloConjunto(analise.rotulo,
        elemento, analise.configuracao.material),
      paredeConjuntoId: idParede, materialConjunto: analise.configuracao.material,
      transformacaoConjunto: transformacao })));
    vinculos.push(...cena.vinculos.map(vinculo => ({ ...vinculo,
      origemId: vinculo.origemId === 'laje' || vinculo.origemId === 'piso-superior'
        ? 'laje-compartilhada' : `${idParede}:${vinculo.origemId}`,
      destinoId: `${idParede}:${vinculo.destinoId}` })));
    parcelasCarga.push(...cena.parcelasCarga.map(parcela => ({ ...parcela,
      id: `${idParede}:${parcela.id}`,
      origemId: parcela.origemId === 'laje' || parcela.origemId === 'piso-superior'
        ? 'laje-compartilhada' : `${idParede}:${parcela.origemId}`,
      destinoId: `${idParede}:${parcela.destinoId}` })));
  }
  // O 3D reúne pilares coincidentes para representar um único apoio no encontro.
  // Na vista 2D, cada parede é analisada isoladamente e precisa manter seus apoios.
  const elementosVista2D = elementos.map(elemento => ({ ...elemento,
    posicao: { ...elemento.posicao }, resultados: [...elemento.resultados] }));
  deduplicarPilaresCena(elementos, vinculos, parcelasCarga);
  if (laje) {
    const area = laje.comprimento * laje.profundidade;
    const volume = area * laje.espessura;
    const configuracaoPrincipal = analises.find(analise => analise.id === null)?.configuracao;
    const cenaReferencia = laje.resultado && configuracaoPrincipal
      ? adaptarAnaliseParaCena(configuracaoPrincipal, laje.resultado) : null;
    // O assoalho de madeira repousa sobre os frechais, como na cena da parede
    // individual. A laje de concreto conserva a posição anterior na parede.
    const basePiso = laje.madeira ? laje.altura : laje.altura - laje.espessura;
    if (laje.madeira) {
      // A mesma modulação geométrica da análise de piso de madeira: barrotes 8 × 20 cm,
      // com faixas de até 0,50 m. As reações continuam fora da análise do conjunto.
      const quantidade = Math.ceil(laje.comprimento / 0.5);
      const passo = laje.comprimento / quantidade;
      for (let indice = 0; indice < quantidade; indice++) {
        const centro = (indice + 0.5) * passo;
        elementos.push({ id: `barrote-compartilhado-${indice + 1}`, tipo: 'VIGA',
          rotulo: `Barrote superior ${indice + 1} · representação geométrica`,
          materialConjunto: 'Madeira',
          posicao: { x: 8 + centro / laje.comprimento * 84 - 0.5,
            y: 10, largura: 1, altura: 5 },
          geometriaEspacial: { x: centro - 0.04,
            y: basePiso - 0.2,
            z: -laje.espessuraParede / 2 - laje.profundidade,
            comprimento: 0.08, altura: 0.2, profundidade: laje.profundidade,
            esquematica: false },
          resultados: [criarResultadoCena('Dimensões do barrote',
            '0,08 × 0,20 m · vão geométrico ' + formatarNumeroResultado(laje.profundidade) + ' m',
            'GEOMETRIA', 'NAO_VERIFICADO', 'Piso superior compartilhado.',
            'Modulação geométrica em faixas de até 0,50 m.',
            'Hipótese geométrica da análise de piso de madeira.',
            'Sem distribuição de cargas ou verificação do barrote no modelo de quatro paredes.'),
            criarResultadoCena('Quantidade de peças', '1 un', 'QUANTITATIVO', 'NAO_SE_APLICA',
              'Um barrote representado.', 'Cada barrote geométrico corresponde a uma peça.',
              'Modulação geométrica do piso compartilhado.',
              'Estimativa preliminar; não inclui emendas ou perdas.')],
        });
      }
    }
    const recortesPlanta = elementos.filter(elemento => elemento.tipo === 'PILAR')
      .flatMap(elemento => [
        ...(elemento.geometriaEspacial ? [{ geometria: elemento.geometriaEspacial,
          transformacao: elemento.transformacaoConjunto }] : []),
        ...(elemento.volumesCompartilhados ?? []),
      ])
      .filter(volume => volume.geometria.y < basePiso + laje.espessura
        && volume.geometria.y + volume.geometria.altura > basePiso)
      .map(volume => secaoPilarNaPlanta(pilarNoPlano(volume.geometria, volume.transformacao)));
    elementos.push({ id: 'laje-compartilhada', tipo: 'LAJE',
      rotulo: laje.madeira ? 'Piso superior compartilhado' : 'Laje compartilhada',
      posicao: { x: 8, y: 1, largura: 84, altura: 8 },
      // Comprimento medido entre eixos: a laje avança meia espessura para
      // cada lado para alcançar as faces externas das paredes laterais.
      geometriaEspacial: { x: -laje.espessuraParede / 2, y: basePiso,
        z: -laje.espessuraParede / 2 - laje.profundidade,
        comprimento: laje.comprimento + laje.espessuraParede, altura: laje.espessura,
        profundidade: laje.profundidade, esquematica: true },
      recortesPlanta,
      resultados: [
        criarResultadoCena('Carga solicitante', 'Não calculada', 'VERIFICACAO', 'NAO_VERIFICADO',
          'Laje única apoiada em quatro paredes.', 'A distribuição da carga entre os apoios ainda não foi modelada.',
          'Análise independente de cada parede, sem carga da laje.',
          'O valor da faixa de uma parede isolada não representa a laje compartilhada.'),
        criarResultadoCena('Limite resistente', 'Não calculado', 'VERIFICACAO', 'NAO_VERIFICADO',
          'Laje única apoiada em quatro paredes.', 'A verificação estrutural do elemento compartilhado ainda não foi modelada.',
          'Análise independente de cada parede, sem verificação da laje compartilhada.',
          'Não há comparação válida de resistência para este elemento.'),
        criarResultadoCena('Dimensões da laje', formatarDimensoes(
          { nome: 'Altura', metros: laje.espessura },
          { nome: 'Profundidade', metros: laje.profundidade },
          { nome: 'Comprimento', metros: laje.comprimento }),
          'GEOMETRIA', 'NAO_SE_APLICA', 'Dimensões da laje única informadas no projeto.',
          'Espessura × profundidade × comprimento entre eixos das paredes.',
          'Geometria informada no projeto.',
          'A representação visual avança até as faces externas e tem recortes nos pilares; estes não entram nos quantitativos.'),
        criarResultadoCena('Área compartilhada', `${formatarNumeroResultado(area)} m²`,
          'GEOMETRIA', 'NAO_SE_APLICA', 'Comprimento e profundidade do modelo 3D.',
          'Área = comprimento × profundidade.', 'Geometria informada no projeto.',
          'A área não define a distribuição de carga entre as paredes.'),
        criarResultadoCena(laje.madeira ? 'Volume geométrico bruto' : 'Volume geométrico de concreto',
          laje.madeira ? `${formatarNumeroResultado(volume)} m³` : `${formatarNumeroResultado(volume * 1000)} L`,
          'QUANTITATIVO', 'NAO_SE_APLICA', 'Área e espessura do elemento compartilhado.',
          `Volume bruto = ${formatarNumeroResultado(area)} m² × ${formatarNumeroResultado(laje.espessura)} m = ${formatarNumeroResultado(volume)} m³${laje.madeira ? '.' : ' × 1000 L/m³.'} Sem descontar os recortes nos apoios.`,
          'Geometria informada no projeto.',
          'Não inclui barrotes, apoios, encontros nem perdas de material; os recortes visuais ainda não entram neste volume.'),
      ] });
    const pisoCompartilhado = elementos[elementos.length - 1];
    if (laje.madeira) pisoCompartilhado.resultados.push(criarResultadoCena(
      'Tábuas de assoalho', `${Math.ceil(laje.profundidade / .3)} un`, 'QUANTITATIVO', 'NAO_SE_APLICA',
      'Profundidade do piso e módulo preliminar de 0,30 m.',
      'Quantidade = teto(profundidade / 0,30 m).', 'Hipótese geométrica do piso de madeira.',
      'Estimativa preliminar de faixas; não inclui emendas ou perdas.'));
    else pisoCompartilhado.resultados.push(criarResultadoCena(
      'Consumo estimado de concreto C25', 'Não calculado', 'QUANTITATIVO', 'NAO_SE_APLICA',
      'Laje única do conjunto.', 'A análise das paredes exclui a laje compartilhada.',
      'Quantitativos recebidos das análises independentes das paredes.',
      'O volume geométrico acima não inclui a política de perdas nem uma composição de consumo para a laje compartilhada.'));
    const lajeReferencia = cenaReferencia?.elementos.find(elemento => elemento.tipo === 'LAJE');
    if (lajeReferencia) pisoCompartilhado.resultados = [
      ...lajeReferencia.resultados.map(resultado => ({ ...resultado })),
      ...pisoCompartilhado.resultados.filter(resultado => resultado.rotulo === 'Área compartilhada'
        || (laje.madeira && resultado.rotulo === 'Volume geométrico bruto')),
    ];
    if (laje.madeira && cenaReferencia) {
      for (const barrote of elementos.filter(elemento => elemento.id.startsWith('barrote-compartilhado-'))) {
        const indice = Number(barrote.id.split('-').at(-1));
        const referencia = cenaReferencia.elementos.find(elemento => elemento.id === `barrote-${indice}`);
        if (referencia) barrote.resultados = referencia.resultados.map(resultado => ({ ...resultado }));
      }
    }
  }
  elementos.filter(elemento => !elemento.paredeConjuntoId).forEach(aplicarMatrizApresentacao);
  elementosVista2D.push(...elementos.filter(elemento => !elemento.paredeConjuntoId));
  return { elementos, elementosVista2D, vinculos, parcelasCarga, modeloConjunto: true,
    elementoInicialSelecionadoId: elementos.find(elemento => elemento.tipo === 'PAREDE')?.id
      ?? elementos[0]?.id ?? '' };
}

function rotuloConjunto(parede: string, elemento: ElementoCena, material: string): string {
  if (elemento.tipo === 'PAREDE') {
    const painel = elemento.id.match(/:painel-(\d+)$/);
    return `${parede} · ${painel ? `Painel ${painel[1]}` : material}`;
  }
  const nome = elemento.rotulo.split(' · ')[0];
  return `${parede} · ${nome}`;
}
