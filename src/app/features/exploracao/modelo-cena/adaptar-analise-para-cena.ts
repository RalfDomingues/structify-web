import { AberturaRequest, AnaliseGeometricaResponse, ResultadoPilar, ResultadoViga, ResultadoVedacaoMadeiraPainel } from '../../../core/api/analise-geometrica.models';
import { CenaAnalise, ElementoCena, GrupoResultadoCena, ResultadoCena } from './modelo-cena';
import { formatarNumeroResultado } from '../../../shared/formatacao/numero-resultado';

export interface ConfiguracaoCena {
  comprimento: number; altura: number; espessura: number; material: string;
  portas: number; janelas: number; aberturas?: AberturaRequest[];
  areaLaje?: number | null; espessuraLaje?: number | null;
}

export function adaptarAnaliseParaCena(configuracao: ConfiguracaoCena, analise: AnaliseGeometricaResponse): CenaAnalise {
	if (analise.casaAraucaria) return adaptarCasaAraucariaParaCena(configuracao, analise);
  const elementos: ElementoCena[] = [];
  const vinculos: CenaAnalise['vinculos'] = [];
  const parcelasCarga: CenaAnalise['parcelasCarga'] = [];
  const distribuicao = analise.distribuicaoEstrutural;
  const quantidadePaineis = distribuicao?.quantidadePaineis ?? 1;
  const larguraPainel = 84 / quantidadePaineis;

  for (let indice = 0; indice < quantidadePaineis; indice++) {
    const painel = distribuicao?.paineis[indice];
    const possuiRecorteEstrutural = painel?.inicioVedacao != null && painel?.fimVedacao != null
      && (painel.inicioVedacao !== painel.inicio || painel.fimVedacao !== painel.fim);
    const inicioPainel = painel?.inicioVedacao ?? painel?.inicio ?? 0;
    const fimPainel = painel?.fimVedacao ?? painel?.fim ?? configuracao.comprimento;
    const xPainel = possuiRecorteEstrutural ? 8 + inicioPainel / configuracao.comprimento * 84 : 8 + indice * larguraPainel;
    const larguraPainelVisual = possuiRecorteEstrutural
      ? (fimPainel - inicioPainel) / configuracao.comprimento * 84 : larguraPainel - .35;
    elementos.push({
      id: quantidadePaineis === 1 ? 'parede' : `painel-${indice + 1}`, tipo: 'PAREDE',
      rotulo: quantidadePaineis === 1 ? configuracao.material : `Painel ${indice + 1} · ${formatar(painel?.comprimento ?? configuracao.comprimento)} m`,
      rotuloCurto: quantidadePaineis >= 8 ? `P${indice + 1}` : undefined,
      posicao: { x: xPainel, y: 18, largura: Math.max(.35, larguraPainelVisual), altura: 50 },
      resultados: criarResultadosParede(configuracao, analise, inicioPainel, fimPainel,
        quantidadePaineis > 1, painel?.resultadoVedacaoMadeira),
    });
  }

  adicionarAberturas(elementos, vinculos, configuracao, analise, quantidadePaineis);
  adicionarElementosVao(elementos, vinculos, configuracao, analise);
  posicionarRotulosDosPaineis(elementos);
  const vigas = distribuicao?.paineis.map((painel) => painel.resultadoViga).filter((viga): viga is ResultadoViga => viga !== null) ?? [];
  if (vigas.length > 0) adicionarVigas(elementos, vinculos, parcelasCarga, vigas, quantidadePaineis, larguraPainel, configuracao, analise);

  const pilares = distribuicao?.pilares ?? [];
  pilares.forEach((pilarDistribuido) => {
    const pilar = pilarDistribuido.resultadoPilar;
    const inicioPilar = pilarDistribuido.inicioHorizontal
      ?? Math.max(0, pilarDistribuido.posicaoLongitudinal - (pilarDistribuido.dimensaoLongitudinal ?? .15) / 2);
    const fimPilar = pilarDistribuido.fimHorizontal
      ?? Math.min(configuracao.comprimento, pilarDistribuido.posicaoLongitudinal + (pilarDistribuido.dimensaoLongitudinal ?? .15) / 2);
    elementos.push({ id: `pilar-${pilarDistribuido.indice}`, tipo: pilar ? 'PILAR' : 'APOIO',
      rotulo: pilar ? `Pilar ${pilarDistribuido.indice}` : `Apoio ${pilarDistribuido.indice}`,
      rotuloCurto: quantidadePaineis >= 8 ? `${pilar ? 'Pi' : 'A'}${pilarDistribuido.indice}` : undefined,
      posicao: { x: 8 + inicioPilar / configuracao.comprimento * 84, y: 18,
        largura: Math.max(.8, (fimPilar - inicioPilar) / configuracao.comprimento * 84), altura: 50 },
      resultados: pilar ? resultadosPilar(pilar, pilarDistribuido.paineisConectados, pilarDistribuido.indice, analise) : [resultado(
        'Posição proposta', `${formatar(pilarDistribuido.posicaoLongitudinal)} m`, 'GEOMETRIA', 'NAO_VERIFICADO',
        `Painéis conectados: ${pilarDistribuido.paineisConectados.join(' e ')}.`, distribuicao?.memoriaCalculo ?? 'Apoio nas extremidades do painel.',
        distribuicao?.fonte ?? 'Melo (2013).', distribuicao?.limitacoes ?? 'Pilar ainda não calculado.')],
    });
    pilarDistribuido.paineisConectados.forEach((painel) => {
      if (vigas.length > 0) vinculos.push({ origemId: `viga-${painel}`, destinoId: `pilar-${pilarDistribuido.indice}`, rotulo: 'transfere reação' });
    });
  });
  elementos.forEach(aplicarMatrizApresentacao);
  return { elementos, vinculos, parcelasCarga, elementoInicialSelecionadoId: quantidadePaineis === 1 ? 'parede' : 'painel-1' };
}

