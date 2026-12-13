import { AnaliseGeometricaResponse } from '../../../core/api/analise-geometrica.models';
import { formatarDimensoes } from '../../../shared/formatacao/dimensao-linear';
import { aplicarMatrizApresentacao } from './apresentacao-resultados';
import { ConfiguracaoCena } from './configuracao-cena';
import {
  criarResultadoCena as resultado,
  formatarResultado as formatar,
} from './criar-resultado-cena';
import { adicionarAberturasCena } from './montar-aberturas-cena';
import { CenaAnalise, ElementoCena, ResultadoCena } from './modelo-cena';
import { posicionarRotulosDosPaineis } from './posicionar-rotulos';
import { criarResultadosParede as montarResultadosParede } from './resultados-parede';
import { ConstrutorVinculosCena } from './construtor-vinculos-cena';

export function adaptarCasaAraucariaParaCena(
  configuracao: ConfiguracaoCena,
  analise: AnaliseGeometricaResponse,
): CenaAnalise {
  const casa = analise.casaAraucaria!;
  const elementos: ElementoCena[] = [];
  const vinculos = new ConstrutorVinculosCena();
  const parcelasCarga: CenaAnalise['parcelasCarga'] = [];
  const escala = (x: number) => 8 + (x / configuracao.comprimento) * 84;
  const baldrameReferencia = casa.inventarioEstrutura.pecas.find(
    (peca) => peca.tipo === 'BALDRAME',
  );
  const alturaBaldrame = baldrameReferencia?.alturaOuProfundidadeSecao ?? 0;
  for (const painel of casa.paineis) {
    const id = `painel-${painel.indice}`;
    const alturaFrechal =
      casa.inventarioEstrutura.pecas.find(
        (peca) => peca.tipo === 'FRECHAL' && peca.indice === painel.indice,
      )?.alturaOuProfundidadeSecao ?? 0;
    elementos.push({
      id,
      tipo: 'PAREDE',
      rotulo: `Painel ${painel.indice}`,
      posicao: {
        x: escala(painel.inicioVedacao),
        y: 20,
        largura: Math.max(
          0.5,
          ((painel.fimVedacao - painel.inicioVedacao) / configuracao.comprimento) * 84,
        ),
        altura: 46,
      },
      geometriaEspacial: {
        // Reserva 1 cm de encontro sob o esteio para fechar a união sem
        // encobrir a maior parte da seção visível no renderizador 3D.
        x: Math.max(0, painel.inicioVedacao - 0.01),
        y: alturaBaldrame,
        z: -configuracao.espessura / 2,
        comprimento:
          Math.min(configuracao.comprimento, painel.fimVedacao + 0.01) -
          Math.max(0, painel.inicioVedacao - 0.01),
        altura: Math.max(0.01, configuracao.altura - alturaBaldrame - alturaFrechal),
        profundidade: configuracao.espessura,
        esquematica: false,
      },
      resultados: montarResultadosParede(
        configuracao,
        analise,
        painel.inicioVedacao,
        painel.fimVedacao,
        true,
        painel.vedacao,
      ),
    });
    vinculos.adicionar(id, `baldrame-${painel.indice}`, 'peso da vedação');
    parcelasCarga.push({
      id: `vedacao-${painel.indice}`,
      origemId: id,
      destinoId: `baldrame-${painel.indice}`,
      rotulo: 'Peso próprio da vedação',
      valor: `${formatar(painel.vedacao.pesoProprio)} kN`,
      natureza: 'PERMANENTE',
    });
  }
  adicionarAberturasCena(elementos, vinculos, configuracao, analise, casa.paineis.length);
  posicionarRotulosDosPaineis(elementos);
  for (const peca of casa.inventarioEstrutura.pecas) {
    const tipo = peca.tipo === 'PILAR' ? 'PILAR' : 'VIGA';
    const id = `${peca.tipo.toLowerCase()}-${peca.indice}`;
    const calculo =
      peca.tipo === 'BALDRAME'
        ? casa.solicitacoes.baldrames[peca.indice - 1]
        : peca.tipo === 'FRECHAL'
          ? casa.solicitacoes.frechais[peca.indice - 1]
          : null;
    const painelDaPeca =
      peca.tipo === 'PILAR' ? undefined : casa.paineis[peca.indice - 1];
    const inicioVisualPeca = painelDaPeca?.inicioVedacao ?? peca.inicioHorizontal;
    const fimVisualPeca = painelDaPeca?.fimVedacao ?? peca.fimHorizontal;
    const largura =
      peca.tipo === 'PILAR'
        ? (peca.larguraSecao / configuracao.comprimento) * 84
        : ((fimVisualPeca - inicioVisualPeca) / configuracao.comprimento) * 84;
    const x =
      peca.tipo === 'PILAR'
        ? peca.indice === 1
          ? escala(0)
          : peca.indice === casa.paineis.length + 1
            ? escala(configuracao.comprimento - peca.larguraSecao)
            : escala(peca.inicioHorizontal) - largura / 2
        : escala(inicioVisualPeca);
    const geometriaEspacial =
      peca.tipo === 'PILAR'
        ? {
            x:
              peca.indice === 1
                ? peca.inicioHorizontal
                : peca.indice === casa.paineis.length + 1
                  ? peca.inicioHorizontal - peca.larguraSecao
                  : peca.inicioHorizontal - peca.larguraSecao / 2,
            y: 0,
            z: -peca.alturaOuProfundidadeSecao / 2,
            comprimento: peca.larguraSecao,
            altura: peca.altura,
            profundidade: peca.alturaOuProfundidadeSecao,
            esquematica: false,
          }
        : {
            x: casa.paineis[peca.indice - 1]?.inicioVedacao ?? peca.inicioHorizontal,
            y: peca.tipo === 'BALDRAME' ? 0 : configuracao.altura - peca.alturaOuProfundidadeSecao,
            z: -peca.larguraSecao / 2,
            comprimento:
              (casa.paineis[peca.indice - 1]?.fimVedacao ?? peca.fimHorizontal) -
              (casa.paineis[peca.indice - 1]?.inicioVedacao ?? peca.inicioHorizontal),
            altura: peca.alturaOuProfundidadeSecao,
            profundidade: peca.larguraSecao,
            esquematica: false,
          };
    const resultados: ResultadoCena[] = [
      resultado(
        'Dimensões da peça',
        formatarDimensoes(
          {
            nome: 'Altura',
            metros: peca.tipo === 'PILAR' ? peca.altura : peca.alturaOuProfundidadeSecao,
          },
          { nome: 'Largura', metros: peca.larguraSecao },
          {
            nome: peca.tipo === 'PILAR' ? 'Profundidade' : 'Comprimento',
            metros: peca.tipo === 'PILAR' ? peca.alturaOuProfundidadeSecao : peca.comprimento,
          },
        ),
        'GEOMETRIA',
        'NAO_VERIFICADO',
        `Peça ${peca.tipo} ${peca.indice}.`,
        casa.inventarioEstrutura.memoriaCalculo,
        casa.inventarioEstrutura.fonte,
        casa.inventarioEstrutura.limitacoes,
        { hipotese: casa.hipotese },
      ),
      resultado(
        'Quantidade de peças',
        '1 un',
        'QUANTITATIVO',
        'NAO_SE_APLICA',
        `Comprimento ${formatar(peca.comprimento || peca.altura)} m e seção informada.`,
        'V = comprimento × largura × altura da seção.',
        casa.fonte,
        casa.limitacoes,
      ),
      resultado(
        'Peso próprio',
        `${formatar(peca.pesoProprio)} kN`,
        'SOLICITACAO',
        'NAO_VERIFICADO',
        'Volume de madeira da peça.',
        'Peso = volume × 5,3955 kN/m³.',
        casa.fonte,
        casa.limitacoes,
        {
          interpretacao:
            'É a força característica do peso próprio desta peça inteira, expressa em kN.',
        },
      ),
    ];
    if (calculo)
      resultados.push(
        resultado(
          'Carga linear total',
          `${formatar(calculo.cargaLinearTotal)} kN/m`,
          'SOLICITACAO',
          'NAO_VERIFICADO',
          `Vão ${formatar(calculo.vao)} m.`,
          calculo.memoriaCalculo,
          calculo.fonte,
          calculo.limitacoes,
          {
            interpretacao:
              'Soma característica das cargas distribuídas recebidas pela viga por metro, incluindo seu peso próprio; os coeficientes entram na combinação de cálculo.',
          },
        ),
        resultado(
          'Momento máximo',
          `${formatar(calculo.momentoFletorMaximo)} kN·m`,
          'SOLICITACAO',
          'NAO_VERIFICADO',
          'Carga linear equivalente.',
          calculo.memoriaCalculo,
          calculo.fonte,
          calculo.limitacoes,
          {
            interpretacao:
              'Efeito interno característico de flexão na viga, calculado a partir das cargas distribuídas.',
          },
        ),
        resultado(
          'Cortante máximo',
          `${formatar(calculo.cortanteMaximo)} kN`,
          'SOLICITACAO',
          'NAO_VERIFICADO',
          'Carga linear equivalente.',
          calculo.memoriaCalculo,
          calculo.fonte,
          calculo.limitacoes,
          {
            interpretacao:
              'Efeito interno característico de força cortante, obtido das cargas distribuídas junto aos apoios.',
          },
        ),
        resultado(
          'Reações nos apoios',
          `${formatar(calculo.reacaoApoioA)} + ${formatar(calculo.reacaoApoioB)} kN`,
          'SOLICITACAO',
          'NAO_VERIFICADO',
          'Apoios nas extremidades do vão.',
          calculo.memoriaCalculo,
          calculo.fonte,
          calculo.limitacoes,
          {
            interpretacao:
              'Forças características transmitidas pela viga aos apoios A e B, respectivamente; seguem para os esteios correspondentes.',
          },
        ),
        ...calculo.parcelasCarga.map((parcela) =>
          resultado(
            parcela.descricao,
            `${formatar(parcela.valorLinear)} kN/m`,
            'SOLICITACAO',
            'NAO_VERIFICADO',
            `${parcela.natureza === 'PERMANENTE' ? 'Ação permanente' : parcela.natureza === 'VARIAVEL' ? 'Ação variável' : 'Natureza não classificada'} característica, antes dos coeficientes; compõe a carga linear total da peça.`,
            parcela.memoriaCalculo,
            calculo.fonte,
            calculo.limitacoes,
            {
              interpretacao:
                'Parcela característica distribuída ao longo da viga, por metro. Sua natureza determina como entra na combinação de cálculo.',
            },
          ),
        ),
        ...(calculo.resistenciaFlexao?.estado === 'CALCULADO_COMPARAVEL' &&
        calculo.resistenciaFlexao.cargaSolicitanteEquivalenteKN != null &&
        calculo.resistenciaFlexao.limiteCargaEquivalenteKN != null
          ? [
              resultado(
                'Carga solicitante',
                `${formatar(calculo.resistenciaFlexao.cargaSolicitanteEquivalenteKN)} kN`,
                'VERIFICACAO',
                'NAO_VERIFICADO',
                'Carga equivalente uniformemente distribuída no vão.',
                calculo.memoriaCalculo,
                calculo.resistenciaFlexao.fonte,
                calculo.resistenciaFlexao.limitacoes,
              ),
              resultado(
                'Limite resistente',
                `${formatar(calculo.resistenciaFlexao.limiteCargaEquivalenteKN)} kN`,
                'VERIFICACAO',
                calculo.resistenciaFlexao.secaoAtende ? 'ATENDIDO' : 'NAO_ATENDIDO',
                'Perfil interno de referência.',
                'M_Rd convertido para força equivalente no mesmo vão.',
                calculo.resistenciaFlexao.fonte,
                calculo.resistenciaFlexao.limitacoes,
              ),
            ]
          : []),
      );
    if (peca.tipo === 'PILAR')
      resultados.push(
        resultado(
          'Carga axial característica total',
          `${formatar(casa.solicitacoes.cargasAxiaisPilares[peca.indice - 1])} kN`,
          'SOLICITACAO',
          'NAO_VERIFICADO',
          'Reações das vigas ligadas e peso próprio do esteio.',
          casa.solicitacoes.memoriaCalculo,
          casa.fonte,
          casa.solicitacoes.limitacoes,
          {
            interpretacao:
              'Soma não majorada das reações características recebidas das vigas adjacentes com o peso próprio deste esteio; a combinação 1,3G + 1,4Q aparece separadamente na carga solicitante.',
          },
        ),
      );
    if (peca.tipo === 'PILAR') {
      const limite = casa.solicitacoes.limitesCargaPilares?.[peca.indice - 1];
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
            'Combinação de cargas no apoio.',
            'N_d = 1,3G + 1,4Q.',
            limite.fonte,
            limite.limitacoes,
          ),
        );
        resultados.push(
          resultado(
            'Limite resistente',
            `${formatar(limite.limiteResistenteKN)} kN`,
            'VERIFICACAO',
            limite.capacidadeSuficiente ? 'ATENDIDO' : 'NAO_ATENDIDO',
            'Compressão paralela às fibras; perfil interno C14.',
            'N_c,Rd = A × f_c0,d.',
            limite.fonte,
            limite.limitacoes,
          ),
        );
      }
    }
    elementos.push({
      id,
      tipo,
      rotulo: `${peca.tipo === 'PILAR' ? 'Esteio' : peca.tipo === 'BALDRAME' ? 'Baldrame' : 'Frechal'} ${peca.indice}`,
      posicao: {
        x,
        y: peca.tipo === 'PILAR' ? 20 : peca.tipo === 'BALDRAME' ? 66 : 15,
        largura: Math.max(0.7, largura),
        altura: peca.tipo === 'PILAR' ? 46 : 4,
      },
      geometriaEspacial,
      resultados,
    });
    if (calculo) {
      vinculos.adicionar(id, `pilar-${peca.indice}`, 'reação no apoio A');
      vinculos.adicionar(id, `pilar-${peca.indice + 1}`, 'reação no apoio B');
    }
  }
  if (casa.pisoSuperior) {
    const piso = casa.pisoSuperior;
    const limitesBarrotes = piso.barrotes
      .filter((barrote) => (barrote.trechos?.length ?? 1) === 1)
      .map((barrote) => barrote.solicitacao.resistenciaFlexao)
      .filter(
        (resistencia) =>
          resistencia?.estado === 'CALCULADO_COMPARAVEL' &&
          resistencia.cargaSolicitanteEquivalenteKN != null &&
          resistencia.limiteCargaEquivalenteKN != null,
      );
    const todosBarrotesUmTrecho = piso.barrotes.every(
      (barrote) => (barrote.trechos?.length ?? 1) === 1,
    );
    const pisoComparavel =
      todosBarrotesUmTrecho &&
      limitesBarrotes.length === piso.barrotes.length &&
      limitesBarrotes.length > 0;
    const cargaPiso = limitesBarrotes.reduce(
      (total, resistencia) => total + resistencia!.cargaSolicitanteEquivalenteKN!,
      0,
    );
    const limitePiso = limitesBarrotes.reduce(
      (total, resistencia) => total + resistencia!.limiteCargaEquivalenteKN!,
      0,
    );
    elementos.push({
      id: 'piso-superior',
      tipo: 'LAJE',
      rotulo: 'Laje',
      rotuloCurto: 'Laje',
      posicao: { x: 8, y: 1, largura: 84, altura: 8 },
      geometriaEspacial: {
        x: 0,
        y: configuracao.altura,
        z: -configuracao.espessura / 2 - piso.profundidade,
        comprimento: configuracao.comprimento,
        altura: piso.espessuraAssoalho,
        profundidade: piso.profundidade,
        esquematica: false,
      },
      resultados: [
        resultado(
          'Dimensões da laje',
          formatarDimensoes(
            { nome: 'Altura', metros: piso.espessuraAssoalho },
            { nome: 'Largura', metros: piso.profundidade },
            { nome: 'Comprimento', metros: piso.area / piso.profundidade },
          ),
          'GEOMETRIA',
          'NAO_SE_APLICA',
          'Assoalho superior: espessura × profundidade × comprimento da parede.',
          piso.memoriaCalculo,
          piso.fonte,
          piso.limitacoes,
        ),
        resultado(
          'Tábuas de assoalho',
          `${Math.ceil(piso.profundidade / 0.3)} un`,
          'QUANTITATIVO',
          'NAO_SE_APLICA',
          'Módulo provisório de 0,30 m na profundidade.',
          'Quantidade = teto(profundidade / 0,30 m).',
          piso.fonte,
          piso.limitacoes,
        ),
        resultado(
          'Peso próprio',
          `${formatar(piso.pesoAssoalhoPorArea)} kN/m²`,
          'SOLICITACAO',
          'NAO_VERIFICADO',
          'Espessura e peso específico da madeira.',
          piso.memoriaCalculo,
          piso.fonte,
          piso.limitacoes,
          {
            interpretacao:
              'Ação permanente característica distribuída por área do piso; os barrotes recebem a parcela correspondente à sua faixa tributária.',
          },
        ),
        resultado(
          'Sobrecarga de uso',
          `${formatar(piso.sobrecargaUsoPorArea)} kN/m²`,
          'SOLICITACAO',
          'NAO_VERIFICADO',
          'Tipo de uso selecionado.',
          piso.memoriaCalculo,
          piso.fonte,
          piso.limitacoes,
          {
            interpretacao:
              'Ação variável característica por área do piso, definida pelo uso; é distribuída aos barrotes pelas faixas tributárias.',
          },
        ),
        ...(pisoComparavel
          ? [
              resultado(
                'Carga solicitante',
                `${formatar(cargaPiso)} kN`,
                'VERIFICACAO',
                'NAO_VERIFICADO',
                'Soma das faixas tributárias dos barrotes.',
                'Σ das cargas solicitantes equivalentes dos barrotes.',
                limitesBarrotes[0]!.fonte,
                limitesBarrotes[0]!.limitacoes,
              ),
              resultado(
                'Limite resistente',
                `${formatar(limitePiso)} kN`,
                'VERIFICACAO',
                limitePiso >= cargaPiso ? 'ATENDIDO' : 'NAO_ATENDIDO',
                'Soma dos perfis internos dos barrotes.',
                'Σ dos limites equivalentes dos barrotes que trabalham em paralelo.',
                limitesBarrotes[0]!.fonte,
                limitesBarrotes[0]!.limitacoes,
              ),
            ]
          : []),
      ],
    });
    for (const barrote of piso.barrotes) {
      const id = `barrote-${barrote.indice}`;
      const solicitacao = barrote.solicitacao;
      elementos.push({
        id,
        tipo: 'VIGA',
        rotulo: `Barrote superior ${barrote.indice}`,
        posicao: { x: escala(barrote.posicaoHorizontal) - 1.1, y: 10, largura: 2.2, altura: 5 },
        geometriaEspacial: {
          x: barrote.posicaoHorizontal - solicitacao.largura / 2,
          y: configuracao.altura - solicitacao.altura,
          z: -configuracao.espessura / 2 - piso.profundidade,
          comprimento: solicitacao.largura,
          altura: solicitacao.altura,
          profundidade: piso.profundidade,
          esquematica: true,
        },
        resultados: [
          resultado(
            'Dimensões do barrote',
            formatarDimensoes(
              { nome: 'Altura', metros: solicitacao.altura },
              { nome: 'Largura', metros: solicitacao.largura },
              { nome: 'Comprimento', metros: piso.profundidade },
            ),
            'GEOMETRIA',
            'NAO_VERIFICADO',
            `Faixa tributária ${formatar(barrote.larguraTributaria)} m.`,
            piso.memoriaCalculo,
            piso.fonte,
            piso.limitacoes,
          ),
          resultado(
            'Quantidade de peças',
            '1 un',
            'QUANTITATIVO',
            'NAO_SE_APLICA',
            'Seção e profundidade do piso.',
            'Um barrote corresponde a uma peça geométrica.',
            piso.fonte,
            piso.limitacoes,
          ),
          ...(barrote.trechos && barrote.trechos.length > 1
            ? [
                resultado(
                  'Solicitações por trecho',
                  barrote.trechos
                    .map(
                      (trecho) =>
                        `${formatar(trecho.inicio)}–${formatar(trecho.fim)} m: G ${formatar(trecho.solicitacao.reacaoPermanenteCaracteristica ?? 0)} + ` +
                        `Q ${formatar(trecho.solicitacao.reacaoVariavelCaracteristica ?? 0)} kN por apoio; ` +
                        `M máx. ${formatar(trecho.solicitacao.momentoFletorMaximo)} kN·m; ` +
                        `V máx. ${formatar(trecho.solicitacao.cortanteMaximo)} kN`,
                    )
                    .join('; '),
                  'SOLICITACAO',
                  'NAO_VERIFICADO',
                  'Trechos entre apoios consecutivos.',
                  'Cada trecho é calculado como biapoiado independente; as reações dos apoios intermediários combinam os dois trechos adjacentes.',
                  piso.fonte,
                  'Não considera continuidade entre trechos nem verifica os apoios e suas ligações.',
                ),
              ]
            : []),
          resultado(
            'Peso próprio',
            `${formatar(solicitacao.cargaLinearPesoProprio)} kN/m`,
            'SOLICITACAO',
            'NAO_VERIFICADO',
            'Seção e peso específico da madeira.',
            solicitacao.memoriaCalculo,
            solicitacao.fonte,
            solicitacao.limitacoes,
            {
              interpretacao:
                'Carga permanente característica do peso do barrote por metro; contribui para seus esforços e para a reação transmitida ao frechal e ao apoio externo.',
            },
          ),
          resultado(
            'Carga linear',
            `${formatar(solicitacao.cargaLinearTotal)} kN/m`,
            'SOLICITACAO',
            'NAO_VERIFICADO',
            'Faixa tributária e cargas do assoalho.',
            solicitacao.memoriaCalculo,
            solicitacao.fonte,
            solicitacao.limitacoes,
            {
              interpretacao:
                'Carga característica por metro recebida pelo barrote: faixa tributária do piso, uso e peso próprio do próprio barrote, antes dos coeficientes.',
            },
          ),
          resultado(
            'Carga recebida',
            `${formatar(solicitacao.cargaTotal)} kN`,
            'SOLICITACAO',
            'NAO_VERIFICADO',
            'Assoalho, uso e peso próprio.',
            solicitacao.memoriaCalculo,
            solicitacao.fonte,
            solicitacao.limitacoes,
            {
              interpretacao:
                'Força característica total aplicada ao barrote ao longo do vão, antes dos coeficientes de cálculo.',
            },
          ),
          resultado(
            'Momento máximo',
            `${formatar(solicitacao.momentoFletorMaximo)} kN·m`,
            'SOLICITACAO',
            'NAO_VERIFICADO',
            'Barrote biapoiado sob carga uniforme.',
            solicitacao.memoriaCalculo,
            solicitacao.fonte,
            solicitacao.limitacoes,
            {
              interpretacao:
                'Efeito interno característico que tende a curvar o barrote, calculado a partir da carga linear e do vão.',
            },
          ),
          resultado(
            'Cortante máximo',
            `${formatar(solicitacao.cortanteMaximo)} kN`,
            'SOLICITACAO',
            'NAO_VERIFICADO',
            'Barrote biapoiado sob carga uniforme.',
            solicitacao.memoriaCalculo,
            solicitacao.fonte,
            solicitacao.limitacoes,
            {
              interpretacao:
                'Efeito interno característico de força cortante, máximo próximo aos apoios do barrote.',
            },
          ),
          resultado(
            'Reação ao frechal',
            `${formatar(solicitacao.reacaoApoioA)} kN`,
            'SOLICITACAO',
            'NAO_VERIFICADO',
            `Frechal ${barrote.indicePainel}.`,
            solicitacao.memoriaCalculo,
            solicitacao.fonte,
            solicitacao.limitacoes,
            {
              interpretacao:
                'Força característica que este barrote transmite ao frechal deste painel; a reação já corresponde a um apoio e não deve ser dividida novamente.',
            },
          ),
          ...(barrote.trechos?.slice(0, -1).map((trecho, indice) => {
            const reacaoAnterior = trecho.solicitacao.reacaoApoioB;
            const reacaoSeguinte = barrote.trechos![indice + 1].solicitacao.reacaoApoioA;
            return resultado(
              `Reação no apoio intermediário ${indice + 1}`,
              `${formatar(reacaoAnterior + reacaoSeguinte)} kN`,
              'SOLICITACAO',
              'NAO_VERIFICADO',
              `Posição ${formatar(trecho.fim)} m desde o frechal.`,
              'Soma das reações dos dois trechos biapoiados adjacentes.',
              trecho.solicitacao.fonte,
              trecho.solicitacao.limitacoes,
              {
                interpretacao:
                  'Reação característica associada geometricamente ao apoio intermediário; continuidade, ligação e identidade física do apoio não foram verificadas.',
              },
            );
          }) ?? []),
          resultado(
            'Reação ao apoio externo',
            `${formatar(barrote.reacaoApoioExterno)} kN`,
            'SOLICITACAO',
            'NAO_VERIFICADO',
            'Extremo oposto ao frechal.',
            solicitacao.memoriaCalculo,
            solicitacao.fonte,
            solicitacao.limitacoes,
            {
              interpretacao:
                'Força característica transmitida ao apoio no extremo oposto ao frechal; as reações intermediárias são apresentadas separadamente.',
            },
          ),
          ...(barrote.trechos?.length === 1 &&
          solicitacao.resistenciaFlexao?.estado === 'CALCULADO_COMPARAVEL' &&
          solicitacao.resistenciaFlexao.cargaSolicitanteEquivalenteKN != null &&
          solicitacao.resistenciaFlexao.limiteCargaEquivalenteKN != null
            ? [
                resultado(
                  'Carga solicitante',
                  `${formatar(solicitacao.resistenciaFlexao.cargaSolicitanteEquivalenteKN)} kN`,
                  'VERIFICACAO',
                  'NAO_VERIFICADO',
                  'Carga equivalente uniformemente distribuída no vão.',
                  solicitacao.memoriaCalculo,
                  solicitacao.resistenciaFlexao.fonte,
                  solicitacao.resistenciaFlexao.limitacoes,
                ),
                resultado(
                  'Limite resistente',
                  `${formatar(solicitacao.resistenciaFlexao.limiteCargaEquivalenteKN)} kN`,
                  'VERIFICACAO',
                  solicitacao.resistenciaFlexao.secaoAtende ? 'ATENDIDO' : 'NAO_ATENDIDO',
                  'Perfil interno de referência.',
                  'M_Rd convertido para força equivalente no mesmo vão.',
                  solicitacao.resistenciaFlexao.fonte,
                  solicitacao.resistenciaFlexao.limitacoes,
                ),
              ]
            : []),
        ],
      });
      vinculos.adicionar('piso-superior', id, 'carga tributária');
      vinculos.adicionar(id, `frechal-${barrote.indicePainel}`, 'reação nesta parede');
    }
  }
  elementos.forEach(aplicarMatrizApresentacao);
  return {
    elementos,
    vinculos: vinculos.listar(),
    parcelasCarga,
    elementoInicialSelecionadoId: 'painel-1',
  };
}
