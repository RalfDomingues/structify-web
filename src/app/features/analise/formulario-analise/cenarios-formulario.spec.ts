import { criarCenarioDemonstracao, valoresFormularioLimpo } from './cenarios-formulario';

describe('cenarios do formulario', () => {
  it('deve limpar valores residuais preservando o material inicial', () => {
    const valores = valoresFormularioLimpo('BLOCO_CERAMICO');

    expect(valores.codigoMaterial).toBe('BLOCO_CERAMICO');
    expect(valores.comprimento).toBeNull();
    expect(valores.viga.larguraLaje).toBeNull();
    expect(valores.pilar.incluir).toBe(false);
  });

  it('deve criar o exemplo de madeira sem valores de concreto', () => {
    const cenario = criarCenarioDemonstracao('TABUA_E_MATA_JUNTA');

    expect(cenario.valores.viga.largura).toBeNull();
    expect(cenario.valores.viga.fck).toBeNull();
    expect(cenario.valores.viga.larguraLaje).toBe(3);
    expect(cenario.aberturas.map((abertura) => abertura.tipo)).toEqual(['JANELA', 'PORTA', 'JANELA']);
  });

  it('deve criar o exemplo de alvenaria com viga e laje completas', () => {
    const cenario = criarCenarioDemonstracao('BLOCO_CONCRETO');

    expect(cenario.valores.viga).toMatchObject({
      largura: 60, fck: 25, cargaLajePorArea: 4, comprimentoLaje: 8, larguraLaje: 2, espessuraLaje: 10,
    });
    expect(cenario.valores.pilar.menorDimensao).toBe(19);
  });
});