function adaptarCasaAraucariaParaCena(configuracao: ConfiguracaoCena, analise: AnaliseGeometricaResponse): CenaAnalise {
	const casa = analise.casaAraucaria!;
	const elementos: ElementoCena[] = [];
	const vinculos: CenaAnalise['vinculos'] = [];
	const parcelasCarga: CenaAnalise['parcelasCarga'] = [];
	const escala = (x: number) => 8 + x / configuracao.comprimento * 84;
	for (const painel of casa.paineis) {
		const id = `painel-${painel.indice}`;
		elementos.push({ id, tipo: 'PAREDE', rotulo: `Painel de tábuas ${painel.indice}`,
			posicao: { x: escala(painel.inicioVedacao), y: 20,
				largura: Math.max(.5, (painel.fimVedacao - painel.inicioVedacao) / configuracao.comprimento * 84), altura: 46 },
			resultados: criarResultadosParede(configuracao, analise, painel.inicioVedacao, painel.fimVedacao,
				true, painel.vedacao) });
		vinculos.push({ origemId: id, destinoId: `baldrame-${painel.indice}`, rotulo: 'peso da vedação' });
		parcelasCarga.push({ id: `vedacao-${painel.indice}`, origemId: id,
			destinoId: `baldrame-${painel.indice}`, rotulo: 'Peso próprio da vedação',
			valor: `${formatar(painel.vedacao.pesoProprio)} kN`, natureza: 'PERMANENTE' });
	}
	adicionarAberturas(elementos, vinculos, configuracao, analise, casa.paineis.length);
	for (const peca of casa.inventarioEstrutura.pecas) {
		const tipo = peca.tipo === 'PILAR' ? 'PILAR' : 'VIGA';
		const id = `${peca.tipo.toLowerCase()}-${peca.indice}`;
		const calculo = peca.tipo === 'BALDRAME' ? casa.solicitacoes.baldrames[peca.indice - 1]
			: peca.tipo === 'FRECHAL' ? casa.solicitacoes.frechais[peca.indice - 1] : null;
		const largura = peca.tipo === 'PILAR' ? peca.larguraSecao / configuracao.comprimento * 84
			: (peca.fimHorizontal - peca.inicioHorizontal) / configuracao.comprimento * 84;
		const x = peca.tipo === 'PILAR'
			? peca.indice === 1 ? escala(0)
				: peca.indice === casa.paineis.length + 1 ? escala(configuracao.comprimento - peca.larguraSecao)
					: escala(peca.inicioHorizontal) - largura / 2
			: escala(peca.inicioHorizontal);
		const resultados: ResultadoCena[] = [
			resultado('Seção de madeira', `${formatar(peca.larguraSecao)} × ${formatar(peca.alturaOuProfundidadeSecao)} m`,
				'GEOMETRIA', 'NAO_VERIFICADO', `Peça ${peca.tipo} ${peca.indice}.`,
				casa.inventarioEstrutura.memoriaCalculo, casa.inventarioEstrutura.fonte,
				casa.inventarioEstrutura.limitacoes, { hipotese: casa.hipotese }),
			resultado('Volume de madeira', litros(peca.volume), 'QUANTITATIVO', 'NAO_SE_APLICA',
				`Comprimento ${formatar(peca.comprimento || peca.altura)} m e seção informada.`,
				'V = comprimento × largura × altura da seção.', casa.fonte, casa.limitacoes),
			resultado('Peso próprio', `${formatar(peca.pesoProprio)} kN`, 'SOLICITACAO', 'NAO_VERIFICADO',
				'Volume de madeira da peça.', 'Peso = volume × 5,3955 kN/m³.', casa.fonte, casa.limitacoes),
		];
		if (calculo) resultados.push(
			resultado('Carga linear total', `${formatar(calculo.cargaLinearTotal)} kN/m`, 'SOLICITACAO', 'NAO_VERIFICADO',
				`Vão ${formatar(calculo.vao)} m.`, calculo.memoriaCalculo, calculo.fonte, calculo.limitacoes),
			resultado('Momento máximo', `${formatar(calculo.momentoFletorMaximo)} kN·m`, 'SOLICITACAO', 'NAO_VERIFICADO',
				'Carga linear equivalente.', calculo.memoriaCalculo, calculo.fonte, calculo.limitacoes),
			resultado('Cortante máximo', `${formatar(calculo.cortanteMaximo)} kN`, 'SOLICITACAO', 'NAO_VERIFICADO',
				'Carga linear equivalente.', calculo.memoriaCalculo, calculo.fonte, calculo.limitacoes),
			resultado('Reações nos apoios', `${formatar(calculo.reacaoApoioA)} + ${formatar(calculo.reacaoApoioB)} kN`,
				'SOLICITACAO', 'NAO_VERIFICADO', 'Apoios nas extremidades do vão.',
				calculo.memoriaCalculo, calculo.fonte, calculo.limitacoes),
			...calculo.parcelasCarga.map((parcela) => resultado(parcela.descricao,
				`${formatar(parcela.valorLinear)} kN/m`, 'SOLICITACAO', 'NAO_VERIFICADO',
				parcela.natureza, parcela.memoriaCalculo, calculo.fonte, calculo.limitacoes)));
		if (peca.tipo === 'PILAR') resultados.push(resultado('Carga axial preliminar',
			`${formatar(casa.solicitacoes.cargasAxiaisPilares[peca.indice - 1])} kN`, 'SOLICITACAO',
			'NAO_VERIFICADO', 'Reações das vigas ligadas e peso próprio do esteio.',
			casa.solicitacoes.memoriaCalculo, casa.fonte, casa.solicitacoes.limitacoes));
		elementos.push({ id, tipo, rotulo: `${peca.tipo === 'PILAR' ? 'Esteio' : peca.tipo === 'BALDRAME' ? 'Baldrame' : 'Frechal'} ${peca.indice}`,
			rotuloCurto: `${peca.tipo === 'PILAR' ? 'E' : peca.tipo === 'BALDRAME' ? 'B' : 'F'}${peca.indice}`,
			posicao: { x, y: peca.tipo === 'PILAR' ? 20 : peca.tipo === 'BALDRAME' ? 66 : 15,
				largura: Math.max(.7, largura), altura: peca.tipo === 'PILAR' ? 46 : 4 }, resultados });
		if (calculo) {
			vinculos.push({ origemId: id, destinoId: `pilar-${peca.indice}`, rotulo: 'reação no apoio A' });
			vinculos.push({ origemId: id, destinoId: `pilar-${peca.indice + 1}`, rotulo: 'reação no apoio B' });
		}
	}
	if (casa.pisoSuperior) {
		const piso = casa.pisoSuperior;
		elementos.push({ id: 'piso-superior', tipo: 'LAJE', rotulo: 'Assoalho superior de madeira', rotuloCurto: 'Piso',
			posicao: { x: 8, y: 1, largura: 84, altura: 8 }, resultados: [
			resultado('Área de tábuas', `${formatar(piso.area)} m²`, 'GEOMETRIA', 'NAO_SE_APLICA',
				'Comprimento da parede × profundidade informada.', piso.memoriaCalculo, piso.fonte, piso.limitacoes),
			resultado('Volume de tábuas', litros(piso.volumeAssoalho), 'QUANTITATIVO', 'NAO_SE_APLICA',
				'Espessura das tábuas informada.', 'Volume = área × espessura.', piso.fonte, piso.limitacoes),
			resultado('Peso próprio', `${formatar(piso.pesoAssoalhoPorArea)} kN/m²`, 'SOLICITACAO', 'NAO_VERIFICADO',
				'Espessura e peso específico da madeira.', piso.memoriaCalculo, piso.fonte, piso.limitacoes),
			resultado('Sobrecarga de uso', `${formatar(piso.sobrecargaUsoPorArea)} kN/m²`, 'SOLICITACAO', 'NAO_VERIFICADO',
				'Tipo de uso selecionado.', piso.memoriaCalculo, piso.fonte, piso.limitacoes),
		] });
		elementos.push({ id: 'apoio-externo-piso', tipo: 'APOIO', rotulo: 'Segundo apoio dos barrotes',
			posicao: { x: 93, y: 2, largura: 5, altura: 7 }, resultados: [resultado(
			'Reação recebida', `${formatar(piso.barrotes.reduce((soma, barrote) => soma + barrote.reacaoApoioExterno, 0))} kN`,
			'SOLICITACAO', 'NAO_VERIFICADO', 'Extremidades externas dos barrotes.', piso.memoriaCalculo,
			piso.fonte, piso.limitacoes)] });
		for (const barrote of piso.barrotes) {
			const id = `barrote-${barrote.indice}`;
			const solicitacao = barrote.solicitacao;
			elementos.push({ id, tipo: 'VIGA', rotulo: `Barrote superior ${barrote.indice}`,
				posicao: { x: escala(barrote.posicaoHorizontal) - 1.1, y: 10, largura: 2.2, altura: 5 }, resultados: [
					resultado('Vão e seção', `${formatar(solicitacao.vao)} m · ${formatar(solicitacao.largura)} × ${formatar(solicitacao.altura)} m`,
						'GEOMETRIA', 'NAO_VERIFICADO', `Faixa tributária ${formatar(barrote.larguraTributaria)} m.`,
						piso.memoriaCalculo, piso.fonte, piso.limitacoes),
					resultado('Volume de madeira', litros(barrote.volume), 'QUANTITATIVO', 'NAO_SE_APLICA',
						'Seção e profundidade do piso.', 'V = vão × seção.', piso.fonte, piso.limitacoes),
					resultado('Largura tributária', `${formatar(barrote.larguraTributaria)} m`, 'GEOMETRIA', 'NAO_SE_APLICA',
						'Faixa do assoalho atribuída a este barrote.', piso.memoriaCalculo, piso.fonte, piso.limitacoes),
					resultado('Peso próprio', `${formatar(solicitacao.cargaLinearPesoProprio)} kN/m`, 'SOLICITACAO',
						'NAO_VERIFICADO', 'Seção e peso específico da madeira.', solicitacao.memoriaCalculo,
						solicitacao.fonte, solicitacao.limitacoes),
					resultado('Carga linear', `${formatar(solicitacao.cargaLinearTotal)} kN/m`, 'SOLICITACAO',
						'NAO_VERIFICADO', 'Faixa tributária e cargas do assoalho.', solicitacao.memoriaCalculo,
						solicitacao.fonte, solicitacao.limitacoes),
					resultado('Carga recebida', `${formatar(solicitacao.cargaTotal)} kN`, 'SOLICITACAO', 'NAO_VERIFICADO',
						'Assoalho, uso e peso próprio.', solicitacao.memoriaCalculo, solicitacao.fonte, solicitacao.limitacoes),
					resultado('Momento máximo', `${formatar(solicitacao.momentoFletorMaximo)} kN·m`, 'SOLICITACAO',
						'NAO_VERIFICADO', 'Barrote biapoiado sob carga uniforme.', solicitacao.memoriaCalculo,
						solicitacao.fonte, solicitacao.limitacoes),
					resultado('Cortante máximo', `${formatar(solicitacao.cortanteMaximo)} kN`, 'SOLICITACAO',
						'NAO_VERIFICADO', 'Barrote biapoiado sob carga uniforme.', solicitacao.memoriaCalculo,
						solicitacao.fonte, solicitacao.limitacoes),
					resultado('Reação ao frechal', `${formatar(solicitacao.reacaoApoioA)} kN`, 'SOLICITACAO', 'NAO_VERIFICADO',
						`Frechal ${barrote.indicePainel}.`, solicitacao.memoriaCalculo, solicitacao.fonte, solicitacao.limitacoes),
					resultado('Reação ao apoio externo', `${formatar(barrote.reacaoApoioExterno)} kN`, 'SOLICITACAO', 'NAO_VERIFICADO',
						'Segundo apoio fora desta parede.', solicitacao.memoriaCalculo, solicitacao.fonte, solicitacao.limitacoes),
				] });
			vinculos.push({ origemId: 'piso-superior', destinoId: id, rotulo: 'carga tributária' });
			vinculos.push({ origemId: id, destinoId: `frechal-${barrote.indicePainel}`, rotulo: 'reação nesta parede' });
			vinculos.push({ origemId: id, destinoId: 'apoio-externo-piso', rotulo: 'reação externa' });
		}
	}
	elementos.forEach(aplicarMatrizApresentacao);
	return { elementos, vinculos, parcelasCarga, elementoInicialSelecionadoId: 'painel-1' };
}

