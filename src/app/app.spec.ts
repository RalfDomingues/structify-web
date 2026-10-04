import { signal } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { of, Subject, throwError } from 'rxjs';

import { AnaliseGeometricaService } from './core/api/analise-geometrica.service';
import { App } from './app';
import { PerfisLocaisService } from './core/api/perfis-locais.service';

describe('App', () => {
  const seisPermutacoes = [
    ['ABC', [0, 1, 2]], ['ACB', [0, 2, 1]], ['BAC', [1, 0, 2]],
    ['BCA', [1, 2, 0]], ['CAB', [2, 0, 1]], ['CBA', [2, 1, 0]],
  ] as const;
  const analiseGeometricaServiceMock = {
    analisar: vi.fn(),
    listarMateriais: vi.fn(),
  };

  const perfisLocaisServiceMock = {
    perfilAtualId: signal<string | null>(null),
    listar: vi.fn().mockReturnValue(of([])),
    criar: vi.fn(),
    renomear: vi.fn(),
    selecionar: vi.fn(),
    obterVersaoAtual: vi.fn(),
    salvarVersao: vi.fn(),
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
            { componente: 'Blocos cerâmicos 9 x 19 x 19 cm', quantidade: 336, unidade: 'un', memoriaCalculo: 'coeficiente SINAPI já considera perdas', metodoPerda: 'PERDA_INCORPORADA_NO_COEFICIENTE', percentualPerda: null, fontePerda: 'SINAPI', incidenciaPerda: 'Coeficiente dos blocos' },
            { componente: 'Argamassa de assentamento 1:2:8', quantidade: 0.1176, unidade: 'm³', memoriaCalculo: 'área líquida x coeficiente SINAPI', metodoPerda: 'INFORMACAO_DESCONHECIDA', percentualPerda: null, fontePerda: 'Não confirmada', incidenciaPerda: 'Sem adicional do Structify' },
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
            confiabilidadeRegra: 'APLICÁVEL COM REFERÊNCIA EXATA',
            estadoVerificacaoEstrutural: 'NÃO VERIFICADO',
            grandeza: 'Ação permanente linear média',
            elementoAnalisado: 'Parede como carga sobre eventual viga',
            trechoAtuacao: 'Comprimento total da parede',
            naturezaResultado: 'SOLICITAÇÃO — PARCELA DO PESO PRÓPRIO DA VEDAÇÃO',
          },
        ],
        distribuicaoEstrutural: {
          codigoRegra: 'PAINEL-GEO-001', quantidadePaineis: 1, quantidadePilares: 0,
          comprimentoAlvo: 4.5, comprimentoMinimoReferencia: 3, comprimentoMaximoReferencia: 7,
          paineis: [{ indice: 1, inicio: 0, fim: 4, comprimento: 4, resultadoViga: {
          codigoRegraGeometrica: 'VIGA-GEO-001', codigoRegraCarga: 'VIGA-CARGA-001',
          vao: 4, largura: 0.12, alturaEstimadaSemArredondamento: 0.4, alturaAdotada: 0.4, fck: 25,
          parcelasCarga: [{ codigo: 'PESO_PROPRIO_VIGA', descricao: 'Peso próprio da viga', valor: 1.2, unidade: 'kN/m', memoriaCalculo: 'q_pp = b x h x 25' }],
          cargaCaracteristicaTotal: 3.3, momentoFletorCaracteristicoMaximo: 6.6,
          cortanteCaracteristicoMaximo: 6.6, reacaoApoioA: 6.6, reacaoApoioB: 6.6,
          avisoCargaLaje: null, estadoVerificacaoEstrutural: 'NAO_VERIFICADO', memoriaCalculo: 'M_k = qL²/8',
          fonte: 'Melo (2013); ABNT NBR 6118:2023; ABNT NBR 6120:2019',
          limitacoes: 'Sem combinação ELU/ELS nem verificação resistente.',
          } }], pilares: [], estadoVerificacaoEstrutural: 'NAO_VERIFICADO',
          memoriaCalculo: 'Parede mantida como trecho único.', fonte: 'Melo (2013).', limitacoes: 'Preliminar.',
        },
        avaliacaoConfiguracao: {
          estado: 'CONFIGURACAO_COM_RESSALVAS', titulo: 'Configuração com ressalvas',
          resumo: 'A análise foi concluída, mas existem pontos que merecem atenção.',
          impedimentos: [], ressalvas: ['A viga foi calculada como um único trecho preliminar, mas não possui pilares configurados para materializar seus apoios.'],
          criteriosAtendidos: ['Geometria da parede e das aberturas calculada sem conflitos.'],
        },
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
          nome: 'Vedação de tábuas de madeira com mata-juntas nas duas faces',
          sistemaConstrutivo: 'TABUA_E_MATA_JUNTA',
          unidadeEstimativa: 'm²',
          percentualPerda: 0,
          espessuraNominalMetros: 0.1,
        },
      ]),
    );

    await TestBed.configureTestingModule({
      imports: [App],
      providers: [
        { provide: AnaliseGeometricaService, useValue: analiseGeometricaServiceMock },
        { provide: PerfisLocaisService, useValue: perfisLocaisServiceMock },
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
    const campoEspessura = compiled.querySelectorAll<HTMLInputElement>('input')[2];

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

  it('deve salvar uma versao com os valores atuais do projeto', async () => {
    const projeto = { id: 'projeto-id', usuarioId: 'perfil-id', nome: 'Parede', arquivado: false, criadoEm: '', atualizadoEm: '' };
    perfisLocaisServiceMock.salvarVersao.mockReturnValue(of({ id: 'versao-1' }));
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    await fixture.whenStable();
    const app = fixture.componentInstance as any;
    app.formularioDimensoes.patchValue({ comprimento: 5 });
    expect(app.alteracoesNaoSalvas()).toBe(true);
    app.salvarProjeto({ projeto, recemCriado: false });
    expect(perfisLocaisServiceMock.salvarVersao).toHaveBeenCalledWith(projeto, expect.objectContaining({
      schemaVersion: 1,
      valores: expect.objectContaining({ comprimento: 5 }),
      aberturas: [],
    }), null);
    expect(app.estadoSalvarProjeto()).toBe('sucesso');
    expect(app.alteracoesNaoSalvas()).toBe(false);
    app.limparTemporizadorMensagemSalva();
  });

  it('deve restaurar a versao atual ao selecionar um projeto', async () => {
    const projeto = { id: 'projeto-id', usuarioId: 'perfil-id', nome: 'Parede', arquivado: false, criadoEm: '', atualizadoEm: '' };
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    await fixture.whenStable();
    const app = fixture.componentInstance as any;
    const valores = app.formularioDimensoes.getRawValue();
    const { aberturas: _aberturas, ...valoresSnapshot } = valores;
    perfisLocaisServiceMock.obterVersaoAtual.mockReturnValue(of({
      snapshot: { schemaVersion: 1, valores: { ...valoresSnapshot, comprimento: 5 }, aberturas: [] },
    }));
    app.selecionarProjeto(projeto);
    expect(perfisLocaisServiceMock.obterVersaoAtual).toHaveBeenCalledWith(projeto);
    expect(app.formularioDimensoes.controls.comprimento.value).toBe(5);
    expect(app.alteracoesNaoSalvas()).toBe(false);
    expect(app.mensagemAnalise()).toContain('Projeto carregado');
  });

  it('deve recusar uma versao salva com material desconhecido', async () => {
    const projeto = { id: 'projeto-invalido', usuarioId: 'perfil-id', nome: 'Parede', arquivado: false, criadoEm: '', atualizadoEm: '' };
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    await fixture.whenStable();
    const app = fixture.componentInstance as any;
    const { aberturas: _aberturas, ...valores } = app.formularioDimensoes.getRawValue();
    perfisLocaisServiceMock.obterVersaoAtual.mockReturnValue(of({
      id: 'versao-invalida', snapshot: { schemaVersion: 1,
        valores: { ...valores, codigoMaterial: 'MATERIAL_DESCONHECIDO' }, aberturas: [] },
    }));

    app.selecionarProjeto(projeto);

    expect(app.estadoSalvarProjeto()).toBe('erro');
    expect(app.mensagemAnalise()).toContain('dados incompatíveis');
    expect(app.versaoBaseId).toBeNull();
  });

  it('deve informar falha de carregamento sem recuperar rascunho como se o projeto estivesse vazio', async () => {
    const projeto = { id: 'projeto-indisponivel', usuarioId: 'perfil-id', nome: 'Parede', arquivado: false, criadoEm: '', atualizadoEm: '' };
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    await fixture.whenStable();
    const app = fixture.componentInstance as any;
    const valores = app.formularioDimensoes.getRawValue();
    localStorage.setItem('structify.rascunho.projeto-indisponivel', JSON.stringify({
      valores: { ...valores, comprimento: 5 }, aberturas: [], versaoBaseId: 'versao-1',
    }));
    perfisLocaisServiceMock.obterVersaoAtual.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 500 })));

    app.selecionarProjeto(projeto);

    expect(app.formularioDimensoes.controls.comprimento.value).toBeNull();
    expect(app.estadoSalvarProjeto()).toBe('erro');
    expect(app.alteracoesNaoSalvas()).toBe(false);
    expect(app.mensagemAnalise()).toContain('Não foi possível carregar');
    localStorage.removeItem('structify.rascunho.projeto-indisponivel');
  });

  it('deve recuperar rascunho quando o projeto ainda nao tem versao salva', async () => {
    const projeto = { id: 'projeto-sem-versao', usuarioId: 'perfil-id', nome: 'Parede', arquivado: false, criadoEm: '', atualizadoEm: '' };
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    await fixture.whenStable();
    const app = fixture.componentInstance as any;
    const valores = app.formularioDimensoes.getRawValue();
    localStorage.setItem('structify.rascunho.projeto-sem-versao', JSON.stringify({
      valores: { ...valores, comprimento: 5 }, aberturas: [], versaoBaseId: null,
    }));
    perfisLocaisServiceMock.obterVersaoAtual.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 404 })));

    app.selecionarProjeto(projeto);

    expect(app.formularioDimensoes.controls.comprimento.value).toBe(5);
    expect(app.alteracoesNaoSalvas()).toBe(true);
    localStorage.removeItem('structify.rascunho.projeto-sem-versao');
  });

  it('deve restaurar abertura pequena sem depender do espaco para uma nova abertura padrao', async () => {
    const projeto = { id: 'projeto-abertura', usuarioId: 'perfil-id', nome: 'Parede', arquivado: false, criadoEm: '', atualizadoEm: '' };
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    await fixture.whenStable();
    const app = fixture.componentInstance as any;
    const valores = app.formularioDimensoes.getRawValue();
    const { aberturas: _aberturas, ...valoresSnapshot } = valores;
    perfisLocaisServiceMock.obterVersaoAtual.mockReturnValue(of({
      id: 'versao-abertura',
      snapshot: {
        schemaVersion: 1,
        valores: { ...valoresSnapshot, comprimento: 0.4, altura: 2, espessura: 9 },
        aberturas: [{ tipo: 'JANELA', largura: 0.2, unidadeLargura: 'm', altura: 0.2,
          unidadeAltura: 'm', centroHorizontal: 0.2, distanciaPiso: 1, unidadeDistanciaPiso: 'm' }],
      },
    }));

    app.selecionarProjeto(projeto);

    expect(app.aberturas.length).toBe(1);
    expect(app.aberturas.at(0).get('largura').value).toBe(0.2);
  });

  it('deve recuperar rascunho divergente sem sobrescreve-lo com a versao salva', async () => {
    const projeto = { id: 'projeto-rascunho', usuarioId: 'perfil-id', nome: 'Parede', arquivado: false, criadoEm: '', atualizadoEm: '' };
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    await fixture.whenStable();
    const app = fixture.componentInstance as any;
    const valores = app.formularioDimensoes.getRawValue();
    localStorage.setItem('structify.rascunho.projeto-rascunho', JSON.stringify({
      valores: { ...valores, comprimento: 5 }, aberturas: [], versaoBaseId: 'versao-1',
    }));
    const { aberturas: _aberturas, ...valoresSnapshot } = valores;
    perfisLocaisServiceMock.obterVersaoAtual.mockReturnValue(of({
      id: 'versao-1', snapshot: { schemaVersion: 1, valores: { ...valoresSnapshot, comprimento: 4 }, aberturas: [] },
    }));

    app.selecionarProjeto(projeto);

    expect(app.formularioDimensoes.controls.comprimento.value).toBe(5);
    expect(app.mensagemAnalise()).toContain('Rascunho local recuperado');
    expect(app.alteracoesNaoSalvas()).toBe(true);
    expect(JSON.parse(localStorage.getItem('structify.rascunho.projeto-rascunho')!).valores.comprimento).toBe(5);
    app.descartarRascunhoProjeto(projeto);
    expect(app.formularioDimensoes.controls.comprimento.value).toBe(4);
    expect(app.alteracoesNaoSalvas()).toBe(false);
    expect(localStorage.getItem('structify.rascunho.projeto-rascunho')).toBeNull();
  });

  it('deve reconhecer rascunho igual mesmo com chaves JSON em ordem diferente', async () => {
    const projeto = { id: 'projeto-igual', usuarioId: 'perfil-id', nome: 'Parede', arquivado: false, criadoEm: '', atualizadoEm: '' };
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    await fixture.whenStable();
    const app = fixture.componentInstance as any;
    const valores = app.formularioDimensoes.getRawValue();
    const valoresSnapshot = Object.fromEntries(Object.entries(valores).filter(([chave]) => chave !== 'aberturas').reverse());
    localStorage.setItem('structify.rascunho.projeto-igual', JSON.stringify({
      valores, aberturas: [], versaoBaseId: 'versao-1',
    }));
    perfisLocaisServiceMock.obterVersaoAtual.mockReturnValue(of({
      id: 'versao-1', snapshot: { schemaVersion: 1, valores: valoresSnapshot, aberturas: [] },
    }));

    app.selecionarProjeto(projeto);

    expect(app.estadoSalvarProjeto()).toBe('ocioso');
    expect(localStorage.getItem('structify.rascunho.projeto-igual')).toBeNull();
  });

  it('deve manter a base antiga quando o projeto mudou antes da recuperacao do rascunho', async () => {
    const projeto = { id: 'projeto-conflito', usuarioId: 'perfil-id', nome: 'Parede', arquivado: false, criadoEm: '', atualizadoEm: '' };
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    await fixture.whenStable();
    const app = fixture.componentInstance as any;
    const valores = app.formularioDimensoes.getRawValue();
    localStorage.setItem('structify.rascunho.projeto-conflito', JSON.stringify({
      valores: { ...valores, comprimento: 5 }, aberturas: [], versaoBaseId: 'versao-1',
    }));
    const { aberturas: _aberturas, ...valoresSnapshot } = valores;
    perfisLocaisServiceMock.obterVersaoAtual.mockReturnValue(of({
      id: 'versao-2', snapshot: { schemaVersion: 1, valores: { ...valoresSnapshot, comprimento: 6 }, aberturas: [] },
    }));
    perfisLocaisServiceMock.salvarVersao.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 409 })));

    app.selecionarProjeto(projeto);
    expect(app.estadoSalvarProjeto()).toBe('conflito');
    app.salvarProjeto({ projeto, recemCriado: false });
    expect(perfisLocaisServiceMock.salvarVersao).toHaveBeenCalledWith(projeto, expect.anything(), 'versao-1');
    expect(app.estadoSalvarProjeto()).toBe('conflito');
    localStorage.removeItem('structify.rascunho.projeto-conflito');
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
      expect(painel?.textContent).toContain('O que precisa ser corrigido');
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

  it('deve converter as dimensões da viga e calcular a área informada da laje', async () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    await fixture.whenStable();
    const app = fixture.componentInstance as any;

    app.formularioDimensoes.patchValue({
      comprimento: 4, altura: 3, espessura: 9, unidadeEspessura: 'cm', codigoMaterial: 'BLOCO_CERAMICO',
      viga: {
        largura: 120, unidadeLargura: 'mm', fck: 25,
        comprimentoLaje: 500, unidadeComprimentoLaje: 'cm',
        larguraLaje: 3000, unidadeLarguraLaje: 'mm', cargaLajePorArea: 4, cargaAdicionalLinear: null,
      },
    });
    app.analisarParede();

    expect(analiseGeometricaServiceMock.analisar).toHaveBeenCalledWith(expect.objectContaining({
      viga: {
        largura: 0.12, fck: 25, cargaLajePorArea: 4,
        areaInfluenciaLaje: 15, vaoLaje: 3, espessuraLaje: null, tipoUsoLaje: null, sobrecargaPersonalizadaLaje: null, cargaAdicionalLinear: null, naturezaCargaAdicional: null,
      },
    }));
  });

	it('deve enviar estrutura e piso de madeira sem campos de concreto', async () => {
		const fixture = TestBed.createComponent(App);
		fixture.detectChanges();
		await fixture.whenStable();
		const app = fixture.componentInstance as any;
		app.formularioDimensoes.patchValue({
			comprimento: 8, altura: 3, espessura: 10, codigoMaterial: 'TABUA_E_MATA_JUNTA',
			pilar: { incluir: true, menorDimensao: 19, unidadeMenorDimensao: 'cm' },
			viga: { larguraLaje: 3, unidadeLarguraLaje: 'm', espessuraLaje: 2.5,
				unidadeEspessuraLaje: 'cm', tipoUsoLaje: 'RESIDENCIAL_GERAL' },
		});
		app.analisarParede();
		expect(analiseGeometricaServiceMock.analisar).toHaveBeenCalledWith(expect.objectContaining({
			viga: null,
			estruturaMadeira: { larguraPilar: .19,
				pisoSuperior: { profundidade: 3, espessura: .025,
					tipoUso: 'RESIDENCIAL_GERAL', sobrecargaPersonalizada: null } },
		}));
	});

	it('não deve criar esteios ocultos quando o controle estiver desligado', async () => {
		const fixture = TestBed.createComponent(App);
		fixture.detectChanges();
		await fixture.whenStable();
		const app = fixture.componentInstance as any;
		app.formularioDimensoes.patchValue({
			comprimento: 8, altura: 3, espessura: 10, codigoMaterial: 'TABUA_E_MATA_JUNTA',
			pilar: { incluir: false, menorDimensao: 19, unidadeMenorDimensao: 'cm' },
		});
		app.analisarParede();
		expect(analiseGeometricaServiceMock.analisar).toHaveBeenCalledWith(expect.not.objectContaining({
			estruturaMadeira: expect.anything(),
		}));
	});

  it('deve orientar o usuário quando as dimensões da laje estiverem incompletas', async () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    await fixture.whenStable();
    const app = fixture.componentInstance as any;
    app.formularioDimensoes.patchValue({
      comprimento: 4, altura: 3, espessura: 9, codigoMaterial: 'BLOCO_CERAMICO',
      viga: { comprimentoLaje: 5, larguraLaje: null, cargaLajePorArea: null },
    });

    app.analisarParede();

    expect(analiseGeometricaServiceMock.analisar).not.toHaveBeenCalled();
    expect(app.mensagemAnalise()).toContain('largura da laje também precisa ser informada');
  });

  it('deve adotar C25 quando a largura da viga for informada sem concreto', async () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    await fixture.whenStable();
    const app = fixture.componentInstance as any;
    app.formularioDimensoes.patchValue({
      comprimento: 4, altura: 3, espessura: 9, codigoMaterial: 'BLOCO_CERAMICO',
      viga: { largura: 12, fck: null },
    });

    app.analisarParede();

    expect(analiseGeometricaServiceMock.analisar).toHaveBeenCalledWith(
      expect.objectContaining({ viga: expect.objectContaining({ fck: 25 }) }),
    );
  });

  it('não deve calcular carga da laje sem suas duas dimensões', async () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    await fixture.whenStable();
    const app = fixture.componentInstance as any;
    app.formularioDimensoes.patchValue({
      comprimento: 4, altura: 3, espessura: 9, codigoMaterial: 'BLOCO_CERAMICO',
      viga: { cargaLajePorArea: 4, comprimentoLaje: null, larguraLaje: null },
    });

    app.analisarParede();

    expect(analiseGeometricaServiceMock.analisar).not.toHaveBeenCalled();
    expect(app.mensagemAnalise()).toContain('informe também seu comprimento e sua largura');
  });

  it('deve remover somente os dados da viga e aceitar a análise da parede', async () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    await fixture.whenStable();
    const app = fixture.componentInstance as any;
    app.formularioDimensoes.patchValue({
      comprimento: 4, altura: 3, espessura: 9, codigoMaterial: 'BLOCO_CERAMICO',
      viga: { largura: 12, fck: 25 },
    });

    app.removerDadosViga();
    app.analisarParede();

    expect(analiseGeometricaServiceMock.analisar).toHaveBeenCalledWith(expect.objectContaining({ viga: null }));
    expect(app.formularioDimensoes.controls.viga.value.largura).toBeNull();
    expect(app.formularioDimensoes.controls.viga.value.fck).toBeNull();
  });

  it('deve remover todos os dados da laje sem alterar a viga', async () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    await fixture.whenStable();
    const app = fixture.componentInstance as any;
    app.formularioDimensoes.patchValue({
      viga: { largura: 12, fck: 25, comprimentoLaje: 5, larguraLaje: 3, cargaLajePorArea: 4 },
    });

    app.removerDadosLaje();

    const dados = app.formularioDimensoes.controls.viga.value;
    expect(dados.largura).toBe(12);
    expect(dados.comprimentoLaje).toBeNull();
    expect(dados.larguraLaje).toBeNull();
    expect(dados.cargaLajePorArea).toBeNull();
    expect(app.mensagemConfiguracaoLaje()).toBe('');
  });

  it('deve remover todos os dados do pilar e permitir analisar sem esse elemento', async () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    await fixture.whenStable();
    const app = fixture.componentInstance as any;
    app.formularioDimensoes.patchValue({
      comprimento: 4, altura: 3, espessura: 9, codigoMaterial: 'BLOCO_CERAMICO',
      pilar: { alturaLivre: 2.8, menorDimensao: 19 },
    });

    app.removerDadosPilar();
    app.analisarParede();

    expect(app.formularioDimensoes.controls.pilar.getRawValue()).toEqual({
      alturaLivre: null, unidadeAlturaLivre: 'm', incluir: false,
      menorDimensao: null, unidadeMenorDimensao: 'cm',
    });
    expect(app.mensagemConfiguracaoPilar()).toBe('');
    expect(analiseGeometricaServiceMock.analisar).toHaveBeenCalledWith(
      expect.not.objectContaining({ pilar: expect.anything() }),
    );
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
    const alturaAbertura = (fixture.nativeElement as HTMLElement).querySelectorAll<HTMLInputElement>('.linha-abertura input')[1];

    alturaAbertura.value = '12';
    alturaAbertura.dispatchEvent(new Event('input'));
    alturaAbertura.dispatchEvent(new Event('blur'));
    fixture.detectChanges();

    expect(app.aberturas.at(0).get('altura').value).toBe(12);
    expect(app.aberturas.at(0).get('altura').hasError('max')).toBe(true);
    expect(alturaAbertura.value).toBe('12');
    expect(fixture.nativeElement.textContent).toContain('A altura não pode superar a parede');
  });

  it('deve manter aberturas automaticamente posicionadas sem sobreposição na prévia', async () => {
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

    const primeiraEsquerda = Number.parseFloat(aberturas[0].estilo.left);
    const segundaEsquerda = Number.parseFloat(aberturas[1].estilo.left);
    const primeiraDireita = primeiraEsquerda + Number.parseFloat(aberturas[0].estilo.width);
    const segundaDireita = segundaEsquerda + Number.parseFloat(aberturas[1].estilo.width);
    expect(primeiraEsquerda).toBeGreaterThanOrEqual(0);
    expect(segundaEsquerda).toBeGreaterThanOrEqual(0);
    expect(primeiraDireita <= segundaEsquerda || segundaDireita <= primeiraEsquerda).toBe(true);
    expect(Math.max(primeiraDireita, segundaDireita)).toBeLessThanOrEqual(100);
    expect(aberturas[0].estilo).toEqual(expect.objectContaining({ width: '25%', bottom: '0%' }));
    expect(aberturas[1].estilo).toEqual(expect.objectContaining({ width: '25%', bottom: '0%' }));
  });

  it('deve posicionar automaticamente uma nova abertura em uma região livre', async () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    await fixture.whenStable();
    const app = fixture.componentInstance as any;
    app.formularioDimensoes.patchValue({ comprimento: 4, altura: 3 });
    app.adicionarAbertura('PORTA');
    app.aberturas.at(0).patchValue({ largura: 1, altura: 2, centroHorizontal: 0.65 });
    app.adicionarAbertura('PORTA');
    app.aberturas.at(1).patchValue({ largura: 1, altura: 2 });

    expect(app.aberturas.at(1).get('centroHorizontal').value).toBeGreaterThan(1.75);
    expect(app.mensagemConflitoAberturas()).toBe('');
  });

  it('deve criar abertura visível com dimensões mínimas preenchidas', async () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    await fixture.whenStable();
    const app = fixture.componentInstance as any;
    app.formularioDimensoes.patchValue({ comprimento: 4, altura: 3 });
    app.adicionarAbertura('JANELA');
    fixture.detectChanges();

    const abertura = (fixture.nativeElement as HTMLElement).querySelector<HTMLElement>('.janela-visual');
    expect(abertura).toBeTruthy();
    expect(getComputedStyle(abertura!).width).not.toBe('0px');
    expect(fixture.nativeElement.textContent).not.toContain('Informe largura e altura');
    expect(app.aberturas.at(0).getRawValue()).toEqual(expect.objectContaining({ largura: 0.6, altura: 0.6 }));
    expect((fixture.nativeElement as HTMLElement).querySelectorAll('.linha-abertura .mat-form-field-invalid')).toHaveLength(0);
  });

  it('deve manter novas aberturas incompletas dentro da parede e sem sobreposição visual', async () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    await fixture.whenStable();
    const app = fixture.componentInstance as any;
    app.formularioDimensoes.patchValue({ comprimento: 2, altura: 2 });
    app.adicionarAbertura('PORTA');
    app.adicionarAbertura('PORTA');

    const aberturas = app.aberturasParaVisualizacao();
    const primeiraEsquerda = Number.parseFloat(aberturas[0].estilo.left);
    const segundaEsquerda = Number.parseFloat(aberturas[1].estilo.left);
    const primeiraLargura = Number.parseFloat(aberturas[0].estilo.width);
    const segundaLargura = Number.parseFloat(aberturas[1].estilo.width);

    expect(primeiraEsquerda).toBeGreaterThanOrEqual(0);
    expect(segundaEsquerda).toBeGreaterThanOrEqual(0);
    expect(primeiraEsquerda + primeiraLargura).toBeLessThanOrEqual(100);
    expect(segundaEsquerda + segundaLargura).toBeLessThanOrEqual(100);
    expect(
      primeiraEsquerda + primeiraLargura <= segundaEsquerda
      || segundaEsquerda + segundaLargura <= primeiraEsquerda,
    ).toBe(true);
  });

  it('deve individualizar e separar tres aberturas proximas pela folga operacional', async () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    await fixture.whenStable();
    const app = fixture.componentInstance as any;
    app.formularioDimensoes.patchValue({ comprimento: 3, altura: 2.8 });

    app.adicionarAbertura('PORTA');
    app.adicionarAbertura('JANELA');
    app.adicionarAbertura('JANELA');

    const retangulos = app.obterRetangulosAberturas();
    expect(retangulos).toHaveLength(3);
    for (let indice = 0; indice < retangulos.length; indice++) {
      expect(app.retanguloDentroDaParede(retangulos[indice])).toBe(true);
      for (let outro = indice + 1; outro < retangulos.length; outro++) {
        expect(app.retangulosSeInterceptam(retangulos[indice], retangulos[outro])).toBe(false);
      }
    }
  });

  it('deve rejeitar uma porta quando as reservas locais não couberem ao lado da janela', async () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    await fixture.whenStable();
    const app = fixture.componentInstance as any;
    app.formularioDimensoes.patchValue({ comprimento: 4, altura: 3 });
    app.adicionarAbertura('JANELA');
    app.aberturas.at(0).patchValue({ largura: 1.2, altura: 1.2, centroHorizontal: 2, distanciaPiso: 0.8 });

    app.adicionarAbertura('PORTA');
    app.aberturas.at(1).patchValue({ largura: 0.8, altura: 2.1 });

    const janela = app.obterRetangulosAberturas()[0];
    const porta = app.obterRetangulosAberturas()[1];
    expect(app.retangulosSeInterceptam(janela, porta)).toBe(false);
    expect(app.mensagemConflitoAberturas()).toContain('zona técnica');
  });

  it('deve aceitar janela encostada ao teto e à parede direita após normalizar a posição', async () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    await fixture.whenStable();
    const app = fixture.componentInstance as any;
    app.formularioDimensoes.patchValue({ comprimento: 3.333, altura: 2.777 });
    app.adicionarAbertura('JANELA');
    app.aberturas.at(0).patchValue({ largura: 0.6, altura: 0.6 });

    app.definirPosicaoAbertura(0, 99, 99);

    const retangulo = app.obterRetangulosAberturas()[0];
    expect(retangulo.direita).toBeLessThanOrEqual(3.333);
    expect(retangulo.topo).toBeLessThanOrEqual(2.777);
    expect(app.mensagemConflitoAberturas()).toBe('');
  });

  it('deve recusar uma nova abertura quando não houver região mínima livre', async () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    await fixture.whenStable();
    const app = fixture.componentInstance as any;
    app.formularioDimensoes.patchValue({ comprimento: 2, altura: 2 });
    app.adicionarAbertura('PORTA');
    app.aberturas.at(0).patchValue({ largura: 1.5, altura: 2, centroHorizontal: 0.75 });
    app.adicionarAbertura('PORTA');
    fixture.detectChanges();

    expect(app.mensagemAberturas()).toContain('Não há espaço livre');
    expect(app.aberturas).toHaveLength(1);
    expect((fixture.nativeElement as HTMLElement).querySelectorAll('.porta-visual')).toHaveLength(1);
  });

  it('deve inserir uma janela na posição escolhida pelo menu da parede', async () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    await fixture.whenStable();
    const app = fixture.componentInstance as any;
    app.formularioDimensoes.patchValue({ comprimento: 4, altura: 3 });
    fixture.detectChanges();
    app.inserirAberturaNaPosicao({ tipo: 'JANELA', centroHorizontal: 2, centroVertical: 1.5 });

    expect(app.aberturas).toHaveLength(1);
    expect(app.aberturas.at(0).getRawValue()).toEqual(expect.objectContaining({
      tipo: 'JANELA', centroHorizontal: 2, distanciaPiso: 1.2,
    }));
    expect(app.mensagemConflitoAberturas()).toBe('');
  });

  it('deve rejeitar inserção pelo menu quando a posição escolhida está ocupada', async () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    await fixture.whenStable();
    const app = fixture.componentInstance as any;
    app.formularioDimensoes.patchValue({ comprimento: 4, altura: 3 });
    app.adicionarAbertura('PORTA');
    app.aberturas.at(0).patchValue({ centroHorizontal: 2 });
    app.inserirAberturaNaPosicao({ tipo: 'PORTA', centroHorizontal: 2, centroVertical: 1.5 });

    expect(app.aberturas).toHaveLength(1);
    expect(app.mensagemAberturas()).toContain('posição escolhida');
  });

  it('deve excluir pelo menu somente a abertura selecionada e renumerar as restantes', async () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    await fixture.whenStable();
    const app = fixture.componentInstance as any;
    app.formularioDimensoes.patchValue({ comprimento: 4, altura: 3 });
    app.adicionarAbertura('PORTA');
    app.adicionarAbertura('JANELA');
    app.removerAbertura(0);

    expect(app.aberturas).toHaveLength(1);
    expect(app.aberturas.at(0).get('tipo').value).toBe('JANELA');
    expect(app.identificacaoAbertura(0)).toBe('Janela 1');
  });

  it('deve redimensionar a parede pelo teclado e manter os campos numéricos sincronizados', async () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    await fixture.whenStable();
    const app = fixture.componentInstance as any;
    app.formularioDimensoes.patchValue({ comprimento: 4, altura: 3 });
    fixture.detectChanges();
    const alca = (fixture.nativeElement as HTMLElement).querySelector<HTMLButtonElement>('.alca-parede')!;

    alca.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    alca.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowUp', shiftKey: true, bubbles: true }));
    fixture.detectChanges();

    expect(app.formularioDimensoes.controls.comprimento.value).toBe(4.01);
    expect(app.formularioDimensoes.controls.altura.value).toBe(3.1);
    expect(app.proporcaoVisualParede()).toBe('4.01 / 3.1');
  });

  it('deve redimensionar uma abertura individual pelo teclado sem alterar as demais', async () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    await fixture.whenStable();
    const app = fixture.componentInstance as any;
    app.formularioDimensoes.patchValue({ comprimento: 4, altura: 3 });
    app.adicionarAbertura('PORTA');
    app.adicionarAbertura('JANELA');
    app.aberturas.at(0).patchValue({ largura: 1, altura: 2 });
    app.aberturas.at(1).patchValue({ largura: 1.2, altura: 1.2 });
    fixture.detectChanges();
    const alcas = (fixture.nativeElement as HTMLElement).querySelectorAll<HTMLButtonElement>('.alca-abertura');

    alcas[1].dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft', shiftKey: true, bubbles: true }));
    alcas[1].dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowUp', bubbles: true }));

    expect(app.aberturas.at(0).get('largura').value).toBe(1);
    expect(app.aberturas.at(1).get('largura').value).toBe(1.1);
    expect(app.aberturas.at(1).get('altura').value).toBe(1.21);
  });

  it('deve invalidar a análise anterior ao redimensionar pelo desenho', async () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    await fixture.whenStable();
    const app = fixture.componentInstance as any;
    app.formularioDimensoes.patchValue({ comprimento: 4, altura: 3, espessura: 9, codigoMaterial: 'BLOCO_CERAMICO' });
    app.analisarParede();
    expect(app.resultadoAnalise()).not.toBeNull();
    fixture.detectChanges();

    const alca = (fixture.nativeElement as HTMLElement).querySelector<HTMLButtonElement>('.alca-parede')!;
    alca.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));

    expect(app.resultadoAnalise()).toBeNull();
    expect(app.configuracaoAnalisada()).toBeNull();
    expect(app.mensagemAnalise()).toContain('Analise novamente');
  });

  it('deve mover uma janela da esquerda para a direita pelo desenho', async () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    await fixture.whenStable();
    const app = fixture.componentInstance as any;
    app.formularioDimensoes.patchValue({ comprimento: 8, altura: 3 });
    app.adicionarAbertura('JANELA');
    app.aberturas.at(0).patchValue({ largura: 1.2, altura: 1.2, centroHorizontal: 1 });
    fixture.detectChanges();
    const janela = (fixture.nativeElement as HTMLElement).querySelector<HTMLElement>('.janela-visual')!;

    janela.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', shiftKey: true, bubbles: true }));

    expect(app.aberturas.at(0).get('centroHorizontal').value).toBe(1.1);
    expect(Number.parseFloat(app.aberturasParaVisualizacao()[0].estilo.left)).toBeCloseTo(6.25, 5);
  });

  it('deve mover uma janela verticalmente e manter a porta apoiada no piso', async () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    await fixture.whenStable();
    const app = fixture.componentInstance as any;
    app.formularioDimensoes.patchValue({ comprimento: 4, altura: 4 });
    app.adicionarAbertura('JANELA');
    app.adicionarAbertura('PORTA');
    app.aberturas.at(0).patchValue({ largura: 1, altura: 1, centroHorizontal: 1 });
    app.aberturas.at(1).patchValue({ largura: 1, altura: 2, centroHorizontal: 3 });
    fixture.detectChanges();

    const janela = (fixture.nativeElement as HTMLElement).querySelector<HTMLElement>('.janela-visual')!;
    const porta = (fixture.nativeElement as HTMLElement).querySelector<HTMLElement>('.porta-visual')!;
    const distanciaInicial = app.aberturas.at(0).get('distanciaPiso').value;
    janela.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowUp', shiftKey: true, bubbles: true }));
    porta.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowUp', shiftKey: true, bubbles: true }));

    expect(app.aberturas.at(0).get('distanciaPiso').value).toBeCloseTo(distanciaInicial + 0.1, 5);
    expect(app.aberturas.at(1).get('distanciaPiso').value).toBeNull();
    expect(app.aberturasParaVisualizacao()[1].estilo.bottom).toBe('0%');
  });

  it('deve reservar a contraverga quando uma janela for posicionada acima da porta', async () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    await fixture.whenStable();
    const app = fixture.componentInstance as any;
    app.formularioDimensoes.patchValue({ comprimento: 4, altura: 4, codigoMaterial: 'BLOCO_CERAMICO' });
    app.adicionarAbertura('PORTA');
    app.adicionarAbertura('JANELA');
    app.aberturas.at(0).patchValue({ largura: 1, altura: 2, centroHorizontal: 2 });
    app.aberturas.at(1).patchValue({ largura: 1, altura: 1, centroHorizontal: 2, distanciaPiso: 2.05 });

    expect(app.mensagemConflitoAberturas()).toContain('zonas de verga e contraverga');

    app.aberturas.at(1).patchValue({ distanciaPiso: 2.25 });

    expect(app.mensagemConflitoAberturas()).toBe('');
  });

  it('deve desenhar o quadro da zona técnica maior que a janela', async () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    await fixture.whenStable();
    const app = fixture.componentInstance as any;
    app.formularioDimensoes.patchValue({ comprimento: 4, altura: 3, codigoMaterial: 'BLOCO_CERAMICO' });
    app.adicionarAbertura('JANELA');
    app.aberturas.at(0).patchValue({ largura: 1, altura: 1, centroHorizontal: 2, distanciaPiso: 1 });
    fixture.detectChanges();

    const visual = app.aberturasParaVisualizacao()[0];
    expect(Number.parseFloat(visual.estiloZonaReserva.width)).toBeGreaterThan(Number.parseFloat(visual.estilo.width));
    expect(Number.parseFloat(visual.estiloZonaReserva.height)).toBeGreaterThan(Number.parseFloat(visual.estilo.height));
    expect((fixture.nativeElement as HTMLElement).querySelector('.zona-reserva-abertura')).toBeTruthy();
  });

  it('deve manter pilares extremos dentro do comprimento total da parede', async () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    await fixture.whenStable();
    const app = fixture.componentInstance as any;
    app.formularioDimensoes.patchValue({
      comprimento: 8, altura: 3, codigoMaterial: 'BLOCO_CERAMICO',
      pilar: { incluir: true, menorDimensao: 19, unidadeMenorDimensao: 'cm' },
    });

    const pilares = app.pilaresParaVisualizacao();
    expect(pilares).toHaveLength(3);
    expect(pilares[0].estilo).toEqual(expect.objectContaining({ left: '0%', width: '2.375%' }));
    expect(Number.parseFloat(pilares[2].estilo.left) + Number.parseFloat(pilares[2].estilo.width)).toBeCloseTo(100, 8);
  });

  it('deve aplicar a faixa do pilar às aberturas somente quando o pilar for informado', async () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    await fixture.whenStable();
    const app = fixture.componentInstance as any;
    app.formularioDimensoes.patchValue({ comprimento: 8, altura: 3, codigoMaterial: 'BLOCO_CERAMICO' });
    app.adicionarAbertura('JANELA');
    app.aberturas.at(0).patchValue({ largura: .6, altura: 1, centroHorizontal: .8, distanciaPiso: 1 });
    expect(app.mensagemConflitoAberturas()).toBe('');

    app.formularioDimensoes.controls.pilar.patchValue({ incluir: true, menorDimensao: 19 });
    app.aberturas.at(0).patchValue({ centroHorizontal: .8 });

    expect(app.mensagemConflitoAberturas()).toContain('seção física do pilar');
  });

  it('deve preservar 5 cm entre a contraverga e um pilar intermediario', async () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    await fixture.whenStable();
    const app = fixture.componentInstance as any;
    app.formularioDimensoes.patchValue({ comprimento: 8, altura: 3, codigoMaterial: 'BLOCO_CERAMICO' });
    app.formularioDimensoes.controls.viga.patchValue({ largura: 12, fck: 25 });
    app.formularioDimensoes.controls.pilar.patchValue({ incluir: true, menorDimensao: 19 });
    app.adicionarAbertura('JANELA');

    app.aberturas.at(0).patchValue({ largura: 1, altura: 1, centroHorizontal: 3, distanciaPiso: 1 });
    expect(app.mensagemConflitoAberturas()).toContain('preservar 5 cm');

    app.aberturas.at(0).patchValue({ centroHorizontal: 2.955 });
    expect(app.mensagemConflitoAberturas()).toBe('');
  });

  it.each(seisPermutacoes)('deve manter tres aberturas validas na permutacao %s', async (_ordem, indices) => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    await fixture.whenStable();
    const app = fixture.componentInstance as any;
    app.formularioDimensoes.patchValue({ comprimento: 12, altura: 3, codigoMaterial: 'BLOCO_CERAMICO' });
    app.formularioDimensoes.controls.viga.patchValue({ largura: 12, fck: 25 });
    app.formularioDimensoes.controls.pilar.patchValue({ incluir: true, menorDimensao: 19 });
    const cenarios = [
      { tipo: 'PORTA', largura: .9, altura: 2.1, centroHorizontal: 1.2, distanciaPiso: 0 },
      { tipo: 'JANELA', largura: 1, altura: 1, centroHorizontal: 6, distanciaPiso: 1 },
      { tipo: 'JANELA', largura: .8, altura: 1.2, centroHorizontal: 10, distanciaPiso: .8 },
    ] as const;

    for (const indice of indices) {
      const cenario = cenarios[indice];
      app.adicionarAbertura(cenario.tipo);
      app.aberturas.at(app.aberturas.length - 1).patchValue(cenario, { emitEvent: false });
    }

    expect(app.aberturas).toHaveLength(3);
    expect(app.aberturasParaVisualizacao()).toHaveLength(3);
    expect(app.mensagemConflitoAberturas()).toBe('');
  });

  it.each(seisPermutacoes)('deve detectar contraverga junto ao pilar na permutacao %s', async (_ordem, indices) => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    await fixture.whenStable();
    const app = fixture.componentInstance as any;
    app.formularioDimensoes.patchValue({ comprimento: 12, altura: 3, codigoMaterial: 'BLOCO_CERAMICO' });
    app.formularioDimensoes.controls.viga.patchValue({ largura: 12, fck: 25 });
    app.formularioDimensoes.controls.pilar.patchValue({ incluir: true, menorDimensao: 19 });
    const cenarios = [
      { tipo: 'JANELA', largura: 1, altura: 1, centroHorizontal: 3.35, distanciaPiso: 1 },
      { tipo: 'PORTA', largura: .9, altura: 2.1, centroHorizontal: 6, distanciaPiso: 0 },
      { tipo: 'JANELA', largura: .8, altura: 1.2, centroHorizontal: 10, distanciaPiso: .8 },
    ] as const;

    for (const indice of indices) {
      const cenario = cenarios[indice];
      app.adicionarAbertura(cenario.tipo);
      app.aberturas.at(app.aberturas.length - 1).patchValue(cenario, { emitEvent: false });
    }

    expect(app.mensagemConflitoAberturas()).toContain('preservar 5 cm');
  });

  it('deve impedir janela lateral cuja contraverga atravesse uma porta', async () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    await fixture.whenStable();
    const app = fixture.componentInstance as any;
    app.formularioDimensoes.patchValue({ comprimento: 8, altura: 3, codigoMaterial: 'BLOCO_CERAMICO' });
    app.adicionarAbertura('PORTA');
    app.adicionarAbertura('JANELA');
    app.aberturas.at(0).patchValue({ largura: .9, altura: 2.1, centroHorizontal: 3 });
    app.aberturas.at(1).patchValue({ largura: 1.2, altura: 1, centroHorizontal: 4.1, distanciaPiso: .9 });

    expect(app.mensagemConflitoAberturas()).toContain('zonas de verga e contraverga');

    app.aberturas.at(1).patchValue({ centroHorizontal: 4.6 });

    expect(app.mensagemConflitoAberturas()).toBe('');
  });

  it('deve representar cada abertura adicionada como uma instancia independente', async () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    await fixture.whenStable();
    const app = fixture.componentInstance as any;
    app.formularioDimensoes.patchValue({ comprimento: 8, altura: 3 });
    app.adicionarAbertura('JANELA');
    app.adicionarAbertura('JANELA');
    app.aberturas.at(0).patchValue({ largura: 1, altura: 1 });
    app.aberturas.at(1).patchValue({ largura: 1, altura: 1 });
    fixture.detectChanges();

    expect(app.aberturas).toHaveLength(2);
    expect(app.aberturasParaVisualizacao()).toHaveLength(2);
    expect((fixture.nativeElement as HTMLElement).querySelectorAll('.janela-visual')).toHaveLength(2);
    expect(app.aberturas.at(0).get('quantidade')).toBeNull();
  });

  it('deve desenhar a viga quando largura e concreto forem informados', async () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    await fixture.whenStable();
    const app = fixture.componentInstance as any;
    app.formularioDimensoes.patchValue({ comprimento: 8, altura: 3, viga: { largura: 12, fck: 25 } });
    fixture.detectChanges();

    expect((fixture.nativeElement as HTMLElement).querySelector('.viga-visual')).toBeTruthy();
    expect(app.vigaConfigurada()).toBe(true);
  });

  it('deve desenhar e remover a laje dentro da altura total da parede', async () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    await fixture.whenStable();
    const app = fixture.componentInstance as any;
    app.formularioDimensoes.patchValue({
      comprimento: 8,
      altura: 3,
      viga: { comprimentoLaje: 5, larguraLaje: 3, espessuraLaje: 15, unidadeEspessuraLaje: 'cm' },
    });
    fixture.detectChanges();

    const laje = (fixture.nativeElement as HTMLElement).querySelector('.laje-visual') as HTMLElement;
    expect(laje).toBeTruthy();
    expect(laje.style.height).toBe('5%');
    expect(app.lajeConfigurada()).toBe(true);

    app.removerDadosLaje();
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).querySelector('.laje-visual')).toBeNull();
  });

  it('deve reservar a espessura da laje antes de posicionar as aberturas', async () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    await fixture.whenStable();
    const app = fixture.componentInstance as any;
    app.formularioDimensoes.patchValue({
      comprimento: 8,
      altura: 3,
      viga: { comprimentoLaje: 5, larguraLaje: 3, espessuraLaje: 20, unidadeEspessuraLaje: 'cm' },
    });
    app.adicionarAbertura('JANELA');
    app.aberturas.at(0).patchValue({ largura: 1, altura: 1, centroHorizontal: 2, distanciaPiso: 1.75 });

    expect(app.mensagemConflitoAberturas()).toContain('faixa ocupada pela laje');
  });

  it('deve apresentar as aberturas depois da laje no fluxo de preenchimento', async () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    await fixture.whenStable();
    const elementos = [...(fixture.nativeElement as HTMLElement).querySelectorAll('.secao-laje, .secao-aberturas')];

    expect(elementos.map((elemento) => elemento.classList.contains('secao-laje'))).toEqual([true, false]);
  });

  it('deve bloquear a análise e manter as aberturas visíveis quando ultrapassarem a parede', async () => {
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

    expect(app.mensagemConflitoAberturas()).toContain('ultrapassa os limites');
    expect(app.aberturasParaVisualizacao()).toHaveLength(2);
    expect(analiseGeometricaServiceMock.analisar).not.toHaveBeenCalled();
    expect((fixture.nativeElement as HTMLElement).querySelector('[role="alert"]')?.textContent).toContain(
      'ultrapassa os limites',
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
				expect(valor.viga.largura).toBe(36);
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
    const valoresEsperados = ['8', '2.8', '9', '19', '36', '', '4', '2', '10', '4', '1.2', '1.2', '0.9', '2.1', '1.2', '1.2'];

    for (let clique = 0; clique < 3; clique++) {
      botao?.click();
      fixture.detectChanges();

      const valoresExibidos = Array.from(compiled.querySelectorAll<HTMLInputElement>('input'))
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
