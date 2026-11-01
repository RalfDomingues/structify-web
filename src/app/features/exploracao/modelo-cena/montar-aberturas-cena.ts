import { AnaliseGeometricaResponse } from '../../../core/api/analise-geometrica.models';
import {
  formatarDimensaoLinear,
  formatarDimensoes,
} from '../../../shared/formatacao/dimensao-linear';
import { ConfiguracaoCena } from './configuracao-cena';
import {
  converterMetrosCubicosParaLitros as litros,
  criarResultadoCena as resultado,
  criarResultadoConsumoMaterial as resultadoConsumoMaterial,
  formatarMetrosCubicos,
  formatarResultado as formatar,
} from './criar-resultado-cena';
import { ElementoCena } from './modelo-cena';
import { ConstrutorVinculosCena } from './construtor-vinculos-cena';

export function adicionarAberturasCena(
  elementos: ElementoCena[],
  vinculos: ConstrutorVinculosCena,
  configuracao: ConfiguracaoCena,
  analise: AnaliseGeometricaResponse,
  quantidadePaineis: number,
): void {
  const aberturas = (configuracao.aberturas ?? []).flatMap((abertura) =>
    Array.from({ length: abertura.quantidade }, () => ({ ...abertura, quantidade: 1 })),
  );
  if (aberturas.length === 0) return;
  const larguraOcupada = aberturas.reduce((total, abertura) => total + abertura.largura, 0);
  const espacoLegado =
    Math.max(0, configuracao.comprimento - larguraOcupada) / (aberturas.length + 1);
  let inicioLegado = espacoLegado;
  aberturas.forEach((abertura, indice) => {
    const largura = (abertura.largura / configuracao.comprimento) * 84;
    const centroHorizontal = abertura.centroHorizontal ?? inicioLegado + abertura.largura / 2;
    const inicioMetros = centroHorizontal - abertura.largura / 2;
    const baseMetros =
      abertura.tipo === 'PORTA'
        ? 0
        : (abertura.distanciaPiso ?? (configuracao.altura - abertura.altura) / 2);
    const numero = indice + 1;
    const id = `${abertura.tipo.toLowerCase()}-${numero}`;
    const baseVisual = analise.casaAraucaria ? 66 : 68;
    const escalaVertical = analise.casaAraucaria ? 46 : 50;
    elementos.push({
      id,
      tipo: 'ABERTURA',
      rotulo: `${abertura.tipo === 'PORTA' ? 'Porta' : 'Janela'} ${numero}`,
      posicao: {
        x: 8 + (inicioMetros / configuracao.comprimento) * 84,
        y: baseVisual - ((baseMetros + abertura.altura) / configuracao.altura) * escalaVertical,
        largura,
        altura: (abertura.altura / configuracao.altura) * escalaVertical,
      },
      geometriaEspacial: {
        x: inicioMetros,
        y: baseMetros,
        z: -configuracao.espessura / 2,
        comprimento: abertura.largura,
        altura: abertura.altura,
        profundidade: configuracao.espessura,
        esquematica: false,
      },
      resultados: [
        resultado(
          'Dimensões da abertura',
          formatarDimensoes(
            { nome: 'Altura', metros: abertura.altura },
            { nome: 'Largura', metros: abertura.largura },
            { nome: 'Profundidade', metros: configuracao.espessura },
          ),
          'GEOMETRIA',
          'NAO_SE_APLICA',
          `Centro em ${formatarDimensaoLinear(centroHorizontal)} e base em ${formatarDimensaoLinear(baseMetros)}.`,
          analise.memoriaCalculoAberturas,
          'Geometria informada pelo usuário.',
          'A carga é uma estimativa preliminar; consulte a limitação geral do produto para o alcance da análise.',
        ),
        resultado(
          'Carga e limite resistente',
          'Não se aplica',
          'VERIFICACAO',
          'NAO_SE_APLICA',
          'A abertura é um vazio geométrico.',
          'A carga e a resistência pertencem às vergas, contravergas e peças ao redor do vão.',
          'Modelo de caminho de cargas do Structify.',
          'A porta ou janela instalada não é dimensionada pelo modelo estrutural.',
        ),
      ],
    });
    vinculos.adicionar(
      id,
      analise.casaAraucaria && quantidadePaineis === 1
        ? 'painel-1'
        : quantidadePaineis === 1
          ? 'parede'
          : `painel-${Math.min(quantidadePaineis, Math.floor(centroHorizontal / (configuracao.comprimento / quantidadePaineis)) + 1)}`,
      'desconta área',
    );
    inicioLegado += abertura.largura + espacoLegado;
  });
}