const ORDEM_RESULTADOS: Partial<Record<ElementoCena['tipo'], string[]>> = {
  PAREDE: ['Área líquida total', 'Área líquida do painel', 'Volume líquido', 'Material estimado', 'Ação linear preliminar da parede sobre eventual viga'],
  ABERTURA: ['Área descontada', 'Volume descontado'],
  VERGA: ['Seção preliminar', 'Área da seção', 'Volume geométrico da peça', 'Consumo estimado da peça pré-moldada', 'Carga da alvenaria acima do vão', 'Reação lateral esquerda', 'Reação lateral direita'],
  CONTRAVERGA: ['Seção preliminar', 'Área da seção', 'Volume geométrico da peça', 'Consumo estimado da peça pré-moldada'],
  LAJE: ['Área de influência', 'Volume geométrico de concreto', 'Consumo estimado de concreto C25', 'Peso próprio da laje', 'Sobrecarga da laje'],
  VIGA: ['Seção inicial', 'Área da seção', 'Altura estimada antes do arredondamento', 'Volume geométrico de concreto', 'Consumo estimado de concreto C25', 'Carga total', 'Momento máximo', 'Cortante máximo', 'Reação no apoio A', 'Reação no apoio B'],
  APOIO: ['Posição proposta'],
  PILAR: ['Seção preliminar', 'Área adotada', 'Área teórica', 'Volume geométrico de concreto', 'Consumo estimado de concreto C25', 'Solicitação total de cálculo', 'Solicitação da viga', 'Peso próprio do pilar'],
};

