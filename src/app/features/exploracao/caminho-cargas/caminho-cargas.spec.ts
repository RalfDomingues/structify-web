import { ComponentFixture, DeferBlockState, TestBed } from '@angular/core/testing';
import { CenaAnalise } from '../modelo-cena/modelo-cena';
import { CaminhoCargasComponent } from './caminho-cargas';

describe('CaminhoCargasComponent', () => {
  it('mostra os quatro campos ao selecionar cada tipo de elemento nas vistas 2D e 3D', async () => {
    const fixture = TestBed.createComponent(CaminhoCargasComponent);
    const tipos = [
      'PAREDE',
      'ABERTURA',
      'VERGA',
      'CONTRAVERGA',
      'LAJE',
      'VIGA',
      'APOIO',
      'PILAR',
    ] as const;
    const modelo = criarCena().elementos[1].resultados[0];
    const cena: CenaAnalise = {
      elementos: tipos.map((tipo, indice) => ({
        id: `elemento-${indice}`,
        tipo,
        rotulo: `Elemento ${indice}`,
        posicao: { x: 5 + indice * 10, y: 15, largura: 8, altura: 40 },
        geometriaEspacial: {
          x: indice,
          y: 0,
          z: 0,
          comprimento: 0.8,
          altura: 2,
          profundidade: 0.2,
          esquematica: false,
        },
        resultados: [
          { ...modelo, rotulo: 'Carga solicitante', valor: '10 kN', grupo: 'VERIFICACAO' as const },
          { ...modelo, rotulo: 'Limite resistente', valor: '20 kN', grupo: 'VERIFICACAO' as const },
          {
            ...modelo,
            rotulo: 'Dimensões da peça',
            valor: 'Comprimento 80 cm',
            grupo: 'GEOMETRIA' as const,
            natureza: 'GEOMETRIA' as const,
          },
          {
            ...modelo,
            rotulo: 'Quantidade de materiais',
            valor: '1 un',
            grupo: 'QUANTITATIVOS' as const,
            natureza: 'QUANTITATIVO' as const,
          },
        ],
      })),
      vinculos: [],
      parcelasCarga: [],
      elementoInicialSelecionadoId: 'elemento-0',
    };
    fixture.componentRef.setInput('cena', cena);
    fixture.componentRef.setInput('configuracao', configuracaoDemo());
    fixture.detectChanges();
    const raiz = fixture.nativeElement as HTMLElement;
    const conferirPainel = (indice: number) => {
      const painel = raiz.querySelector('.painel-rastreabilidade')!;
      expect(painel.querySelector('h4')?.textContent).toBe(`Elemento ${indice}`);
      const grupos = [...painel.querySelectorAll<HTMLElement>('.grupo-resultados')];
      expect(grupos).toHaveLength(3);
      expect(
        grupos.flatMap((grupo) =>
          [...grupo.querySelectorAll('article')].map((artigo) => [
            artigo.querySelector('strong')?.textContent?.trim(),
            artigo.querySelector('.valor')?.textContent?.trim(),
          ]),
        ),
      ).toEqual(
        expect.arrayContaining([
          ['Carga solicitante', '10 kN'],
          ['Limite resistente', '20 kN'],
          ['Dimensões da peça', 'Comprimento 80 cm'],
          ['Quantidade de materiais', '1 un'],
        ]),
      );
    };
    for (const indice of tipos.keys()) {
      raiz.querySelector<HTMLButtonElement>(`[data-id="elemento-${indice}"]`)!.click();
      fixture.detectChanges();
      conferirPainel(indice);
    }
    raiz.querySelector<HTMLButtonElement>('.seletor-vista button:nth-child(2)')!.click();
    fixture.detectChanges();
    await renderizarVistaAdiada(fixture);
    const botoes3D = raiz.querySelectorAll<HTMLButtonElement>('.lista-elementos-3d button');
    expect(botoes3D).toHaveLength(tipos.length);
    for (const indice of tipos.keys()) {
      botoes3D[indice].click();
      fixture.detectChanges();
      conferirPainel(indice);
    }
  });

  it('restaura a vista 2D do conjunto com navegação por parede e mantém a vista 3D global', async () => {
    const fixture = TestBed.createComponent(CaminhoCargasComponent);
    const cena = criarCena();
    cena.modeloConjunto = true;
    cena.elementos = [
      {
        ...cena.elementos[0],
        id: 'principal:parede',
        rotulo: 'Parede principal · Painel 1',
        paredeConjuntoId: 'principal',
        geometriaEspacial: {
          x: 0,
          y: 0,
          z: -0.045,
          comprimento: 8,
          altura: 2.8,
          profundidade: 0.09,
          esquematica: false,
        },
      },
      {
        ...cena.elementos[1],
        id: '1:viga-1',
        rotulo: 'Parede 1 · Viga inferior · trecho 1',
        paredeConjuntoId: '1',
      },
      {
        ...cena.elementos[0],
        id: '1:parede',
        rotulo: 'Parede 1 · Painel 1',
        paredeConjuntoId: '1',
        geometriaEspacial: {
          x: 0,
          y: 0,
          z: -0.045,
          comprimento: 6,
          altura: 2.8,
          profundidade: 0.09,
          esquematica: false,
        },
      },
    ];
    cena.elementos.push({
      ...cena.elementos[1],
      id: 'viga-topo-1',
      rotulo: 'Viga superior da laje · parede 1',
      paredeConjuntoId: '1',
    });
    cena.elementos.push(
      {
        ...cena.elementos[1],
        id: 'barrote-principal',
        rotulo: 'Barrote do pano principal',
        paredeConjuntoId: undefined,
        paredesConjuntoIds: ['principal'],
      },
      {
        ...cena.elementos[1],
        id: 'barrote-parede-1',
        rotulo: 'Barrote do pano da parede 1',
        paredeConjuntoId: undefined,
        paredesConjuntoIds: ['1'],
      },
      {
        ...cena.elementos[1],
        id: 'barrote-sem-apoio',
        rotulo: 'Barrote sem parede associada',
        paredeConjuntoId: undefined,
        paredesConjuntoIds: [],
      },
    );
    cena.elementosVista2D = [...cena.elementos];
    cena.elementoInicialSelecionadoId = 'principal:parede';
    fixture.componentRef.setInput('cena', cena);
    fixture.componentRef.setInput('configuracao', configuracaoDemo());
    fixture.detectChanges();
    const raiz = fixture.nativeElement as HTMLElement;
    expect(
      raiz.querySelector('.seletor-vista button:nth-child(2)')?.getAttribute('aria-pressed'),
    ).toBe('true');
    raiz.querySelector<HTMLButtonElement>('.seletor-vista button:first-child')!.click();
    fixture.detectChanges();
    expect(raiz.querySelector('[data-id="principal:parede"]')).toBeTruthy();
    expect(raiz.querySelector('[data-id="1:parede"]')).toBeNull();
    expect(raiz.querySelector('[data-id="viga-topo-1"]')).toBeNull();
    expect(raiz.querySelector('[data-id="barrote-principal"]')).toBeTruthy();
    expect(raiz.querySelector('[data-id="barrote-parede-1"]')).toBeNull();
    expect(raiz.querySelector('[data-id="barrote-sem-apoio"]')).toBeNull();
    const parede1 = [...raiz.querySelectorAll<HTMLButtonElement>('.seletor-paredes button')].find(
      (botao) => botao.textContent?.trim() === 'Parede 1',
    )!;
    parede1.click();
    fixture.detectChanges();
    expect(raiz.querySelector('[data-id="1:parede"]')).toBeTruthy();
    expect(raiz.querySelector('[data-id="principal:parede"]')).toBeNull();
    expect(raiz.querySelector('[data-id="viga-topo-1"]')).toBeTruthy();
    expect(raiz.querySelector('[data-id="barrote-principal"]')).toBeNull();
    expect(raiz.querySelector('[data-id="barrote-parede-1"]')).toBeTruthy();
    expect(raiz.querySelector('[data-id="barrote-sem-apoio"]')).toBeNull();
    expect(raiz.querySelector('[data-id="viga-topo-1"]')?.getAttribute('data-viga')).toBe(
      'superior',
    );
    expect(raiz.querySelector('[data-id="1:viga-1"]')?.getAttribute('data-viga')).toBe('inferior');
    expect(raiz.textContent).toContain('tramos independentes');
    expect(raiz.querySelector('.painel-rastreabilidade h4')?.textContent).toContain('Parede 1');
    raiz.querySelector<HTMLButtonElement>('.seletor-vista button:nth-child(2)')!.click();
    fixture.detectChanges();
    await renderizarVistaAdiada(fixture);
    expect(raiz.querySelector('.lista-elementos-3d')).toBeTruthy();
  });
  it('alterna a vista preservando o elemento e o painel compartilhado', async () => {
    const fixture = TestBed.createComponent(CaminhoCargasComponent);
    const cena = criarCena();
    cena.elementos[0].geometriaEspacial = {
      x: 0,
      y: 0,
      z: -0.045,
      comprimento: 8,
      altura: 2.8,
      profundidade: 0.09,
      esquematica: false,
    };
    cena.elementos[1].geometriaEspacial = {
      x: 0,
      y: 2.8,
      z: -0.06,
      comprimento: 8,
      altura: 0.36,
      profundidade: 0.12,
      esquematica: false,
    };
    fixture.componentRef.setInput('cena', cena);
    fixture.componentRef.setInput('configuracao', configuracaoDemo());
    fixture.detectChanges();

    const raiz = fixture.nativeElement as HTMLElement;
    const botaoViga = raiz.querySelector<HTMLButtonElement>('[data-id="viga"]')!;
    botaoViga.click();
    fixture.detectChanges();
    raiz.querySelector<HTMLButtonElement>('.seletor-vista button:nth-child(2)')!.click();
    fixture.detectChanges();
    await renderizarVistaAdiada(fixture);

    expect(
      raiz.querySelector('.seletor-vista button:nth-child(2)')?.getAttribute('aria-pressed'),
    ).toBe('true');
    expect(raiz.querySelector('.painel-rastreabilidade h4')?.textContent).toContain(
      'Viga biapoiada',
    );
    const botaoParede3d = [
      ...raiz.querySelectorAll<HTMLButtonElement>('.lista-elementos-3d button'),
    ].find((botao) => botao.textContent?.includes('Parede'));
    expect(botaoParede3d).toBeTruthy();
    botaoParede3d!.click();
    fixture.detectChanges();
    expect(raiz.querySelector('.painel-rastreabilidade h4')?.textContent).toBe('Parede');
  });

  it('deve trocar o painel de rastreabilidade ao selecionar um elemento', async () => {
    const fixture = TestBed.createComponent(CaminhoCargasComponent);
    fixture.componentRef.setInput('cena', criarCena());
    fixture.componentRef.setInput('configuracao', configuracaoDemo());
    fixture.detectChanges();

    const botoes = (fixture.nativeElement as HTMLElement).querySelectorAll<HTMLButtonElement>(
      '.elemento',
    );
    botoes[1].click();
    fixture.detectChanges();

    const painel = (fixture.nativeElement as HTMLElement).querySelector('.painel-rastreabilidade');
    expect(botoes[1].getAttribute('aria-pressed')).toBe('true');
    expect(painel?.textContent).toContain('Viga biapoiada');
    expect(painel?.textContent).toContain('Momento máximo');
    expect(painel?.textContent).toContain('Melo (2013)');
    expect(painel?.textContent).not.toContain('Hipótese');
    expect(painel?.textContent).not.toContain('As informações seguem a mesma ordem');
    expect(painel?.textContent).toContain('Viga biapoiada');
    expect(painel?.textContent).toContain('Identificação');
    expect(painel?.textContent).toContain('Regra ou memória');
    expect(painel?.querySelector('.resultado-principal')).toBeTruthy();
    expect(painel?.textContent).not.toContain('Verificação');
    expect(painel?.textContent).not.toContain('Não verificado quanto à capacidade resistente');
    expect(
      [...painel!.querySelectorAll('.grupo-resultados summary.titulo-grupo-resultados')].map(
        (titulo) => titulo.textContent?.trim(),
      ),
    ).toEqual(['Geometria', 'Quantitativos', 'Cargas e efeitos na peça — abrir detalhes']);
    expect(painel?.textContent).not.toContain('Sem informação aplicável neste nível');
  });

  it('deve explicar quando um resultado não possui referência externa específica', () => {
    const fixture = TestBed.createComponent(CaminhoCargasComponent);
    const cena = criarCena();
    cena.elementos[0].resultados = [
      {
        ...cena.elementos[1].resultados[0],
        rastreabilidade: {
          ...cena.elementos[1].resultados[0].rastreabilidade,
          fonte: 'Transferência simplificada para as vigas.',
        },
      },
    ];
    fixture.componentRef.setInput('cena', cena);
    fixture.componentRef.setInput('configuracao', configuracaoDemo());
    fixture.detectChanges();

    expect((fixture.nativeElement as HTMLElement).textContent).not.toContain(
      'Transferência simplificada para as vigas',
    );
    expect(
      (fixture.nativeElement as HTMLElement).querySelector('.painel-rastreabilidade')?.textContent,
    ).toContain('Sem referência externa específica para este resultado geométrico');
  });

  it('deve ocultar os campos de hipótese e verificação em todos os elementos', () => {
    const fixture = TestBed.createComponent(CaminhoCargasComponent);
    const casos = [
      {
        id: 'alvenaria',
        rotulo: 'Parede de alvenaria',
        confiabilidade: 'Referência bruta fora da faixa de esbeltez',
        limitacao:
          'Perfil de referência; produto real, excentricidade e aberturas não foram verificados.',
      },
      {
        id: 'madeira',
        rotulo: 'Vedação de tábuas',
        confiabilidade: 'Modelo teórico condicional',
        limitacao: 'Vínculos ainda não foram comprovados; não é resistência de cálculo.',
      },
      {
        id: 'contraverga',
        rotulo: 'Contraverga',
        confiabilidade: 'Vão hipotético com apoio contínuo inferior',
        limitacao: 'Ação do caixilho e fissuração não foram verificadas.',
      },
    ];
    const cena: CenaAnalise = {
      elementos: casos.map((caso) => ({
        id: caso.id,
        tipo: caso.id === 'contraverga' ? 'CONTRAVERGA' : 'PAREDE',
        rotulo: caso.rotulo,
        posicao: { x: 5, y: 5, largura: 40, altura: 20 },
        resultados: [
          {
            rotulo: 'Limite resistente',
            valor: '10 kN/m',
            natureza: 'VERIFICACAO',
            grupo: 'VERIFICACAO',
            estadoVerificacao: 'NAO_VERIFICADO',
            ordem: 1,
            destaque: 'PRINCIPAL',
            confiabilidade: caso.confiabilidade,
            interpretacao: 'Estimativa preliminar sob hipóteses explícitas.',
            rastreabilidade: {
              entrada: 'Geometria informada.',
              regra: 'Modelo preliminar do elemento.',
              fonte: 'Referência técnica registrada.',
              hipotese: caso.confiabilidade,
              limitacao: caso.limitacao,
            },
          },
        ],
      })),
      vinculos: [],
      parcelasCarga: [],
      elementoInicialSelecionadoId: 'alvenaria',
    };
    fixture.componentRef.setInput('cena', cena);
    fixture.componentRef.setInput('configuracao', configuracaoDemo());
    fixture.detectChanges();

    for (const caso of casos) {
      const botao = (fixture.nativeElement as HTMLElement).querySelector<HTMLButtonElement>(
        `[data-id="${caso.id}"]`,
      )!;
      botao.click();
      fixture.detectChanges();
      const painel = (fixture.nativeElement as HTMLElement).querySelector(
        '.painel-rastreabilidade',
      )!;
      painel
        .querySelector('article details summary')
        ?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
      fixture.detectChanges();
      expect(painel.textContent).not.toContain('Hipótese');
      expect(painel.textContent).not.toContain('Verificação');
      expect(painel.textContent).not.toContain('Não verificado quanto à capacidade resistente');
      expect(painel.textContent).toContain(caso.confiabilidade);
      expect(painel.textContent).toContain(caso.limitacao);
    }
  });
});

