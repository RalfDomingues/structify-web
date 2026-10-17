import type { ParedeAdicionalProjeto } from '../../../core/api/perfis-locais.service';
import type { AnaliseGeometricaResponse } from '../../../core/api/analise-geometrica.models';
import type { AnaliseParedeConjunto } from '../../analise/formulario-analise/analise-conjunto';
import { formatarNumeroResultado } from '../../../shared/formatacao/numero-resultado';
import { formatarDimensoes } from '../../../shared/formatacao/dimensao-linear';
import { adaptarAnaliseParaCena } from './adaptar-analise-para-cena';
import { aplicarMatrizApresentacao, completarGruposResultados } from './apresentacao-resultados';
import { criarResultadoCena } from './criar-resultado-cena';
import type { CenaAnalise, ElementoCena } from './modelo-cena';
import { deduplicarPilaresCena, pilarNoPlano } from './pilares-compartilhados';
import { recortarPlantaLaje, secaoPilarNaPlanta } from './recortes-laje';
import type { MalhaApoiosLaje } from '../../analise/casa/apoios-laje-casa';
import { detectarJuntasCandidatas } from '../../analise/casa/topologia-juntas-paredes';
import { prepararVigasSuperioresConjunto } from '../../analise/casa/vigas-superiores-conjunto';
import type { SolicitacoesVigasCompartilhadasResponse } from '../../../core/api/analise-geometrica.models';
import type { ResultadoCena } from './modelo-cena';

const rotulosVerificacaoFaixaLaje = new Set(['Carga solicitante', 'Limite resistente']);

/** Mantém o par da faixa individual como referência, sem atribuí-lo à laje compartilhada. */
export function recomporResultadosLajeCompartilhada(
  resultadosReferencia: ResultadoCena[], resultadosCompartilhados: ResultadoCena[],
): ResultadoCena[] {
  const verificacoesFaixa = resultadosReferencia.filter(resultado =>
    rotulosVerificacaoFaixaLaje.has(resultado.rotulo));
  const carga = verificacoesFaixa.find(resultado => resultado.rotulo === 'Carga solicitante');
  const limite = verificacoesFaixa.find(resultado => resultado.rotulo === 'Limite resistente');
  const resultadoFaixa = carga || limite ? [criarResultadoCena(
    'Referência da faixa isolada de 1 m',
    `Solicitação ${carga?.valor ?? 'não informada'} · limite ${limite?.valor ?? 'não informado'}`,
    'VERIFICACAO', 'NAO_VERIFICADO',
    'Valores retornados pela análise individual da parede principal.',
    'Perfil unidirecional de referência para uma faixa de 1 m; preservado somente para rastreabilidade.',
    carga?.rastreabilidade.fonte || limite?.rastreabilidade.fonte || 'Análise individual da parede principal.',
    'Não representa a verificação da laje compartilhada. A distribuição e a verificação por pano, borda e continuidade ainda não estão modeladas.')]
    : [];
  const resultadosGeometricos = resultadosReferencia.filter(resultado =>
    !rotulosVerificacaoFaixaLaje.has(resultado.rotulo));
  const verificacoesCompartilhadas = resultadosCompartilhados.filter(resultado =>
    rotulosVerificacaoFaixaLaje.has(resultado.rotulo));
  const demaisResultadosCompartilhados = resultadosCompartilhados.filter(resultado =>
    !rotulosVerificacaoFaixaLaje.has(resultado.rotulo));
  return [...resultadosGeometricos, ...verificacoesCompartilhadas,
    ...demaisResultadosCompartilhados, ...resultadoFaixa];
}

export interface LajeCompartilhada {
  comprimento: number;
  profundidade: number;
  espessura: number;
  altura: number;
  espessuraParede: number;
  madeira: boolean;
  malhaApoios?: MalhaApoiosLaje | null;
  resultado?: AnaliseGeometricaResponse | null;
  solicitacoesVigasCompartilhadas?: SolicitacoesVigasCompartilhadasResponse | null;
}

function transformacaoParede(parede: ParedeAdicionalProjeto | undefined) {
  if (!parede) return { x: 0, z: 0, rotacaoY: 0 };
  const sentido = parede.eixo === 'X'
    ? Math.sign(parede.fimZ - parede.inicioZ) : Math.sign(parede.fimX - parede.inicioX);
  return { x: parede.inicioX, z: parede.inicioZ,
    rotacaoY: parede.eixo === 'X' ? -sentido * Math.PI / 2 : sentido < 0 ? Math.PI : 0 };
}

function idParedeApoioNoPonto(x: number, z: number, eixoBarrote: 'X' | 'Z',
  laje: LajeCompartilhada, paredes: ParedeAdicionalProjeto[]): number | null | undefined {
  if (eixoBarrote === 'Z' && Math.abs(z) <= 0.01
    && x >= -0.01 && x <= laje.comprimento + 0.01) return null;
  const parede = paredes.find(item => eixoBarrote === 'Z'
    ? item.eixo === 'Z' && Math.abs(item.inicioZ - z) <= 0.20
      && x >= Math.min(item.inicioX, item.fimX) - 0.20
      && x <= Math.max(item.inicioX, item.fimX) + 0.20
    : item.eixo === 'X' && Math.abs(item.inicioX - x) <= 0.20
      && z >= Math.min(item.inicioZ, item.fimZ) - 0.20
      && z <= Math.max(item.inicioZ, item.fimZ) + 0.20);
  return parede?.id;
}