const RESULTADO_PRINCIPAL: Partial<Record<ElementoCena['tipo'], string>> = {
  PAREDE: 'Área líquida total', ABERTURA: 'Área descontada', VERGA: 'Seção preliminar',
  CONTRAVERGA: 'Seção preliminar', LAJE: 'Peso próprio da laje', VIGA: 'Carga total',
  APOIO: 'Posição proposta', PILAR: 'Solicitação total de cálculo',
};

function aplicarMatrizApresentacao(elemento: ElementoCena): void {
  const ordem = ORDEM_RESULTADOS[elemento.tipo] ?? [];
  elemento.resultados.forEach((resultado, indice) => {
    const posicao = ordem.indexOf(resultado.rotulo);
    resultado.ordem = posicao >= 0 ? posicao : ordem.length + indice;
    resultado.destaque = resultado.rotulo === RESULTADO_PRINCIPAL[elemento.tipo] ? 'PRINCIPAL' : 'COMPLEMENTAR';
  });
}

function adicionarElementosVao(elementos: ElementoCena[], vinculos: CenaAnalise['vinculos'],
  configuracao: ConfiguracaoCena, analise: AnaliseGeometricaResponse): void {
  for (const elemento of analise.elementosVao ?? []) {
    const id = `${elemento.tipoElemento.toLowerCase()}-${elemento.indiceAbertura}`;
    const alturaVisual = Math.max(1.5, elemento.altura / configuracao.altura * 50);
    elementos.push({
      id, tipo: elemento.tipoElemento, rotulo: `${elemento.tipoElemento === 'VERGA' ? 'Verga' : 'Contraverga'} ${elemento.indiceAbertura}`,
      posicao: {
        x: 8 + elemento.inicioHorizontal / configuracao.comprimento * 84,
        y: 68 - elemento.topo / configuracao.altura * 50,
        largura: elemento.comprimento / configuracao.comprimento * 84,
        altura: alturaVisual,
      },
      resultados: [
        resultado('Seção preliminar', `${formatar(elemento.espessuraAdotada)} × ${formatar(elemento.altura)} m`,
          'GEOMETRIA', elemento.estadoVerificacaoEstrutural,
          `Abertura ${elemento.indiceAbertura}; vão e posição informados pelo usuário.`, elemento.memoriaCalculo,
          elemento.fonte, elemento.limitacoes),
        resultado('Área da seção', `${formatar(elemento.espessuraAdotada * elemento.altura)} m²`, 'GEOMETRIA', 'NAO_SE_APLICA',
          `Espessura ${formatar(elemento.espessuraAdotada)} m e altura ${formatar(elemento.altura)} m.`, 'A = b × h.',
          'Geometria derivada das dimensões calculadas da peça.', 'Área geométrica; não representa armadura ou capacidade resistente.'),
        resultado('Volume geométrico da peça', litros(elemento.comprimento * elemento.espessuraAdotada * elemento.altura),
          'QUANTITATIVO', 'NAO_SE_APLICA', `Comprimento ${formatar(elemento.comprimento)} m e seção calculada.`,
          `V = L × b × h = ${formatarMetrosCubicos(elemento.comprimento * elemento.espessuraAdotada * elemento.altura)} m³ × 1000 L/m³.`,
          'Geometria derivada das dimensões calculadas da peça.', 'Não inclui perdas, armadura, formas ou consumo comercial.'),
        ...resultadoConsumoMaterial(analise, 'Peça pré-moldada de concreto armado',
          `${elemento.tipoElemento === 'VERGA' ? 'Verga' : 'Contraverga'} ${elemento.indiceAbertura}`,
          'Consumo estimado da peça pré-moldada'),
        ...(elemento.solicitacao ? [resultado(elemento.tipoElemento === 'VERGA' ? 'Carga da alvenaria acima do vão' : 'Peso próprio da contraverga',
          elemento.solicitacao.aplicavel ? `${formatar(elemento.solicitacao.cargaCaracteristicaTotal ?? 0)} kN` : 'Não aplicável',
          'SOLICITACAO' as const, elemento.solicitacao.aplicavel ? 'NAO_VERIFICADO' : 'NAO_SE_APLICA',
          `Abertura ${elemento.indiceAbertura}; ${elemento.tipoElemento === 'VERGA' ? 'faixa de alvenaria acima da verga' : 'geometria e apoio contínuo da contraverga'}.`, elemento.solicitacao.memoriaCalculo,
          elemento.solicitacao.fonte, `${elemento.solicitacao.hipotese} ${elemento.solicitacao.limitacao}`)] : []),
        ...(elemento.tipoElemento === 'CONTRAVERGA' && elemento.solicitacao?.aplicavel ? [resultado('Pressão média na base',
          `${formatar(elemento.solicitacao.pesoPorArea ?? 0)} kN/m²`, 'SOLICITACAO' as const, 'NAO_VERIFICADO' as const,
          `Base da contraverga ${elemento.indiceAbertura}.`, elemento.solicitacao.memoriaCalculo,
          elemento.solicitacao.fonte, elemento.solicitacao.limitacao)] : []),
        ...(elemento.tipoElemento === 'VERGA' && elemento.solicitacao?.aplicavel ? [
          resultado('Reação lateral esquerda', `${formatar(elemento.solicitacao.reacaoEsquerda ?? 0)} kN`,
            'SOLICITACAO', 'NAO_VERIFICADO', `Lado esquerdo do vão ${elemento.indiceAbertura}.`,
            elemento.solicitacao.memoriaCalculo, elemento.solicitacao.fonte, elemento.solicitacao.limitacao),
          resultado('Reação lateral direita', `${formatar(elemento.solicitacao.reacaoDireita ?? 0)} kN`,
            'SOLICITACAO', 'NAO_VERIFICADO', `Lado direito do vão ${elemento.indiceAbertura}.`,
            elemento.solicitacao.memoriaCalculo, elemento.solicitacao.fonte, elemento.solicitacao.limitacao),
        ] : []),
      ],
    });
    vinculos.push({ origemId: `${elemento.tipoAbertura.toLowerCase()}-${elemento.indiceAbertura}`, destinoId: id, rotulo: 'gera elemento local' });
    if (elemento.tipoElemento === 'VERGA' && elemento.solicitacao?.aplicavel) {
      const centro = (elemento.inicioHorizontal + elemento.fimHorizontal) / 2;
      const painel = analise.distribuicaoEstrutural?.paineis.find((trecho) => centro >= trecho.inicio && centro <= trecho.fim);
      const paredeId = (analise.distribuicaoEstrutural?.quantidadePaineis ?? 1) > 1 && painel
        ? `painel-${painel.indice}` : 'parede';
      vinculos.push({ origemId: id, destinoId: paredeId, rotulo: 'distribui reações à alvenaria lateral' });
    }
  }
}

