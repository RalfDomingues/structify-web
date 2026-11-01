import type { ParedeAdicionalProjeto } from '../../../core/api/perfis-locais.service';
import type { AnaliseParedeConjunto } from '../../analise/formulario-analise/analise-conjunto';
import { formatarNumeroResultado } from '../../../shared/formatacao/numero-resultado';
import { formatarDimensoes } from '../../../shared/formatacao/dimensao-linear';
import { criarResultadoCena } from './criar-resultado-cena';
import type { CenaAnalise, ElementoCena } from './modelo-cena';
import { pilarNoPlano } from './pilares-compartilhados';
import type { LajeCompartilhada } from './laje-compartilhada';
import type { PreparacaoVigasSuperiores } from '../../analise/casa/vigas-superiores-conjunto';
import { consumoConcretoC25Litros } from '../../analise/formulario-analise/consumo-concreto-c25';

export interface ResultadoVigasCompartilhadas {
  areaAtribuidaPorVaos: number;
  permanenteAtribuidaPorVaos: number;
  variavelAtribuidaPorVaos: number;
  descricaoReacoesAgrupadas: string | null;
}

const versaoMetodoResistencia = 'CA50_MD_DUAS_CAMADAS_1';

function formatarMomentoResistente(valor: number): string {
  return (Math.floor(valor * 100 + 1e-9) / 100).toLocaleString('pt-BR', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

export function adicionarVigasSuperioresCompartilhadas(
  elementos: ElementoCena[],
  vinculos: CenaAnalise['vinculos'],
  analises: AnaliseParedeConjunto[],
  paredes: ParedeAdicionalProjeto[],
  laje: LajeCompartilhada,
  basePiso: number,
  preparacaoVigas: PreparacaoVigasSuperiores | null,
  acoesPorArea: PreparacaoVigasSuperiores['acoesPorArea'],
): ResultadoVigasCompartilhadas {
  let areaAtribuidaPorVaos = 0;
  let permanenteAtribuidaPorVaos = 0;
  let variavelAtribuidaPorVaos = 0;
  let descricaoReacoesAgrupadas: string | null = null;
  const reacoesNosEixos = new Map<
    string,
    { x: number; z: number; permanente: number; variavel: number; linhas: Set<string> }
  >();
  const solicitacoesVigas = new Map(
    (laje.solicitacoesVigasCompartilhadas?.tramos ?? []).map((tramo) => [
      tramo.identificador,
      tramo,
    ]),
  );
  if (laje.malhaApoios && !laje.madeira) {
    for (const [indice, vigaPreparada] of (preparacaoVigas?.vigas ?? []).entries()) {
      const linha = {
        nome: vigaPreparada.nome,
        x: vigaPreparada.x,
        z: vigaPreparada.z,
        comprimento: vigaPreparada.comprimento,
        eixo: vigaPreparada.eixo,
      };
      const larguraViga = vigaPreparada.largura;
      const alturaViga = vigaPreparada.altura;
      const idParedeApoio = vigaPreparada.idParedeApoio;
      const areaAtribuida = vigaPreparada.areaAtribuida;
      const analiseApoio = analises.find((analise) => analise.id === idParedeApoio);
      const areasVao = vigaPreparada.vaos;
      const areaSomadaVaos = areasVao.reduce((total, vao) => total + vao.area, 0);
      areaAtribuidaPorVaos += areaSomadaVaos;
      if (acoesPorArea) {
        permanenteAtribuidaPorVaos += areaSomadaVaos * acoesPorArea.permanente;
        variavelAtribuidaPorVaos += areaSomadaVaos * acoesPorArea.variavel;
      }
      const id = vigaPreparada.identificador;
      const paredeConjuntoId =
        vigaPreparada.idParedeApoio === null
          ? 'principal'
          : vigaPreparada.idParedeApoio === undefined
            ? undefined
            : String(vigaPreparada.idParedeApoio);
      const volumeViga = linha.comprimento * larguraViga * alturaViga;
      elementos.push({
        id,
        tipo: 'VIGA',
        rotulo: `Viga superior da laje · linha visual contínua · ${linha.nome}`,
        ...(paredeConjuntoId ? { paredeConjuntoId } : {}),
        posicao: { x: 8, y: 9, largura: 84, altura: 3 },
        geometriaEspacial:
          linha.eixo === 'Z'
            ? {
                x: linha.x,
                y: basePiso - alturaViga,
                z: linha.z - larguraViga / 2,
                comprimento: linha.comprimento,
                altura: alturaViga,
                profundidade: larguraViga,
                esquematica: true,
              }
            : {
                x: linha.x - larguraViga / 2,
                y: basePiso - alturaViga,
                z: linha.z,
                comprimento: larguraViga,
                altura: alturaViga,
                profundidade: linha.comprimento,
                esquematica: true,
              },
        resultados: [
          criarResultadoCena(
            'Dimensões da viga',
            formatarDimensoes(
              { nome: 'Comprimento', metros: linha.comprimento },
              { nome: 'Altura', metros: alturaViga },
              { nome: 'Largura', metros: larguraViga },
            ),
            'GEOMETRIA',
            'NAO_VERIFICADO',
            'Seção geométrica preliminar própria da viga superior da laje.',
            `Comprimento da linha de apoio × seção ${formatarNumeroResultado(larguraViga)} × ${formatarNumeroResultado(alturaViga)} m. Largura inicial mínima de 19 cm, preservando valores maiores; altura pelo maior vão biapoiado, h≥L/10 arredondada a 5 cm e mínimo de 40 cm. Esta seção é distinta da viga da parede.`,
            'Hipótese geométrica do projeto para a largura; Melo (2013) e Pinheiro/Muzardo/Santos para h≈L/10.',
            'A seção é preliminar e não substitui as verificações de flexão, cortante, flecha, ligações ou estabilidade.',
          ),
          criarResultadoCena(
            'Volume geométrico de concreto',
            `${formatarNumeroResultado(volumeViga)} m³`,
            'QUANTITATIVO',
            'NAO_SE_APLICA',
            'Comprimento da linha e seção transversal representada.',
            `V = ${formatarNumeroResultado(linha.comprimento)} × ${formatarNumeroResultado(larguraViga)} × ${formatarNumeroResultado(alturaViga)} = ${formatarNumeroResultado(volumeViga)} m³.`,
            'Geometria da malha de apoios e seção ilustrativa do projeto.',
            'Volume bruto geométrico; não desconta encontros, perdas ou armadura.',
          ),
          acoesPorArea?.fck === 25
            ? criarResultadoCena(
                'Consumo de concreto por composição',
                `${formatarNumeroResultado(consumoConcretoC25Litros(volumeViga))} L`,
                'QUANTITATIVO',
                'NAO_SE_APLICA',
                'Viga superior proposta no conjunto.',
                `${formatarNumeroResultado(volumeViga)} m³ × 1,103 m³/m³ × 1000 L/m³.`,
                'CAIXA/SINAPI, Caderno Técnico Concretagem para Estruturas de Concreto Armado, concreto usinado bombeável C25.',
                '10,3% de perdas e sobras já incorporadas; seção preliminar sem desconto de encontros.',
              )
            : criarResultadoCena(
                'Consumo de concreto por composição',
                'Indisponível',
                'QUANTITATIVO',
                'NAO_SE_APLICA',
                'Viga superior proposta no conjunto.',
                'A composição de consumo C25 só se aplica quando a classe C25 está confirmada.',
                'Composição CAIXA/SINAPI de concreto C25.',
                'O volume geométrico não equivale ao consumo quando a classe do concreto é outra ou desconhecida.',
              ),
          criarResultadoCena(
            'Função da peça',
            'Apoio superior da laje',
            'GEOMETRIA',
            'NAO_VERIFICADO',
            'Linha de apoio alinhada a parede da planta.',
            laje.malhaApoios.tipo === 'PERIMETRO'
              ? 'Viga superior proposta para apoiar a laje no contorno fechado.'
              : 'Viga superior proposta nas linhas de apoio do contorno e das divisórias estruturais.',
            'Hipótese geométrica da casa demonstrativa; NBR 6118:2023, 14.7.6.1.',
            'A posição geométrica não confirma a ligação física com pilares ou paredes.',
          ),
          criarResultadoCena(
            'Apoio proposto',
            `${formatarNumeroResultado(linha.comprimento)} m · seção preliminar ${formatarNumeroResultado(larguraViga)} × ${formatarNumeroResultado(alturaViga)} m`,
            'GEOMETRIA',
            'NAO_VERIFICADO',
            'Linha de apoio alinhada a parede da planta.',
            laje.malhaApoios.tipo === 'PERIMETRO'
              ? 'Laje de um pano apoiada no contorno fechado.'
              : `A laje é dividida em ${laje.malhaApoios.panos.length} panos pelas linhas internas reconhecidas.`,
            'Hipótese geométrica da casa demonstrativa; NBR 6118:2023, 14.7.6.1.',
            'A viga superior, suas ligações e os apoios verticais ainda precisam de verificação própria.',
          ),
          criarResultadoCena(
            'Área tributária geométrica',
            `${areasVao.length} ${areasVao.length === 1 ? 'vão' : 'vãos'} · área total ` +
              `${formatarNumeroResultado(areaSomadaVaos)} m²`,
            'GEOMETRIA',
            'NAO_VERIFICADO',
            'Área preliminar por vão da viga, integrada a partir dos panos adjacentes que descarregam nesta linha.',
            `Detalhamento por vão: ${areasVao
              .map(
                (vao, indiceVao) =>
                  `vão ${indiceVao + 1} (${formatarNumeroResultado(vao.inicio)}–` +
                  `${formatarNumeroResultado(vao.fim)} m): ${formatarNumeroResultado(vao.area)} m² · ` +
                  `${formatarNumeroResultado(vao.area / (vao.fim - vao.inicio))} m de largura média`,
              )
              .join('; ')}. ` +
              `Soma ${formatarNumeroResultado(areaSomadaVaos)} m² (total atribuído à linha: ` +
              `${formatarNumeroResultado(areaAtribuida)} m²). Em cada pano, a largura tributária cresce a 45° ` +
              'nos cantos até metade do vão transversal; a área é integrada no intervalo entre apoios.',
            'Partilha geométrica a 45° da laje, conforme aproximação documentada para o item 14.7.6.1 da NBR 6118:2023.',
            `A soma por vãos deve reproduzir a área da linha (${formatarNumeroResultado(areaAtribuida)} m²). ` +
              'Área não é reação nem carga linear de projeto; peso das divisórias, ações locais e capacidade da viga não estão calculados.',
          ),
        ],
      });
      if (acoesPorArea) {
        const resultadoVigaTopo = elementos[elementos.length - 1];
        const solicitacoesPorVao = areasVao.map((vao) => solicitacoesVigas.get(vao.identificador));
        const adicionarReacaoNoEixo = (posicao: number, permanente: number, variavel: number) => {
          const x = linha.eixo === 'Z' ? linha.x + posicao : linha.x;
          const z = linha.eixo === 'X' ? linha.z + posicao : linha.z;
          const xArredondado = Math.round(x * 1000) / 1000;
          const zArredondado = Math.round(z * 1000) / 1000;
          const chave = `${xArredondado},${zArredondado}`;
          const existente = reacoesNosEixos.get(chave) ?? {
            x: xArredondado,
            z: zArredondado,
            permanente: 0,
            variavel: 0,
            linhas: new Set<string>(),
          };
          existente.permanente += permanente;
          existente.variavel += variavel;
          existente.linhas.add(linha.nome);
          reacoesNosEixos.set(chave, existente);
        };
        areasVao.forEach((vao, indiceVao) => {
          const solicitacao = solicitacoesPorVao[indiceVao];
          if (!solicitacao) return;
          adicionarReacaoNoEixo(
            vao.inicio,
            solicitacao.permanente.reacaoA,
            solicitacao.variavel.reacaoA,
          );
          adicionarReacaoNoEixo(
            vao.fim,
            solicitacao.permanente.reacaoB,
            solicitacao.variavel.reacaoB,
          );
        });
        const acoesEquivalentesPorVao = areasVao.map((vao, indiceVao) => {
          const permanente = vao.area * acoesPorArea.permanente;
          const variavel = vao.area * acoesPorArea.variavel;
          const comprimentoVao = vao.fim - vao.inicio;
          return {
            permanente,
            variavel,
            comprimento: comprimentoVao,
            detalhe:
              `vão ${indiceVao + 1}: G ${formatarNumeroResultado(permanente)} kN + ` +
              `Q ${formatarNumeroResultado(variavel)} kN = ` +
              `${formatarNumeroResultado(permanente + variavel)} kN · q média ` +
              `${formatarNumeroResultado((permanente + variavel) / comprimentoVao)} kN/m`,
          };
        });
        const permanenteTotal = acoesEquivalentesPorVao.reduce(
          (soma, vao) => soma + vao.permanente,
          0,
        );
        const variavelTotal = acoesEquivalentesPorVao.reduce((soma, vao) => soma + vao.variavel, 0);
        const comprimentoTotalVaos = acoesEquivalentesPorVao.reduce(
          (soma, vao) => soma + vao.comprimento,
          0,
        );
        resultadoVigaTopo.resultados.push(
          criarResultadoCena(
            'Ação característica equivalente por vão',
            `${areasVao.length} ${areasVao.length === 1 ? 'vão' : 'vãos'} · G ` +
              `${formatarNumeroResultado(permanenteTotal)} kN + Q ${formatarNumeroResultado(variavelTotal)} kN = ` +
              `${formatarNumeroResultado(permanenteTotal + variavelTotal)} kN · q média ` +
              `${formatarNumeroResultado((permanenteTotal + variavelTotal) / comprimentoTotalVaos)} kN/m`,
            'SOLICITACAO',
            'NAO_VERIFICADO',
            'Ação da laje atribuída geometricamente ao vão da viga superior proposta.',
            `Detalhamento por vão: ${acoesEquivalentesPorVao.map((item) => item.detalhe).join('; ')}. ` +
              'A intensidade característica G/Q vem das parcelas de laje retornadas pela API na análise de referência; ' +
              'cada força = intensidade × área tributária integrada do vão. A seção ilustrativa tem peso próprio ' +
              'considerado à parte no perfil de carga enviado à API.',
            laje.resultado?.distribuicaoEstrutural?.fonte ??
              'Parcelas de carga da laje fornecidas pela análise de referência do projeto.',
            'A ação linear média é apenas informativa; os esforços usam o perfil tributário variável do vão e o peso próprio uniforme da seção ilustrativa. Não inclui divisórias superiores, combinações, dimensionamento ou verificação normativa.',
          ),
        );
        if (solicitacoesPorVao.every(Boolean)) {
          const detalhesEsforcos = solicitacoesPorVao.map((solicitacao, indiceVao) => {
            const { permanente, variavel, total } = solicitacao!;
            return (
              `vão ${indiceVao + 1}: R_A,G ${formatarNumeroResultado(permanente.reacaoA)} kN, ` +
              `R_B,G ${formatarNumeroResultado(permanente.reacaoB)} kN; ` +
              `R_A,Q ${formatarNumeroResultado(variavel.reacaoA)} kN, ` +
              `R_B,Q ${formatarNumeroResultado(variavel.reacaoB)} kN; ` +
              `R_A,total ${formatarNumeroResultado(total.reacaoA)} kN, ` +
              `R_B,total ${formatarNumeroResultado(total.reacaoB)} kN; ` +
              `M_total,máx ${formatarNumeroResultado(total.momentoMaximo)} kN·m ` +
              `(M_G,máx ${formatarNumeroResultado(permanente.momentoMaximo)}, ` +
              `M_Q,máx ${formatarNumeroResultado(variavel.momentoMaximo)} kN·m); ` +
              `V_total,máx ${formatarNumeroResultado(total.cortanteMaximo)} kN`
            );
          });
          const solicitacoesCalculadas = solicitacoesPorVao.map((solicitacao) => solicitacao!);
          const reacaoMaxima = Math.max(
            ...solicitacoesCalculadas.flatMap((item) => [item.total.reacaoA, item.total.reacaoB]),
          );
          const momentoMaximo = Math.max(
            ...solicitacoesCalculadas.map((item) => item.total.momentoMaximo),
          );
          const cortanteMaximo = Math.max(
            ...solicitacoesCalculadas.map((item) => item.total.cortanteMaximo),
          );
          resultadoVigaTopo.resultados.push(
            criarResultadoCena(
              'Esforços característicos preliminares por vão',
              `${solicitacoesCalculadas.length} ${solicitacoesCalculadas.length === 1 ? 'vão' : 'vãos'} · ` +
                `M máx. ${formatarNumeroResultado(momentoMaximo)} kN·m · ` +
                `V máx. ${formatarNumeroResultado(cortanteMaximo)} kN · ` +
                `reação máx. ${formatarNumeroResultado(reacaoMaxima)} kN`,
              'SOLICITACAO',
              'NAO_VERIFICADO',
              'Vigas superiores modeladas como tramos biapoiados independentes entre os apoios geométricos reconhecidos.',
              `Detalhamento por vão: ${detalhesEsforcos.join('; ')}. Esforços calculados pela API a partir do perfil ` +
                `tributário variável por trechos; inclui o peso próprio uniforme da seção ilustrativa ` +
                `(${formatarNumeroResultado(larguraViga)} × ${formatarNumeroResultado(alturaViga)} m, γ = 25 kN/m³).`,
              'Equilíbrio estático e relações entre carga, cortante e momento; aproximação de áreas tributárias do projeto baseada na NBR 6118:2023, 14.7.6.1.',
              'Estimativa característica de um tramo biapoiado; sem continuidade, torção, rigidez da placa, ações das divisórias superiores, combinações de cálculo, dimensionamento ou verificação normativa. Reações não foram agregadas nos pilares compartilhados.',
            ),
          );
        }
        if (solicitacoesPorVao.every(Boolean))
          resultadoVigaTopo.resultados.push(
            criarResultadoCena(
              'Carga solicitante',
              solicitacoesPorVao
                .map(
                  (item, indiceVao) =>
                    `vão ${indiceVao + 1}: ${
                      item!.resistenciaFlexao.momentoSolicitanteKNm == null
                        ? 'Não calculado'
                        : `${formatarNumeroResultado(item!.resistenciaFlexao.momentoSolicitanteKNm!)} kN·m`
                    }`,
                )
                .join('; '),
              'VERIFICACAO',
              'NAO_VERIFICADO',
              'Momento fletor de cálculo por vão, comparável ao limite resistente de flexão.',
              'Combinação normal dos perfis na mesma posição do vão: 1,35 para peso próprio estrutural, 1,50 para demais ações permanentes e 1,50 para ações variáveis; o máximo é procurado após a combinação.',
              'Solicitações de vigas compartilhadas calculadas pela API.',
              'Modelo preliminar de tramos biapoiados independentes; não verifica continuidade nem a estrutura completa.',
            ),
          );
        if (solicitacoesPorVao.every(Boolean)) {
          const resistencias = solicitacoesPorVao.map(
            (solicitacao) => solicitacao!.resistenciaFlexao,
          );
          const todasCalculadas = resistencias.every(
            (resistencia) =>
              resistencia.versaoMetodo === versaoMetodoResistencia &&
              resistencia.estado === 'CALCULADO_COMPARAVEL' &&
              resistencia.momentoSolicitanteKNm != null &&
              resistencia.momentoResistenteKNm != null,
          );
          const algumaReprovada = resistencias.some(
            (resistencia) =>
              resistencia.versaoMetodo === versaoMetodoResistencia &&
              resistencia.estado === 'CALCULADO_COMPARAVEL' &&
              resistencia.secaoAtende === false,
          );
          const estadoResistencia = algumaReprovada
            ? 'NAO_ATENDIDO'
            : todasCalculadas
              ? 'ATENDIDO'
              : 'NAO_VERIFICADO';
          resultadoVigaTopo.resultados.push(
            criarResultadoCena(
              'Limite resistente',
              resistencias
                .map(
                  (resistencia, indiceVao) =>
                    `vão ${indiceVao + 1}: ${
                      resistencia.versaoMetodo !== versaoMetodoResistencia
                        ? 'Não calculado (atualizar API)'
                        : resistencia.estado !== 'CALCULADO_COMPARAVEL' ||
                            resistencia.momentoResistenteKNm == null
                          ? 'Não calculado'
                          : `${formatarMomentoResistente(resistencia.momentoResistenteKNm)} kN·m`
                    }`,
                )
                .join('; '),
              'VERIFICACAO',
              estadoResistencia,
              'Momento resistente de cálculo da seção retangular preliminar em cada tramo biapoiado.',
              resistencias
                .map((resistencia, indiceVao) =>
                  resistencia.versaoMetodo !== versaoMetodoResistencia
                    ? `Vão ${indiceVao + 1}: a API em execução usa uma versão anterior da busca de armadura; reinicie a API para recalcular a resistência desta seção.`
                    : resistencia.estado !== 'CALCULADO_COMPARAVEL' ||
                        resistencia.momentoResistenteKNm == null ||
                        resistencia.momentoSolicitanteKNm == null
                      ? `Vão ${indiceVao + 1}: a API não conseguiu propor armadura comparável para esta seção.`
                      : `Vão ${indiceVao + 1}: M_Rd ${formatarMomentoResistente(resistencia.momentoResistenteKNm)} kN·m; ` +
                        `M_d ${formatarNumeroResultado(resistencia.momentoSolicitanteKNm)} kN·m; ` +
                        `armadura inferior proposta ${resistencia.quantidadeBarras} barras Ø${formatarNumeroResultado(resistencia.diametroBarrasMm!)} mm.`,
                )
                .join(' '),
              resistencias
                .map((resistencia) => resistencia.fonte)
                .filter(Boolean)
                .join('; '),
              resistencias
                .map((resistencia) => resistencia.limitacoes)
                .filter(Boolean)
                .join(' ') +
                ' A capacidade pertence à seção e à armadura proposta pelo sistema; não representa armadura executada nem valida ligações, cortante, flecha, continuidade ou estabilidade.',
            ),
          );
        }
      }
      vinculos.push({
        origemId: 'laje-compartilhada',
        destinoId: id,
        rotulo: 'apoio geométrico proposto, reação ainda não verificada',
      });
      const idParedeDestino =
        idParedeApoio === null ? 'principal:parede' : `${idParedeApoio}:parede`;
      if (analiseApoio && elementos.some((elemento) => elemento.id === idParedeDestino)) {
        vinculos.push({
          origemId: id,
          destinoId: idParedeDestino,
          rotulo: 'apoio alinhado à parede; reação não incorporada à análise da parede',
        });
      }
      for (const pilar of elementos.filter(
        (elemento) => elemento.tipo === 'PILAR' && elemento.geometriaEspacial,
      )) {
        const plano = pilarNoPlano(pilar.geometriaEspacial!, pilar.transformacaoConjunto);
        const meiaLarguraViga = larguraViga / 2;
        const encontra =
          linha.eixo === 'Z'
            ? Math.abs(plano.z - linha.z) <= plano.larguraZ / 2 + meiaLarguraViga &&
              plano.x >= linha.x - plano.larguraX / 2 &&
              plano.x <= linha.x + linha.comprimento + plano.larguraX / 2
            : Math.abs(plano.x - linha.x) <= plano.larguraX / 2 + meiaLarguraViga &&
              plano.z >= linha.z - plano.larguraZ / 2 &&
              plano.z <= linha.z + linha.comprimento + plano.larguraZ / 2;
        if (encontra)
          vinculos.push({
            origemId: id,
            destinoId: pilar.id,
            rotulo: 'apoio vertical geométrico proposto; reação e ligação não verificadas',
          });
      }
    }
    const reacoesAssociadasPilares = new Map<
      string,
      { permanente: number; variavel: number; coordenadas: Set<string>; linhas: Set<string> }
    >();
    for (const reacao of reacoesNosEixos.values()) {
      const pilar = elementos.find((elemento) => {
        if (elemento.tipo !== 'PILAR' || !elemento.geometriaEspacial) return false;
        const volumes = [
          { geometria: elemento.geometriaEspacial, transformacao: elemento.transformacaoConjunto },
          ...(elemento.volumesCompartilhados ?? []),
        ];
        return volumes.some((volume) => {
          const plano = pilarNoPlano(volume.geometria, volume.transformacao);
          const sobrepoeViga = plano.base < basePiso + 0.01 && plano.topo > basePiso - 0.4 - 0.01;
          return (
            sobrepoeViga &&
            Math.abs(plano.x - reacao.x) <= plano.larguraX / 2 + 0.01 &&
            Math.abs(plano.z - reacao.z) <= plano.larguraZ / 2 + 0.01
          );
        });
      });
      if (!pilar) continue;
      const agregado = reacoesAssociadasPilares.get(pilar.id) ?? {
        permanente: 0,
        variavel: 0,
        coordenadas: new Set<string>(),
        linhas: new Set<string>(),
      };
      agregado.permanente += reacao.permanente;
      agregado.variavel += reacao.variavel;
      agregado.coordenadas.add(
        `(${formatarNumeroResultado(reacao.x)}, ${formatarNumeroResultado(reacao.z)})`,
      );
      reacao.linhas.forEach((linha) => agregado.linhas.add(linha));
      reacoesAssociadasPilares.set(pilar.id, agregado);
    }
    for (const [idPilar, reacao] of reacoesAssociadasPilares) {
      const pilar = elementos.find((elemento) => elemento.id === idPilar);
      if (pilar)
        pilar.acoesLajePilar = [
          {
            codigo: 'LAJE_REACAO_PERMANENTE',
            descricao: 'Reações permanentes das vigas superiores',
            valorCaracteristico: reacao.permanente,
            natureza: 'PERMANENTE',
          },
          {
            codigo: 'LAJE_REACAO_VARIAVEL',
            descricao: 'Reações variáveis das vigas superiores',
            valorCaracteristico: reacao.variavel,
            natureza: 'VARIAVEL',
          },
        ];
      pilar?.resultados.push(
        criarResultadoCena(
          'Reações da laje associadas geometricamente ao pilar',
          `G ${formatarNumeroResultado(reacao.permanente)} kN + Q ${formatarNumeroResultado(reacao.variavel)} kN = ` +
            `${formatarNumeroResultado(reacao.permanente + reacao.variavel)} kN`,
          'SOLICITACAO',
          'NAO_VERIFICADO',
          `Soma das reações das vigas superiores que coincidem com ${[...reacao.coordenadas].join('; ')}.`,
          `Linhas de origem: ${[...reacao.linhas].join(', ')}. Associação por projeção geométrica na seção do pilar.`,
          'Equilíbrio estático dos tramos biapoiados e geometria do conjunto.',
          'Não inclui outras ações do pilar, combinação de cálculo, verificação de seção/ligação ou continuidade até a fundação. A coincidência geométrica não confirma a identidade física do apoio.',
        ),
      );
    }
    if (acoesPorArea && reacoesNosEixos.size)
      descricaoReacoesAgrupadas = [...reacoesNosEixos.values()]
        .map(
          (apoio) =>
            `(${formatarNumeroResultado(apoio.x)}, ${formatarNumeroResultado(apoio.z)}): ` +
            `G ${formatarNumeroResultado(apoio.permanente)} kN + ` +
            `Q ${formatarNumeroResultado(apoio.variavel)} kN = ` +
            `${formatarNumeroResultado(apoio.permanente + apoio.variavel)} kN ` +
            `[${[...apoio.linhas].join(' + ')}]`,
        )
        .join('; ');
  }
  return {
    areaAtribuidaPorVaos,
    permanenteAtribuidaPorVaos,
    variavelAtribuidaPorVaos,
    descricaoReacoesAgrupadas,
  };
}
