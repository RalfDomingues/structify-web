import { describe, expect, it } from 'vitest';

import {
  aberturaDentroDaParede,
  aberturasEntramEmConflito,
  criarRetanguloAbertura,
  limitarPosicaoAbertura,
  procurarRegiaoLivre,
  reservarElementosLocais,
  reservaConflitaComFaixas,
} from './geometria-aberturas';

describe('geometria de aberturas', () => {
  it('deve reservar verga, contraverga e apoios laterais de uma janela de alvenaria', () => {
    const janela = criarRetanguloAbertura(0, { tipo: 'JANELA', largura: 1.2, altura: 1 }, 2, 1);

    const reserva = reservarElementosLocais(janela, true);

    expect(reserva.esquerda).toBeCloseTo(1);
    expect(reserva.direita).toBeCloseTo(3);
    expect(reserva.base).toBeCloseTo(0.9);
    expect(reserva.topo).toBeCloseTo(2.1);
    expect(reserva.largura).toBeCloseTo(2);
    expect(reserva.altura).toBeCloseTo(1.2);
  });

  it('deve manter uma porta apoiada na base e dentro dos limites reservados da parede', () => {
    const porta = criarRetanguloAbertura(0, { tipo: 'PORTA', largura: 0.8, altura: 2.1 }, 0.5, 0);

    expect(
      aberturaDentroDaParede(porta, {
        comprimentoParede: 4,
        alturaUtil: 2.8,
        alvenaria: true,
        faixasPilares: [],
      }),
    ).toBe(true);
  });

  it('aceita a folga operacional exata de 5 cm e rejeita valor inferior', () => {
    const contexto = {
      comprimentoParede: 4,
      alturaUtil: 2.8,
      alvenaria: false,
      faixasPilares: [],
    };
    const porta = { tipo: 'PORTA' as const, largura: 0.8, altura: 2.1 };

    expect(aberturaDentroDaParede(criarRetanguloAbertura(0, porta, 0.45, 0), contexto)).toBe(true);
    expect(aberturaDentroDaParede(criarRetanguloAbertura(0, porta, 0.44999, 0), contexto)).toBe(
      false,
    );
    expect(aberturaDentroDaParede(criarRetanguloAbertura(0, porta, 3.55, 0), contexto)).toBe(true);
    expect(aberturaDentroDaParede(criarRetanguloAbertura(0, porta, 3.55001, 0), contexto)).toBe(
      false,
    );

    const janela = { tipo: 'JANELA' as const, largura: 1.2, altura: 1 };
    expect(aberturaDentroDaParede(criarRetanguloAbertura(1, janela, 2, 0.05), contexto)).toBe(true);
    expect(aberturaDentroDaParede(criarRetanguloAbertura(1, janela, 2, 0.04999), contexto)).toBe(
      false,
    );
    expect(aberturaDentroDaParede(criarRetanguloAbertura(1, janela, 2, 1.6), contexto)).toBe(true);
    expect(aberturaDentroDaParede(criarRetanguloAbertura(1, janela, 2, 1.60001), contexto)).toBe(
      false,
    );
  });

  it('deve detectar conflito entre as reservas mesmo sem intersecao dos vaos', () => {
    const janela = criarRetanguloAbertura(0, { tipo: 'JANELA', largura: 1, altura: 1 }, 1, 1);
    const porta = criarRetanguloAbertura(1, { tipo: 'PORTA', largura: 0.8, altura: 2.1 }, 2.1, 0);

    expect(aberturasEntramEmConflito(janela, porta, true)).toBe(true);
  });

  it('deve detectar a reserva de uma abertura sobre a faixa fisica de um pilar', () => {
    const porta = criarRetanguloAbertura(0, { tipo: 'PORTA', largura: 0.8, altura: 2.1 }, 0.65, 0);

    expect(
      reservaConflitaComFaixas(porta, {
        alvenaria: true,
        faixasPilares: [{ inicio: 0, fim: 0.19 }],
      }),
    ).toBe(true);
  });

  it('deve limitar a posicao pretendida pela reserva tecnica e altura util', () => {
    const posicao = limitarPosicaoAbertura({ tipo: 'JANELA', largura: 1.2, altura: 1 }, 0, 3, {
      comprimentoParede: 4,
      alturaUtil: 2.7,
      alvenaria: true,
    });

    expect(posicao.centro).toBeCloseTo(1);
    expect(posicao.base).toBeCloseTo(1.5);
  });

  it('mantém pelo menos 20 cm de parede acima de portas e janelas', () => {
    const contexto = {
      comprimentoParede: 4,
      alturaUtil: 2.8,
      alvenaria: true,
      faixasPilares: [],
    };
    const janela = criarRetanguloAbertura(0, { tipo: 'JANELA', largura: 1, altura: 1 }, 2, 1.6);
    const portaAlta = criarRetanguloAbertura(1, { tipo: 'PORTA', largura: 0.8, altura: 2.61 }, 2, 0);

    expect(aberturaDentroDaParede(janela, contexto)).toBe(true);
    expect(
      aberturaDentroDaParede(
        criarRetanguloAbertura(0, { tipo: 'JANELA', largura: 1, altura: 1 }, 2, 1.60001),
        contexto,
      ),
    ).toBe(false);
    expect(aberturaDentroDaParede(portaAlta, contexto)).toBe(false);
    expect(
      limitarPosicaoAbertura(
        { tipo: 'PORTA', largura: 0.8, altura: 2.61 },
        2,
        0,
        contexto,
      ).baseMaxima,
    ).toBeLessThan(0);
  });

  it('deve encontrar a primeira regiao livre sem colidir com outra abertura', () => {
    const existente = criarRetanguloAbertura(
      0,
      { tipo: 'PORTA', largura: 0.8, altura: 2.1 },
      0.5,
      0,
    );

    const posicao = procurarRegiaoLivre(
      1,
      { tipo: 'PORTA', largura: 0.8, altura: 2.1 },
      [existente],
      { comprimentoParede: 4, alturaUtil: 2.8, alvenaria: true, faixasPilares: [] },
    );

    expect(posicao).not.toBeNull();
    const encontrada = criarRetanguloAbertura(
      1,
      { tipo: 'PORTA', largura: 0.8, altura: 2.1 },
      posicao!.centro,
      posicao!.base,
    );
    expect(aberturasEntramEmConflito(encontrada, existente, true)).toBe(false);
  });

  it('encontra a primeira posição de parede extremamente extensa sem construir a grade inteira', () => {
    const posicao = procurarRegiaoLivre(0, { tipo: 'PORTA', largura: 0.8, altura: 2.1 }, [], {
      comprimentoParede: 10_000_000_000,
      alturaUtil: 10_000_000_000,
      alvenaria: false,
      faixasPilares: [],
    });

    expect(posicao).toEqual({ centro: 0.45, base: 0 });
  });

  it('continua a busca após atravessar uma faixa densamente particionada por pilares', () => {
    const faixasPilares = Array.from({ length: 100 }, (_, indice) => ({
      inicio: indice * 0.05,
      fim: (indice + 1) * 0.05,
    }));

    const posicao = procurarRegiaoLivre(0, { tipo: 'PORTA', largura: 0.8, altura: 2.1 }, [], {
      comprimentoParede: 8,
      alturaUtil: 2.8,
      alvenaria: false,
      faixasPilares,
    });

    expect(posicao).toEqual({ centro: 5.45, base: 0 });
  });

  it('aceita o espaço residual exato da abertura e rejeita dimensões ligeiramente maiores', () => {
    const abertura = { tipo: 'JANELA' as const, largura: 1.2, altura: 1 };
    const posicao = procurarRegiaoLivre(0, abertura, [], {
      comprimentoParede: 2,
      alturaUtil: 1.3,
      alvenaria: true,
      faixasPilares: [],
    });

    expect(posicao).toEqual({ centro: 1, base: 0.1 });
    expect(
      procurarRegiaoLivre(0, abertura, [], {
        comprimentoParede: 1.99999,
        alturaUtil: 1.2,
        alvenaria: true,
        faixasPilares: [],
      }),
    ).toBeNull();
    expect(
      procurarRegiaoLivre(0, abertura, [], {
        comprimentoParede: 2,
        alturaUtil: 1.29999,
        alvenaria: true,
        faixasPilares: [],
      }),
    ).toBeNull();
  });
  it('deve retornar nulo quando a reserva nao cabe na parede', () => {
    const posicao = procurarRegiaoLivre(0, { tipo: 'JANELA', largura: 1.2, altura: 1 }, [], {
      comprimentoParede: 1.5,
      alturaUtil: 2.8,
      alvenaria: true,
      faixasPilares: [],
    });

    expect(posicao).toBeNull();
  });
});