function posicionarRotulosDosPaineis(elementos: ElementoCena[]): void {
  const obstaculos = elementos.flatMap(caixasOcupadasPorElemento);
  const paineis = elementos.filter((elemento) => elemento.tipo === 'PAREDE');
  const candidatos = [15, 50, 85].flatMap((y) => [50, 25, 75].map((x) => ({ x, y })));
  const posicaoComum = candidatos.find((candidato) => paineis.every((painel) => {
    const larguraRotulo = Math.min(18, painel.posicao.largura * .8);
    const alturaRotulo = 5;
    const centroX = painel.posicao.x + painel.posicao.largura * candidato.x / 100;
    const centroY = painel.posicao.y + painel.posicao.altura * candidato.y / 100;
    const caixa = {
      x: centroX - larguraRotulo / 2, y: centroY - alturaRotulo / 2,
      largura: larguraRotulo, altura: alturaRotulo,
    };
    return !obstaculos.some((obstaculo) => retangulosSeInterceptam(caixa, obstaculo));
  }));
  for (const painel of paineis) {
    painel.posicaoRotulo = posicaoComum
      ? { ...posicaoComum, externo: false }
      : { x: 50, y: -8, externo: true };
  }
}

function caixasOcupadasPorElemento(elemento: ElementoCena): Array<{ x: number; y: number; largura: number; altura: number }> {
  if (elemento.tipo === 'ABERTURA') return [elemento.posicao];
  if (elemento.tipo !== 'VERGA' && elemento.tipo !== 'CONTRAVERGA') return [];

  const larguraRotulo = Math.max(elemento.posicao.largura, Math.min(16, 4 + elemento.rotulo.length * .65));
  const alturaRotulo = 3.5;
  const centroX = elemento.posicao.x + elemento.posicao.largura / 2;
  const y = elemento.tipo === 'VERGA'
    ? elemento.posicao.y - alturaRotulo - .5
    : elemento.posicao.y + elemento.posicao.altura + .5;
  return [{ x: centroX - larguraRotulo / 2, y, largura: larguraRotulo, altura: alturaRotulo }];
}

function retangulosSeInterceptam(a: { x: number; y: number; largura: number; altura: number },
  b: { x: number; y: number; largura: number; altura: number }): boolean {
  return a.x < b.x + b.largura && a.x + a.largura > b.x
    && a.y < b.y + b.altura && a.y + a.altura > b.y;
}

function adicionarVigas(elementos: ElementoCena[], vinculos: { origemId: string; destinoId: string; rotulo: string }[],
  parcelasCarga: CenaAnalise['parcelasCarga'], vigas: ResultadoViga[], quantidadePaineis: number, larguraPainel: number,
  configuracao: ConfiguracaoCena, analise: AnaliseGeometricaResponse): void {
  const possuiLaje = vigas[0].parcelasCarga.some((parcela) => parcela.codigo.startsWith('LAJE_'));
  if (possuiLaje) {
    const resultadosLaje: ResultadoCena[] = [];
    if (configuracao.areaLaje != null) resultadosLaje.push(resultado('Área de influência', `${formatar(configuracao.areaLaje)} m²`,
      'GEOMETRIA', 'NAO_SE_APLICA', 'Comprimento e largura informados para a laje.', 'A = comprimento × largura.',
      'Geometria informada pelo usuário.', 'Área de influência simplificada; não representa a geometria completa da laje.'));
    if (configuracao.areaLaje != null && configuracao.espessuraLaje != null) resultadosLaje.push(resultado(
      'Volume geométrico de concreto', litros(configuracao.areaLaje * configuracao.espessuraLaje), 'QUANTITATIVO', 'NAO_SE_APLICA',
      `Área ${formatar(configuracao.areaLaje)} m² e espessura ${formatar(configuracao.espessuraLaje)} m.`,
      `V = A × e = ${formatarMetrosCubicos(configuracao.areaLaje * configuracao.espessuraLaje)} m³ × 1000 L/m³.`,
      'Geometria informada pelo usuário.', 'Não inclui perdas, armadura, formas ou detalhamento executivo.'));
    resultadosLaje.push(...resultadoConsumoMaterial(analise, 'Concreto usinado bombeável C25',
      'Laje (faixa de influência)', 'Consumo estimado de concreto C25'));
    resultadosLaje.push(...vigas[0].parcelasCarga.filter((parcela) => parcela.codigo.startsWith('LAJE_')).map((parcela) =>
      resultado(parcela.descricao, `${formatar(parcela.valor)} ${parcela.unidade}`, 'SOLICITACAO', vigas[0].estadoVerificacaoEstrutural,
        'Dimensões, espessura/carga e uso da laje.', parcela.memoriaCalculo, '', vigas[0].limitacoes)));
    elementos.push({ id: 'laje', tipo: 'LAJE', rotulo: 'Laje', posicao: { x: 8, y: 2, largura: 84, altura: 12 }, resultados: resultadosLaje });
  }
  vigas.forEach((viga, indice) => {
    const vigaId = `viga-${indice + 1}`;
    const painelId = quantidadePaineis === 1 ? 'parede' : `painel-${indice + 1}`;
    elementos.push({ id: vigaId, tipo: 'VIGA', rotulo: `Viga ${indice + 1}`,
      rotuloCurto: quantidadePaineis >= 8 ? `V${indice + 1}` : undefined,
      posicao: { x: 8 + indice * larguraPainel, y: 70, largura: larguraPainel - .35, altura: 8 },
      resultados: resultadosViga(viga, indice + 1, analise) });
    vinculos.push({ origemId: painelId, destinoId: vigaId, rotulo: 'transfere peso' });
    if (possuiLaje) vinculos.push({ origemId: 'laje', destinoId: vigaId, rotulo: 'transfere carga' });
    parcelasCarga.push(...viga.parcelasCarga.map((parcela) => ({
      id: `carga-${indice + 1}-${parcela.codigo.toLowerCase()}`, origemId: parcela.codigo.startsWith('LAJE_') ? 'laje' : painelId,
      destinoId: vigaId, rotulo: `Painel ${indice + 1}: ${parcela.descricao}`, valor: `${formatar(parcela.valor)} ${parcela.unidade}`,
      natureza: parcela.natureza ?? 'NAO_INFORMADA' as const,
    })));
  });
}

