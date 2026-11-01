import {
  decidirCancelamentoEditor3d,
  moverAberturaPeloTeclado,
  type EstadoCancelamentoEditor3d,
} from './comandos-teclado-editor';

describe('comandos de teclado dos editores de fachada', () => {
  it('move janelas nos dois eixos com passo normal ou ampliado', () => {
    const janela = {
      indiceControle: 2,
      tipo: 'JANELA' as const,
      centroHorizontal: 1.5,
      distanciaPiso: 0.8,
    };
    expect(moverAberturaPeloTeclado(janela, 'ArrowLeft', false)).toEqual({
      indice: 2,
      centro: 1.49,
      base: 0.8,
    });
    expect(moverAberturaPeloTeclado(janela, 'ArrowUp', true)).toEqual({
      indice: 2,
      centro: 1.5,
      base: 0.9,
    });
  });

  it('mantém portas no piso e ignora teclas sem movimento permitido', () => {
    const porta = {
      indiceControle: 1,
      tipo: 'PORTA' as const,
      centroHorizontal: 2,
      distanciaPiso: 0,
    };
    expect(moverAberturaPeloTeclado(porta, 'ArrowRight', true)).toEqual({
      indice: 1,
      centro: 2.1,
      base: 0,
    });
    expect(moverAberturaPeloTeclado(porta, 'ArrowDown', false)).toBeNull();
    expect(moverAberturaPeloTeclado(porta, 'Delete', false)).toBeNull();
    expect(moverAberturaPeloTeclado(null, 'ArrowRight', false)).toBeNull();
  });

  it('cancela apenas a camada de interação prioritária no editor 3D', () => {
    const estado: EstadoCancelamentoEditor3d = {
      menuAberto: true,
      adicionandoParede: true,
      ferramentaAtiva: true,
      gestoAbertura: true,
      gestoAberturaAdicional: true,
      gestoParedeAdicional: true,
      aberturaSelecionada: true,
    };
    const ordem = [
      'MENU',
      'ADICAO_PAREDE',
      'FERRAMENTA',
      'GESTO_ABERTURA',
      'GESTO_ABERTURA_ADICIONAL',
      'GESTO_PAREDE_ADICIONAL',
      'SELECAO_ABERTURA',
    ];
    for (const [indice, campo] of Object.keys(estado).entries()) {
      expect(decidirCancelamentoEditor3d(estado)).toBe(ordem[indice]);
      estado[campo as keyof EstadoCancelamentoEditor3d] = false;
    }
    expect(decidirCancelamentoEditor3d(estado)).toBeNull();
  });
});
