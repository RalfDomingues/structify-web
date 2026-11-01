import type { ParedeAdicionalProjeto } from '../../../core/api/perfis-locais.service';
import type { AnaliseGeometricaResponse } from '../../../core/api/analise-geometrica.models';
import { calcularVerificacaoLajeCompartilhada } from '../../exploracao/modelo-cena/calcular-verificacao-laje-compartilhada';
import type { LajeCompartilhada } from '../../exploracao/modelo-cena/laje-compartilhada';
import { detectarMalhaApoiosLaje } from './apoios-laje-casa';
import { prepararVigasSuperioresConjunto } from './vigas-superiores-conjunto';
import cenario27 from './fixtures/teste-1-v27.json';
import cenario29 from './fixtures/teste-1-v29.json';

describe('snapshots reais V27 e V29: laje e apoios das vigas superiores', () => {
  it.each([
    [cenario27, 2, '16,05 kN·m/m', '18,35 kN·m/m (armadura proposta)'],
    [cenario29, 5, '8,56 kN·m/m', '12,50 kN·m/m (armadura de referência)'],
  ])(
    'reconstrói a laje do cenário %# sem substituir seus dados por um painel sintético',
    (cenario, quantidadePanos, solicitacaoEsperada, resistenciaEsperada) => {
      const valores = cenario.snapshot.valores;
      const paredes = cenario.snapshot.paredesAdicionais as unknown as ParedeAdicionalProjeto[];
      const comprimento = valores.comprimento;
      const profundidade = valores.viga.larguraLaje;
      const malha = detectarMalhaApoiosLaje(
        comprimento,
        profundidade,
        paredes,
        false,
        valores.espessura / 100,
      );
      expect(malha?.panos).toHaveLength(quantidadePanos);
      const laje = {
        comprimento,
        profundidade,
        espessura: valores.viga.espessuraLaje / 100,
        altura: valores.altura,
        espessuraParede: valores.espessura / 100,
        madeira: false,
        malhaApoios: malha,
      } as LajeCompartilhada;
      const resultados = calcularVerificacaoLajeCompartilhada(laje, {
        permanente: valores.viga.cargaLajePorArea,
        variavel: 1.5,
        fck: valores.viga.fck,
      });

      expect(resultados?.[0].valor).toBe(solicitacaoEsperada);
      expect(resultados?.[1].valor).toBe(resistenciaEsperada);
    },
  );

  it('envia os tramos da V27 com a seção e as cargas da laje reconstruída', () => {
    const valores = cenario27.snapshot.valores;
    const paredes = cenario27.snapshot.paredesAdicionais as unknown as ParedeAdicionalProjeto[];
    const comprimento = valores.comprimento;
    const profundidade = valores.viga.larguraLaje;
    const malha = detectarMalhaApoiosLaje(
      comprimento,
      profundidade,
      paredes,
      false,
      valores.espessura / 100,
    )!;
    // A API da análise individual devolve forças por metro de parede. Este contrato
    // fixa a conversão para a laje inteira antes do pedido das vigas compartilhadas.
    const resultado = {
      distribuicaoEstrutural: {
        paineis: [
          {
            comprimento,
            resultadoViga: {
              parcelasCarga: [
                {
                  codigo: 'LAJE_PERMANENTE_ADICIONAL',
                  natureza: 'PERMANENTE',
                  valor: valores.viga.cargaLajePorArea * profundidade,
                },
                { codigo: 'LAJE_SOBRECARGA', natureza: 'VARIAVEL', valor: 1.5 * profundidade },
              ],
            },
          },
        ],
      },
    } as unknown as AnaliseGeometricaResponse;
    const preparacao = prepararVigasSuperioresConjunto([], paredes, {
      comprimento,
      profundidade,
      fck: valores.viga.fck,
      malhaApoios: malha,
      resultado,
    });
    const parede4 = preparacao?.vigas.find((viga) => viga.idParedeApoio === 4);
    const tramo = preparacao?.request?.tramos.find(
      (item) => item.identificador === `${parede4?.identificador}:vao-1`,
    );

    expect(preparacao?.acoesPorArea).toEqual({ permanente: 4, variavel: 1.5, fck: 25 });
    expect(
      preparacao?.vigas.reduce(
        (total, viga) => total + viga.vaos.reduce((soma, vao) => soma + vao.area, 0),
        0,
      ),
    ).toBeCloseTo(48);
    expect(parede4).toMatchObject({ comprimento: 6, largura: 0.19, altura: 0.6 });
    expect(tramo).toMatchObject({
      identificador: 'viga-topo-2:vao-1',
      comprimento: 6,
      largura: 0.19,
      altura: 0.6,
      fck: 25,
    });
    // O mesmo perfil é usado como entrada no teste HTTP da API. Cada posição e
    // intensidade deve coincidir, inclusive o peso próprio de 2,85 kN/m.
    const perfilEsperado = [
      [0, 1.7666869042689757, 2.85, 16.983495234151803, 0, 5.300060712806927],
      [1.7666869042689757, 2.2333130957310243, 16.983495234151803, 18.85, 5.300060712806927, 6],
      [2.2333130957310243, 3.7666869042689757, 18.85, 18.85, 6, 6],
      [3.7666869042689757, 4.233313095731024, 18.85, 16.983495234151807, 6, 5.3000607128069275],
      [4.233313095731024, 6, 16.983495234151807, 2.85, 5.3000607128069275, 0],
    ];
    expect(tramo?.trechos).toHaveLength(perfilEsperado.length);
    for (const [indice, esperado] of perfilEsperado.entries()) {
      const trecho = tramo!.trechos[indice];
      const obtido = [
        trecho.inicio,
        trecho.fim,
        trecho.permanenteInicio,
        trecho.permanenteFim,
        trecho.variavelInicio,
        trecho.variavelFim,
      ];
      obtido.forEach((valor, campo) => expect(valor).toBeCloseTo(esperado[campo], 6));
    }
  });
});
