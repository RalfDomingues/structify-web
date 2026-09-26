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

    expect(aberturaDentroDaParede(porta, {
      comprimentoParede: 4,
      alturaUtil: 2.8,
      alvenaria: true,
      faixasPilares: [],
    })).toBe(true);
  });

  it('deve detectar conflito entre as reservas mesmo sem intersecao dos vaos', () => {
    const janela = criarRetanguloAbertura(0, { tipo: 'JANELA', largura: 1, altura: 1 }, 1, 1);
    const porta = criarRetanguloAbertura(1, { tipo: 'PORTA', largura: 0.8, altura: 2.1 }, 2.1, 0);

    expect(aberturasEntramEmConflito(janela, porta, true)).toBe(true);
  });

  it('deve detectar a reserva de uma abertura sobre a faixa fisica de um pilar', () => {
    const porta = criarRetanguloAbertura(0, { tipo: 'PORTA', largura: 0.8, altura: 2.1 }, 0.65, 0);

    expect(reservaConflitaComFaixas(porta, {
      alvenaria: true,
      faixasPilares: [{ inicio: 0, fim: 0.19 }],
    })).toBe(true);
  });

  it('deve limitar a posicao pretendida pela reserva tecnica e altura util', () => {
    const posicao = limitarPosicaoAbertura(
      { tipo: 'JANELA', largura: 1.2, altura: 1 },
      0,
      3,
      { comprimentoParede: 4, alturaUtil: 2.7, alvenaria: true },
    );

    expect(posicao.centro).toBeCloseTo(1);
    expect(posicao.base).toBeCloseTo(1.6);
  });

  it('deve encontrar a primeira regiao livre sem colidir com outra abertura', () => {
    const existente = criarRetanguloAbertura(0, { tipo: 'PORTA', largura: 0.8, altura: 2.1 }, 0.5, 0);

    const posicao = procurarRegiaoLivre(
      1,
      { tipo: 'PORTA', largura: 0.8, altura: 2.1 },
      [existente],
      { comprimentoParede: 4, alturaUtil: 2.8, alvenaria: true, faixasPilares: [] },
    );

    expect(posicao).not.toBeNull();
    const encontrada = criarRetanguloAbertura(1, { tipo: 'PORTA', largura: 0.8, altura: 2.1 }, posicao!.centro, posicao!.base);
    expect(aberturasEntramEmConflito(encontrada, existente, true)).toBe(false);
  });

  it('deve retornar nulo quando a reserva nao cabe na parede', () => {
    const posicao = procurarRegiaoLivre(
      0,
      { tipo: 'JANELA', largura: 1.2, altura: 1 },
      [],
      { comprimentoParede: 1.5, alturaUtil: 2.8, alvenaria: true, faixasPilares: [] },
    );

    expect(posicao).toBeNull();
  });
});
