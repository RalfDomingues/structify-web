import { TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';

import { AnaliseGeometricaService } from './analise-geometrica.service';
import { App } from './app';
import { StatusApiService } from './status-api.service';

describe('App', () => {
  const analiseGeometricaServiceMock = {
    analisar: vi.fn(),
    listarMateriais: vi.fn(),
  };

  const statusApiServiceMock = {
    verificar: vi.fn(),
  };

  beforeEach(async () => {
    analiseGeometricaServiceMock.analisar.mockReturnValue(
      of({
        area: 12,
        volume: 1.8,
        areaBruta: 12,
        areaPortas: 0,
        areaJanelas: 0,
        areaAberturas: 0,
        areaLiquida: 12,
        memoriaCalculoAberturas:
          'área total de aberturas = largura x altura x quantidade; área líquida = área bruta - área total de aberturas',
        estimativaMaterial: {
          codigoMaterial: 'BLOCO_CERAMICO',
          nomeMaterial: 'Bloco cerâmico 9 x 19 x 19 cm',
          quantidade: 336,
          unidade: 'un',
          percentualPerda: 0,
          memoriaCalculo: 'Composição controlada SINAPI 87503',
          aplicavel: true,
          motivoNaoAplicabilidade: '',
		  aviso: '',
          componentes: [
            { componente: 'Blocos cerâmicos 9 x 19 x 19 cm', quantidade: 336, unidade: 'un', memoriaCalculo: 'coeficiente SINAPI já considera perdas' },
            { componente: 'Argamassa de assentamento 1:2:8', quantidade: 0.1176, unidade: 'm³', memoriaCalculo: 'área líquida x coeficiente SINAPI' },
          ],
        },
        resultadosRegrasTecnicas: [
          {
            codigoRegra: 'CARGA_LINEAR_PAREDE_001',
            nome: 'Ação linear preliminar da parede sobre eventual viga',
			nivel: 'INFORMACAO',
			aplicavel: true,
			mensagem: 'Ação linear preliminar calculada para a combinação coberta pela NBR 6120.',
			valor: 2.1,
			unidade: 'kN/m',
			memoriaCalculo: 'q_PAR = q_p x H_p = 0.7 kN/m² x 3 m',
			fonte: 'ABNT NBR 6120:2019, Tabela 2 — Alvenarias, p. 11',
            limitacoes: 'Não dimensiona ou verifica a viga.',
			versao: '2.2.0',
            interpretacao: 'O valor é uma ação permanente preliminar.',
			motivoAplicabilidade: 'A combinação possui peso por área explícito na NBR 6120.',
			referenciaAtualRelacionada: 'Melo (2013) apresenta a relação de cálculo.',
          },
        ],
      }),
    );
    analiseGeometricaServiceMock.listarMateriais.mockReturnValue(
      of([
        {
          codigo: 'BLOCO_CERAMICO',
          nome: 'Bloco cerâmico 9 x 19 x 19 cm',
          sistemaConstrutivo: 'ALVENARIA',
          unidadeEstimativa: 'un',
          percentualPerda: 0,
          espessuraNominalMetros: 0.09,
        },
        {
          codigo: 'BLOCO_CONCRETO',
          nome: 'Bloco de concreto 9 x 19 x 39 cm',
          sistemaConstrutivo: 'ALVENARIA',
          unidadeEstimativa: 'un',
          percentualPerda: 0,
          espessuraNominalMetros: 0.09,
        },
        {
          codigo: 'TABUA_E_MATA_JUNTA',
          nome: 'Vedação simplificada de madeira em duas faces',
          sistemaConstrutivo: 'TABUA_E_MATA_JUNTA',
          unidadeEstimativa: 'm²',
          percentualPerda: 10,
          espessuraNominalMetros: 0.1,
        },
      ]),
    );

    statusApiServiceMock.verificar.mockReturnValue(
      of({
        status: 'UP',
        aplicacao: 'structify-api',
      }),
    );

    await TestBed.configureTestingModule({
      imports: [App],
      providers: [
        { provide: AnaliseGeometricaService, useValue: analiseGeometricaServiceMock },
        { provide: StatusApiService, useValue: statusApiServiceMock },
      ],
    }).compileComponents();
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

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
    expect(compiled.textContent).toContain('Uso educacional e preliminar');
    expect(compiled.textContent).toContain('Análise preliminar de paredes');
  });

  it('deve permitir espessura livre e alertar quando divergir do material', async () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    await fixture.whenStable();
    const app = fixture.componentInstance as any;
    const compiled = fixture.nativeElement as HTMLElement;
    const campoEspessura = compiled.querySelectorAll<HTMLInputElement>('input')[2];

    campoEspessura.value = '13';
    campoEspessura.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    expect(campoEspessura.readOnly).toBe(false);
    expect(app.formularioDimensoes.controls.espessura.value).toBe(13);
    expect(app.formularioDimensoes.controls.unidadeEspessura.value).toBe('cm');
    expect(compiled.textContent).toContain('A geometria e as regras serão analisadas com o valor informado');

    app.formularioDimensoes.patchValue({ codigoMaterial: 'TABUA_E_MATA_JUNTA', espessura: 15 });
    fixture.detectChanges();

    expect(compiled.textContent).toContain('a composição fixa de madeira não dimensiona nem valida a espessura');
  });

  it('deve exibir o status quando a API estiver disponível', async () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    await fixture.whenStable();

    const compiled = fixture.nativeElement as HTMLElement;
    expect(statusApiServiceMock.verificar).toHaveBeenCalled();
    expect(compiled.textContent).toContain('Serviço disponível');
    expect(compiled.querySelector('[aria-label="Atualizar status do serviço"]')).toBeTruthy();
  });

  it('deve exibir erro quando a API estiver indisponível', async () => {
    statusApiServiceMock.verificar.mockReturnValue(throwError(() => new Error('falha')));

    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    await fixture.whenStable();

    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.textContent).toContain('Serviço indisponível');
  });

  it('deve enviar dimensões e exibir área e volume calculados', async () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    await fixture.whenStable();

    const compiled = fixture.nativeElement as HTMLElement;
    const inputs = compiled.querySelectorAll<HTMLInputElement>('input');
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
    });
    expect(compiled.textContent).toContain('12 m²');
    expect(compiled.textContent).toContain('1.8 m³');
    expect(compiled.textContent).toContain('Bloco cerâmico 9 x 19 x 19 cm');
    expect(compiled.textContent).toContain('336');
    expect(compiled.textContent).toContain('Argamassa de assentamento');
    expect(compiled.textContent).toContain('Perdas incluídas no coeficiente publicado');
    expect(compiled.textContent).toContain('Recomendações técnicas');
    expect(compiled.textContent).toContain('Como interpretar estes resultados');
    expect(compiled.textContent).toContain('Ação linear preliminar da parede sobre eventual viga');
	expect(compiled.textContent).toContain('CARGA_LINEAR_PAREDE_001 · v2.2.0');
    expect(compiled.textContent).toContain('Aplicabilidade:');
	expect(compiled.textContent).toContain('peso por área explícito na NBR 6120');
    expect(compiled.textContent).toContain('Interpretação:');
    expect(compiled.textContent).toContain('Referências atuais relacionadas:');
    expect(compiled.textContent).toContain('Melo (2013)');
    expect(compiled.textContent).toContain('Não dimensiona ou verifica a viga.');
    expect(compiled.querySelector<HTMLElement>('.parede-visual')?.style.aspectRatio).toBe('4 / 3');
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

    const inputs = compiled.querySelectorAll<HTMLInputElement>('input');
    inputs[0].value = '4';
    inputs[0].dispatchEvent(new Event('input'));
    inputs[1].value = '3';
    inputs[1].dispatchEvent(new Event('input'));
    inputs[2].value = '9';
    inputs[2].dispatchEvent(new Event('input'));
    inputs[3].value = '80';
    inputs[3].dispatchEvent(new Event('input'));
    inputs[4].value = '2100';
    inputs[4].dispatchEvent(new Event('input'));
    inputs[5].value = '1';
    inputs[5].dispatchEvent(new Event('input'));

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
        },
      ],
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
        { tipo: 'PORTA', largura: 0.8, unidadeLargura: 'm', altura: 2.1, unidadeAltura: 'm', quantidade: 2 },
        { tipo: 'JANELA', largura: 1.2, unidadeLargura: 'm', altura: 1, unidadeAltura: 'm', quantidade: 2 },
      ],
      esperado: [
        { tipo: 'PORTA', largura: 0.8, altura: 2.1, quantidade: 2 },
        { tipo: 'JANELA', largura: 1.2, altura: 1, quantidade: 2 },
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

    expect(analiseGeometricaServiceMock.analisar).toHaveBeenCalledWith({
      comprimento: 8, altura: 3, espessura: 0.09, codigoMaterial: material, aberturas: esperado,
    });
    expect(app.aberturasParaVisualizacao()).toHaveLength(
      esperado.reduce((total, abertura) => total + abertura.quantidade, 0),
    );
  });

  it('deve diferenciar bloco de concreto na visualização', async () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    await fixture.whenStable();
    const app = fixture.componentInstance as any;
    app.formularioDimensoes.patchValue({
      comprimento: 4,
      altura: 3,
      espessura: 13,
      codigoMaterial: 'BLOCO_CONCRETO',
    });
    fixture.detectChanges();

    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector('.parede-visual.parede-concreto')).toBeTruthy();
    expect(compiled.textContent).toContain('Bloco de concreto');
  });

  it('deve preservar o valor digitado e apenas invalidar abertura maior que a parede', async () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    await fixture.whenStable();
    const app = fixture.componentInstance as any;
    app.formularioDimensoes.patchValue({ comprimento: 8, altura: 2.8 });
    app.adicionarAbertura('PORTA');
    fixture.detectChanges();
    const inputs = (fixture.nativeElement as HTMLElement).querySelectorAll<HTMLInputElement>('input');
    const alturaAbertura = inputs[4];

    alturaAbertura.value = '12';
    alturaAbertura.dispatchEvent(new Event('input'));
    alturaAbertura.dispatchEvent(new Event('blur'));
    fixture.detectChanges();

    expect(app.aberturas.at(0).get('altura').value).toBe(12);
    expect(app.aberturas.at(0).get('altura').hasError('max')).toBe(true);
    expect(alturaAbertura.value).toBe('12');
    expect(fixture.nativeElement.textContent).toContain('A altura não pode superar a parede');
  });

  it('deve distribuir aberturas uniformemente sem sobreposição na prévia', async () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    await fixture.whenStable();
    const app = fixture.componentInstance as any;
    app.formularioDimensoes.patchValue({ comprimento: 4, altura: 3 });
    app.adicionarAbertura('PORTA');
    app.adicionarAbertura('JANELA');
    app.aberturas.at(0).patchValue({ largura: 1, altura: 3 });
    app.aberturas.at(1).patchValue({ largura: 1, altura: 3 });

    const aberturas = app.aberturasParaVisualizacao();

    expect(Number.parseFloat(aberturas[0].estilo.left)).toBeCloseTo(16.67, 2);
    expect(Number.parseFloat(aberturas[1].estilo.left)).toBeCloseTo(58.33, 2);
    expect(aberturas[0].estilo).toEqual(expect.objectContaining({ width: '25%', bottom: '0%' }));
    expect(aberturas[1].estilo).toEqual(expect.objectContaining({ width: '25%', bottom: '0%' }));
  });

  it('deve bloquear a análise e a prévia quando as aberturas atravessarem o limite da parede', async () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    await fixture.whenStable();
    const app = fixture.componentInstance as any;
    app.formularioDimensoes.patchValue({ comprimento: 24, altura: 24, espessura: 13 });
    app.adicionarAbertura('PORTA');
    app.adicionarAbertura('JANELA');
    app.aberturas.at(0).patchValue({ largura: 1, altura: 24, quantidade: 1 });
    app.aberturas.at(1).patchValue({ largura: 24, altura: 1, quantidade: 1 });
    fixture.detectChanges();

    app.analisarParede();
    fixture.detectChanges();

    expect(app.mensagemConflitoAberturas()).toContain('soma das larguras');
    expect(app.aberturasParaVisualizacao()).toEqual([]);
    expect(analiseGeometricaServiceMock.analisar).not.toHaveBeenCalled();
    expect((fixture.nativeElement as HTMLElement).querySelector('[role="alert"]')?.textContent).toContain(
      'Conflito de espaço',
    );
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
    const inputs = compiled.querySelectorAll<HTMLInputElement>('input');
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
      expect.objectContaining({ tipo: 'JANELA', largura: 1.2, altura: 1.2, quantidade: 1 }),
    );
    expect(app.aberturas.at(1).getRawValue()).toEqual(
      expect.objectContaining({ tipo: 'PORTA', largura: 0.9, altura: 2.1, quantidade: 1 }),
    );
    expect(app.aberturas.at(2).getRawValue()).toEqual(
      expect.objectContaining({ tipo: 'JANELA', largura: 1.2, altura: 1.2, quantidade: 1 }),
    );
    expect(app.mensagemAnalise()).toContain('Cenário carregado');
  });

  it('deve restaurar todos os valores ao carregar o cenário repetidamente', async () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    await fixture.whenStable();
    const compiled = fixture.nativeElement as HTMLElement;
    const botao = Array.from(compiled.querySelectorAll<HTMLButtonElement>('button'))
      .find((elemento) => elemento.textContent?.includes('Carregar fachada de exemplo'));
    const valoresEsperados = ['8', '2.8', '9', '1.2', '1.2', '1', '0.9', '2.1', '1', '1.2', '1.2', '1'];

    for (let clique = 0; clique < 3; clique++) {
      botao?.click();
      fixture.detectChanges();

      const valoresExibidos = Array.from(compiled.querySelectorAll<HTMLInputElement>('input'))
        .map((campo) => campo.value);
      expect(valoresExibidos).toEqual(valoresEsperados);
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

  it('deve ocultar da interface observacoes sobre validacao externa pendente', () => {
    const fixture = TestBed.createComponent(App);
    const app = fixture.componentInstance as any;

    expect(
      app.textoParaExibicao(
        'O resultado usa o recorte disponível. O espaçamento permanece pendente de validação técnica.',
      ),
    ).toBe('O resultado usa o recorte disponível.');
    expect(app.textoParaExibicao('A hipótese depende de validação técnica.')).not.toContain('validação');
  });
});
