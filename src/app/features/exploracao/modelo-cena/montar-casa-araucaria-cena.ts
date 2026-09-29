import { AnaliseGeometricaResponse } from '../../../core/api/analise-geometrica.models';
import { formatarDimensoes } from '../../../shared/formatacao/dimensao-linear';
import { aplicarMatrizApresentacao } from './apresentacao-resultados';
import { ConfiguracaoCena } from './configuracao-cena';
import { criarResultadoCena as resultado, formatarResultado as formatar } from './criar-resultado-cena';
import { adicionarAberturasCena } from './montar-aberturas-cena';
import { CenaAnalise, ElementoCena, ResultadoCena } from './modelo-cena';
import { posicionarRotulosDosPaineis } from './posicionar-rotulos';
import { criarResultadosParede as montarResultadosParede } from './resultados-parede';
import { ConstrutorVinculosCena } from './construtor-vinculos-cena';

export function adaptarCasaAraucariaParaCena(configuracao: ConfiguracaoCena, analise: AnaliseGeometricaResponse): CenaAnalise {
	const casa = analise.casaAraucaria!;
	const elementos: ElementoCena[] = [];
	const vinculos = new ConstrutorVinculosCena();
	const parcelasCarga: CenaAnalise['parcelasCarga'] = [];
	const escala = (x: number) => 8 + x / configuracao.comprimento * 84;
	for (const painel of casa.paineis) {
		const id = `painel-${painel.indice}`;
		elementos.push({ id, tipo: 'PAREDE', rotulo: `Painel ${painel.indice}`,
			posicao: { x: escala(painel.inicioVedacao), y: 20,
				largura: Math.max(.5, (painel.fimVedacao - painel.inicioVedacao) / configuracao.comprimento * 84), altura: 46 },
			resultados: montarResultadosParede(configuracao, analise, painel.inicioVedacao, painel.fimVedacao,
				true, painel.vedacao) });
		vinculos.adicionar(id, `baldrame-${painel.indice}`, 'peso da vedação');
		parcelasCarga.push({ id: `vedacao-${painel.indice}`, origemId: id,
			destinoId: `baldrame-${painel.indice}`, rotulo: 'Peso próprio da vedação',
			valor: `${formatar(painel.vedacao.pesoProprio)} kN`, natureza: 'PERMANENTE' });
	}
	adicionarAberturasCena(elementos, vinculos, configuracao, analise, casa.paineis.length);
	posicionarRotulosDosPaineis(elementos);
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
			resultado('Dimensões da peça', formatarDimensoes(
				{ nome: 'Altura', metros: peca.tipo === 'PILAR' ? peca.altura : peca.alturaOuProfundidadeSecao },
				{ nome: 'Largura', metros: peca.larguraSecao },
				{ nome: peca.tipo === 'PILAR' ? 'Profundidade' : 'Comprimento', metros: peca.tipo === 'PILAR' ? peca.alturaOuProfundidadeSecao : peca.comprimento }),
				'GEOMETRIA', 'NAO_VERIFICADO', `Peça ${peca.tipo} ${peca.indice}.`,
				casa.inventarioEstrutura.memoriaCalculo, casa.inventarioEstrutura.fonte,
				casa.inventarioEstrutura.limitacoes, { hipotese: casa.hipotese }),
			resultado('Quantidade de peças', '1 un', 'QUANTITATIVO', 'NAO_SE_APLICA',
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
				parcela.natureza, parcela.memoriaCalculo, calculo.fonte, calculo.limitacoes)),
			...(calculo.resistenciaFlexao?.estado === 'CALCULADO_COMPARAVEL'
				&& calculo.resistenciaFlexao.cargaSolicitanteEquivalenteKN != null
				&& calculo.resistenciaFlexao.limiteCargaEquivalenteKN != null ? [
				resultado('Carga solicitante equivalente', `${formatar(calculo.resistenciaFlexao.cargaSolicitanteEquivalenteKN)} kN`,
					'SOLICITACAO', 'NAO_VERIFICADO', 'Carga equivalente uniformemente distribuída no vão.',
					calculo.memoriaCalculo, calculo.resistenciaFlexao.fonte, calculo.resistenciaFlexao.limitacoes),
				resultado('Limite de carga do perfil', `${formatar(calculo.resistenciaFlexao.limiteCargaEquivalenteKN)} kN`,
					'VERIFICACAO', calculo.resistenciaFlexao.secaoAtende ? 'ATENDIDO' : 'NAO_ATENDIDO',
					'Perfil interno de referência.', 'M_Rd convertido para força equivalente no mesmo vão.',
					calculo.resistenciaFlexao.fonte, calculo.resistenciaFlexao.limitacoes)] : []));
		if (peca.tipo === 'PILAR') resultados.push(resultado('Carga axial preliminar',
			`${formatar(casa.solicitacoes.cargasAxiaisPilares[peca.indice - 1])} kN`, 'SOLICITACAO',
			'NAO_VERIFICADO', 'Reações das vigas ligadas e peso próprio do esteio.',
			casa.solicitacoes.memoriaCalculo, casa.fonte, casa.solicitacoes.limitacoes));
		if (peca.tipo === 'PILAR') {
			const limite = casa.solicitacoes.limitesCargaPilares?.[peca.indice - 1];
			if (limite?.estado === 'CALCULADO_COMPARAVEL' && limite.cargaSolicitanteKN != null
				&& limite.limiteResistenteKN != null) {
				resultados.push(resultado('Carga solicitante do esteio', `${formatar(limite.cargaSolicitanteKN)} kN`,
					'SOLICITACAO', 'NAO_VERIFICADO', 'Combinação de cargas no apoio.',
					'N_d = 1,3G + 1,4Q.', limite.fonte, limite.limitacoes));
				resultados.push(resultado('Limite da seção do perfil', `${formatar(limite.limiteResistenteKN)} kN`,
					'VERIFICACAO', limite.capacidadeSuficiente ? 'ATENDIDO' : 'NAO_ATENDIDO',
					'Compressão paralela às fibras; perfil interno C14.', 'N_c,Rd = A × f_c0,d.', limite.fonte, limite.limitacoes));
			}
		}
		elementos.push({ id, tipo, rotulo: `${peca.tipo === 'PILAR' ? 'Esteio' : peca.tipo === 'BALDRAME' ? 'Baldrame' : 'Frechal'} ${peca.indice}`,
			posicao: { x, y: peca.tipo === 'PILAR' ? 20 : peca.tipo === 'BALDRAME' ? 66 : 15,
				largura: Math.max(.7, largura), altura: peca.tipo === 'PILAR' ? 46 : 4 }, resultados });
		if (calculo) {
			vinculos.adicionar(id, `pilar-${peca.indice}`, 'reação no apoio A');
			vinculos.adicionar(id, `pilar-${peca.indice + 1}`, 'reação no apoio B');
		}
	}
	if (casa.pisoSuperior) {
		const piso = casa.pisoSuperior;
		const limitesBarrotes = piso.barrotes.map((barrote) => barrote.solicitacao.resistenciaFlexao)
			.filter((resistencia) => resistencia?.estado === 'CALCULADO_COMPARAVEL'
				&& resistencia.cargaSolicitanteEquivalenteKN != null
				&& resistencia.limiteCargaEquivalenteKN != null);
		const pisoComparavel = limitesBarrotes.length === piso.barrotes.length && limitesBarrotes.length > 0;
		const cargaPiso = limitesBarrotes.reduce((total, resistencia) => total + resistencia!.cargaSolicitanteEquivalenteKN!, 0);
		const limitePiso = limitesBarrotes.reduce((total, resistencia) => total + resistencia!.limiteCargaEquivalenteKN!, 0);
		elementos.push({ id: 'piso-superior', tipo: 'LAJE', rotulo: 'Laje/piso superior de madeira', rotuloCurto: 'Laje/piso',
			posicao: { x: 8, y: 1, largura: 84, altura: 8 }, resultados: [
			resultado('Dimensões do piso', formatarDimensoes(
				{ nome: 'Altura', metros: piso.espessuraAssoalho }, { nome: 'Largura', metros: piso.profundidade },
				{ nome: 'Comprimento', metros: piso.area / piso.profundidade }), 'GEOMETRIA', 'NAO_SE_APLICA',
				'Assoalho superior: espessura × profundidade × comprimento da parede.', piso.memoriaCalculo, piso.fonte, piso.limitacoes),
			resultado('Tábuas de assoalho', `${Math.ceil(piso.profundidade / .3)} un`, 'QUANTITATIVO', 'NAO_SE_APLICA',
				'Módulo provisório de 0,30 m na profundidade.', 'Quantidade = teto(profundidade / 0,30 m).', piso.fonte, piso.limitacoes),
			resultado('Peso próprio', `${formatar(piso.pesoAssoalhoPorArea)} kN/m²`, 'SOLICITACAO', 'NAO_VERIFICADO',
				'Espessura e peso específico da madeira.', piso.memoriaCalculo, piso.fonte, piso.limitacoes),
			resultado('Sobrecarga de uso', `${formatar(piso.sobrecargaUsoPorArea)} kN/m²`, 'SOLICITACAO', 'NAO_VERIFICADO',
				'Tipo de uso selecionado.', piso.memoriaCalculo, piso.fonte, piso.limitacoes),
			...(pisoComparavel ? [
				resultado('Carga solicitante de cálculo', `${formatar(cargaPiso)} kN`, 'SOLICITACAO', 'NAO_VERIFICADO',
					'Soma das faixas tributárias dos barrotes.', 'Σ das cargas solicitantes equivalentes dos barrotes.',
					limitesBarrotes[0]!.fonte, limitesBarrotes[0]!.limitacoes),
				resultado('Limite de carga do piso', `${formatar(limitePiso)} kN`, 'VERIFICACAO',
					limitePiso >= cargaPiso ? 'ATENDIDO' : 'NAO_ATENDIDO', 'Soma dos perfis internos dos barrotes.',
					'Σ dos limites equivalentes dos barrotes que trabalham em paralelo.',
					limitesBarrotes[0]!.fonte, limitesBarrotes[0]!.limitacoes),
			] : []),
		] });
		for (const barrote of piso.barrotes) {
			const id = `barrote-${barrote.indice}`;
			const solicitacao = barrote.solicitacao;
			elementos.push({ id, tipo: 'VIGA', rotulo: `Barrote superior ${barrote.indice}`,
				posicao: { x: escala(barrote.posicaoHorizontal) - 1.1, y: 10, largura: 2.2, altura: 5 }, resultados: [
					resultado('Dimensões do barrote', formatarDimensoes(
						{ nome: 'Altura', metros: solicitacao.altura }, { nome: 'Largura', metros: solicitacao.largura },
						{ nome: 'Comprimento', metros: solicitacao.vao }),
						'GEOMETRIA', 'NAO_VERIFICADO', `Faixa tributária ${formatar(barrote.larguraTributaria)} m.`,
						piso.memoriaCalculo, piso.fonte, piso.limitacoes),
					resultado('Quantidade de peças', '1 un', 'QUANTITATIVO', 'NAO_SE_APLICA',
						'Seção e profundidade do piso.', 'Um barrote corresponde a uma peça geométrica.', piso.fonte, piso.limitacoes),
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
					...(solicitacao.resistenciaFlexao?.estado === 'CALCULADO_COMPARAVEL'
						&& solicitacao.resistenciaFlexao.cargaSolicitanteEquivalenteKN != null
						&& solicitacao.resistenciaFlexao.limiteCargaEquivalenteKN != null ? [
						resultado('Carga solicitante equivalente', `${formatar(solicitacao.resistenciaFlexao.cargaSolicitanteEquivalenteKN)} kN`,
							'SOLICITACAO', 'NAO_VERIFICADO', 'Carga equivalente uniformemente distribuída no vão.',
							solicitacao.memoriaCalculo, solicitacao.resistenciaFlexao.fonte, solicitacao.resistenciaFlexao.limitacoes),
						resultado('Limite de carga do perfil', `${formatar(solicitacao.resistenciaFlexao.limiteCargaEquivalenteKN)} kN`,
							'VERIFICACAO', solicitacao.resistenciaFlexao.secaoAtende ? 'ATENDIDO' : 'NAO_ATENDIDO',
							'Perfil interno de referência.', 'M_Rd convertido para força equivalente no mesmo vão.',
							solicitacao.resistenciaFlexao.fonte, solicitacao.resistenciaFlexao.limitacoes)] : []),
				] });
			vinculos.adicionar('piso-superior', id, 'carga tributária');
			vinculos.adicionar(id, `frechal-${barrote.indicePainel}`, 'reação nesta parede');
		}
	}
	elementos.forEach(aplicarMatrizApresentacao);
	return { elementos, vinculos: vinculos.listar(), parcelasCarga, elementoInicialSelecionadoId: 'painel-1' };
}

