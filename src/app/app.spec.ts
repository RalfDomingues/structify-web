import { TestBed } from '@angular/core/testing';
import { of, Subject, throwError } from 'rxjs';

import { App } from './app';
import { analiseGeometricaServiceMock, prepararAppTeste } from './suporte-testes-app';

describe('App', () => {
  beforeEach(prepararAppTeste);
  afterEach(() => vi.clearAllMocks());

  it('should create the app', () => {
    const fixture = TestBed.createComponent(App);
    const app = fixture.componentInstance;
    expect(app).toBeTruthy();
  });

  it('deve exibir a página inicial do Structify', async () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    await fixture.whenStable();

    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector('h1')?.textContent).toContain('Configure. Visualize. Compreenda.');
    expect(compiled.querySelector('.ajuda-pagina')).toBeNull();
    expect(compiled.textContent).toContain('Análise preliminar de paredes');
    expect(compiled.querySelector<HTMLFormElement>('.fluxo-analise')?.noValidate).toBe(true);
  });

  it('deve iniciar seções opcionais fechadas e abri-las ao carregar o cenário', async () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    await fixture.whenStable();
    const compiled = fixture.nativeElement as HTMLElement;
    const secoes = compiled.querySelectorAll<HTMLDetailsElement>('.secao-objeto');

    expect(secoes[0].open).toBe(false);
    expect(secoes[1].open).toBe(false);
    expect(secoes[2].open).toBe(false);

    const botao = Array.from(compiled.querySelectorAll<HTMLButtonElement>('button'))
      .find((elemento) => elemento.textContent?.includes('Carregar fachada de exemplo'));
    botao?.click();
    fixture.detectChanges();

    expect(secoes[0].open).toBe(true);
    expect(secoes[1].open).toBe(true);
    expect(secoes[2].open).toBe(true);
    expect(compiled.querySelector('.viga-visual')).toBeTruthy();
  });

  it('deve permitir espessura livre e alertar quando divergir do material', async () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    await fixture.whenStable();
    const app = fixture.componentInstance as any;
    const compiled = fixture.nativeElement as HTMLElement;
    const campoEspessura = compiled.querySelectorAll<HTMLInputElement>('.fluxo-analise input')[2];

    campoEspessura.value = '13';
    campoEspessura.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    expect(campoEspessura.readOnly).toBe(false);
    expect(app.formularioDimensoes.controls.espessura.value).toBe(13);
    expect(app.formularioDimensoes.controls.unidadeEspessura.value).toBe('cm');
    expect(compiled.textContent).toContain('Blocos e argamassa usam a composição SINAPI');

    app.formularioDimensoes.patchValue({ codigoMaterial: 'TABUA_E_MATA_JUNTA', espessura: 15 });
    fixture.detectChanges();

    expect(compiled.textContent).toContain('A espessura informada ajusta proporcionalmente a bitola das peças');
    expect(compiled.textContent).not.toContain('A espessura de referência deste modelo é 10 cm');
  });

  it('deve ignorar resposta da analise iniciada antes de uma edicao', async () => {
    const resposta = new Subject<any>();
    analiseGeometricaServiceMock.analisar.mockReturnValue(resposta.asObservable());
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    await fixture.whenStable();
    const app = fixture.componentInstance as any;
    app.formularioDimensoes.patchValue({ comprimento: 4, altura: 3, espessura: 9, codigoMaterial: 'BLOCO_CERAMICO' });
    app.analisarParede();
    app.formularioDimensoes.patchValue({ comprimento: 5 });
    resposta.next({ area: 12 });

    expect(app.resultadoAnalise()).toBeNull();
    expect(app.enviandoAnalise()).toBe(false);
  });

  it('deve manter o resultado da analise mais recente quando respostas chegam fora de ordem', async () => {
    const primeira = new Subject<any>();
    const segunda = new Subject<any>();
    analiseGeometricaServiceMock.analisar
      .mockReturnValueOnce(primeira.asObservable())
      .mockReturnValueOnce(segunda.asObservable());
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    await fixture.whenStable();
    const app = fixture.componentInstance as any;
    app.formularioDimensoes.patchValue({ comprimento: 4, altura: 3, espessura: 9, codigoMaterial: 'BLOCO_CERAMICO' });
    app.analisarParede();
    app.analisarParede();
    segunda.next({ area: 12 });
    primeira.next({ area: 99 });

    expect(app.resultadoAnalise().area).toBe(12);
  });

  it('deve enviar dimensões e exibir área e volume calculados', async () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    await fixture.whenStable();

    const compiled = fixture.nativeElement as HTMLElement;
    const inputs = compiled.querySelectorAll<HTMLInputElement>('.fluxo-analise input');
    inputs[0].value = '4';
    inputs[0].dispatchEvent(new Event('input'));
    inputs[1].value = '3';
    inputs[1].dispatchEvent(new Event('input'));
    inputs[2].value = '9';
    inputs[2].dispatchEvent(new Event('input'));

    compiled.querySelector<HTMLButtonElement>('button[type="submit"]')?.click();
    fixture.detectChanges();
    await fixture.whenStable();

    expect(analiseGeometricaServiceMock.analisar).toHaveBeenCalledWith({
      comprimento: 4,
      altura: 3,
      espessura: 0.09,
      codigoMaterial: 'BLOCO_CERAMICO',
      aberturas: [],
      viga: null,
    });
    expect(compiled.textContent).toContain('12,00 m²');
    expect(compiled.textContent).toContain('1.800,00 L');
    expect(compiled.textContent).toContain('Bloco cerâmico 9 x 19 x 19 cm');
    expect(compiled.textContent).toContain('336');
    expect(compiled.textContent).toContain('Argamassa de assentamento');
    expect(compiled.textContent).not.toContain('Perdas de blocos já consideradas pelo SINAPI · acréscimo adicional do Structify: 0%');
    expect(compiled.textContent).not.toContain('Perda de material não confirmada para este componente');
    expect(compiled.textContent).not.toContain('Ver política de perda de material');
    expect(compiled.textContent).toContain('Configuração com ressalvas');
    expect(compiled.textContent).toContain('A viga foi calculada como um único trecho preliminar, mas não possui pilares configurados para materializar seus apoios.');
    expect(compiled.textContent).not.toContain('Verificação estrutural: NÃO VERIFICADO');
    expect(compiled.textContent).not.toContain('Recomendações técnicas');
    expect(compiled.textContent).not.toContain('Nenhuma recomendação técnica foi retornada.');
    expect(compiled.textContent).not.toContain('Como interpretar estes resultados');
    expect(compiled.textContent).toContain('Ação linear preliminar da parede sobre eventual viga');
  expect(compiled.textContent).toContain('2,10 kN/m');
    expect(compiled.textContent).toContain('ABNT NBR 6120:2019');
    expect(compiled.textContent).not.toContain('Referências atuais relacionadas:');
    expect(compiled.textContent).toContain('Viga biapoiada de concreto armado');
    expect(compiled.textContent).toContain('6,60 kN·m');
    expect(compiled.textContent).toContain('Carga característica total sobre a viga');
    expect(compiled.textContent).toContain('Foram somadas somente as parcelas presentes nesta análise: Peso próprio da viga.');
    expect(compiled.textContent).not.toContain('Peso próprio da viga e Carga distribuída da laje');
    expect(compiled.textContent).toContain('Refere-se somente ao peso da própria viga de concreto');
    expect(compiled.textContent).toContain('não representa, isoladamente, a carga total de um pilar');
    expect(compiled.querySelector<HTMLElement>('.parede-visual')?.style.aspectRatio).toBe('4 / 3');
  });

  it('deve exibir totais de materiais com origem e separar volume sem composição', async () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    await fixture.whenStable();
    const app = fixture.componentInstance as any;
    app.formularioDimensoes.patchValue({ comprimento: 4, altura: 3, espessura: 9, codigoMaterial: 'BLOCO_CERAMICO' });
    app.analisarParede();
    await fixture.whenStable();
    app.resultadoAnalise.set({
      ...app.resultadoAnalise(),
      consolidacaoMateriais: {
        totais: [{ material: 'Argamassa de assentamento de peças 1:2:9', unidade: 'L', quantidade: 2.6,
          parcelas: [{ origem: 'Verga 1', quantidade: 2.6, memoriaCalculo: '2 m × 1,3 L/m',
            fonte: 'SINAPI 105037', politicaPerdas: 'Perda incorporada no coeficiente.' }] },
          { material: 'Concreto usinado bombeável C25', unidade: 'L', quantidade: 1640.42572,
            parcelas: [{ origem: 'Viga 1', quantidade: 758.02572,
              memoriaCalculo: 'Volume geométrico × 1,103 × 1000.', fonte: 'SINAPI', politicaPerdas: '10,3% incorporados.' },
            { origem: 'Laje (faixa de influência)', quantidade: 882.4,
              memoriaCalculo: '0,8 m³ × 1,103 × 1000 L/m³.', fonte: 'SINAPI', politicaPerdas: '10,3% incorporados.' }] }],
        volumesSemComposicao: [{ elemento: 'Viga 1', volume: 0.2, memoriaCalculo: 'Volume apenas geométrico.' }],
        limitacao: 'Não equivale a consumo comercial.',
      },
    });
    fixture.detectChanges();

    const texto = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(texto).toContain('Montante consolidado por material');
    expect(texto).toContain('Argamassa de assentamento de peças 1:2:9');
    expect(texto).toContain('Verga 1');
    expect(texto).toContain('1.640,43 L');
    expect(texto).toContain('200,00 L');
    const lista = (fixture.nativeElement as HTMLElement).querySelector('.lista-materiais-consolidados');
    expect(lista?.querySelector('.parcelas-materiais-visiveis')).toBeNull();
    const memoriaConcreto = lista?.querySelector('article:last-child details') as HTMLDetailsElement;
    expect(memoriaConcreto.open).toBe(false);
    expect(memoriaConcreto.textContent).toContain('Viga 1: 758,03 L');
    expect(memoriaConcreto.textContent).toContain('Laje (faixa de influência): 882,40 L');
    expect(texto).toContain('Volumes estruturais ainda sem composição de consumo');
    expect(texto).toContain('Não equivale a consumo comercial.');
  });

  it.each([
    {
      estado: 'CONFIGURACAO_COERENTE',
      titulo: 'Configuração coerente',
      resumo: 'Nenhum impedimento foi encontrado pelos critérios implementados e aplicáveis a este cenário. Isso não representa aprovação estrutural.',
      classe: 'avaliacao-coerente',
      impedimentos: [],
      ressalvas: [],
    },
    {
      estado: 'CONFIGURACAO_INADEQUADA',
      titulo: 'Configuração inadequada',
      resumo: 'Existem impedimentos que precisam ser corrigidos.',
      classe: 'avaliacao-inadequada',
      impedimentos: ['Janela 1 atravessa uma junta de painéis e precisa ser movida.'],
      ressalvas: [],
    },
  ])('deve apresentar o estado $estado e sua orientação na interface', async (avaliacao) => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    await fixture.whenStable();
    const app = fixture.componentInstance as any;
    app.formularioDimensoes.patchValue({
      comprimento: 4, altura: 3, espessura: 9, codigoMaterial: 'BLOCO_CERAMICO',
    });
    app.analisarParede();
    await fixture.whenStable();

    const resultado = app.resultadoAnalise();
    app.resultadoAnalise.set({
      ...resultado,
      avaliacaoConfiguracao: {
        ...avaliacao,
        criteriosAtendidos: ['Geometria da parede calculada.'],
      },
    });
    fixture.detectChanges();

    const painel = (fixture.nativeElement as HTMLElement).querySelector(`.avaliacao-configuracao.${avaliacao.classe}`);
    expect(painel?.textContent).toContain(avaliacao.titulo);
    expect(painel?.textContent).toContain(avaliacao.resumo);
    if (avaliacao.impedimentos.length > 0) {
      expect(painel?.textContent).toContain('Itens para correção ou revisão');
      expect(painel?.textContent).toContain(avaliacao.impedimentos[0]);
    }
  });

  it('deve converter unidades selecionadas para metros antes do envio', async () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    await fixture.whenStable();
    const app = fixture.componentInstance as any;

    app.formularioDimensoes.patchValue({
      comprimento: 400,
      unidadeComprimento: 'cm',
      altura: 3000,
      unidadeAltura: 'mm',
      espessura: 0.13,
      unidadeEspessura: 'm',
      codigoMaterial: 'BLOCO_CERAMICO',
    });
    app.analisarParede();

    expect(analiseGeometricaServiceMock.analisar).toHaveBeenCalledWith({
      comprimento: 4,
      altura: 3,
      espessura: 0.13,
      codigoMaterial: 'BLOCO_CERAMICO',
      aberturas: [],
      viga: null,
    });
  });

  it('deve enviar aberturas informadas na análise', async () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    await fixture.whenStable();

    const compiled = fixture.nativeElement as HTMLElement;
    const botaoAdicionarPorta = Array.from(compiled.querySelectorAll<HTMLButtonElement>('button')).find((botao) =>
      botao.textContent?.includes('Adicionar porta'),
    );
    botaoAdicionarPorta?.click();
    fixture.detectChanges();
    const app = fixture.componentInstance as any;
    app.aberturas.at(0).patchValue({ unidadeLargura: 'cm', unidadeAltura: 'mm' });

    const inputsParede = compiled.querySelectorAll<HTMLInputElement>('.grade-dimensoes > .campo-medida input');
    inputsParede[0].value = '4';
    inputsParede[0].dispatchEvent(new Event('input'));
    inputsParede[1].value = '3';
    inputsParede[1].dispatchEvent(new Event('input'));
    inputsParede[2].value = '9';
    inputsParede[2].dispatchEvent(new Event('input'));
    const inputsAbertura = compiled.querySelectorAll<HTMLInputElement>('.linha-abertura input');
    inputsAbertura[0].value = '80';
    inputsAbertura[0].dispatchEvent(new Event('input'));
    inputsAbertura[1].value = '2100';
    inputsAbertura[1].dispatchEvent(new Event('input'));
    compiled.querySelector<HTMLButtonElement>('button[type="submit"]')?.click();
    fixture.detectChanges();
    await fixture.whenStable();

    expect(analiseGeometricaServiceMock.analisar).toHaveBeenCalledWith({
      comprimento: 4,
      altura: 3,
      espessura: 0.09,
      codigoMaterial: 'BLOCO_CERAMICO',
      aberturas: [
        {
          tipo: 'PORTA',
          largura: 0.8,
          altura: 2.1,
          quantidade: 1,
          centroHorizontal: expect.any(Number),
          distanciaPiso: 0,
        },
      ],
      viga: null,
    });
    expect(compiled.querySelectorAll('.porta-visual')).toHaveLength(1);
  });

  it.each([
    {
      nome: 'uma porta', material: 'BLOCO_CERAMICO',
      entradas: [{ tipo: 'PORTA', largura: 80, unidadeLargura: 'cm', altura: 2100, unidadeAltura: 'mm', quantidade: 1 }],
      esperado: [{ tipo: 'PORTA', largura: 0.8, altura: 2.1, quantidade: 1 }],
    },
    {
      nome: 'uma janela', material: 'BLOCO_CONCRETO',
      entradas: [{ tipo: 'JANELA', largura: 1.2, unidadeLargura: 'm', altura: 100, unidadeAltura: 'cm', quantidade: 1 }],
      esperado: [{ tipo: 'JANELA', largura: 1.2, altura: 1, quantidade: 1 }],
    },
    {
      nome: 'uma porta e uma janela', material: 'TABUA_E_MATA_JUNTA',
      entradas: [
        { tipo: 'PORTA', largura: 800, unidadeLargura: 'mm', altura: 2.1, unidadeAltura: 'm', quantidade: 1 },
        { tipo: 'JANELA', largura: 120, unidadeLargura: 'cm', altura: 1000, unidadeAltura: 'mm', quantidade: 1 },
      ],
      esperado: [
        { tipo: 'PORTA', largura: 0.8, altura: 2.1, quantidade: 1 },
        { tipo: 'JANELA', largura: 1.2, altura: 1, quantidade: 1 },
      ],
    },
    {
      nome: 'várias portas e janelas', material: 'BLOCO_CERAMICO',
      entradas: [
        { tipo: 'PORTA', largura: 0.8, unidadeLargura: 'm', altura: 2.1, unidadeAltura: 'm' },
        { tipo: 'PORTA', largura: 0.8, unidadeLargura: 'm', altura: 2.1, unidadeAltura: 'm' },
        { tipo: 'JANELA', largura: 1.2, unidadeLargura: 'm', altura: 1, unidadeAltura: 'm' },
        { tipo: 'JANELA', largura: 1.2, unidadeLargura: 'm', altura: 1, unidadeAltura: 'm' },
      ],
      esperado: [
        { tipo: 'PORTA', largura: 0.8, altura: 2.1, quantidade: 1 },
        { tipo: 'PORTA', largura: 0.8, altura: 2.1, quantidade: 1 },
        { tipo: 'JANELA', largura: 1.2, altura: 1, quantidade: 1 },
        { tipo: 'JANELA', largura: 1.2, altura: 1, quantidade: 1 },
      ],
    },
    {
      nome: 'portas com tamanhos diferentes', material: 'BLOCO_CONCRETO',
      entradas: [
        { tipo: 'PORTA', largura: 80, unidadeLargura: 'cm', altura: 210, unidadeAltura: 'cm', quantidade: 1 },
        { tipo: 'PORTA', largura: 1200, unidadeLargura: 'mm', altura: 2400, unidadeAltura: 'mm', quantidade: 1 },
      ],
      esperado: [
        { tipo: 'PORTA', largura: 0.8, altura: 2.1, quantidade: 1 },
        { tipo: 'PORTA', largura: 1.2, altura: 2.4, quantidade: 1 },
      ],
    },
  ])('deve montar corretamente o cenário $nome', async ({ material, entradas, esperado }) => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    await fixture.whenStable();
    const app = fixture.componentInstance as any;
    app.formularioDimensoes.patchValue({
      comprimento: 8, unidadeComprimento: 'm', altura: 3, unidadeAltura: 'm',
      espessura: 9, unidadeEspessura: 'cm', codigoMaterial: material,
    });
    for (const entrada of entradas) {
      app.adicionarAbertura(entrada.tipo);
      app.aberturas.at(app.aberturas.length - 1).patchValue(entrada);
    }

    app.analisarParede();

    const payload = analiseGeometricaServiceMock.analisar.mock.calls.at(-1)?.[0];
    expect(payload).toEqual(expect.objectContaining({
      comprimento: 8, altura: 3, espessura: 0.09, codigoMaterial: material, viga: null,
    }));
    expect(payload.aberturas).toEqual(esperado.map((abertura) => expect.objectContaining(abertura)));
    expect(payload.aberturas).toEqual(expect.arrayContaining([
      expect.objectContaining({ centroHorizontal: expect.any(Number), distanciaPiso: expect.any(Number) }),
    ]));
    expect(app.aberturasParaVisualizacao()).toHaveLength(esperado.length);
  });

  it('deve exibir mensagem de erro de negocio retornada pela API', async () => {
    analiseGeometricaServiceMock.analisar.mockReturnValue(
      throwError(() => ({
        error: {
          mensagem: 'A área total de aberturas não pode ser maior que a área da parede',
          campos: [],
        },
      })),
    );

    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    await fixture.whenStable();

    const compiled = fixture.nativeElement as HTMLElement;
    const inputs = compiled.querySelectorAll<HTMLInputElement>('.fluxo-analise input');
    inputs[0].value = '2';
    inputs[0].dispatchEvent(new Event('input'));
    inputs[1].value = '2';
    inputs[1].dispatchEvent(new Event('input'));
    inputs[2].value = '15';
    inputs[2].dispatchEvent(new Event('input'));

    compiled.querySelector<HTMLButtonElement>('button[type="submit"]')?.click();
    fixture.detectChanges();
    await fixture.whenStable();

    expect(compiled.textContent).toContain('A área total de aberturas não pode ser maior que a área da parede');
  });

	 it('deve reunir todas as mensagens de validação de campos retornadas pela API', async () => {
		analiseGeometricaServiceMock.analisar.mockReturnValue(
			throwError(() => ({
				error: {
					mensagem: 'Dados inválidos',
					campos: [
						{ campo: 'viga.largura', mensagem: 'A largura da viga deve ser maior que zero' },
						{ campo: 'pilar.alturaLivre', mensagem: 'A altura livre do pilar deve ser maior que zero' },
					],
				},
			})),
		);
		const fixture = TestBed.createComponent(App);
		fixture.detectChanges();
		await fixture.whenStable();
		const app = fixture.componentInstance as any;
		app.formularioDimensoes.patchValue({
			comprimento: 4, altura: 3, espessura: 9, codigoMaterial: 'BLOCO_CERAMICO',
		});

		app.analisarParede();
		fixture.detectChanges();
		await fixture.whenStable();

		expect(app.mensagemAnalise()).toBe(
			'A largura da viga deve ser maior que zero A altura livre do pilar deve ser maior que zero',
		);
		const painel = (fixture.nativeElement as HTMLElement).querySelector('.avaliacao-configuracao.avaliacao-inadequada');
		expect(painel?.textContent).toContain('Configuração inadequada');
		expect(painel?.textContent).toContain('A largura da viga deve ser maior que zero');
	});

	it('deve usar mensagem segura quando a falha da API não segue o contrato', async () => {
		analiseGeometricaServiceMock.analisar.mockReturnValue(throwError(() => new Error('socket encerrado')));
		const fixture = TestBed.createComponent(App);
		fixture.detectChanges();
		await fixture.whenStable();
		const app = fixture.componentInstance as any;
		app.formularioDimensoes.patchValue({
			comprimento: 4, altura: 3, espessura: 9, codigoMaterial: 'BLOCO_CERAMICO',
		});

		app.analisarParede();
		fixture.detectChanges();
		await fixture.whenStable();

		expect(app.mensagemAnalise()).toBe(
			'Não foi possível calcular a análise. Verifique se a API está disponível.',
		);
	});

  it('deve carregar um cenário de demonstração completo', async () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    await fixture.whenStable();
    const app = fixture.componentInstance as any;

    app.carregarCenarioDemonstracao();

    expect(app.formularioDimensoes.getRawValue()).toEqual(
      expect.objectContaining({
        comprimento: 8,
        altura: 2.8,
        espessura: 9,
        codigoMaterial: 'BLOCO_CERAMICO',
      }),
    );
    expect(app.aberturas).toHaveLength(3);
    expect(app.aberturas.at(0).getRawValue()).toEqual(
      expect.objectContaining({ tipo: 'JANELA', largura: 1.2, altura: 1.2 }),
    );
    expect(app.aberturas.at(1).getRawValue()).toEqual(
      expect.objectContaining({ tipo: 'PORTA', largura: 0.9, altura: 2.1 }),
    );
    expect(app.aberturas.at(2).getRawValue()).toEqual(
      expect.objectContaining({ tipo: 'JANELA', largura: 1.2, altura: 1.2 }),
    );
    expect(app.aberturas.controls.map((abertura: any) => abertura.get('centroHorizontal').value)).toEqual([
      1.775, 4.697, 6.3,
    ]);
    expect(app.mensagemConflitoAberturas()).toBe('');
    expect(app.mensagemAnalise()).toContain('Cenário carregado');
  });

  it('mantém o exemplo de fachada no fluxo de parede única', async () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    await fixture.whenStable();
    const app = fixture.componentInstance as any;
    const pagina = fixture.nativeElement as HTMLElement;
    const botoes = Array.from(pagina.querySelectorAll<HTMLButtonElement>('button'));
    const fachada = botoes.find(botao => botao.textContent?.includes('Carregar fachada de exemplo'))!;

    fachada.click();
    expect(app.casa()).toBeNull();
    expect(app.criarSnapshotAtual().schemaVersion).toBe(1);
    expect(botoes.some(botao => botao.textContent?.includes('Criar casa 3D de exemplo'))).toBe(true);
  });

  it('analisa todas as paredes do exemplo 3D e preserva os resultados ao trocar de aba', async () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    await fixture.whenStable();
    const app = fixture.componentInstance as any;
    app.carregarModelo3dDemonstracao();
    expect(app.criarSnapshotAtual().schemaVersion).toBe(3);
    expect(app.paredesAdicionais()).toHaveLength(6);
    expect(app.formularioDimensoes.controls.viga.controls.larguraLaje.value).toBe(6);
    expect(app.mensagemConflitoAberturas()).toBe('');
    app.analisarParede();
    expect(analiseGeometricaServiceMock.analisar).toHaveBeenCalledTimes(8);
    expect(app.analisesConjunto()).toHaveLength(7);
    expect(app.lajeCompartilhada()).toMatchObject({ comprimento: 8, profundidade: 6 });
    expect(analiseGeometricaServiceMock.analisar.mock.calls[0][0].viga.vaoLaje).toBe(3);
    expect(app.cenaAnalise().elementos.filter((elemento: { tipo: string }) => elemento.tipo === 'LAJE')).toHaveLength(1);
    expect(analiseGeometricaServiceMock.analisar.mock.calls.slice(1).map(([request]) =>
      request.viga?.areaInfluenciaLaje)).toEqual([null, null, null, null, null, null, null]);
    expect(analiseGeometricaServiceMock.analisar.mock.calls.slice(1).map(([request]) =>
      request.posicoesApoiosIntermediarios)).toEqual([[4], [3], [4, 6], [3], [4, 6], [3], []]);
    app.selecionarParedeLivre(2);
    expect(app.resultadoAnalise()).toEqual(app.analisesConjunto()[2].resultado);
    expect(app.configuracaoAnalisada()).toEqual(app.analisesConjunto()[2].configuracao);
  });

  it('analisa a malha parcial quando os apoios restantes ainda formam panos completos', async () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    await fixture.whenStable();
    const app = fixture.componentInstance as any;
    app.carregarModelo3dDemonstracao();
    app.paredesAdicionais.set(app.paredesAdicionais().filter((parede: { id: number }) => parede.id !== 5));
    analiseGeometricaServiceMock.analisar.mockClear();

    app.analisarParede();

    expect(analiseGeometricaServiceMock.analisar).toHaveBeenCalledTimes(7);
    expect(analiseGeometricaServiceMock.analisar.mock.calls[0][0]).toMatchObject({
      comprimento: 8, viga: { areaInfluenciaLaje: 48, vaoLaje: 3 },
    });
    expect(app.analisesConjunto()).toHaveLength(6);
    expect(app.lajeCompartilhada().malhaApoios.tipo).toBe('GRADE_INTERNA');
    expect(app.mensagemAnalise()).toBe('');
  });

  it('analisa uma casa tipo estúdio fechada sem exigir divisórias internas', async () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    await fixture.whenStable();
    const app = fixture.componentInstance as any;
    app.carregarModelo3dDemonstracao();
    app.paredesAdicionais.set(app.paredesAdicionais().filter((parede: { id: number }) => parede.id <= 3));
    analiseGeometricaServiceMock.analisar.mockClear();

    app.analisarParede();

    expect(app.mensagemAnalise()).toBe('');
    expect(app.analisesConjunto()).toHaveLength(4);
    expect(analiseGeometricaServiceMock.analisar).toHaveBeenCalledTimes(5);
    expect(analiseGeometricaServiceMock.analisar.mock.calls.slice(1).map(([request]) =>
      request.viga?.areaInfluenciaLaje)).toEqual([null, null, null, null]);
  });

  it('persiste o novo comprimento e a altura após redimensionar uma parede secundária no 3D', async () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    await fixture.whenStable();
    const app = fixture.componentInstance as any;
    app.carregarModelo3dDemonstracao();
    app.selecionarParedeLivre(1);
    app.aplicarAlteracaoDimensoes({ alvo: 'PAREDE', indice: null, largura: 5, altura: 3 });
    const snapshot = app.criarSnapshotAtual();
    expect(snapshot.paredesAdicionais[0]).toMatchObject({ fimZ: -5, altura: 3 });
    expect(snapshot.paredesAdicionais[0].valores).toMatchObject({ comprimento: 5, altura: 3 });
  });

  it('preserva a laje compartilhada ao promover uma parede perpendicular à principal', async () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    await fixture.whenStable();
    const app = fixture.componentInstance as any;
    app.carregarModelo3dDemonstracao();
    app.excluirParedePrincipal();
    const valores = app.formularioDimensoes.getRawValue();
    expect(valores.comprimento).toBe(6);
    expect(valores.viga.larguraLaje).toBe(8);
    expect(app.criarSnapshotAtual().schemaVersion).toBe(3);
  });

  it('preserva a casa atual se a substituição pelo exemplo for cancelada', async () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    await fixture.whenStable();
    const app = fixture.componentInstance as any;
    app.carregarCasaDemonstracao();
    app.formularioDimensoes.controls.altura.setValue(3.1);
    const confirmar = vi.spyOn(globalThis, 'confirm').mockReturnValue(false);
    app.carregarCasaDemonstracao();
    expect(app.formularioDimensoes.controls.altura.value).toBe(3.1);
    expect(app.casa()?.paredes).toHaveLength(4);
    confirmar.mockRestore();
  });

  it('cria o exemplo de quatro paredes com o material de madeira selecionado', async () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    await fixture.whenStable();
    const app = fixture.componentInstance as any;
    app.formularioDimensoes.controls.codigoMaterial.setValue('TABUA_E_MATA_JUNTA');
    app.carregarCasaDemonstracao();
    expect(app.casa()?.paredes).toHaveLength(4);
    expect(app.casa()?.paredes.every((parede: { valores: Record<string, unknown> }) =>
      parede.valores['codigoMaterial'] === 'TABUA_E_MATA_JUNTA')).toBe(true);
    expect(app.casa()?.paredes[0].aberturas).toHaveLength(3);
    expect(app.casa()?.paredes[1].valores['comprimento']).toBe(6);
  });

	it('deve carregar o preset correspondente ao material selecionado', async () => {
		const fixture = TestBed.createComponent(App);
		fixture.detectChanges();
		await fixture.whenStable();
		const app = fixture.componentInstance as any;

		for (const codigo of ['BLOCO_CONCRETO', 'BLOCO_CERAMICO', 'TABUA_E_MATA_JUNTA']) {
			app.formularioDimensoes.controls.codigoMaterial.setValue(codigo);
			app.carregarCenarioDemonstracao();
			const valor = app.formularioDimensoes.getRawValue();
			expect(valor.codigoMaterial).toBe(codigo);
			expect(app.aberturas).toHaveLength(3);
			if (codigo === 'TABUA_E_MATA_JUNTA') {
				expect(valor.viga.largura).toBeNull();
				expect(valor.viga.larguraLaje).toBe(3);
				expect(valor.viga.espessuraLaje).toBe(2.5);
			} else {
				expect(valor.viga.largura).toBe(60);
				expect(valor.viga.cargaLajePorArea).toBe(4);
			}
		}
	});

  it('deve restaurar todos os valores ao carregar o cenário repetidamente', async () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    await fixture.whenStable();
    const compiled = fixture.nativeElement as HTMLElement;
    const botao = Array.from(compiled.querySelectorAll<HTMLButtonElement>('button'))
      .find((elemento) => elemento.textContent?.includes('Carregar fachada de exemplo'));
    const valoresEsperados = ['8', '2.8', '9', '19', '', '2', '10', '4', '1.2', '1.2', '0.9', '2.1', '1.2', '1.2'];

    for (let clique = 0; clique < 3; clique++) {
      botao?.click();
      fixture.detectChanges();

      const valoresExibidos = Array.from(compiled.querySelectorAll<HTMLInputElement>('.fluxo-analise input'))
        .map((campo) => campo.value);
      expect(valoresExibidos).toEqual(valoresEsperados);
      expect(compiled.querySelector<HTMLDetailsElement>('.secao-pilar')?.open).toBe(true);
      expect(compiled.querySelector('.pilar-visual')).toBeTruthy();
    }
  });

  it('deve limpar formulário, aberturas e resultado anterior', async () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    await fixture.whenStable();
    const app = fixture.componentInstance as any;
    app.carregarCenarioDemonstracao();
    app.analisarParede();

    app.limparFormulario();

    expect(app.formularioDimensoes.controls.comprimento.value).toBeNull();
    expect(app.formularioDimensoes.controls.altura.value).toBeNull();
    expect(app.aberturas).toHaveLength(0);
    expect(app.resultadoAnalise()).toBeNull();
    expect(app.configuracaoAnalisada()).toBeNull();
    expect(app.mensagemAnalise()).toBe('');
  });

});
