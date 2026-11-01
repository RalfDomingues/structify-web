import {
  criarCenarioDemonstracao,
  criarCenarioCasa3d,
  criarParedesCasaDemonstracao,
  valoresFormularioLimpo,
} from './cenarios-formulario';
import {
  aberturasParedeAdicional,
  posicaoValidaParedeAdicional,
} from '../casa/geometria-parede-adicional';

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
    expect(cenario.aberturas.map((abertura) => abertura.tipo)).toEqual([
      'JANELA',
      'PORTA',
      'JANELA',
    ]);
  });

  it('deve criar o exemplo de alvenaria com viga e laje completas', () => {
    const cenario = criarCenarioDemonstracao('BLOCO_CONCRETO');

    expect(cenario.valores.viga).toMatchObject({
      largura: 60,
      fck: 25,
      cargaLajePorArea: 4,
      comprimentoLaje: 8,
      larguraLaje: 2,
      espessuraLaje: 10,
    });
    expect(cenario.valores.pilar.menorDimensao).toBe(19);
  });

  it.each(['BLOCO_CONCRETO', 'BLOCO_CERAMICO', 'TABUA_E_MATA_JUNTA'])(
    'deve criar casa 3D com cinco cômodos e laje apenas na principal para %s',
    (codigo) => {
      const paredes = criarParedesCasaDemonstracao(codigo);
      expect(paredes).toHaveLength(6);
      expect(
        paredes.map((parede) => [parede.inicioX, parede.inicioZ, parede.fimX, parede.fimZ]),
      ).toEqual([
        [8, 0, 8, -6],
        [8, -6, 0, -6],
        [0, -6, 0, 0],
        [0, -3, 8, -3],
        [4, 0, 4, -6],
        [6, -3, 6, -6],
      ]);
      expect(
        paredes.every(
          (parede) =>
            parede.valores?.['codigoMaterial'] === codigo &&
            (parede.valores?.['viga'] as Record<string, unknown>)['larguraLaje'] === null,
        ),
      ).toBe(true);
      expect(paredes[3].aberturas?.map((abertura) => abertura['tipo'])).toEqual([
        'PORTA',
        'PORTA',
        'PORTA',
      ]);
      expect(paredes[4].aberturas?.map((abertura) => abertura['tipo'])).toEqual(['PORTA']);
      expect(paredes[5].aberturas).toEqual([]);
      expect(paredes[5].valores?.['viga']).toMatchObject({
        largura: codigo === 'TABUA_E_MATA_JUNTA' ? null : 30,
        larguraLaje: null,
        cargaLajePorArea: null,
      });
      expect(paredes[5].valores?.['pilar']).toMatchObject({ incluir: true, menorDimensao: 25 });
    },
  );

  it.each(['BLOCO_CONCRETO', 'BLOCO_CERAMICO', 'TABUA_E_MATA_JUNTA'])(
    'define uma laje ou piso superior único de 8 × 6 m para %s',
    (codigo) => {
      const cenario = criarCenarioCasa3d(codigo);
      expect(cenario.valores.viga.larguraLaje).toBe(6);
      expect(cenario.valores.comprimento).toBe(8);
      expect(
        criarParedesCasaDemonstracao(codigo).every(
          (parede) => (parede.valores?.['viga'] as Record<string, unknown>)['larguraLaje'] === null,
        ),
      ).toBe(true);
      if (codigo !== 'TABUA_E_MATA_JUNTA') {
        expect(cenario.valores.viga.largura).toBe(35);
        expect(cenario.valores.viga.espessuraLaje).toBe(15);
        expect(
          criarParedesCasaDemonstracao(codigo).map(
            (parede) => (parede.valores?.['viga'] as Record<string, unknown>)['largura'],
          ),
        ).toEqual([30, 35, 30, 60, 60, 30]);
      }
    },
  );

  it.each(['BLOCO_CONCRETO', 'BLOCO_CERAMICO', 'TABUA_E_MATA_JUNTA'])(
    'não posiciona as aberturas da casa de %s sobre pilares propostos',
    (codigo) => {
      for (const parede of criarParedesCasaDemonstracao(codigo)) {
        for (const abertura of aberturasParedeAdicional(parede)) {
          expect(
            posicaoValidaParedeAdicional(
              parede,
              abertura.indiceControle,
              abertura.centroHorizontal,
              abertura.distanciaPiso,
              { largura: abertura.largura, altura: abertura.altura },
            ),
            `Parede ${parede.id}, abertura ${abertura.indiceControle + 1}`,
          ).not.toBeNull();
        }
      }
    },
  );
});
