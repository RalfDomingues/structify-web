import { TestBed } from '@angular/core/testing';
import type { AnaliseGeometricaResponse } from '../../../core/api/analise-geometrica.models';
import { criarParedesCasaDemonstracao } from '../formulario-analise/cenarios-formulario';
import type { AnaliseParedeConjunto } from '../formulario-analise/analise-conjunto';
import { ResultadosAnaliseComponent } from './resultados-analise';

describe('leitura visual do conjunto', () => {
  it('descreve os dois panos reais do cenário 27 em vez de quatro', () => {
    const fixture = TestBed.createComponent(ResultadosAnaliseComponent);
    const resultado = {
      areaBruta: 48,
      areaLiquida: 48,
      areaAberturas: 0,
      volume: 0.1,
      memoriaCalculoAberturas: '',
      estimativaMaterial: {
        aplicavel: false,
        quantidade: 0,
        unidade: 'm³',
        nomeMaterial: 'Concreto',
        componentes: [],
      },
      resultadosRegrasTecnicas: [],
    } as unknown as AnaliseGeometricaResponse;
    const configuracao = {
      comprimento: 8,
      altura: 2.8,
      espessura: 0.09,
      material: 'Bloco cerâmico',
      portas: 0,
      janelas: 0,
      aberturas: [],
      larguraLaje: 6,
      espessuraLaje: 0.1,
    };
    const paredeInternaX = 3.5333738085379514;
    const paredes = criarParedesCasaDemonstracao('BLOCO_CERAMICO')
      .filter((parede) => parede.id <= 4)
      .map((parede) =>
        parede.id === 4
          ? {
              ...parede,
              eixo: 'X' as const,
              inicioX: paredeInternaX,
              fimX: paredeInternaX,
              inicioZ: -0.045,
              fimZ: -5.955,
            }
          : parede,
      );

    fixture.componentRef.setInput('resultado', resultado);
    fixture.componentRef.setInput('resultadoLajeConjunto', resultado);
    fixture.componentRef.setInput('configuracao', configuracao);
    fixture.componentRef.setInput('analisesConjunto', [
      { id: null, rotulo: 'Parede principal', configuracao, resultado } as AnaliseParedeConjunto,
    ]);
    fixture.componentRef.setInput('paredesAdicionais', paredes);
    fixture.detectChanges();

    const texto = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(texto).toContain('laje dividida em 2 panos');
    expect(texto).not.toContain('quatro panos');
  });

  it('mostra o volume bruto uma vez e o volume após recortes na mesma unidade', () => {
    const fixture = TestBed.createComponent(ResultadosAnaliseComponent);
    const resultado = {
      areaBruta: 48,
      areaLiquida: 48,
      areaAberturas: 0,
      volume: 0.1,
      memoriaCalculoAberturas: '',
      estimativaMaterial: {
        aplicavel: false,
        quantidade: 0,
        unidade: 'm³',
        nomeMaterial: 'Concreto',
        componentes: [],
      },
      resultadosRegrasTecnicas: [],
    } as unknown as AnaliseGeometricaResponse;
    const configuracao = {
      comprimento: 8,
      altura: 2.8,
      espessura: 0.09,
      material: 'Bloco cerâmico',
      portas: 0,
      janelas: 0,
      aberturas: [],
      larguraLaje: 6,
      espessuraLaje: 0.1,
    };
    const analise = {
      id: null,
      rotulo: 'Parede principal',
      configuracao,
      resultado,
    } as AnaliseParedeConjunto;

    fixture.componentRef.setInput('resultado', resultado);
    fixture.componentRef.setInput('resultadoLajeConjunto', resultado);
    fixture.componentRef.setInput('configuracao', configuracao);
    fixture.componentRef.setInput('analisesConjunto', [analise]);
    fixture.componentRef.setInput(
      'paredesAdicionais',
      criarParedesCasaDemonstracao('BLOCO_CERAMICO'),
    );
    fixture.detectChanges();

    const texto = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(texto).toContain(
      '48,00 m² e 4,80 m³ geométricos brutos. O volume bruto aparece uma vez.',
    );
    expect(texto).toContain('Após recortes dos apoios modelados: 4.800,00 L.');
    expect(texto).toContain('no contorno e no interior');
  });

  it('explica a distribuição por pano da madeira quando existem apoios internos', () => {
    const fixture = TestBed.createComponent(ResultadosAnaliseComponent);
    const resultado = {
      areaBruta: 12,
      areaLiquida: 12,
      areaAberturas: 0,
      volume: 0.3,
      memoriaCalculoAberturas: '',
      estimativaMaterial: {
        aplicavel: false,
        quantidade: 0,
        unidade: 'm³',
        nomeMaterial: 'Madeira',
        componentes: [],
      },
      resultadosRegrasTecnicas: [],
      casaAraucaria: {
        paineis: [],
        inventarioEstrutura: { pecas: [], memoriaCalculo: '', fonte: '', limitacoes: '' },
        solicitacoes: {
          baldrames: [],
          frechais: [],
          cargasAxiaisPilares: [],
          memoriaCalculo: '',
          limitacoes: '',
        },
        fonte: '',
        hipotese: '',
        limitacoes: '',
      },
    } as unknown as AnaliseGeometricaResponse;
    const configuracao = {
      comprimento: 8,
      altura: 2.8,
      espessura: 0.1,
      material: 'Madeira',
      portas: 0,
      janelas: 0,
      aberturas: [],
      larguraLaje: 6,
      espessuraLaje: 0.1,
    };
    const analise = {
      id: null,
      rotulo: 'Parede principal',
      configuracao,
      resultado,
    } as AnaliseParedeConjunto;

    fixture.componentRef.setInput('resultado', resultado);
    fixture.componentRef.setInput('resultadoLajeConjunto', resultado);
    fixture.componentRef.setInput('configuracao', configuracao);
    fixture.componentRef.setInput('analisesConjunto', [analise]);
    fixture.componentRef.setInput(
      'paredesAdicionais',
      criarParedesCasaDemonstracao('TABUA_E_MATA_JUNTA'),
    );
    fixture.detectChanges();

    const texto = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(texto).toContain(
      'divide a área de cada pano entre as duas linhas opostas de apoio dos barrotes',
    );
    expect(texto).not.toContain('quatro paredes externas');
  });

  it('marca cada parede conforme o próprio estado e conserva as demais verdes', () => {
    const fixture = TestBed.createComponent(ResultadosAnaliseComponent);
    const resultado = (estado: string, impedimentos: string[] = []) =>
      ({
        areaBruta: 12,
        areaLiquida: 10,
        areaAberturas: 2,
        volume: 1,
        memoriaCalculoAberturas: 'Aberturas verificadas.',
        estimativaMaterial: {
          aplicavel: true,
          quantidade: 10,
          unidade: 'un',
          nomeMaterial: 'Bloco',
          componentes: [],
        },
        resultadosRegrasTecnicas: [],
        avaliacaoConfiguracao: {
          estado,
          impedimentos,
          ressalvas: [],
          criteriosAtendidos: ['Geometria calculada'],
        },
      }) as unknown as AnaliseGeometricaResponse;
    const configuracao = {
      comprimento: 4,
      altura: 2.8,
      espessura: 0.1,
      material: 'Madeira',
      portas: 0,
      janelas: 0,
      aberturas: [],
    };
    const analises = [
      {
        id: null,
        rotulo: 'Parede principal',
        configuracao,
        resultado: resultado('CONFIGURACAO_COERENTE'),
      },
      {
        id: 1,
        rotulo: 'Parede 1',
        configuracao,
        resultado: resultado('CONFIGURACAO_COM_RESSALVAS'),
      },
      {
        id: 2,
        rotulo: 'Parede 2',
        configuracao,
        resultado: resultado('CONFIGURACAO_INADEQUADA', ['Porta fora da parede']),
      },
    ] as AnaliseParedeConjunto[];
    fixture.componentRef.setInput('resultado', analises[0].resultado);
    fixture.componentRef.setInput('analisesConjunto', analises);
    fixture.detectChanges();
    const secoes = (fixture.nativeElement as HTMLElement).querySelectorAll('.avaliacao-parede');
    expect(secoes[0].classList.contains('avaliacao-parede-coerente')).toBe(true);
    expect(secoes[1].classList.contains('avaliacao-parede-ressalvas')).toBe(true);
    expect(secoes[2].classList.contains('avaliacao-parede-erro')).toBe(true);
    expect(secoes[0].textContent).not.toContain('Porta fora da parede');
    expect(secoes[2].textContent).toContain('Porta fora da parede');
  });

  it('mostra o conflito do apoio somente na seção da parede afetada', () => {
    const fixture = TestBed.createComponent(ResultadosAnaliseComponent);
    const resultado = {
      areaBruta: 12,
      areaLiquida: 10,
      areaAberturas: 2,
      volume: 1,
      memoriaCalculoAberturas: '',
      estimativaMaterial: {
        aplicavel: true,
        quantidade: 10,
        unidade: 'un',
        nomeMaterial: 'Bloco',
        componentes: [],
      },
      resultadosRegrasTecnicas: [],
      avaliacaoConfiguracao: {
        estado: 'CONFIGURACAO_COERENTE',
        impedimentos: [],
        ressalvas: [],
        criteriosAtendidos: ['Geometria calculada'],
      },
    } as unknown as AnaliseGeometricaResponse;
    const configuracao = {
      comprimento: 4,
      altura: 2.8,
      espessura: 0.1,
      material: 'Bloco',
      portas: 0,
      janelas: 0,
      aberturas: [],
    };
    const analises = [
      { id: null, rotulo: 'Parede principal', configuracao, resultado },
      {
        id: 2,
        rotulo: 'Parede 2',
        configuracao,
        resultado,
        avisos: ['Apoio intermediário em 2 m omitido após conflito com abertura.'],
      },
    ] as AnaliseParedeConjunto[];
    fixture.componentRef.setInput('resultado', resultado);
    fixture.componentRef.setInput('analisesConjunto', analises);
    fixture.detectChanges();

    const secoes = (fixture.nativeElement as HTMLElement).querySelectorAll('.avaliacao-parede');
    expect(secoes[0].textContent).not.toContain('Apoio intermediário em 2 m');
    expect(secoes[1].textContent).toContain('Apoio intermediário em 2 m');
    expect(
      (fixture.nativeElement as HTMLElement).querySelector('.avaliacao-configuracao'),
    ).toBeNull();
  });

  it('apresenta a falha de resistência como revisão do critério preliminar, sem afirmar falha da estrutura real', () => {
    const fixture = TestBed.createComponent(ResultadosAnaliseComponent);
    const resultado = {
      areaBruta: 12,
      areaLiquida: 12,
      areaAberturas: 0,
      volume: 0.3,
      memoriaCalculoAberturas: '',
      estimativaMaterial: {
        aplicavel: true,
        quantidade: 10,
        unidade: 'un',
        nomeMaterial: 'Bloco',
        componentes: [],
      },
      resultadosRegrasTecnicas: [],
      avaliacaoConfiguracao: {
        estado: 'CONFIGURACAO_INADEQUADA',
        titulo: 'Verificação com erros',
        resumo: 'A solicitação supera o limite resistente.',
        impedimentos: [
          'Viga do painel 1 não atende: solicitação 79,57 kN > limite resistente 45,68 kN.',
        ],
        ressalvas: [],
        criteriosAtendidos: [],
      },
    } as unknown as AnaliseGeometricaResponse;

    fixture.componentRef.setInput('resultado', resultado);
    fixture.detectChanges();

    const texto = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(texto).toContain('Critério resistente não atendido · revisar');
    expect(texto).toContain(
      'este resultado, isoladamente, não conclui que a estrutura real falhará',
    );
    expect(texto).not.toContain('O que precisa ser corrigido');
    expect(
      (fixture.nativeElement as HTMLElement).querySelector('.avaliacao-revisao'),
    ).not.toBeNull();
    expect(
      (fixture.nativeElement as HTMLElement)
        .querySelector('.avaliacao-revisao')
        ?.getAttribute('role'),
    ).toBe('alert');
  });
});
