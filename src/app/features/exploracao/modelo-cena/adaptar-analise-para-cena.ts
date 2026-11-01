import {
  AnaliseGeometricaResponse,
  ResultadoViga,
} from '../../../core/api/analise-geometrica.models';
import { CenaAnalise, ElementoCena } from './modelo-cena';
import { formatarDimensaoLinear } from '../../../shared/formatacao/dimensao-linear';
import { completarGruposResultados } from './apresentacao-resultados';
import { posicionarRotulosDosPaineis } from './posicionar-rotulos';
import { criarResultadoCena as resultado } from './criar-resultado-cena';
import { criarResultadosPilar } from './resultados-estrutura';
import { ConfiguracaoCena } from './configuracao-cena';
import { criarResultadosParede as montarResultadosParede } from './resultados-parede';
import { adicionarAberturasCena, adicionarElementosVaoCena } from './montar-aberturas-cena';
import { adicionarEstruturaConcretoCena } from './montar-estrutura-concreto-cena';
import { adaptarCasaAraucariaParaCena } from './montar-casa-araucaria-cena';
import { ConstrutorVinculosCena } from './construtor-vinculos-cena';
import { alocarMaterialPaineis } from './alocar-material-paineis';

export type { ConfiguracaoCena } from './configuracao-cena';

