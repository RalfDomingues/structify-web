import {
  arrastouComBotaoDireito,
  moverAbertura3d,
  redimensionarElemento3d,
  resolverMovimentoAberturaAdicional,
  resolverPreviaDimensoesParedePrincipal,
  resolverSolturaAberturaAdicional,
  resolverSolturaPrincipal,
} from './gestos-editor-3d';
import {
  decidirAcaoPointerDown3d,
  decidirPointerDownAdicaoParede3d,
  decidirPointerMove3d,
  decidirPointerUp3d,
} from './decisoes-pointer-editor-3d';

describe('gestos do editor de fachada 3D', () => {
  it('classifica os alvos de pointerDown sem mover efeitos do componente', () => {
    expect(decidirAcaoPointerDown3d(null, null)).toEqual({ tipo: 'SEM_ALVO' });
    expect(decidirAcaoPointerDown3d({ tipo: 'PAREDE' }, 'JANELA')).toEqual({
      tipo: 'INSERIR_ABERTURA_PAREDE',
      acao: { tipo: 'PAREDE' },
      tipoAbertura: 'JANELA',
    });
    expect(decidirAcaoPointerDown3d({ tipo: 'PAREDE_ADICIONAL', id: 2 }, 'PORTA')).toEqual({
      tipo: 'INSERIR_ABERTURA_PAREDE_ADICIONAL',
      acao: { tipo: 'PAREDE_ADICIONAL', id: 2 },
      tipoAbertura: 'PORTA',
    });
    expect(
      decidirAcaoPointerDown3d({ tipo: 'REDIMENSIONAR_PAREDE_ADICIONAL', id: 2 }, null).tipo,
    ).toBe('REDIMENSIONAR_PAREDE_ADICIONAL');
    expect(
      decidirAcaoPointerDown3d({ tipo: 'ABERTURA_ADICIONAL', id: 2, indice: 0 }, null).tipo,
    ).toBe('GESTO_ABERTURA_ADICIONAL');
    expect(
      decidirAcaoPointerDown3d({ tipo: 'REDIMENSIONAR_ABERTURA_ADICIONAL', id: 2, indice: 0 }, null)
        .tipo,
    ).toBe('GESTO_ABERTURA_ADICIONAL');
    expect(decidirAcaoPointerDown3d({ tipo: 'PAREDE_ADICIONAL', id: 2 }, null).tipo).toBe(
      'MOVER_PAREDE_ADICIONAL',
    );
    expect(decidirAcaoPointerDown3d({ tipo: 'PILAR' }, null).tipo).toBe('ALVO_SEM_GESTO');
    expect(decidirAcaoPointerDown3d({ tipo: 'VIGA' }, null).tipo).toBe('ALVO_SEM_GESTO');
    expect(decidirAcaoPointerDown3d({ tipo: 'ABERTURA', indice: 0 }, null).tipo).toBe(
      'GESTO_PRINCIPAL',
    );
    expect(decidirAcaoPointerDown3d({ tipo: 'REDIMENSIONAR_PAREDE' }, null).tipo).toBe(
      'GESTO_PRINCIPAL',
    );
  });

  it('preserva a prioridade entre mover a prévia e iniciar a adição da parede', () => {
    expect(
      decidirPointerDownAdicaoParede3d({
        gestoAtivo: true,
        hitNaPrevia: true,
        hitPermiteIniciar: true,
      }),
    ).toEqual({ tipo: 'MOVER_PREVIA', bloquearEvento: true });
    expect(
      decidirPointerDownAdicaoParede3d({
        gestoAtivo: true,
        hitNaPrevia: false,
        hitPermiteIniciar: true,
      }),
    ).toEqual({ tipo: 'IGNORAR', bloquearEvento: true });
    expect(
      decidirPointerDownAdicaoParede3d({
        gestoAtivo: false,
        hitNaPrevia: false,
        hitPermiteIniciar: false,
      }),
    ).toEqual({ tipo: 'INICIAR', bloquearEvento: false });
  });

  it('prioriza os gestos ativos na classificação de movimento e soltura', () => {
    expect(
      decidirPointerMove3d({
        arrastandoPreviaParede: true,
        gestoAberturaAdicional: true,
        gestoParedeAdicional: true,
        gestoPrincipal: true,
      }),
    ).toBe('PREVIA_PAREDE');
    expect(
      decidirPointerMove3d({
        arrastandoPreviaParede: false,
        gestoAberturaAdicional: true,
        gestoParedeAdicional: true,
        gestoPrincipal: true,
      }),
    ).toBe('ABERTURA_ADICIONAL');
    expect(
      decidirPointerMove3d({
        arrastandoPreviaParede: false,
        gestoAberturaAdicional: false,
        gestoParedeAdicional: true,
        gestoPrincipal: true,
      }),
    ).toBe('PAREDE_ADICIONAL');
    expect(
      decidirPointerMove3d({
        arrastandoPreviaParede: false,
        gestoAberturaAdicional: false,
        gestoParedeAdicional: false,
        gestoPrincipal: true,
      }),
    ).toBe('GESTO_PRINCIPAL');
    expect(
      decidirPointerMove3d({
        arrastandoPreviaParede: false,
        gestoAberturaAdicional: false,
        gestoParedeAdicional: false,
        gestoPrincipal: false,
      }),
    ).toBe('SEM_ACAO');

    const estadoSemGesto = {
      botaoDireito: false,
      arrastandoPreviaParede: false,
      gestoAberturaAdicional: false,
      gestoParedeAdicional: false,
      gestoPrincipal: false,
      clicou: false,
    };
    expect(
      decidirPointerUp3d({ ...estadoSemGesto, botaoDireito: true, arrastandoPreviaParede: true }),
    ).toBe('BOTAO_DIREITO');
    expect(
      decidirPointerUp3d({
        ...estadoSemGesto,
        arrastandoPreviaParede: true,
        gestoAberturaAdicional: true,
      }),
    ).toBe('PREVIA_PAREDE');
    expect(
      decidirPointerUp3d({
        ...estadoSemGesto,
        gestoAberturaAdicional: true,
        gestoParedeAdicional: true,
      }),
    ).toBe('ABERTURA_ADICIONAL');
    expect(
      decidirPointerUp3d({ ...estadoSemGesto, gestoParedeAdicional: true, gestoPrincipal: true }),
    ).toBe('PAREDE_ADICIONAL');
    expect(decidirPointerUp3d({ ...estadoSemGesto, gestoPrincipal: true, clicou: true })).toBe(
      'GESTO_PRINCIPAL',
    );
    expect(decidirPointerUp3d({ ...estadoSemGesto, clicou: true })).toBe('CLIQUE');
    expect(decidirPointerUp3d(estadoSemGesto)).toBe('SEM_ACAO');
  });

  it('diferencia clique direito do arraste de câmera', () => {
    expect(arrastouComBotaoDireito({ x: 100, y: 100 }, { x: 104, y: 104 })).toBe(false);
    expect(arrastouComBotaoDireito({ x: 100, y: 100 }, { x: 110, y: 100 })).toBe(true);
  });
  it('move janela nos dois eixos, preservando as cotas em metros', () => {
    expect(moverAbertura3d(2, 'JANELA', 3, 1.2, -0.5, 0.3)).toEqual({
      indice: 2,
      centro: 2.5,
      base: 1.5,
    });
  });

  it('mantém portas no piso durante o arraste vertical', () => {
    expect(moverAbertura3d(0, 'PORTA', 2, 0, 0.25, 2)).toEqual({
      indice: 0,
      centro: 2.25,
      base: 0,
    });
  });

  it('redimensiona a parede e uma abertura usando deltas do mesmo plano', () => {
    expect(redimensionarElemento3d('PAREDE', null, 8, 3, 1, -0.2)).toEqual({
      alvo: 'PAREDE',
      indice: null,
      largura: 9,
      altura: 2.8,
    });
    expect(redimensionarElemento3d('ABERTURA', 1, 1.2, 1, 0.1, 0.2)).toEqual({
      alvo: 'ABERTURA',
      indice: 1,
      largura: 1.3,
      altura: 1.2,
    });
  });

  it('confirma somente mudanças perceptíveis ao soltar uma abertura adicional', () => {
    const gesto = {
      indice: 3,
      centro: 2,
      base: 0.8,
      largura: 1,
      altura: 1,
      alteracao: { centro: 2.002, base: 0.8 },
      dimensoes: { largura: 1.0005, altura: 1.2 },
    };
    expect(resolverSolturaAberturaAdicional(gesto)).toEqual({
      posicao: { indice: 3, centro: 2.002, base: 0.8 },
      dimensoes: { alvo: 'ABERTURA', indice: 3, largura: 1.0005, altura: 1.2 },
      reconstruirCena: true,
    });
    expect(
      resolverSolturaAberturaAdicional({
        ...gesto,
        alteracao: { centro: 2.0005, base: 0.8 },
        dimensoes: null,
      }),
    ).toEqual({
      posicao: null,
      dimensoes: null,
      reconstruirCena: true,
    });
    expect(
      resolverSolturaAberturaAdicional({ ...gesto, alteracao: null, dimensoes: null }),
    ).toEqual({ posicao: null, dimensoes: null, reconstruirCena: false });
  });

  it('aplica o encaixe da parede principal só à alteração de suas dimensões', () => {
    const paredes = [
      {
        id: 1,
        eixo: 'X' as const,
        inicioX: 4.35,
        fimX: 4.35,
        inicioZ: 0,
        fimZ: -2,
        baseY: 0,
        altura: 2.38,
        espessura: 0.09,
        sentido: -1 as const,
      },
    ];
    expect(
      resolverSolturaPrincipal(
        { tipo: 'DIMENSOES', alvo: 'PAREDE', indice: null, largura: 4.468, altura: 2.364 },
        paredes,
      ),
    ).toEqual({
      tipo: 'DIMENSOES',
      alvo: 'PAREDE',
      indice: null,
      largura: 4.35,
      altura: 2.38,
    });
    const posicao = { tipo: 'POSICAO' as const, indice: 2, centro: 1.4, base: 0.7 };
    expect(resolverSolturaPrincipal(posicao, paredes)).toBe(posicao);
  });

  it('resolve movimento e redimensionamento de abertura adicional com a validação da parede', () => {
    const parede = {
      id: 1,
      eixo: 'Z' as const,
      inicioX: 0,
      inicioZ: 0,
      fimX: 5,
      fimZ: 0,
      baseY: 0,
      altura: 2.8,
      espessura: 0.15,
      sentido: 1 as const,
      aberturas: [
        {
          tipo: 'JANELA',
          largura: 1,
          unidadeLargura: 'm',
          altura: 1,
          unidadeAltura: 'm',
          centroHorizontal: 2,
          distanciaPiso: 0.8,
          unidadeDistanciaPiso: 'm',
        },
      ],
    };
    const gesto = {
      dadosParede: parede,
      indice: 0,
      inicioX: 0,
      inicioY: 0,
      centro: 2,
      base: 0.8,
      largura: 1,
      altura: 1,
      comprimento: 5,
      alturaParede: 2.8,
      modo: 'MOVER' as const,
      alteracao: null,
      dimensoes: null,
    };
    expect(resolverMovimentoAberturaAdicional(gesto, { x: 0.2, y: 0.1 })).toEqual({
      modo: 'MOVER',
      centro: 2.2,
      base: 0.9,
      largura: 1,
      altura: 1,
    });
    expect(
      resolverMovimentoAberturaAdicional({ ...gesto, modo: 'REDIMENSIONAR' }, { x: 0.2, y: 0.1 }),
    ).toEqual({
      modo: 'REDIMENSIONAR',
      centro: 2.1,
      base: 0.8,
      largura: 1.2,
      altura: 1.1,
    });
    expect(
      resolverMovimentoAberturaAdicional({ ...gesto, indice: 9 }, { x: 0.2, y: 0.1 }),
    ).toBeNull();
  });

  it('mantém o guia da parede principal ligado à prévia, sem encaixar a medida durante o arraste', () => {
    const paredes = [
      {
        id: 1,
        eixo: 'X' as const,
        inicioX: 4.35,
        fimX: 4.35,
        inicioZ: 0,
        fimZ: -2,
        baseY: 0,
        altura: 2.38,
        espessura: 0.09,
        sentido: -1 as const,
      },
    ];
    expect(resolverPreviaDimensoesParedePrincipal(4, 2, 0.468, 0.364, paredes)).toEqual({
      dimensoes: { alvo: 'PAREDE', indice: null, largura: 4.468, altura: 2.364 },
      guiaComprimento: 'Ponta alinhada à parede 1.',
      guiaAltura: 'Topo alinhado à parede 1.',
    });
  });
});
