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
  ])('reconstrói a laje do cenário %# sem substituir seus dados por um painel sintético',
    (cenario, quantidadePanos, solicitacaoEsperada, resistenciaEsperada) => {
      const valores = cenario.snapshot.valores;
      const paredes = cenario.snapshot.paredesAdicionais as unknown as ParedeAdicionalProjeto[];
      const comprimento = valores.comprimento;
      const profundidade = valores.viga.larguraLaje;
      const malha = detectarMalhaApoiosLaje(comprimento, profundidade, paredes, false,
        valores.espessura / 100);
      expect(malha?.panos).toHaveLength(quantidadePanos);
      const laje = { comprimento, profundidade, espessura: valores.viga.espessuraLaje / 100,
        altura: valores.altura, espessuraParede: valores.espessura / 100,
        madeira: false, malhaApoios: malha } as LajeCompartilhada;
      const resultados = calcularVerificacaoLajeCompartilhada(laje, {
        permanente: valores.viga.cargaLajePorArea, variavel: 1.5, fck: valores.viga.fck,
      });

      expect(resultados?.[0].valor).toBe(solicitacaoEsperada);
      expect(resultados?.[1].valor).toBe(resistenciaEsperada);
    });

  it('envia os tramos da V27 com a seção e as cargas da laje reconstruída', () => {
    const valores = cenario27.snapshot.valores;
    const paredes = cenario27.snapshot.paredesAdicionais as unknown as ParedeAdicionalProjeto[];
    const malha = detectarMalhaApoiosLaje(8, 6, paredes, false, valores.espessura / 100)!;
    const resultado = { distribuicaoEstrutural: { paineis: [{ comprimento: 8,
      resultadoViga: { parcelasCarga: [
        { codigo: 'LAJE_PERMANENTE_ADICIONAL', natureza: 'PERMANENTE', valor: 24 },
        { codigo: 'LAJE_SOBRECARGA', natureza: 'VARIAVEL', valor: 9 },
      ] },
    }] } } as unknown as AnaliseGeometricaResponse;
    const preparacao = prepararVigasSuperioresConjunto([], paredes, {
      comprimento: 8, profundidade: 6, fck: 25, malhaApoios: malha, resultado,
    });
    const parede4 = preparacao?.vigas.find(viga => viga.idParedeApoio === 4);
    const tramo = preparacao?.request?.tramos.find(item =>
      item.identificador === `${parede4?.identificador}:vao-1`);

    expect(preparacao?.acoesPorArea).toEqual({ permanente: 4, variavel: 1.5, fck: 25 });
    expect(preparacao?.vigas.reduce((total, viga) => total
      + viga.vaos.reduce((soma, vao) => soma + vao.area, 0), 0)).toBeCloseTo(48);
    expect(parede4).toMatchObject({ comprimento: 6, largura: .19, altura: .6 });
    expect(tramo).toMatchObject({ comprimento: 6, largura: .19, altura: .6, fck: 25 });
    expect(tramo?.trechos.length).toBeGreaterThan(0);
  });
});
