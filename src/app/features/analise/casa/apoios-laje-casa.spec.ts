import { criarParedesCasaDemonstracao } from '../formulario-analise/cenarios-formulario';
import { detectarMalhaApoiosLaje } from './apoios-laje-casa';

describe('apoios físicos da casa demonstrativa', () => {
  it('trata como apoio de extremidade o cruzamento quase coincidente do snapshot v9', () => {
    const parede = (
      id: number,
      eixo: 'X' | 'Z',
      inicioX: number,
      inicioZ: number,
      fimX: number,
      fimZ: number,
      larguraViga = 30,
    ) => ({
      id,
      eixo,
      inicioX,
      inicioZ,
      fimX,
      fimZ,
      espessura: 0.09,
      baseY: 0,
      altura: 2.8,
      sentido: -1 as const,
      valores: {
        pilar: { incluir: true, menorDimensao: 25, unidadeMenorDimensao: 'cm' },
        viga: { largura: larguraViga, unidadeLargura: 'cm' },
      },
    });
    const paredes = [
      parede(1, 'X', 8, 0, 8, -6),
      parede(2, 'Z', 8, -6, 0, -6, 35),
      parede(3, 'X', 0, -6, 0, 0),
      parede(4, 'Z', 0, -3, 8, -3, 60),
      parede(5, 'X', 4, 0, 4, -6, 60),
      parede(6, 'X', 2.1031462260933687, -3.045, 2.1031462260933687, -6.045),
    ];

    const malha = detectarMalhaApoiosLaje(8, 6, paredes, false, 0.09);

    expect(malha?.tipo).toBe('GRADE_INTERNA');
    expect(malha?.apoiosIntermediariosPorParede.get(6)).toEqual([]);
    expect(malha?.apoiosIntermediariosPorParede.get(4)).toEqual([2.103146, 4]);
  });

  it('reconhece dois panos com o encontro pelas faces da parede interna na versão 27', () => {
    const parede = (
      id: number,
      eixo: 'X' | 'Z',
      inicioX: number,
      inicioZ: number,
      fimX: number,
      fimZ: number,
    ) => ({
      id,
      eixo,
      inicioX,
      inicioZ,
      fimX,
      fimZ,
      espessura: 0.09,
      baseY: 0,
      altura: 2.795,
      sentido: -1 as const,
      valores: { pilar: { incluir: true }, viga: { largura: 19, unidadeLargura: 'cm' } },
    });
    const paredes = [
      parede(1, 'X', 8, 0, 8, -6),
      parede(2, 'Z', 8, -6, 0, -6),
      parede(3, 'X', 0, -6, 0, 0),
      parede(4, 'X', 3.5333738085379514, -0.045, 3.5333738085379514, -5.955),
    ];

    const malha = detectarMalhaApoiosLaje(8, 6, paredes, false, 0.09);

    expect(malha?.tipo).toBe('GRADE_INTERNA');
    expect(malha?.panos).toHaveLength(2);
    expect(malha?.panos[0].area).toBeCloseTo(3.5333738085379514 * 6);
    expect(malha?.panos[1].area).toBeCloseTo((8 - 3.5333738085379514) * 6);
  });
  it('divide o pano inferior na parede 6 e conserva a área tributária de todos os apoios', () => {
    const paredes = criarParedesCasaDemonstracao('BLOCO_CERAMICO');
    const malha = detectarMalhaApoiosLaje(8, 6, paredes, false, 0.14);
    expect(malha).not.toBeNull();
    expect(malha?.panos.map((pano) => [pano.largura, pano.profundidade, pano.area])).toEqual([
      [4, 3, 12],
      [4, 3, 12],
      [4, 3, 12],
      [2, 3, 6],
      [2, 3, 6],
    ]);
    expect(malha?.vaoMaximo).toBe(3);
    expect(malha?.tipo).toBe('GRADE_INTERNA');
    expect(Object.fromEntries(malha!.areasPorParede)).toEqual({
      null: 7.5,
      1: 4.25,
      2: 5.75,
      3: 4.5,
      4: 13.25,
      5: 8.75,
      6: 4,
    });
    expect([...malha!.areasPorParede.values()].reduce((soma, area) => soma + area, 0)).toBe(48);
    expect(malha?.apoiosParciais).toEqual([
      { idParede: 6, eixo: 'X', x: 6, z: -6, comprimento: 3, largura: 0.3 },
    ]);
    expect(malha?.areasPorParede.get(6)).toBe(4);
    const malhaMadeira = detectarMalhaApoiosLaje(8, 6, paredes, true, 0.14);
    expect(malhaMadeira?.panos.map((pano) => pano.eixoBarrotes)).toEqual(['Z', 'Z', 'Z', 'X', 'X']);
    expect(
      [...malhaMadeira!.areasPorParedeMadeira.values()].reduce((soma, area) => soma + area, 0),
    ).toBe(48);
    expect(malhaMadeira?.areasPorParedeMadeira.get(4)).toBeGreaterThan(0);
    expect(malhaMadeira?.areasPorParedeMadeira.get(6)).toBeGreaterThan(0);
    expect(Object.fromEntries(malha!.apoiosIntermediariosPorParede)).toEqual({
      null: [4],
      1: [3],
      2: [2, 4],
      3: [3],
      4: [4, 6],
      5: [3],
      6: [],
    });
  });

  it('converte cruzamentos para a coordenada local de uma parede desenhada no sentido decrescente', () => {
    const paredes = criarParedesCasaDemonstracao('BLOCO_CERAMICO');
    const malha = detectarMalhaApoiosLaje(8, 6, paredes, false, 0.09)!;
    const paredeDeFundo = paredes.find((parede) => parede.id === 2)!;

    expect([paredeDeFundo.inicioX, paredeDeFundo.fimX]).toEqual([8, 0]);
    // Os cruzamentos globais em x=4 e x=6 correspondem aos offsets locais 4 e 2
    // medidos a partir do início da parede em x=8, não a 4 e 6 metros.
    expect(malha.apoiosIntermediariosPorParede.get(2)).toEqual([2, 4]);
  });

  it('aceita estúdio sem divisórias estruturais, mas recusa uma malha interna incompleta', () => {
    const paredes = criarParedesCasaDemonstracao('BLOCO_CERAMICO');
    const estudio = detectarMalhaApoiosLaje(
      8,
      6,
      paredes.filter((parede) => parede.id <= 3),
      false,
      0.14,
    );
    expect(estudio?.tipo).toBe('PERIMETRO');
    expect(estudio?.panos.map((pano) => pano.area)).toEqual([48]);
    expect([...estudio!.areasPorParede.values()].reduce((soma, area) => soma + area, 0)).toBe(48);
    const alternativaComApoioParcial = detectarMalhaApoiosLaje(
      8,
      6,
      paredes.filter((parede) => parede.id !== 5),
      false,
      0.14,
    );
    expect(alternativaComApoioParcial?.areasPorParede.get(6)).toBeGreaterThan(0);
    expect(
      [...alternativaComApoioParcial!.areasPorParede.values()].reduce(
        (total, area) => total + area,
        0,
      ),
    ).toBeCloseTo(48);
    expect(
      detectarMalhaApoiosLaje(
        8,
        6,
        paredes.filter((parede) => parede.id !== 3),
        false,
        0.14,
      ),
    ).toBeNull();
    expect(
      detectarMalhaApoiosLaje(
        8,
        6,
        paredes.map((parede) => (parede.id === 4 ? { ...parede, fimX: 7.5 } : parede)),
        false,
        0.14,
      ),
    ).toBeNull();
  });

  it('combina apoios parciais horizontais e verticais em posições diferentes', () => {
    const paredes = criarParedesCasaDemonstracao('BLOCO_CERAMICO');
    const apoioHorizontal = {
      id: 7,
      eixo: 'Z' as const,
      inicioX: 0,
      fimX: 4,
      inicioZ: -1.5,
      fimZ: -1.5,
      espessura: 0.09,
      baseY: 0,
      altura: 2.8,
      sentido: 1 as const,
      valores: { pilar: { incluir: true }, viga: { largura: 30, unidadeLargura: 'cm' } },
    };
    const malha = detectarMalhaApoiosLaje(8, 6, [...paredes, apoioHorizontal], false, 0.09);

    expect(malha?.panos).toHaveLength(6);
    expect(
      malha?.apoiosParciais?.map((apoio) => [apoio.idParede, apoio.eixo, apoio.comprimento]),
    ).toEqual([
      [6, 'X', 3],
      [7, 'Z', 4],
    ]);
    expect(malha?.areasPorParede.get(6)).toBeGreaterThan(0);
    expect(malha?.areasPorParede.get(7)).toBeGreaterThan(0);
    expect(
      [...malha!.areasPorParede.values()].reduce((total, area) => total + area, 0),
    ).toBeCloseTo(48);
  });

  it('aceita várias linhas internas completas sem limitar a malha a uma cruz', () => {
    const paredes = criarParedesCasaDemonstracao('BLOCO_CERAMICO');
    const apoio = (
      id: number,
      eixo: 'X' | 'Z',
      inicioX: number,
      inicioZ: number,
      fimX: number,
      fimZ: number,
    ) => ({
      id,
      eixo,
      inicioX,
      inicioZ,
      fimX,
      fimZ,
      espessura: 0.09,
      baseY: 0,
      altura: 2.8,
      sentido: 1 as const,
      valores: { pilar: { incluir: true }, viga: { largura: 30, unidadeLargura: 'cm' } },
    });
    const malha = detectarMalhaApoiosLaje(
      8,
      6,
      [
        ...paredes.filter((parede) => parede.id !== 6),
        apoio(7, 'X', 2, 0, 2, -6),
        apoio(8, 'Z', 0, -2, 8, -2),
      ],
      false,
      0.09,
    );

    expect(malha?.panos).toHaveLength(9);
    expect(
      malha?.linhasApoio?.filter((linha) => linha.idParede === 7 || linha.idParede === 8),
    ).toHaveLength(2);
    expect(
      [...malha!.areasPorParede.values()].reduce((total, area) => total + area, 0),
    ).toBeCloseTo(48);
  });

  it('reconhece o contorno quase alinhado do arquivo teste-1-v18.json', () => {
    const [direita, fundos, esquerda] = criarParedesCasaDemonstracao('BLOCO_CERAMICO');
    const paredes = [
      {
        ...direita,
        inicioX: 4.346290230076702,
        fimX: 4.346290230076702,
        inicioZ: -0.045,
        fimZ: -1.993,
      },
      {
        ...fundos,
        inicioX: 4.301290228288563,
        fimX: 0.030290228288563092,
        inicioZ: -1.954719136145438,
        fimZ: -1.954719136145438,
      },
      {
        ...esquerda,
        inicioX: 0.04811375734356574,
        fimX: 0.04811375734356574,
        inicioZ: -0.045,
        fimZ: -2.129,
      },
    ];
    const malha = detectarMalhaApoiosLaje(4.468, 2, paredes, false, 0.09);
    expect(malha?.tipo).toBe('PERIMETRO');
    expect(malha?.maiorDesvioEncontro).toBeCloseTo(0);
    expect(malha?.areasPorParede.get(null)).toBeCloseTo(3.468);
    expect([...malha!.areasPorParede.values()].reduce((soma, area) => soma + area, 0)).toBeCloseTo(
      8.936,
    );
    const comFresta = detectarMalhaApoiosLaje(
      4.468,
      2,
      paredes.map((parede) =>
        parede.id === direita.id
          ? { ...parede, inicioX: 4.446290230076702, fimX: 4.446290230076702 }
          : parede,
      ),
      false,
      0.09,
    );
    expect(comFresta?.maiorDesvioEncontro).toBeCloseTo(0.1);
  });
});
