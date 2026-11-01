import { aberturasVisiveisDaParede, atualizarParedeCasa, criarCasaRetangular } from './modelo-casa';

describe('modelo retangular da casa', () => {
  const parede = {
    schemaVersion: 1 as const,
    valores: {
      comprimento: 800,
      unidadeComprimento: 'cm',
      altura: 2.8,
      codigoMaterial: 'BLOCO_CERAMICO',
    },
    aberturas: [{ tipo: 'PORTA', largura: 0.9, centroHorizontal: 2 }],
  };

  it('forma quatro lados conectados e mantém a abertura somente na fachada original', () => {
    const casa = criarCasaRetangular(parede, 6);
    expect(
      casa.paredes.map((p) => [p.id, p.origemX, p.origemZ, p.orientacao, p.valores['comprimento']]),
    ).toEqual([
      ['frente', 0, 0, 0, 800],
      ['direita', 8, 0, 90, 600],
      ['fundos', 8, 6, 180, 800],
      ['esquerda', 0, 6, 270, 600],
    ]);
    expect(casa.paredes.map((p) => p.aberturas.length)).toEqual([1, 0, 0, 0]);
    expect(parede.valores.comprimento).toBe(800);
  });

  it('reajusta o contorno ao alterar uma parede e preserva as demais configurações', () => {
    const casa = criarCasaRetangular(parede, 6);
    const fundos = {
      ...casa.paredes[2],
      valores: { ...casa.paredes[2].valores, comprimento: 1000, codigoMaterial: 'BLOCO_CONCRETO' },
    };
    const atualizada = atualizarParedeCasa(casa, fundos);
    expect(atualizada.paredes.map((p) => p.valores['comprimento'])).toEqual([1000, 600, 1000, 600]);
    expect(atualizada.paredes[1].origemX).toBe(10);
    expect(atualizada.paredes[2].origemX).toBe(10);
    expect(atualizada.paredes[2].valores['codigoMaterial']).toBe('BLOCO_CONCRETO');
    expect(atualizada.paredes[0].aberturas).toEqual(parede.aberturas);
  });

  it('usa a parede esquerda alterada como profundidade e reconecta o retângulo', () => {
    const casa = criarCasaRetangular(parede, 6);
    const esquerda = {
      ...casa.paredes[3],
      valores: { ...casa.paredes[3].valores, comprimento: 750 },
    };

    const atualizada = atualizarParedeCasa(casa, esquerda);

    expect(
      atualizada.paredes.map((lado) => [
        lado.id,
        lado.origemX,
        lado.origemZ,
        lado.valores['comprimento'],
      ]),
    ).toEqual([
      ['frente', 0, 0, 800],
      ['direita', 8, 0, 750],
      ['fundos', 8, 7.5, 800],
      ['esquerda', 0, 7.5, 750],
    ]);
    expect(atualizada.paredes[3].valores['unidadeComprimento']).toBe('cm');
  });

  it('recusa dimensões não positivas', () => {
    expect(() => criarCasaRetangular(parede, 0)).toThrow();
    expect(() =>
      criarCasaRetangular({ ...parede, valores: { ...parede.valores, comprimento: null } }, 6),
    ).toThrow();
  });

  it('projeta aberturas com unidades e posições automáticas preservadas', () => {
    const casa = criarCasaRetangular(
      {
        ...parede,
        aberturas: [
          {
            tipo: 'PORTA',
            largura: 90,
            unidadeLargura: 'cm',
            altura: 2.1,
            unidadeAltura: 'm',
            centroHorizontal: null,
            distanciaPiso: null,
          },
          {
            tipo: 'JANELA',
            largura: 1.2,
            unidadeLargura: 'm',
            altura: 120,
            unidadeAltura: 'cm',
            centroHorizontal: null,
            distanciaPiso: 80,
            unidadeDistanciaPiso: 'cm',
          },
        ],
      },
      6,
    );
    const visiveis = aberturasVisiveisDaParede(casa.paredes[0]);
    expect(visiveis[0].largura).toBeCloseTo(0.9);
    expect(visiveis[0].centro).toBeCloseTo(2.4167, 3);
    expect(visiveis[0].base).toBe(0);
    expect(visiveis[1].altura).toBeCloseTo(1.2);
    expect(visiveis[1].centro).toBeCloseTo(5.4333, 3);
    expect(visiveis[1].base).toBeCloseTo(0.8);
  });

  it('centraliza janela automática na altura útil abaixo da laje', () => {
    const casa = criarCasaRetangular(
      {
        ...parede,
        valores: {
          ...parede.valores,
          viga: { larguraLaje: 2, espessuraLaje: 10, unidadeEspessuraLaje: 'cm' },
        },
        aberturas: [
          { tipo: 'JANELA', largura: 1, altura: 1.2, centroHorizontal: 4, distanciaPiso: null },
        ],
      },
      6,
    );
    expect(aberturasVisiveisDaParede(casa.paredes[0])[0].base).toBeCloseTo(0.75);
  });
});