function adicionarAberturas(elementos: ElementoCena[], vinculos: { origemId: string; destinoId: string; rotulo: string }[],
  configuracao: ConfiguracaoCena, analise: AnaliseGeometricaResponse, quantidadePaineis: number): void {
  const aberturas = (configuracao.aberturas ?? []).flatMap((abertura) =>
    Array.from({ length: abertura.quantidade }, () => ({ ...abertura, quantidade: 1 })));
  if (aberturas.length === 0) return;
  const larguraOcupada = aberturas.reduce((total, abertura) => total + abertura.largura, 0);
  const espacoLegado = Math.max(0, configuracao.comprimento - larguraOcupada) / (aberturas.length + 1);
  let inicioLegado = espacoLegado;
  aberturas.forEach((abertura, indice) => {
    const largura = abertura.largura / configuracao.comprimento * 84;
    const altura = abertura.altura / configuracao.altura * 50;
    const centroHorizontal = abertura.centroHorizontal ?? inicioLegado + abertura.largura / 2;
    const inicioMetros = centroHorizontal - abertura.largura / 2;
    const baseMetros = abertura.tipo === 'PORTA' ? 0 : abertura.distanciaPiso ?? (configuracao.altura - abertura.altura) / 2;
    const numero = indice + 1;
    const id = `${abertura.tipo.toLowerCase()}-${numero}`;
    elementos.push({ id, tipo: 'ABERTURA', rotulo: `${abertura.tipo === 'PORTA' ? 'Porta' : 'Janela'} ${numero}`,
      posicao: { x: 8 + inicioMetros / configuracao.comprimento * 84, y: 68 - (baseMetros + abertura.altura) / configuracao.altura * 50, largura, altura },
      resultados: [resultado('Área descontada', `${formatar(abertura.largura * abertura.altura)} m²`, 'GEOMETRIA', 'NAO_SE_APLICA',
        `${abertura.largura} × ${abertura.altura} m; centro em ${formatar(centroHorizontal)} m e base em ${formatar(baseMetros)} m.`,
        analise.memoriaCalculoAberturas, 'Geometria informada pelo usuário.',
        'A carga é uma estimativa preliminar; consulte a limitação geral do produto para o alcance da análise.'),
        resultado('Volume descontado', litros(abertura.largura * abertura.altura * configuracao.espessura), 'GEOMETRIA', 'NAO_SE_APLICA',
          `Área da abertura e espessura ${formatar(configuracao.espessura)} m.`,
          `V = largura × altura × espessura = ${formatarMetrosCubicos(abertura.largura * abertura.altura * configuracao.espessura)} m³ × 1000 L/m³.`,
          'Geometria informada pelo usuário.', 'Volume vazio descontado da parede; não é quantitativo de material.')],
    });
    vinculos.push({ origemId: id, destinoId: quantidadePaineis === 1 ? 'parede'
      : `painel-${Math.min(quantidadePaineis, Math.floor(centroHorizontal / (configuracao.comprimento / quantidadePaineis)) + 1)}`, rotulo: 'desconta área' });
    inicioLegado += abertura.largura + espacoLegado;
  });
}