export function adaptarAnaliseParaCena(
  configuracao: ConfiguracaoCena,
  analise: AnaliseGeometricaResponse,
): CenaAnalise {
  if (analise.casaAraucaria) {
    const cena = adaptarCasaAraucariaParaCena(configuracao, analise);
    completarGruposResultados(cena.elementos);
    return cena;
  }
  // A API fornece a referência SINAPI aplicada; a cena usa a mesma dimensão
  // para não desenhar a espessura bruta enquanto quantitativos e geometria usam outra.
  configuracao = {
    ...configuracao,
    espessura: analise.estimativaMaterial?.espessuraReferenciaMetros ?? configuracao.espessura,
  };
  const elementos: ElementoCena[] = [];
  const vinculos = new ConstrutorVinculosCena();
  const parcelasCarga: CenaAnalise['parcelasCarga'] = [];
  const distribuicao = analise.distribuicaoEstrutural;
  const quantidadePaineis = distribuicao?.quantidadePaineis ?? 1;
  const materiaisPorPainel =
    distribuicao && quantidadePaineis > 1
      ? alocarMaterialPaineis(configuracao, analise, distribuicao.paineis)
      : [];

  for (let indice = 0; indice < quantidadePaineis; indice++) {
    const painel = distribuicao?.paineis[indice];
    const possuiRecorteEstrutural =
      painel?.inicioVedacao != null &&
      painel?.fimVedacao != null &&
      (painel.inicioVedacao !== painel.inicio || painel.fimVedacao !== painel.fim);
    const inicioPainel = painel?.inicioVedacao ?? painel?.inicio ?? 0;
    const fimPainel = painel?.fimVedacao ?? painel?.fim ?? configuracao.comprimento;
    const cargaAlvenariaPainel = painel?.resultadoViga?.parcelasCarga.find(
      (parcela) => parcela.codigo === 'PAREDE',
    )?.valor;
    const xPainel = 8 + (inicioPainel / configuracao.comprimento) * 84;
    const larguraPainelVisual =
      ((fimPainel - inicioPainel) / configuracao.comprimento) * 84 -
      (possuiRecorteEstrutural ? 0 : 0.35);
    elementos.push({
      id: quantidadePaineis === 1 ? 'parede' : `painel-${indice + 1}`,
      tipo: 'PAREDE',
      rotulo: quantidadePaineis === 1 ? configuracao.material : `Painel ${indice + 1}`,
      rotuloCurto: quantidadePaineis >= 8 ? `P${indice + 1}` : undefined,
      posicao: { x: xPainel, y: 18, largura: Math.max(0.35, larguraPainelVisual), altura: 50 },
      geometriaEspacial: {
        x: inicioPainel,
        y: 0,
        z: -configuracao.espessura / 2,
        comprimento: fimPainel - inicioPainel,
        altura: configuracao.altura,
        profundidade: configuracao.espessura,
        esquematica: false,
      },
      resultados: montarResultadosParede(
        configuracao,
        analise,
        inicioPainel,
        fimPainel,
        quantidadePaineis > 1,
        painel?.resultadoVedacaoMadeira,
        materiaisPorPainel[indice],
        cargaAlvenariaPainel,
      ),
    });
  }

  adicionarAberturasCena(elementos, vinculos, configuracao, analise, quantidadePaineis);
  adicionarElementosVaoCena(elementos, vinculos, configuracao, analise);
  posicionarRotulosDosPaineis(elementos);
  const vigas =
    distribuicao?.paineis
      .map((painel) => painel.resultadoViga)
      .filter((viga): viga is ResultadoViga => viga !== null) ?? [];
  if (vigas.length > 0)
    adicionarEstruturaConcretoCena(
      elementos,
      vinculos,
      parcelasCarga,
      vigas,
      quantidadePaineis,
      configuracao,
      analise,
    );

  const pilares = distribuicao?.pilares ?? [];
  const naturezaCargaPorCodigo = new Map(
    (distribuicao?.paineis ?? []).flatMap((painel) =>
      (painel.resultadoViga?.parcelasCarga ?? []).map(
        (parcela) => [parcela.codigo, parcela.natureza] as const,
      ),
    ),
  );
  pilares.forEach((pilarDistribuido) => {
    const pilar = pilarDistribuido.resultadoPilar;
    const dimensaoLongitudinalPilar =
      pilarDistribuido.dimensaoLongitudinal ?? pilar?.maiorDimensao ?? 0.15;
    const inicioPilar =
      pilarDistribuido.inicioHorizontal ??
      Math.max(0, pilarDistribuido.posicaoLongitudinal - dimensaoLongitudinalPilar / 2);
    const fimPilar =
      pilarDistribuido.fimHorizontal ??
      Math.min(
        configuracao.comprimento,
        pilarDistribuido.posicaoLongitudinal + dimensaoLongitudinalPilar / 2,
      );
    const inicioPilar3d =
      pilarDistribuido.inicioHorizontal ??
      pilarDistribuido.posicaoLongitudinal - dimensaoLongitudinalPilar / 2;
    const comprimentoPilar3d =
      pilarDistribuido.inicioHorizontal != null && pilarDistribuido.fimHorizontal != null
        ? pilarDistribuido.fimHorizontal - pilarDistribuido.inicioHorizontal
        : dimensaoLongitudinalPilar;
    elementos.push({
      id: `pilar-${pilarDistribuido.indice}`,
      tipo: pilar ? 'PILAR' : 'APOIO',
      rotulo: pilar ? `Pilar ${pilarDistribuido.indice}` : `Apoio ${pilarDistribuido.indice}`,
      rotuloCurto:
        quantidadePaineis >= 8 ? `${pilar ? 'Pi' : 'A'}${pilarDistribuido.indice}` : undefined,
      posicao: {
        x: 8 + (inicioPilar / configuracao.comprimento) * 84,
        y: 18,
        largura: Math.max(0.8, ((fimPilar - inicioPilar) / configuracao.comprimento) * 84),
        altura: 50,
      },
      geometriaEspacial: pilar
        ? {
            x: inicioPilar3d,
            y: 0,
            z: -pilar.menorDimensao / 2,
            comprimento: Math.max(0.08, comprimentoPilar3d),
            altura: pilar.alturaLivre,
            profundidade: pilar.menorDimensao,
            esquematica: false,
          }
        : {
            x: inicioPilar,
            y: 0,
            z: -configuracao.espessura / 2,
            comprimento: Math.max(0.12, fimPilar - inicioPilar),
            altura: 0.12,
            profundidade: 0.12,
            esquematica: true,
          },
      ...(pilar
        ? {
            resultadoPilar: pilar,
            fckPilar: analise.distribuicaoEstrutural?.paineis.find((painel) => painel.resultadoViga)
              ?.resultadoViga?.fck,
            acoesVigasPilar: pilar.parcelasSolicitacao
              .filter((parcela) => !parcela.codigo.startsWith('PESO_PROPRIO_PILAR'))
              .map((parcela) => ({
                codigo: parcela.codigo,
                descricao: parcela.descricao,
                valorCaracteristico: parcela.valorCaracteristico,
                coeficientePonderacao: parcela.coeficientePonderacao,
                valorDeCalculo: parcela.valorDeCalculo,
                unidade: parcela.unidade,
                natureza:
                  naturezaCargaPorCodigo.get(parcela.codigo.replace(/_VIGA_\d+$/, '')) ??
                  ('NAO_INFORMADA' as const),
              })),
          }
        : {}),
      resultados: pilar
        ? criarResultadosPilar(
            pilar,
            pilarDistribuido.paineisConectados,
            pilarDistribuido.indice,
            analise,
          )
        : [
            resultado(
              'Posição proposta',
              formatarDimensaoLinear(pilarDistribuido.posicaoLongitudinal),
              'GEOMETRIA',
              'NAO_VERIFICADO',
              `Painéis conectados: ${pilarDistribuido.paineisConectados.join(' e ')}.`,
              distribuicao?.memoriaCalculo ?? 'Apoio nas extremidades do painel.',
              distribuicao?.fonte ?? 'Melo (2013).',
              distribuicao?.limitacoes ?? 'Pilar ainda não calculado.',
            ),
            resultado(
              'Carga e limite resistente',
              'Dados insuficientes',
              'VERIFICACAO',
              'NAO_VERIFICADO',
              'Apoio geométrico sem material e seção configurados.',
              'Defina um pilar para obter o par numérico.',
              distribuicao?.fonte ?? 'Modelo de distribuição estrutural.',
              'Sem perfil resistente não há limite numérico fundamentado.',
            ),
          ],
    });
    pilarDistribuido.paineisConectados.forEach((painel) => {
      if (vigas.length > 0)
        vinculos.adicionar(
          `viga-${painel}`,
          `pilar-${pilarDistribuido.indice}`,
          'transfere reação',
        );
    });
  });
  completarGruposResultados(elementos);
  return {
    elementos,
    vinculos: vinculos.listar(),
    parcelasCarga,
    elementoInicialSelecionadoId: quantidadePaineis === 1 ? 'parede' : 'painel-1',
  };
}