async function renderizarVistaAdiada(
  fixture: ComponentFixture<CaminhoCargasComponent>,
): Promise<void> {
  const blocos = await fixture.getDeferBlocks();
  for (const bloco of blocos) await bloco.render(DeferBlockState.Complete);
  fixture.detectChanges();
  await fixture.whenStable();
  fixture.detectChanges();
}

function criarCena(): CenaAnalise {
  const rastreabilidade = {
    entrada: 'Vão de 4 m.',
    regra: 'M = qL²/8.',
    fonte: 'Melo (2013).',
    hipotese: 'Viga biapoiada.',
    limitacao: 'Não verifica resistência.',
  };
  return {
    elementos: [
      {
        id: 'parede',
        tipo: 'PAREDE',
        rotulo: 'Parede',
        posicao: { x: 10, y: 10, largura: 80, altura: 50 },
        resultados: [],
      },
      {
        id: 'viga',
        tipo: 'VIGA',
        rotulo: 'Viga biapoiada',
        posicao: { x: 10, y: 70, largura: 80, altura: 8 },
        resultados: [
          {
            rotulo: 'Momento máximo',
            valor: '10 kN·m',
            natureza: 'SOLICITACAO',
            grupo: 'ACOES_SOLICITACOES',
            estadoVerificacao: 'NAO_VERIFICADO',
            ordem: 1,
            destaque: 'PRINCIPAL',
            rastreabilidade,
          },
          {
            rotulo: 'Volume de concreto',
            valor: '1 m³',
            natureza: 'QUANTITATIVO',
            grupo: 'QUANTITATIVOS',
            estadoVerificacao: 'NAO_SE_APLICA',
            ordem: 1,
            destaque: 'COMPLEMENTAR',
            rastreabilidade,
          },
          {
            rotulo: 'Área da seção',
            valor: '0,2 m²',
            natureza: 'GEOMETRIA',
            grupo: 'GEOMETRIA',
            estadoVerificacao: 'NAO_SE_APLICA',
            ordem: 1,
            destaque: 'COMPLEMENTAR',
            rastreabilidade,
          },
        ],
      },
    ],
    vinculos: [{ origemId: 'parede', destinoId: 'viga', rotulo: 'transfere peso' }],
    parcelasCarga: [],
    elementoInicialSelecionadoId: 'parede',
  };
}

function configuracaoDemo() {
  return {
    comprimento: 8,
    altura: 2.8,
    espessura: 0.09,
    material: 'Bloco cerâmico',
    portas: 1,
    janelas: 2,
    aberturas: [],
    comprimentoLaje: 4,
    larguraLaje: 2,
    espessuraLaje: 0.1,
  };
}