function criarResultadosParede(configuracao: ConfiguracaoCena, analise: AnaliseGeometricaResponse,
  inicioPainel: number, fimPainel: number, painelIndividual: boolean,
  madeira?: ResultadoVedacaoMadeiraPainel | null): ResultadoCena[] {
  const comprimento = fimPainel - inicioPainel;
  const areaAberturasCalculadaNaTela = (configuracao.aberturas ?? []).reduce((total, abertura) => {
    const centro = abertura.centroHorizontal;
    if (centro == null) return total;
    const inicioAbertura = centro - abertura.largura / 2;
    const fimAbertura = centro + abertura.largura / 2;
    const larguraNoPainel = Math.max(0, Math.min(fimPainel, fimAbertura) - Math.max(inicioPainel, inicioAbertura));
    return total + larguraNoPainel * abertura.altura;
  }, 0);
  const areaLiquida = madeira ? madeira.areaTabuas
    : painelIndividual ? comprimento * configuracao.altura - areaAberturasCalculadaNaTela : analise.areaLiquida;
  const areaAberturas = madeira ? comprimento * configuracao.altura - madeira.areaTabuas : areaAberturasCalculadaNaTela;
  const proporcaoMaterial = analise.areaLiquida > 0 ? areaLiquida / analise.areaLiquida : 0;
  const quantidadeMaterial = madeira ? madeira.areaTabuas
    : painelIndividual ? analise.estimativaMaterial.quantidade * proporcaoMaterial : analise.estimativaMaterial.quantidade;
  return [
    resultado(painelIndividual ? 'Área líquida do painel' : 'Área líquida total', `${formatar(areaLiquida)} m²`, 'GEOMETRIA', 'NAO_SE_APLICA',
      `${formatar(comprimento)} × ${formatar(configuracao.altura)} m; ${formatar(areaAberturas)} m² de aberturas no trecho.`,
      painelIndividual ? 'Área bruta do painel menos a área das aberturas contidas no trecho.' : analise.memoriaCalculoAberturas,
      'Aberturas são descontadas da área bruta.', 'Geometria simplificada de uma única parede.'),
    resultado(madeira ? 'Volume geométrico do envelope' : 'Volume líquido', litros(areaLiquida * configuracao.espessura), 'GEOMETRIA', 'NAO_SE_APLICA',
      `Área líquida ${formatar(areaLiquida)} m² e espessura ${formatar(configuracao.espessura)} m.`,
      `V = A líquida × e = ${formatarMetrosCubicos(areaLiquida * configuracao.espessura)} m³ × 1000 L/m³.`,
      'Geometria calculada pela API.', madeira
        ? 'Envelope geométrico; o volume instalado de tábuas e mata-juntas aparece separadamente.'
        : 'Volume geométrico; não equivale ao volume comercial dos componentes.'),
    ...(madeira ? [
      resultado('Tábuas instaladas', `${formatar(madeira.areaTabuas)} m²`, 'QUANTITATIVO', 'NAO_SE_APLICA',
        `Painel de ${formatar(inicioPainel)} a ${formatar(fimPainel)} m.`, madeira.memoriaCalculo,
        madeira.fonte, madeira.limitacoes),
      resultado('Mata-juntas instaladas', `${formatar(madeira.metrosMataJuntas)} m`, 'QUANTITATIVO', 'NAO_SE_APLICA',
        'Trechos nas duas faces, fora dos vãos.', madeira.memoriaCalculo, madeira.fonte, madeira.limitacoes),
      resultado('Volume instalado da vedação', litros(madeira.volumeTotal), 'QUANTITATIVO', 'NAO_SE_APLICA',
        `Tábuas ${formatarMetrosCubicos(madeira.volumeTabuas)} m³ e mata-juntas ${formatarMetrosCubicos(madeira.volumeMataJuntas)} m³.`,
        madeira.memoriaCalculo, madeira.fonte, madeira.limitacoes),
      resultado('Peso próprio da vedação', `${formatar(madeira.pesoProprio)} kN`, 'SOLICITACAO', 'NAO_VERIFICADO',
        `Volume instalado ${formatarMetrosCubicos(madeira.volumeTotal)} m³.`, madeira.memoriaCalculo,
        madeira.fonte, madeira.limitacoes),
      resultado('Carga linear média do painel', `${formatar(madeira.cargaLinearMedia)} kN/m`, 'SOLICITACAO', 'NAO_VERIFICADO',
        `Peso ${formatar(madeira.pesoProprio)} kN / comprimento ${formatar(comprimento)} m.`,
        madeira.memoriaCalculo, madeira.fonte, madeira.limitacoes),
    ] : []),
    resultado('Material estimado', analise.estimativaMaterial.aplicavel
      ? `${formatar(quantidadeMaterial)} ${analise.estimativaMaterial.unidade}` : 'Não aplicável', 'QUANTITATIVO', 'NAO_SE_APLICA',
      configuracao.material, painelIndividual && !madeira
        ? `Rateio da estimativa total pela participação da área líquida do painel (${formatar(proporcaoMaterial * 100)}%).`
        : madeira?.memoriaCalculo ?? analise.estimativaMaterial.memoriaCalculo,
      analise.estimativaMaterial.componentes?.[0]?.fontePerda || 'Composição controlada.',
      analise.estimativaMaterial.aviso || analise.estimativaMaterial.motivoNaoAplicabilidade || 'Estimativa preliminar.'),
    ...analise.resultadosRegrasTecnicas
      .filter((regra) => regra.codigoRegra === 'CARGA_LINEAR_PAREDE_001'
        || (regra.codigoRegra === 'CARGA_LINEAR_MADEIRA_001' && !painelIndividual))
      .map((regra) => ({
        ...resultado(regra.nome, regra.valor === null ? 'Não aplicável' : `${formatar(regra.valor)} ${regra.unidade}`,
          'SOLICITACAO', regra.estadoVerificacaoEstrutural, regra.elementoAnalisado,
          regra.memoriaCalculo ?? regra.mensagem, regra.fonte, regra.limitacoes),
        aplicabilidade: regra.motivoAplicabilidade,
        confiabilidade: regra.confiabilidadeRegra,
        interpretacao: regra.interpretacao,
      })),
  ];
}

