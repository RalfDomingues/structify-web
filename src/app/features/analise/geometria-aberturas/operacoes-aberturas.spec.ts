import { criarRetanguloAbertura } from './geometria-aberturas';
import {
  criarContextoGeometriaAberturas,
  mapearAberturasDoFormulario,
  proporDimensoesRelativas,
  proporPosicaoAbertura,
  proporRevalidacaoAbertura,
  validarInsercaoAbertura,
} from './operacoes-aberturas';

describe('operações puras de aberturas', () => {
  it('traduz unidades, altura útil e faixas de pilares sem depender do formulário', () => {
    const contexto = criarContextoGeometriaAberturas({
      comprimento: 900,
      unidadeComprimento: 'cm',
      altura: 300,
      unidadeAltura: 'cm',
      lajeConfigurada: true,
      espessuraLaje: 20,
      unidadeEspessuraLaje: 'cm',
      madeira: false,
      pilarConfigurado: true,
      menorDimensaoPilar: 20,
      unidadeMenorDimensaoPilar: 'cm',
    });

    expect(contexto.comprimentoParede).toBe(9);
    expect(contexto.alturaUtil).toBe(2.8);
    expect(contexto.faixasPilares).toHaveLength(3);
    expect(contexto.faixasPilares[0]).toEqual({ inicio: 0, fim: 0.2 });
  });

  it('propõe pilares de 19 cm quando a largura automática ainda não veio da análise', () => {
    const contexto = criarContextoGeometriaAberturas({
      comprimento: 8,
      unidadeComprimento: 'm',
      altura: 2.8,
      unidadeAltura: 'm',
      lajeConfigurada: false,
      espessuraLaje: null,
      unidadeEspessuraLaje: 'cm',
      madeira: false,
      pilarConfigurado: true,
      menorDimensaoPilar: null,
      unidadeMenorDimensaoPilar: 'cm',
    });
    expect(contexto.faixasPilares).toHaveLength(3);
    expect(contexto.faixasPilares[0]).toEqual({ inicio: 0, fim: 0.19 });
    expect(contexto.faixasPilares[1].inicio).toBeCloseTo(4 - 0.095);
  });

  it('converte dimensões de portas e janelas para metros', () => {
    expect(
      mapearAberturasDoFormulario([
        {
          tipo: 'JANELA',
          largura: 120,
          unidadeLargura: 'cm',
          altura: 800,
          unidadeAltura: 'mm',
        },
      ]),
    ).toEqual([
      {
        tipo: 'JANELA',
        largura: 1.2,
        altura: 0.8,
        quantidade: 1,
        centroHorizontal: 0,
        distanciaPiso: 0,
      },
    ]);
  });

  it('propõe posição e rejeita inserção que colide com uma abertura existente', () => {
    const contexto = {
      comprimentoParede: 4,
      alturaUtil: 3,
      alvenaria: false,
      faixasPilares: [],
    };
    const abertura = { tipo: 'PORTA' as const, largura: 0.8, altura: 2 };
    const existente = criarRetanguloAbertura(0, abertura, 1, 0);
    const proposta = proporPosicaoAbertura(1, abertura, 3, 0, [existente], contexto);
    expect(proposta).toMatchObject({ centro: 3, base: 0 });
    const candidata = criarRetanguloAbertura(1, abertura, 1.4, 0);
    expect(validarInsercaoAbertura(candidata, [existente], contexto)).toBe(false);
  });

  it('reposiciona abertura inválida e calcula proposta de redimensionamento relativo', () => {
    const contexto = { comprimentoParede: 4, alturaUtil: 3, alvenaria: false, faixasPilares: [] };
    const janela = { tipo: 'JANELA' as const, largura: 1, altura: 1 };
    const reposicionada = proporRevalidacaoAbertura(
      0,
      janela,
      { centro: 0, base: 1 },
      [],
      contexto,
    );
    expect(reposicionada).toEqual({ centro: 0.55, base: 0.05 });
    expect(
      proporDimensoesRelativas({ largura: 4, altura: 3 }, { largura: 0.2, altura: -0.1 }),
    ).toEqual({ largura: 4.2, altura: 2.9 });
  });
});