function paredeCenaNoPonto(elementos: ElementoCena[], idParede: number | null,
  x: number, z: number): ElementoCena | undefined {
  const idConjunto = idParede === null ? 'principal' : String(idParede);
  return elementos.find(elemento => {
    if (elemento.tipo !== 'PAREDE' || elemento.paredeConjuntoId !== idConjunto
      || !elemento.geometriaEspacial) return false;
    const transformacao = elemento.transformacaoConjunto ?? { x: 0, z: 0, rotacaoY: 0 };
    const dx = x - transformacao.x;
    const dz = z - transformacao.z;
    const localX = Math.cos(transformacao.rotacaoY) * dx - Math.sin(transformacao.rotacaoY) * dz;
    const geometria = elemento.geometriaEspacial;
    return localX >= geometria.x - 0.20
      && localX <= geometria.x + geometria.comprimento + 0.20;
  });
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
  deduplicarPilaresCena(elementos, vinculos, parcelasCarga, !!laje?.malhaApoios);
  if (laje) {
    const area = laje.comprimento * laje.profundidade;
    const volume = area * laje.espessura;
    let areaAtribuidaPorVaos = 0;
    let permanenteAtribuidaPorVaos = 0;
    let variavelAtribuidaPorVaos = 0;
    let descricaoReacoesAgrupadas: string | null = null;
    const reacoesNosEixos = new Map<string, { x: number; z: number; permanente: number;
      variavel: number; linhas: Set<string> }>();
    const preparacaoVigas = prepararVigasSuperioresConjunto(analises, paredes, laje);
    const acoesPorArea = preparacaoVigas?.acoesPorArea ?? null;
    const solicitacoesVigas = new Map((laje.solicitacoesVigasCompartilhadas?.tramos ?? [])
      .map(tramo => [tramo.identificador, tramo]));
    const configuracaoPrincipal = analises.find(analise => analise.id === null)?.configuracao;
    const cenaReferencia = laje.resultado && configuracaoPrincipal
      ? adaptarAnaliseParaCena(configuracaoPrincipal, laje.resultado) : null;
    // O assoalho de madeira repousa sobre os frechais, como na cena da parede
    // individual. A laje de concreto conserva a posição anterior na parede.
    const basePiso = laje.madeira ? laje.altura : laje.altura - laje.espessura;
    if (laje.malhaApoios && !laje.madeira) {
      for (const [indice, vigaPreparada] of (preparacaoVigas?.vigas ?? []).entries()) {
        const linha = { nome: vigaPreparada.nome, x: vigaPreparada.x, z: vigaPreparada.z,
          comprimento: vigaPreparada.comprimento, eixo: vigaPreparada.eixo };
        const larguraViga = vigaPreparada.largura;
        const alturaViga = vigaPreparada.altura;
        const idParedeApoio = vigaPreparada.idParedeApoio;
        const areaAtribuida = vigaPreparada.areaAtribuida;
        const analiseApoio = analises.find(analise => analise.id === idParedeApoio);
        const areasVao = vigaPreparada.vaos;
        const areaSomadaVaos = areasVao.reduce((total, vao) => total + vao.area, 0);
        areaAtribuidaPorVaos += areaSomadaVaos;
        if (acoesPorArea) {
          permanenteAtribuidaPorVaos += areaSomadaVaos * acoesPorArea.permanente;
          variavelAtribuidaPorVaos += areaSomadaVaos * acoesPorArea.variavel;
        }
        const id = vigaPreparada.identificador;
        const volumeViga = linha.comprimento * larguraViga * alturaViga;
        elementos.push({ id, tipo: 'VIGA', rotulo: `Viga superior da laje · ${linha.nome}`,
          posicao: { x: 8, y: 9 + indice * 4, largura: 84, altura: 3 },
          geometriaEspacial: linha.eixo === 'Z'
            ? { x: linha.x, y: basePiso - alturaViga, z: linha.z - larguraViga / 2,
              comprimento: linha.comprimento, altura: alturaViga,
              profundidade: larguraViga, esquematica: true }
            : { x: linha.x - larguraViga / 2, y: basePiso - alturaViga, z: linha.z,
              comprimento: larguraViga, altura: alturaViga,
              profundidade: linha.comprimento, esquematica: true },
          resultados: [criarResultadoCena('Dimensões da viga', formatarDimensoes(
            { nome: 'Comprimento', metros: linha.comprimento },
            { nome: 'Altura', metros: alturaViga },
            { nome: 'Largura', metros: larguraViga }),
            'GEOMETRIA', 'NAO_VERIFICADO', 'Seção geométrica preliminar da viga superior da laje.',
            `Comprimento da linha de apoio × seção ${formatarNumeroResultado(larguraViga)} × ${formatarNumeroResultado(alturaViga)} m.`,
            'Geometria da malha de apoios e seção ilustrativa do projeto.',
            'A seção é preliminar e não substitui as verificações de flexão, cortante, flecha, ligações ou estabilidade.'),
            criarResultadoCena('Volume geométrico de concreto', `${formatarNumeroResultado(volumeViga)} m³`,
              'QUANTITATIVO', 'NAO_SE_APLICA', 'Comprimento da linha e seção transversal representada.',
              `V = ${formatarNumeroResultado(linha.comprimento)} × ${formatarNumeroResultado(larguraViga)} × ${formatarNumeroResultado(alturaViga)} = ${formatarNumeroResultado(volumeViga)} m³.`,
              'Geometria da malha de apoios e seção ilustrativa do projeto.',
              'Volume bruto geométrico; não desconta encontros, perdas ou armadura.'),
            criarResultadoCena('Consumo de concreto por composição', 'Indisponível',
              'QUANTITATIVO', 'NAO_SE_APLICA', 'Viga superior proposta no conjunto.',
              'A composição de materiais retornada pela API não possui uma parcela específica para esta viga superior.',
              'Composição de materiais da análise individual não inclui esta peça compartilhada.',
              'O volume geométrico acima não deve ser confundido com consumo SINAPI ou quantidade de compra.'),
            criarResultadoCena('Função da peça', 'Apoio superior da laje',
              'GEOMETRIA', 'NAO_VERIFICADO', 'Linha de apoio alinhada a parede da planta.',
              laje.malhaApoios.tipo === 'PERIMETRO'
                ? 'Viga superior proposta para apoiar a laje no contorno fechado.'
                : 'Viga superior proposta nas linhas de apoio do contorno e das divisórias estruturais.',
              'Hipótese geométrica da casa demonstrativa; NBR 6118:2023, 14.7.6.1.',
              'A posição geométrica não confirma a ligação física com pilares ou paredes.'),
            criarResultadoCena('Apoio proposto',
            `${formatarNumeroResultado(linha.comprimento)} m · seção ilustrativa ${formatarNumeroResultado(larguraViga)} × 0,40 m`,
            'GEOMETRIA', 'NAO_VERIFICADO', 'Linha de apoio alinhada a parede da planta.',
            laje.malhaApoios.tipo === 'PERIMETRO'
              ? 'Laje de um pano apoiada no contorno fechado.'
              : 'A laje é dividida em quatro panos pelas duas linhas internas.',
            'Hipótese geométrica da casa demonstrativa; NBR 6118:2023, 14.7.6.1.',
            'A viga superior, suas ligações e os apoios verticais ainda precisam de verificação própria.'),
            criarResultadoCena('Área tributária geométrica',
              `${areasVao.map((vao, indiceVao) => `vão ${indiceVao + 1} (${formatarNumeroResultado(vao.inicio)}–`
                + `${formatarNumeroResultado(vao.fim)} m): ${formatarNumeroResultado(vao.area)} m² · `
                + `${formatarNumeroResultado(vao.area / (vao.fim - vao.inicio))} m de largura média`).join('; ')}. `
                + `Soma ${formatarNumeroResultado(areaSomadaVaos)} m² (total atribuído à linha: `
                + `${formatarNumeroResultado(areaAtribuida)} m²)`,
              'GEOMETRIA', 'NAO_VERIFICADO',
              'Área preliminar por vão da viga, integrada a partir dos panos adjacentes que descarregam nesta linha.',
              'Em cada pano, a largura tributária cresce a 45° nos cantos até metade do vão transversal; a área é integrada no intervalo entre apoios.',
              'Partilha geométrica a 45° da laje, conforme aproximação documentada para o item 14.7.6.1 da NBR 6118:2023.',
              `A soma por vãos deve reproduzir a área da linha (${formatarNumeroResultado(areaAtribuida)} m²). `
                + 'Área não é reação nem carga linear de projeto; peso das divisórias, ações locais e capacidade da viga não estão calculados.')],
        });
        if (acoesPorArea) {
          const resultadoVigaTopo = elementos[elementos.length - 1];
          const solicitacoesPorVao = areasVao.map(vao => solicitacoesVigas.get(vao.identificador));
          const adicionarReacaoNoEixo = (posicao: number, permanente: number, variavel: number) => {
            const x = linha.eixo === 'Z' ? linha.x + posicao : linha.x;
            const z = linha.eixo === 'X' ? linha.z + posicao : linha.z;
            const xArredondado = Math.round(x * 1000) / 1000;
            const zArredondado = Math.round(z * 1000) / 1000;
            const chave = `${xArredondado},${zArredondado}`;
            const existente = reacoesNosEixos.get(chave) ?? { x: xArredondado, z: zArredondado,
              permanente: 0, variavel: 0, linhas: new Set<string>() };
            existente.permanente += permanente;
            existente.variavel += variavel;
            existente.linhas.add(linha.nome);
            reacoesNosEixos.set(chave, existente);
          };
          areasVao.forEach((vao, indiceVao) => {
            const solicitacao = solicitacoesPorVao[indiceVao];
            if (!solicitacao) return;
            adicionarReacaoNoEixo(vao.inicio, solicitacao.permanente.reacaoA, solicitacao.variavel.reacaoA);
            adicionarReacaoNoEixo(vao.fim, solicitacao.permanente.reacaoB, solicitacao.variavel.reacaoB);
          });
          resultadoVigaTopo.resultados.push(criarResultadoCena(
            'Ação característica equivalente por vão',
            areasVao.map((vao, indiceVao) => {
              const comprimentoVao = vao.fim - vao.inicio;
              const permanente = vao.area * acoesPorArea.permanente;
              const variavel = vao.area * acoesPorArea.variavel;
              const linearEquivalente = (permanente + variavel) / comprimentoVao;
              return `vão ${indiceVao + 1}: G ${formatarNumeroResultado(permanente)} kN + `
                + `Q ${formatarNumeroResultado(variavel)} kN = `
                + `${formatarNumeroResultado(permanente + variavel)} kN · `
                + `q média ${formatarNumeroResultado(linearEquivalente)} kN/m`;
            }).join('; '),
            'SOLICITACAO', 'NAO_VERIFICADO',
            'Ação da laje atribuída geometricamente ao vão da viga superior proposta.',
            'A intensidade característica G/Q vem das parcelas de laje retornadas pela API na análise de referência; cada força = intensidade × área tributária integrada do vão. A seção ilustrativa tem peso próprio considerado à parte no perfil de carga enviado à API.',
            laje.resultado?.distribuicaoEstrutural?.fonte ?? 'Parcelas de carga da laje fornecidas pela análise de referência do projeto.',
            'A ação linear média é apenas informativa; os esforços usam o perfil tributário variável do vão e o peso próprio uniforme da seção ilustrativa. Não inclui divisórias superiores, combinações, dimensionamento ou verificação normativa.'));
          if (solicitacoesPorVao.every(Boolean)) resultadoVigaTopo.resultados.push(criarResultadoCena(
            'Esforços característicos preliminares por vão',
            solicitacoesPorVao.map((solicitacao, indiceVao) => {
              const { permanente, variavel, total } = solicitacao!;
              return `vão ${indiceVao + 1}: R_A,G ${formatarNumeroResultado(permanente.reacaoA)} kN, `
                + `R_B,G ${formatarNumeroResultado(permanente.reacaoB)} kN; `
                + `R_A,Q ${formatarNumeroResultado(variavel.reacaoA)} kN, `
                + `R_B,Q ${formatarNumeroResultado(variavel.reacaoB)} kN; `
                + `R_A,total ${formatarNumeroResultado(total.reacaoA)} kN, `
                + `R_B,total ${formatarNumeroResultado(total.reacaoB)} kN; `
                + `M_total,máx ${formatarNumeroResultado(total.momentoMaximo)} kN·m `
                + `(M_G,máx ${formatarNumeroResultado(permanente.momentoMaximo)}, `
                + `M_Q,máx ${formatarNumeroResultado(variavel.momentoMaximo)} kN·m); `
                + `V_total,máx ${formatarNumeroResultado(total.cortanteMaximo)} kN`;
            }).join('; '),
            'SOLICITACAO', 'NAO_VERIFICADO',
            'Vigas superiores modeladas como tramos biapoiados independentes entre os apoios geométricos reconhecidos.',
            `Esforços calculados pela API a partir do perfil tributário variável por trechos; inclui o peso próprio uniforme da seção ilustrativa (${formatarNumeroResultado(larguraViga)} × ${formatarNumeroResultado(alturaViga)} m, γ = 25 kN/m³).`,
            'Equilíbrio estático e relações entre carga, cortante e momento; aproximação de áreas tributárias do projeto baseada na NBR 6118:2023, 14.7.6.1.',
            'Estimativa característica de um tramo biapoiado; sem continuidade, torção, rigidez da placa, ações das divisórias superiores, combinações de cálculo, dimensionamento ou verificação normativa. Reações não foram agregadas nos pilares compartilhados.'));
        }
        vinculos.push({ origemId: 'laje-compartilhada', destinoId: id,
          rotulo: 'apoio geométrico proposto, reação ainda não verificada' });
        const idParedeDestino = idParedeApoio === null
          ? 'principal:parede' : `${idParedeApoio}:parede`;
        if (analiseApoio && elementos.some(elemento => elemento.id === idParedeDestino)) {
          vinculos.push({ origemId: id, destinoId: idParedeDestino,
            rotulo: 'apoio alinhado à parede; reação não incorporada à análise da parede' });
        }
        for (const pilar of elementos.filter(elemento => elemento.tipo === 'PILAR'
          && elemento.geometriaEspacial)) {
          const plano = pilarNoPlano(pilar.geometriaEspacial!, pilar.transformacaoConjunto);
          const meiaLarguraViga = larguraViga / 2;
          const encontra = linha.eixo === 'Z'
            ? Math.abs(plano.z - linha.z) <= plano.larguraZ / 2 + meiaLarguraViga
              && plano.x >= linha.x - plano.larguraX / 2
              && plano.x <= linha.x + linha.comprimento + plano.larguraX / 2
            : Math.abs(plano.x - linha.x) <= plano.larguraX / 2 + meiaLarguraViga
              && plano.z >= linha.z - plano.larguraZ / 2
              && plano.z <= linha.z + linha.comprimento + plano.larguraZ / 2;
          if (encontra) vinculos.push({ origemId: id, destinoId: pilar.id,
            rotulo: 'apoio vertical geométrico proposto; reação e ligação não verificadas' });
        }
      }
      const reacoesAssociadasPilares = new Map<string, { permanente: number; variavel: number;
        coordenadas: Set<string>; linhas: Set<string> }>();
      for (const reacao of reacoesNosEixos.values()) {
        const pilar = elementos.find(elemento => {
          if (elemento.tipo !== 'PILAR' || !elemento.geometriaEspacial) return false;
          const volumes = [
            { geometria: elemento.geometriaEspacial, transformacao: elemento.transformacaoConjunto },
            ...(elemento.volumesCompartilhados ?? []),
          ];
          return volumes.some(volume => {
            const plano = pilarNoPlano(volume.geometria, volume.transformacao);
            const sobrepoeViga = plano.base < basePiso + 0.01 && plano.topo > basePiso - 0.4 - 0.01;
            return sobrepoeViga
              && Math.abs(plano.x - reacao.x) <= plano.larguraX / 2 + 0.01
              && Math.abs(plano.z - reacao.z) <= plano.larguraZ / 2 + 0.01;
          });
        });
        if (!pilar) continue;
        const agregado = reacoesAssociadasPilares.get(pilar.id) ?? {
          permanente: 0, variavel: 0, coordenadas: new Set<string>(), linhas: new Set<string>(),
        };
        agregado.permanente += reacao.permanente;
        agregado.variavel += reacao.variavel;
        agregado.coordenadas.add(`(${formatarNumeroResultado(reacao.x)}, ${formatarNumeroResultado(reacao.z)})`);
        reacao.linhas.forEach(linha => agregado.linhas.add(linha));
        reacoesAssociadasPilares.set(pilar.id, agregado);
      }
      for (const [idPilar, reacao] of reacoesAssociadasPilares) {
        const pilar = elementos.find(elemento => elemento.id === idPilar);
        if (pilar) pilar.acoesLajePilar = [
          { codigo: 'LAJE_REACAO_PERMANENTE', descricao: 'Reações permanentes das vigas superiores',
            valorCaracteristico: reacao.permanente, natureza: 'PERMANENTE' },
          { codigo: 'LAJE_REACAO_VARIAVEL', descricao: 'Reações variáveis das vigas superiores',
            valorCaracteristico: reacao.variavel, natureza: 'VARIAVEL' },
        ];
        pilar?.resultados.push(criarResultadoCena(
          'Reações da laje associadas geometricamente ao pilar',
          `G ${formatarNumeroResultado(reacao.permanente)} kN + Q ${formatarNumeroResultado(reacao.variavel)} kN = `
            + `${formatarNumeroResultado(reacao.permanente + reacao.variavel)} kN`,
          'SOLICITACAO', 'NAO_VERIFICADO',
          `Soma das reações das vigas superiores que coincidem com ${[...reacao.coordenadas].join('; ')}.`,
          `Linhas de origem: ${[...reacao.linhas].join(', ')}. Associação por projeção geométrica na seção do pilar.`,
          'Equilíbrio estático dos tramos biapoiados e geometria do conjunto.',
          'Não inclui outras ações do pilar, combinação de cálculo, verificação de seção/ligação ou continuidade até a fundação. A coincidência geométrica não confirma a identidade física do apoio.'));
      }
      if (acoesPorArea && reacoesNosEixos.size) descricaoReacoesAgrupadas =
        [...reacoesNosEixos.values()].map(apoio =>
          `(${formatarNumeroResultado(apoio.x)}, ${formatarNumeroResultado(apoio.z)}): `
            + `G ${formatarNumeroResultado(apoio.permanente)} kN + `
            + `Q ${formatarNumeroResultado(apoio.variavel)} kN = `
            + `${formatarNumeroResultado(apoio.permanente + apoio.variavel)} kN `
            + `[${[...apoio.linhas].join(' + ')}]`).join('; ');
    }
    if (laje.madeira) {
      const panos = laje.malhaApoios?.panos ?? [{ largura: laje.comprimento,
        profundidade: laje.profundidade, area: laje.comprimento * laje.profundidade,
        inicioX: 0, inicioZ: -laje.profundidade,
        eixoBarrotes: laje.comprimento <= laje.profundidade ? 'X' as const : 'Z' as const }];
      const pisoMadeiraReferencia = laje.resultado?.casaAraucaria?.pisoSuperior;
      const reacoesMadeiraPorParede = new Map<string, { permanente: number; variavel: number;
        quantidadeTrechos: number; coordenadas: Set<string> }>();
      let indiceBarrote = 0;
      for (const [indicePano, pano] of panos.entries()) {
        const faixasTransversais = pano.eixoBarrotes === 'X' ? pano.profundidade : pano.largura;
        const vao = pano.eixoBarrotes === 'X' ? pano.largura : pano.profundidade;
        const quantidade = Math.ceil(faixasTransversais / 0.5);
        const passo = faixasTransversais / quantidade;
        for (let indice = 0; indice < quantidade; indice++) {
          const centroTransversal = (indice + 0.5) * passo;
          const x = pano.eixoBarrotes === 'X'
            ? pano.inicioX : pano.inicioX + centroTransversal - 0.04;
          const z = pano.eixoBarrotes === 'X'
            ? pano.inicioZ + centroTransversal - 0.04 : pano.inicioZ;
          const centroX = pano.eixoBarrotes === 'X'
            ? pano.inicioX + vao / 2 : pano.inicioX + centroTransversal;
          indiceBarrote++;
          const idBarrote = `barrote-compartilhado-${indiceBarrote}`;
          const barroteReferencia = pano.eixoBarrotes === 'Z'
            ? pisoMadeiraReferencia?.barrotes.find(barrote =>
              Math.abs(barrote.posicaoHorizontal - centroX) <= 0.01)
            : undefined;
          const inicioTrechoReferencia = -(pano.inicioZ + pano.profundidade);
          const fimTrechoReferencia = inicioTrechoReferencia + pano.profundidade;
          const solicitacaoTrecho = barroteReferencia?.trechos?.find(trecho =>
            Math.abs(trecho.inicio - inicioTrechoReferencia) <= 0.01
              && Math.abs(trecho.fim - fimTrechoReferencia) <= 0.01)?.solicitacao
            ?? (barroteReferencia && !barroteReferencia.trechos?.length
              && Math.abs(barroteReferencia.solicitacao.vao - vao) <= 0.01
              ? barroteReferencia.solicitacao : undefined);
          const resultadosBarrote = [criarResultadoCena('Dimensões do barrote',
            `0,08 × 0,20 m · vão geométrico ${formatarNumeroResultado(vao)} m`,
            'GEOMETRIA', 'NAO_VERIFICADO', 'Piso superior compartilhado.',
            `Barrotes orientados no menor lado do pano ${indicePano + 1}; faixas de até 0,50 m.`,
            pisoMadeiraReferencia?.fonte ?? 'Hipótese geométrica preliminar da análise de piso de madeira.',
            'A distribuição por frechal é preliminar; resistência, flecha e ligações do barrote não estão verificadas.'),
          criarResultadoCena('Quantidade de peças', '1 un', 'QUANTITATIVO', 'NAO_SE_APLICA',
            'Um trecho de barrote representado neste pano.',
            'Cada trecho geométrico corresponde a uma peça entre linhas de apoio.',
            'Modulação geométrica do piso compartilhado.',
            'Estimativa preliminar; não inclui emendas ou perdas.')];
          if (solicitacaoTrecho && Math.abs(solicitacaoTrecho.vao - vao) <= 0.01) {
            const formatarGrandeza = (valor: number | undefined, unidade: string) => valor == null
              ? 'não disponível' : `${formatarNumeroResultado(valor)} ${unidade}`;
            const formatarReacao = (valor: number | undefined) => formatarGrandeza(valor, 'kN');
            resultadosBarrote.push(criarResultadoCena(
              'Reações características do trecho (G/Q)',
              `A: G ${formatarReacao(solicitacaoTrecho.reacaoPermanenteCaracteristica)} + `
                + `Q ${formatarReacao(solicitacaoTrecho.reacaoVariavelCaracteristica)}; `
                + `B: G ${formatarReacao(solicitacaoTrecho.reacaoPermanenteCaracteristica)} + `
                + `Q ${formatarReacao(solicitacaoTrecho.reacaoVariavelCaracteristica)}`,
              'SOLICITACAO', 'NAO_VERIFICADO',
              `Trecho de ${formatarNumeroResultado(vao)} m associado à posição ${formatarNumeroResultado(centroX)} m do eixo de referência.`,
              `A API retorna reações iguais nos extremos para este trecho biapoiado com carga uniforme. Momento máximo: G ${formatarGrandeza(solicitacaoTrecho.momentoPermanenteCaracteristico, 'kN·m')} + Q ${formatarGrandeza(solicitacaoTrecho.momentoVariavelCaracteristico, 'kN·m')}; cortante máximo total ${formatarReacao(solicitacaoTrecho.cortanteMaximo)}.`,
              solicitacaoTrecho.fonte, `${solicitacaoTrecho.limitacoes} A associação ao pano é geométrica; não identifica nem verifica o frechal/esteio físico que recebe cada reação.`));
          } else {
            const motivo = pano.eixoBarrotes !== 'Z'
              ? 'A orientação deste pano é X, enquanto a análise de referência da API representa barrotes ao longo do eixo Z.'
              : pisoMadeiraReferencia
                ? 'Não foi encontrado barrote e trecho da API com posição e vão coincidentes com este segmento.'
                : 'A análise de referência da API não retornou resultados do piso superior de madeira.';
            resultadosBarrote.push(criarResultadoCena('Reações características do trecho', 'Não associadas',
              'SOLICITACAO', 'NAO_VERIFICADO', 'Não há correspondência geométrica comprovada com um trecho calculado.',
              motivo, pisoMadeiraReferencia?.fonte ?? 'API de análise do piso de madeira.',
              'Não usar reações de outro pano ou orientação como substituição; apoio físico, ligações e resistência permanecem sem verificação.'));
          }
          elementos.push({ id: `barrote-compartilhado-${indiceBarrote}`, tipo: 'VIGA',
            rotulo: `Barrote superior ${indiceBarrote} · pano ${indicePano + 1}`,
            materialConjunto: 'Madeira',
            posicao: { x: 8 + centroX / laje.comprimento * 84 - 0.5,
              y: 10, largura: 1, altura: 5 },
            geometriaEspacial: { x, y: basePiso - 0.2, z,
              comprimento: pano.eixoBarrotes === 'X' ? vao : 0.08,
              altura: 0.2, profundidade: pano.eixoBarrotes === 'X' ? 0.08 : vao,
              esquematica: false },
            resultados: resultadosBarrote,
          });
          vinculos.push({ origemId: 'laje-compartilhada', destinoId: idBarrote,
            rotulo: 'apoio geométrico do assoalho; transferência e reações permanecem não verificadas' });
          const extremosBarrote = pano.eixoBarrotes === 'Z'
            ? [{ x: centroX, z: pano.inicioZ }, { x: centroX, z: pano.inicioZ + pano.profundidade }]
            : [{ x: pano.inicioX, z: pano.inicioZ + centroTransversal },
              { x: pano.inicioX + pano.largura, z: pano.inicioZ + centroTransversal }];
          for (const extremo of extremosBarrote) {
            const idApoio = idParedeApoioNoPonto(extremo.x, extremo.z,
              pano.eixoBarrotes, laje, paredes);
            if (idApoio === undefined) continue;
            const paredeApoio = paredeCenaNoPonto(elementos, idApoio, extremo.x, extremo.z);
            if (paredeApoio) {
              vinculos.push({ origemId: idBarrote, destinoId: paredeApoio.id,
                rotulo: 'reação geométrica no extremo do barrote; não incorporada ao cálculo da parede' });
              const permanente = solicitacaoTrecho?.reacaoPermanenteCaracteristica;
              const variavel = solicitacaoTrecho?.reacaoVariavelCaracteristica;
              if (permanente != null && variavel != null) {
                const reacao = reacoesMadeiraPorParede.get(paredeApoio.id) ?? {
                  permanente: 0, variavel: 0, quantidadeTrechos: 0, coordenadas: new Set<string>(),
                };
                reacao.permanente += permanente;
                reacao.variavel += variavel;
                reacao.quantidadeTrechos++;
                reacao.coordenadas.add(`(${formatarNumeroResultado(extremo.x)}, ${formatarNumeroResultado(extremo.z)})`);
                reacoesMadeiraPorParede.set(paredeApoio.id, reacao);
              }
            }
          }
        }
      }
      for (const [idParede, reacao] of reacoesMadeiraPorParede) {
        elementos.find(elemento => elemento.id === idParede)?.resultados.push(criarResultadoCena(
          'Reações características do piso associadas geometricamente',
          `G ${formatarNumeroResultado(reacao.permanente)} kN + Q ${formatarNumeroResultado(reacao.variavel)} kN = `
            + `${formatarNumeroResultado(reacao.permanente + reacao.variavel)} kN`,
          'SOLICITACAO', 'NAO_VERIFICADO',
          `${reacao.quantidadeTrechos} extremidade(s) de trecho de barrote mapeadas para esta parede em ${[...reacao.coordenadas].join('; ')}.`,
          'Soma das reações de extremidade dos trechos da API associados por posição e vão aos barrotes geométricos do pano.',
          pisoMadeiraReferencia?.fonte ?? 'Equilíbrio estático dos trechos biapoiados da análise de piso de madeira.',
          'A associação é geométrica. Esta soma não foi aplicada ao frechal, esteio ou análise da parede e não verifica seções, ligações, continuidade ou fundação.'));
      }
    }
    const pilaresQueAtravessamPiso = elementos.filter(elemento => elemento.tipo === 'PILAR')
      .flatMap(elemento => [
        ...(elemento.geometriaEspacial ? [{ geometria: elemento.geometriaEspacial,
          transformacao: elemento.transformacaoConjunto }] : []),
        ...(elemento.volumesCompartilhados ?? []),
      ])
      .filter(volume => volume.geometria.y < basePiso + laje.espessura
        && volume.geometria.y + volume.geometria.altura > basePiso);
    const recortesPlanta = pilaresQueAtravessamPiso
      .map(volume => secaoPilarNaPlanta(pilarNoPlano(volume.geometria, volume.transformacao)));
    const apoiosSemFolgaVisual = pilaresQueAtravessamPiso
      .map(volume => secaoPilarNaPlanta(pilarNoPlano(volume.geometria, volume.transformacao), 0));
    const plantaBruta = { inicioX: 0, fimX: laje.comprimento, inicioZ: -laje.profundidade, fimZ: 0 };
    const areaLiquida = recortarPlantaLaje(plantaBruta, apoiosSemFolgaVisual)
      .reduce((total, parte) => total + (parte.fimX - parte.inicioX) * (parte.fimZ - parte.inicioZ), 0);
    const volumeAposRecortes = Math.max(0, areaLiquida * laje.espessura);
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
        criarResultadoCena('Volume após recortes dos apoios',
          laje.madeira ? `${formatarNumeroResultado(volumeAposRecortes)} m³`
            : `${formatarNumeroResultado(volumeAposRecortes * 1000)} L`,
          'QUANTITATIVO', 'NAO_SE_APLICA',
          'Volume bruto da laje menos a interseção em planta com pilares/esteios que atravessam sua espessura.',
          `V = (${formatarNumeroResultado(area)} m² − ${formatarNumeroResultado(area - areaLiquida)} m² de apoios) × ${formatarNumeroResultado(laje.espessura)} m = ${formatarNumeroResultado(volumeAposRecortes)} m³.`,
          'Geometria informada no projeto e seções geométricas dos apoios desenhados.',
          'Quantitativo geométrico preliminar: não desconta vazios, juntas, armaduras, perdas ou elementos de apoio além dos pilares/esteios modelados. Não altera o volume bruto nem verifica a estrutura.'),
      ], quantitativoLajeCompartilhada: { comprimento: laje.comprimento,
        profundidade: laje.profundidade, espessura: laje.espessura, materialMadeira: laje.madeira } });
    const pisoCompartilhado = elementos[elementos.length - 1];
    const paredePrincipal = analises.find(analise => analise.id === null);
    const paredesParaTopologia = paredePrincipal ? [...paredes, {
      id: -1, eixo: 'Z' as const, inicioX: 0, fimX: paredePrincipal.configuracao.comprimento,
      inicioZ: 0, fimZ: 0, espessura: paredePrincipal.configuracao.espessura,
    } as ParedeAdicionalProjeto] : paredes;
    const juntasCandidatas = detectarJuntasCandidatas(paredesParaTopologia);
    const nomesTipoJunta: Record<string, string> = {
      T: 'encontro em T', CRUZAMENTO: 'cruzamento', EXTREMIDADE: 'encontro de extremidade',
      PARALELA: 'paredes paralelas',
    };
    const nomesEstadoJunta: Record<string, string> = {
      CONTATO: 'contato entre faces', FRESTA: 'fresta', SOBREPOSICAO: 'sobreposição das geometrias',
    };
    pisoCompartilhado.resultados.push(criarResultadoCena(
      'Juntas geométricas candidatas',
      juntasCandidatas.length ? juntasCandidatas.map(junta =>
        `${junta.identificador}: paredes ${junta.paredeA < 0 ? 'principal' : junta.paredeA}/`
        + `${junta.paredeB < 0 ? 'principal' : junta.paredeB}, ${nomesTipoJunta[junta.tipo]}, `
        + `${nomesEstadoJunta[junta.estado]} (${formatarNumeroResultado(junta.distanciaEntreFaces)} m) `
        + `na posição X ${formatarNumeroResultado(junta.ponto.x)} m, Z ${formatarNumeroResultado(junta.ponto.z)} m`).join('; ')
        : 'Nenhuma junta candidata detectada.',
      'GEOMETRIA', 'NAO_VERIFICADO',
      'Pares de paredes cujas faces estão em contato ou dentro da tolerância geométrica de 0,20 m.',
      'Classificação geométrica axis-aligned em T, cruzamento, extremidade ou paredes paralelas; identificadores vinculam cada candidato ao par de paredes.',
      'Geometria e espessuras cadastradas no projeto.',
      'Contato, fresta ou sobreposição visual não confirma identidade física, ligação estrutural, apoio construído nem transferência de carga.'));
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
    if (lajeReferencia) pisoCompartilhado.resultados = recomporResultadosLajeCompartilhada(
      lajeReferencia.resultados.map(resultado => ({ ...resultado })), pisoCompartilhado.resultados);
    if (descricaoReacoesAgrupadas) pisoCompartilhado.resultados.push(criarResultadoCena(
      'Reações características agrupadas por coordenada de apoio', descricaoReacoesAgrupadas,
      'SOLICITACAO', 'NAO_VERIFICADO',
      'Soma característica das reações de tramos de vigas superiores que chegam à mesma coordenada geométrica.',
      'Agrupamento por coordenada arredondada ao milímetro; G inclui o peso próprio das seções ilustrativas e a parcela permanente da laje, Q contém a parcela variável da laje.',
      'Equilíbrio estático dos tramos biapoiados e geometria das linhas de apoio do projeto.',
      'Coincidência de coordenadas não confirma pilar/esteio físico, ligação, continuidade até a fundação, seção resistente ou combinação de cálculo. Não inclui divisórias superiores.'));
    if (laje.malhaApoios) {
      const areas = laje.madeira
        ? laje.malhaApoios.areasPorParedeMadeira : laje.malhaApoios.areasPorParede;
      const areaSomada = [...areas.values()].reduce((total, valor) => total + valor, 0);
      const linhas = [...areas.entries()].filter(([, valor]) => valor > 1e-9).map(([id, valor]) => {
        const nome = analises.find(analise => analise.id === id)?.rotulo
          ?? (id === null ? 'Parede principal' : `Parede ${id}`);
        return `${nome}: ${formatarNumeroResultado(valor)} m²`;
      });
      const conservaArea = Math.abs(areaSomada - area) <= Math.max(1e-6, area * 1e-9);
      pisoCompartilhado.resultados.push(criarResultadoCena(
        'Área tributária atribuída aos apoios',
        `${linhas.join('; ')} · soma ${formatarNumeroResultado(areaSomada)} m² / piso `
          + `${formatarNumeroResultado(area)} m² · ${conservaArea ? 'área conservada' : 'divergência de área'}`,
        'GEOMETRIA', 'NAO_VERIFICADO',
        'Partilha geométrica preliminar da carga do piso entre as paredes reconhecidas como estruturais.',
        laje.madeira
          ? 'Cada pano de madeira atribui metade da área às duas linhas opostas de apoio dos barrotes.'
          : 'Cada pano de concreto usa áreas de borda pela aproximação de linhas a 45°; a reação é convertida em carga média na viga.',
        laje.madeira ? 'Hipótese unidirecional preliminar do projeto.'
          : 'ABNT NBR 6118:2023, 14.7.6.1, como aproximação geométrica de áreas tributárias.',
        'Conservar área não verifica a placa, a distribuição local ao longo das vigas, as ligações nem as reações agregadas nos pilares.'));
      const idsApoio = new Set([...laje.malhaApoios.areasPorParede.keys()]
        .filter((id): id is number => id !== null));
      const divisoriasSemApoioLaje = paredes.filter(parede => {
        if (idsApoio.has(parede.id)) return false;
        if (parede.eixo === 'Z') return Math.abs(parede.inicioZ - parede.fimZ) <= 0.20
          && parede.inicioZ < -0.20 && parede.inicioZ > -laje.profundidade + 0.20
          && Math.min(parede.inicioX, parede.fimX) >= -0.20
          && Math.max(parede.inicioX, parede.fimX) <= laje.comprimento + 0.20;
        return Math.abs(parede.inicioX - parede.fimX) <= 0.20
          && parede.inicioX > 0.20 && parede.inicioX < laje.comprimento - 0.20
          && Math.max(parede.inicioZ, parede.fimZ) <= 0.20
          && Math.min(parede.inicioZ, parede.fimZ) >= -laje.profundidade - 0.20;
      });
      if (divisoriasSemApoioLaje.length) {
        const pesosDivisorias = divisoriasSemApoioLaje.map(parede => {
          const analise = analises.find(item => item.id === parede.id);
          const regra = analise?.resultado.resultadosRegrasTecnicas.find(item =>
            item.codigoRegra === 'CARGA_LINEAR_PAREDE_001'
            || item.codigoRegra === 'CARGA_LINEAR_MADEIRA_001');
          const peso = regra?.valor == null ? null : regra.valor * analise!.configuracao.comprimento;
          return { parede, nome: analise?.rotulo ?? `Parede ${parede.id}`, regra, peso };
        });
        const calculadas = pesosDivisorias.filter(item => item.peso !== null);
        const pesoTotal = calculadas.reduce((total, item) => total + item.peso!, 0);
        const detalhePesos = pesosDivisorias.map(item => item.peso === null
          ? `${item.nome}: peso não calculado`
          : `${item.nome}: ${formatarNumeroResultado(item.peso)} kN (${formatarNumeroResultado(item.regra!.valor!)} kN/m × ${formatarNumeroResultado(item.parede.eixo === 'X'
            ? Math.abs(item.parede.fimZ - item.parede.inicioZ)
            : Math.abs(item.parede.fimX - item.parede.inicioX))} m)`).join('; ');
        pisoCompartilhado.resultados.push(criarResultadoCena(
          'Peso de divisórias superiores',
          `${divisoriasSemApoioLaje.length} parede(s) interna(s) sem carga atribuída à laje · `
            + `${calculadas.length}/${divisoriasSemApoioLaje.length} com peso estimado · soma ${formatarNumeroResultado(pesoTotal)} kN`,
          'SOLICITACAO', 'NAO_VERIFICADO',
          'Paredes internas estão desenhadas dentro do perímetro, mas não pertencem às linhas de apoio da laje.',
          `${detalhePesos}. Valores lineares existentes da análise das paredes, multiplicados pelo comprimento; este total ainda não foi aplicado aos panos, vigas ou apoios da laje.`,
          'Resultados CARGA_LINEAR_PAREDE_001 (alvenaria) ou CARGA_LINEAR_MADEIRA_001 (vedação de madeira) da análise de cada parede.',
          'A ação permanente da laje permanece incompleta: a posição da divisória, a transferência para vigas/faixas da laje e o caminho até os apoios ainda não foram modelados. A ação linear de origem é preliminar e pode usar hipóteses de abertura ou espessura.'));
      }
    }
    if (laje.madeira && laje.malhaApoios) pisoCompartilhado.resultados.push(criarResultadoCena(
      'Orientação dos barrotes por pano',
      laje.malhaApoios.panos.map((pano, indice) =>
        `Pano ${indice + 1}: ${formatarNumeroResultado(pano.largura)} × ${formatarNumeroResultado(pano.profundidade)} m · `
        + `vão ${pano.eixoBarrotes === 'X' ? 'longitudinal' : 'transversal'} de `
        + `${formatarNumeroResultado(pano.eixoBarrotes === 'X' ? pano.largura : pano.profundidade)} m`).join('; '),
      'GEOMETRIA', 'NAO_VERIFICADO', 'Piso dividido pelos apoios físicos reconhecidos na planta.',
      'Os barrotes vencem o menor lado de cada pano; metade da área tributária vai para cada linha oposta.',
      'Hipótese estática preliminar do projeto, adaptada do modelo de barrote biapoiado da Casa de Araucária.',
      'Não verifica resistência ou flecha dos barrotes, ligações barrote-frechal nem reações combinadas nos esteios.'));
    const trechosBarrote = laje.resultado?.casaAraucaria?.pisoSuperior?.barrotes
      .flatMap(barrote => barrote.trechos ?? []) ?? [];
    const pisoMadeiraReferencia = laje.resultado?.casaAraucaria?.pisoSuperior;
    if (laje.madeira && pisoMadeiraReferencia?.reacoesPorApoio?.length) {
      const posicoes = pisoMadeiraReferencia.posicoesApoios ?? [];
      const permanentes = pisoMadeiraReferencia.reacoesPermanentesPorApoio ?? [];
      const variaveis = pisoMadeiraReferencia.reacoesVariaveisPorApoio ?? [];
      const reacoes = pisoMadeiraReferencia.reacoesPorApoio;
      pisoCompartilhado.resultados.push(criarResultadoCena(
        'Reações dos barrotes por posição no eixo de referência',
        reacoes.map((reacao, indice) => `s=${formatarNumeroResultado(posicoes[indice] ?? indice)} m: `
          + `G ${formatarNumeroResultado(permanentes[indice] ?? 0)} kN + `
          + `Q ${formatarNumeroResultado(variaveis[indice] ?? 0)} kN = `
          + `${formatarNumeroResultado(reacao)} kN`).join('; '),
        'SOLICITACAO', 'NAO_VERIFICADO',
        'Reações características das faixas de barrotes somadas em cada apoio do eixo intermediário informado à análise de madeira.',
        'Em cada apoio interno, soma a reação direita do trecho anterior e a reação esquerda do trecho seguinte; depois soma as faixas de barrote do modelo de referência.',
        'CalculadoraPisoMadeira e CalculadoraVigaMadeira do projeto.',
        'Eixo e posições descrevem apenas a análise de referência da API; não identificam qual pano real recebe cada apoio, não somam frechais/esteios compartilhados e não verificam ligações ou resistência.'));
    }
    if (laje.madeira && trechosBarrote.length) {
      const vaos = [...new Set(trechosBarrote.map(trecho => trecho.fim - trecho.inicio))]
        .sort((a, b) => a - b);
      const momentoMaximo = Math.max(...trechosBarrote.map(trecho =>
        trecho.solicitacao.momentoFletorMaximo));
      pisoCompartilhado.resultados.push(criarResultadoCena(
        'Solicitações dos trechos de barrote',
        `${trechosBarrote.length} trechos · vãos ${vaos.map(formatarNumeroResultado).join(', ')} m · `
          + `M máx. ${formatarNumeroResultado(momentoMaximo)} kN·m`,
        'SOLICITACAO', 'NAO_VERIFICADO',
        'Modelo preliminar de barrotes biapoiados entre a parede analisada e os apoios intermediários enviados.',
        'Cada vão entre apoios é calculado separadamente; o momento exibido é o maior entre os trechos retornados.',
        'CalculadoraPisoMadeira e CalculadoraVigaMadeira do projeto.',
        'Não verifica continuidade sobre apoios, flecha, ligações, instabilidade ou reações combinadas nos esteios.'));
    if (!laje.madeira && laje.malhaApoios && acoesPorArea) {
      const areaFecha = Math.abs(areaAtribuidaPorVaos - area) <= Math.max(1e-6, area * 1e-9);
      const permanenteEsperada = acoesPorArea.permanente * area;
      const variavelEsperada = acoesPorArea.variavel * area;
      const acoesFecham = Math.abs(permanenteAtribuidaPorVaos - permanenteEsperada)
        + Math.abs(variavelAtribuidaPorVaos - variavelEsperada) <= Math.max(1e-6, (permanenteEsperada + variavelEsperada) * 1e-9);
      pisoCompartilhado.resultados.push(criarResultadoCena(
        'Conservação geométrica das ações nos vãos superiores',
        `Área ${formatarNumeroResultado(areaAtribuidaPorVaos)} / ${formatarNumeroResultado(area)} m² · `
          + `G ${formatarNumeroResultado(permanenteAtribuidaPorVaos)} / ${formatarNumeroResultado(permanenteEsperada)} kN · `
          + `Q ${formatarNumeroResultado(variavelAtribuidaPorVaos)} / ${formatarNumeroResultado(variavelEsperada)} kN · `
          + `${areaFecha && acoesFecham ? 'resultantes conservadas' : 'divergência na atribuição'}`,
        'SOLICITACAO', 'NAO_VERIFICADO',
        'Comparação entre as resultantes atribuídas aos vãos de apoio e as ações características da laje inteira.',
        'As ações por vão vêm da área integrada de cada pano multiplicada pelas intensidades G/Q retornadas pela API de referência.',
        laje.resultado?.distribuicaoEstrutural?.fonte ?? 'Parcelas de carga da laje fornecidas pela análise de referência do projeto.',
        'A conservação da resultante não verifica distribuição local, reações, esforços, vigas, ligações ou pilares.'));
    }
    }
    if (laje.malhaApoios && !laje.madeira) pisoCompartilhado.resultados.push(criarResultadoCena(
      'Panos e vão de referência',
      `${laje.malhaApoios.panos.length} panos · vão máximo ${formatarNumeroResultado(laje.malhaApoios.vaoMaximo)} m`,
      'GEOMETRIA', 'NAO_SE_APLICA', laje.malhaApoios.tipo === 'PERIMETRO'
        ? 'Contorno fechado sem divisórias estruturais internas.'
        : 'Divisórias estruturais completas em cruz e contorno fechado.',
      'Cada pano usa o menor vão entre vigas, e a faixa da API usa o maior desses vãos.',
      'Modelo geométrico do exemplo 3D; NBR 6118:2023, 14.7.6.1.',
      'A faixa unidirecional verifica apenas flexão simples. Continuidade, cortante, flecha e ligações não foram verificados.'));
    if (laje.malhaApoios && laje.malhaApoios.maiorDesvioEncontro > 0.01)
      pisoCompartilhado.resultados.push(criarResultadoCena('Desalinhamento dos encontros',
        `${formatarNumeroResultado(laje.malhaApoios.maiorDesvioEncontro)} m`,
        'GEOMETRIA', 'NAO_VERIFICADO', 'Paredes quase alinhadas foram reconhecidas para permitir a análise preliminar.',
        'Maior distância entre extremidade desenhada e encontro ideal do contorno.',
        'Geometria do projeto informado.',
        'A proximidade não constitui ligação física; use a atração no editor para fechar o encontro.'));
  }
  elementos.filter(elemento => !elemento.paredeConjuntoId).forEach(aplicarMatrizApresentacao);
  completarGruposResultados(elementos);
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