function resultadosViga(viga: ResultadoViga, indice: number, analise: AnaliseGeometricaResponse): ResultadoCena[] {
  const resultados: ResultadoCena[] = [
    resultado('Seção inicial', `${formatar(viga.largura)} × ${formatar(viga.alturaAdotada)} m`, 'GEOMETRIA', viga.estadoVerificacaoEstrutural,
      `Vão ${formatar(viga.vao)} m e fck ${formatar(viga.fck)} MPa.`, viga.memoriaCalculo, viga.fonte, viga.limitacoes),
    resultado('Área da seção', `${formatar(viga.largura * viga.alturaAdotada)} m²`, 'GEOMETRIA', 'NAO_SE_APLICA',
      `Largura ${formatar(viga.largura)} m e altura ${formatar(viga.alturaAdotada)} m.`, 'A = b × h.',
      'Geometria derivada da seção adotada.', 'Área geométrica; não representa capacidade resistente.'),
    resultado('Volume geométrico de concreto', litros(viga.largura * viga.alturaAdotada * viga.vao), 'QUANTITATIVO', 'NAO_SE_APLICA',
      `Seção adotada e vão ${formatar(viga.vao)} m.`,
      `V = b × h × L = ${formatarMetrosCubicos(viga.largura * viga.alturaAdotada * viga.vao)} m³ × 1000 L/m³.`, 'Geometria derivada da seção adotada.',
      'Não inclui perdas, armadura, formas ou detalhamento executivo.'),
    ...resultadoConsumoMaterial(analise, 'Concreto usinado bombeável C25', `Viga ${indice}`,
      'Consumo estimado de concreto C25'),
    resultado('Altura estimada antes do arredondamento', `${formatar(viga.alturaEstimadaSemArredondamento)} m`, 'GEOMETRIA', viga.estadoVerificacaoEstrutural,
      `Vão ${formatar(viga.vao)} m.`, viga.memoriaCalculo, viga.fonte, viga.limitacoes),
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
  return resultados;
}

function resultadosPilar(pilar: ResultadoPilar, paineis: number[], indice: number,
  analise: AnaliseGeometricaResponse): ResultadoCena[] {
  return [
    resultado('Seção preliminar', `${formatar(pilar.menorDimensao)} × ${formatar(pilar.maiorDimensao)} m`, 'GEOMETRIA', pilar.estadoVerificacaoEstrutural,
      `Painéis conectados: ${paineis.join(' e ')}.`, pilar.memoriaCalculo, pilar.fonte, pilar.limitacoes),
    resultado('Área teórica', `${formatar(pilar.areaTeorica)} m²`, 'GEOMETRIA', pilar.estadoVerificacaoEstrutural,
      `Altura livre ${formatar(pilar.alturaLivre)} m e posição ${pilar.posicao}.`, pilar.memoriaCalculo, pilar.fonte, pilar.limitacoes),
    resultado('Área adotada', `${formatar(pilar.areaAdotada)} m²`, 'GEOMETRIA', pilar.estadoVerificacaoEstrutural,
      `Coeficiente de posição ${formatar(pilar.coeficienteCorrecaoPosicao)} e γn ${formatar(pilar.coeficienteAdicionalGammaN)}.`, pilar.memoriaCalculo, pilar.fonte, pilar.limitacoes),
    resultado('Volume geométrico de concreto', litros(pilar.areaAdotada * pilar.alturaLivre), 'QUANTITATIVO', 'NAO_SE_APLICA',
      `Área adotada ${formatar(pilar.areaAdotada)} m² e altura livre ${formatar(pilar.alturaLivre)} m.`,
      `V = A × H = ${formatarMetrosCubicos(pilar.areaAdotada * pilar.alturaLivre)} m³ × 1000 L/m³.`,
      'Geometria derivada da seção adotada.', 'Não inclui perdas, armadura, formas ou detalhamento executivo.'),
    ...resultadoConsumoMaterial(analise, 'Concreto usinado bombeável C25', `Pilar ${indice}`,
      'Consumo estimado de concreto C25'),
    ...pilar.parcelasSolicitacao.map((parcela) => resultado(parcela.descricao, `${formatar(parcela.valorDeCalculo)} ${parcela.unidade}`, 'SOLICITACAO', pilar.estadoVerificacaoEstrutural,
      `${formatar(parcela.valorCaracteristico)} ${parcela.unidade} × ${formatar(parcela.coeficientePonderacao)}.`, pilar.memoriaCalculo, pilar.fonte, pilar.limitacoes)),
    resultado('Solicitação da viga', `${formatar(pilar.solicitacaoVigaDeCalculo)} kN`, 'SOLICITACAO', pilar.estadoVerificacaoEstrutural,
      `Reações dos painéis ${paineis.join(' e ')}.`, pilar.memoriaCalculo, pilar.fonte, pilar.limitacoes),
    resultado('Peso próprio do pilar', `${formatar(pilar.pesoProprioPilarCaracteristico)} kN`, 'SOLICITACAO', pilar.estadoVerificacaoEstrutural,
      `Altura livre ${formatar(pilar.alturaLivre)} m.`, pilar.memoriaCalculo, pilar.fonte, pilar.limitacoes),
    resultado('Solicitação total de cálculo', `${formatar(pilar.solicitacaoTotalDeCalculo)} kN`, 'SOLICITACAO', pilar.estadoVerificacaoEstrutural,
      'Reações das vigas conectadas e peso próprio.', pilar.memoriaCalculo, pilar.fonte, pilar.limitacoes),
  ];
}

function resultado(rotulo: string, valor: string, natureza: ResultadoCena['natureza'], estadoVerificacao: string,
  entrada: string, regra: string, fonte: string, limitacao: string,
  apresentacao: { ordem?: number; destaque?: ResultadoCena['destaque']; hipotese?: string } = {}): ResultadoCena {
  return {
    rotulo, valor, natureza, estadoVerificacao, grupo: grupoDoResultado(natureza),
    ordem: apresentacao.ordem ?? 100,
    destaque: apresentacao.destaque ?? 'COMPLEMENTAR',
    rastreabilidade: { entrada, regra, fonte, hipotese: apresentacao.hipotese ?? '', limitacao },
  };
}

function resultadoConsumoMaterial(analise: AnaliseGeometricaResponse, material: string, origem: string,
  rotulo: string): ResultadoCena[] {
  const total = analise.consolidacaoMateriais?.totais.find((item) => item.material === material && item.unidade === 'L');
  const parcela = total?.parcelas.find((item) => item.origem === origem);
  if (!parcela) return [];
  return [resultado(rotulo, formatarQuantidadeLitros(parcela.quantidade), 'QUANTITATIVO', 'NAO_SE_APLICA',
    `${origem}; parcela incluída no total de ${material} (${formatarQuantidadeLitros(total!.quantidade)}).`,
    parcela.memoriaCalculo, parcela.fonte, parcela.politicaPerdas)];
}

function grupoDoResultado(natureza: ResultadoCena['natureza']): GrupoResultadoCena {
  return ({
    GEOMETRIA: 'GEOMETRIA', QUANTITATIVO: 'QUANTITATIVOS',
    SOLICITACAO: 'ACOES_SOLICITACOES', VERIFICACAO: 'VERIFICACAO',
  } as const)[natureza];
}

function formatar(valor: number): string { return formatarNumeroResultado(valor); }
function formatarMetrosCubicos(valor: number): string {
  return Number(valor.toFixed(8)).toLocaleString('pt-BR', { maximumFractionDigits: 8 });
}
function formatarQuantidadeLitros(quantidade: number): string {
  return `${formatarNumeroResultado(quantidade)} L`;
}
function litros(volumeMetrosCubicos: number): string { return formatarQuantidadeLitros(volumeMetrosCubicos * 1000); }