export function adicionarElementosVaoCena(
  elementos: ElementoCena[],
  vinculos: ConstrutorVinculosCena,
  configuracao: ConfiguracaoCena,
  analise: AnaliseGeometricaResponse,
): void {
  for (const elemento of analise.elementosVao ?? []) {
    const id = `${elemento.tipoElemento.toLowerCase()}-${elemento.indiceAbertura}`;
    elementos.push({
      id,
      tipo: elemento.tipoElemento,
      rotulo: `${elemento.tipoElemento === 'VERGA' ? 'Verga' : 'Contraverga'} ${elemento.indiceAbertura}`,
      posicao: {
        x: 8 + (elemento.inicioHorizontal / configuracao.comprimento) * 84,
        y: 68 - (elemento.topo / configuracao.altura) * 50,
        largura: (elemento.comprimento / configuracao.comprimento) * 84,
        altura: Math.max(1.5, (elemento.altura / configuracao.altura) * 50),
      },
      geometriaEspacial: {
        x: elemento.inicioHorizontal,
        y: elemento.base,
        z: -elemento.espessuraAdotada / 2,
        comprimento: elemento.comprimento,
        altura: elemento.altura,
        profundidade: elemento.espessuraAdotada,
        esquematica: false,
      },
      resultados: [
        resultado(
          'Dimensões da peça',
          formatarDimensoes(
            { nome: 'Altura', metros: elemento.altura },
            { nome: 'Largura', metros: elemento.espessuraAdotada },
            { nome: 'Comprimento', metros: elemento.comprimento },
          ),
          'GEOMETRIA',
          elemento.estadoVerificacaoEstrutural,
          `Abertura ${elemento.indiceAbertura}; vão e posição informados pelo usuário.`,
          elemento.memoriaCalculo,
          elemento.fonte,
          elemento.limitacoes,
        ),
        resultado(
          'Volume geométrico da peça',
          litros(elemento.comprimento * elemento.espessuraAdotada * elemento.altura),
          'QUANTITATIVO',
          'NAO_SE_APLICA',
          `Comprimento ${formatar(elemento.comprimento)} m e seção calculada.`,
          `V = L × b × h = ${formatarMetrosCubicos(elemento.comprimento * elemento.espessuraAdotada * elemento.altura)} m³ × 1000 L/m³.`,
          'Geometria derivada das dimensões calculadas da peça.',
          'Não inclui perdas, armadura, formas ou consumo comercial.',
        ),
        ...resultadoConsumoMaterial(
          analise,
          'Peça pré-moldada de concreto armado',
          `${elemento.tipoElemento === 'VERGA' ? 'Verga' : 'Contraverga'} ${elemento.indiceAbertura}`,
          'Consumo estimado da peça pré-moldada',
        ),
        ...(elemento.solicitacao
          ? [
              resultado(
                elemento.tipoElemento === 'VERGA'
                  ? 'Carga da alvenaria acima do vão'
                  : 'Peso próprio da contraverga',
                elemento.solicitacao.aplicavel
                  ? `${formatar(elemento.solicitacao.cargaCaracteristicaTotal ?? 0)} kN`
                  : 'Não aplicável',
                'SOLICITACAO',
                elemento.solicitacao.aplicavel ? 'NAO_VERIFICADO' : 'NAO_SE_APLICA',
                `Abertura ${elemento.indiceAbertura}; ${elemento.tipoElemento === 'VERGA' ? 'faixa de alvenaria acima da verga' : 'geometria e apoio contínuo da contraverga'}.`,
                elemento.solicitacao.memoriaCalculo,
                elemento.solicitacao.fonte,
                `${elemento.solicitacao.hipotese} ${elemento.solicitacao.limitacao}`,
              ),
            ]
          : []),
        ...(elemento.tipoElemento === 'CONTRAVERGA' && elemento.solicitacao?.aplicavel
          ? [
              resultado(
                'Pressão média na base',
                `${formatar(elemento.solicitacao.pesoPorArea ?? 0)} kN/m²`,
                'SOLICITACAO',
                'NAO_VERIFICADO',
                `Base da contraverga ${elemento.indiceAbertura}.`,
                elemento.solicitacao.memoriaCalculo,
                elemento.solicitacao.fonte,
                elemento.solicitacao.limitacao,
              ),
            ]
          : []),
        ...(elemento.tipoElemento === 'VERGA' && elemento.solicitacao?.aplicavel
          ? [
              resultado(
                'Reação lateral esquerda',
                `${formatar(elemento.solicitacao.reacaoEsquerda ?? 0)} kN`,
                'SOLICITACAO',
                'NAO_VERIFICADO',
                `Lado esquerdo do vão ${elemento.indiceAbertura}.`,
                elemento.solicitacao.memoriaCalculo,
                elemento.solicitacao.fonte,
                elemento.solicitacao.limitacao,
              ),
              resultado(
                'Reação lateral direita',
                `${formatar(elemento.solicitacao.reacaoDireita ?? 0)} kN`,
                'SOLICITACAO',
                'NAO_VERIFICADO',
                `Lado direito do vão ${elemento.indiceAbertura}.`,
                elemento.solicitacao.memoriaCalculo,
                elemento.solicitacao.fonte,
                elemento.solicitacao.limitacao,
              ),
            ]
          : []),
        ...(elemento.solicitacao?.limiteCarga?.estado === 'CALCULADO_COMPARAVEL' &&
        elemento.solicitacao.limiteCarga.cargaSolicitanteKN != null &&
        elemento.solicitacao.limiteCarga.limiteResistenteKN != null
          ? [
              resultado(
                'Carga solicitante',
                `${formatar(elemento.solicitacao.limiteCarga.cargaSolicitanteKN)} kN`,
                'VERIFICACAO',
                'NAO_VERIFICADO',
                elemento.tipoElemento === 'VERGA'
                  ? `Vão livre da verga ${elemento.indiceAbertura}.`
                  : `Vão hipotético da contraverga ${elemento.indiceAbertura}.`,
                elemento.tipoElemento === 'VERGA'
                  ? 'Peso próprio da peça e carga da alvenaria com seus coeficientes.'
                  : 'Peso próprio de cálculo da parte que vence o vão livre, em hipótese biapoiada sem apoio inferior.',
                elemento.solicitacao.limiteCarga.fonte,
                elemento.solicitacao.limiteCarga.limitacoes,
                {
                  interpretacao:
                    elemento.tipoElemento === 'VERGA'
                      ? 'Força de cálculo total que solicita a verga, após os coeficientes. É comparada com o limite resistente apresentado junto dela.'
                      : 'Força de cálculo do peso próprio no vão hipotético. A comparação cobre apenas a flexão vertical da peça.',
                },
              ),
              resultado(
                'Limite resistente',
                `${formatar(elemento.solicitacao.limiteCarga.limiteResistenteKN)} kN`,
                'VERIFICACAO',
                elemento.tipoElemento === 'CONTRAVERGA'
                  ? 'NAO_VERIFICADO'
                  : elemento.solicitacao.limiteCarga.capacidadeSuficiente
                    ? 'ATENDIDO'
                    : 'NAO_ATENDIDO',
                elemento.tipoElemento === 'VERGA'
                  ? 'Perfil interno fixo da verga.'
                  : 'Seção C20 no vão hipotético.',
                elemento.solicitacao.limiteCarga.perfil,
                elemento.solicitacao.limiteCarga.fonte,
                elemento.solicitacao.limiteCarga.limitacoes,
              ),
            ]
          : []),
        ...(elemento.solicitacao?.limiteCarga?.estado === 'NAO_SE_APLICA'
          ? [
              resultado(
                'Limite resistente',
                'Não se aplica ao apoio contínuo',
                'VERIFICACAO',
                'NAO_SE_APLICA',
                'A contraverga distribui tensões sob a janela.',
                elemento.solicitacao.limiteCarga.perfil,
                elemento.solicitacao.limiteCarga.fonte,
                elemento.solicitacao.limiteCarga.limitacoes,
              ),
            ]
          : []),
        ...(elemento.solicitacao?.limiteCarga?.estado === 'DADOS_INSUFICIENTES'
          ? [
              resultado(
                'Limite resistente',
                'Dados insuficientes',
                'VERIFICACAO',
                'NAO_VERIFICADO',
                elemento.tipoElemento === 'CONTRAVERGA'
                  ? 'O peso próprio e a pressão na base não definem a capacidade funcional da contraverga.'
                  : 'A solicitação e o perfil resistente precisam estar completos.',
                elemento.solicitacao.limiteCarga.perfil,
                elemento.solicitacao.limiteCarga.fonte,
                elemento.solicitacao.limiteCarga.limitacoes,
              ),
            ]
          : []),
      ],
    });
    vinculos.adicionar(
      `${elemento.tipoAbertura.toLowerCase()}-${elemento.indiceAbertura}`,
      id,
      'gera elemento local',
    );
    if (elemento.tipoElemento === 'VERGA' && elemento.solicitacao?.aplicavel) {
      const centro = (elemento.inicioHorizontal + elemento.fimHorizontal) / 2;
      const painel = analise.distribuicaoEstrutural?.paineis.find(
        (trecho) => centro >= trecho.inicio && centro <= trecho.fim,
      );
      const paredeId =
        (analise.distribuicaoEstrutural?.quantidadePaineis ?? 1) > 1 && painel
          ? `painel-${painel.indice}`
          : 'parede';
      vinculos.adicionar(id, paredeId, 'distribui reações à alvenaria lateral');
    }
  }
}
