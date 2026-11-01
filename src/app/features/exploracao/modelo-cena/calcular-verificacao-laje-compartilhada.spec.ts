import type { MalhaApoiosLaje } from '../../analise/casa/apoios-laje-casa';
import { calcularVerificacaoLajeCompartilhada } from './calcular-verificacao-laje-compartilhada';
import type { LajeCompartilhada } from './laje-compartilhada';

function criarLaje(
  espessura: number,
  panos: Array<{ largura: number; profundidade: number; inicioX: number; inicioZ: number }>,
): LajeCompartilhada {
  return {
    comprimento: 8,
    profundidade: 6,
    espessura,
    altura: 2.8,
    espessuraParede: 0.09,
    madeira: false,
    malhaApoios: { panos } as MalhaApoiosLaje,
  };
}

function resultado(laje: LajeCompartilhada, permanente: number, variavel = 1.5, fck = 25) {
  const resultados = calcularVerificacaoLajeCompartilhada(laje, { permanente, variavel, fck });
  expect(resultados).not.toBeNull();
  return resultados!;
}

describe('verificação preliminar da laje compartilhada', () => {
  const doisPanos = criarLaje(0.1, [
    { largura: 3.53337, profundidade: 6, inicioX: 0, inicioZ: -6 },
    { largura: 4.46663, profundidade: 6, inicioX: 3.53337, inicioZ: -6 },
  ]);

  it('dimensiona uma armadura preliminar capaz de resistir ao momento da versão 27', () => {
    const [solicitacao, resistencia] = resultado(doisPanos, 4);

    expect(solicitacao.valor).toBe('16,05 kN·m/m');
    expect(resistencia.valor).toBe('18,35 kN·m/m (armadura proposta)');
    expect(resistencia.estadoVerificacao).toBe('ATENDIDO');
    expect(resistencia.rastreabilidade.entrada).toContain('Ø10,00 mm a cada 10 cm');
    expect(resistencia.rastreabilidade.regra).toContain(
      'Armadura mínima de referência: 4,62 kN·m/m',
    );
    expect(resistencia.interpretacao).toContain('capacidade real não está verificada');
    expect(solicitacao.rastreabilidade.regra).toContain('Painel 2');
  });

  it('calcula o momento do pano de 4 por 3 m e reprova carga sem armadura viável', () => {
    const umPano = criarLaje(0.15, [{ largura: 4, profundidade: 3, inicioX: 0, inicioZ: -3 }]);
    const [solicitacao, resistencia] = resultado(umPano, 5);
    const [, resistenciaComCargaMaior] = resultado(umPano, 150);

    expect(resistencia.estadoVerificacao).toBe('ATENDIDO');
    expect(resistencia.valor).toBe('12,50 kN·m/m (armadura de referência)');
    expect(resistenciaComCargaMaior.estadoVerificacao).toBe('NAO_ATENDIDO');
    expect(resistenciaComCargaMaior.interpretacao).toContain('espessura ou os apoios');
    // Caso 1, λ=4/3: μx=6,66; qd=9 kN/m²; m=5,3946, exibido por excesso.
    expect(solicitacao.valor).toBe('5,40 kN·m/m');
  });

  it('reproduz a malha de cinco panos da versão 29 sem acusar excesso', () => {
    const laje = criarLaje(0.15, [
      { largura: 4, profundidade: 3, inicioX: 0, inicioZ: -3 },
      { largura: 4, profundidade: 3, inicioX: 4, inicioZ: -3 },
      { largura: 4, profundidade: 3, inicioX: 0, inicioZ: -6 },
      { largura: 2, profundidade: 3, inicioX: 4, inicioZ: -6 },
      { largura: 2, profundidade: 3, inicioX: 6, inicioZ: -6 },
    ]);

    const [solicitacao, resistencia] = resultado(laje, 5);

    expect(solicitacao.valor).toBe('8,56 kN·m/m');
    expect(resistencia.valor).toBe('12,50 kN·m/m (armadura de referência)');
    expect(resistencia.estadoVerificacao).toBe('ATENDIDO');
  });

  it('faz o momento crescer com a carga e com o quadrado do vão em mesma vinculação', () => {
    const pano3 = criarLaje(0.15, [{ largura: 3, profundidade: 3, inicioX: 0, inicioZ: -3 }]);
    const pano6 = criarLaje(0.15, [{ largura: 6, profundidade: 6, inicioX: 0, inicioZ: -6 }]);
    // Caso 1, λ=1: μ=4,23. m=μ·(1,35·Gk)·L²/100, exibido por excesso ao centésimo.
    expect(resultado(pano3, 2, 0)[0].valor).toBe('1,03 kN·m/m'); // 1,02789
    expect(resultado(pano3, 4, 0)[0].valor).toBe('2,06 kN·m/m'); // 2,05578
    expect(resultado(pano6, 2, 0)[0].valor).toBe('4,12 kN·m/m'); // 4,11156
  });

  it('usa a linha tabulada de λ=2 no limite e a faixa >2 logo acima', () => {
    const lambdaDois = criarLaje(0.15, [{ largura: 6, profundidade: 3, inicioX: 0, inicioZ: -3 }]);
    const acimaDois = criarLaje(0.15, [
      { largura: 6.03, profundidade: 3, inicioX: 0, inicioZ: -3 },
    ]);

    // Tabela 10, caso 1: μx=9,91 em λ=2; a linha sentinela >2 usa μx=12,50.
    // qd=1,35 kN/m² e lx=3 m; a exibição arredonda a solicitação para cima.
    expect(resultado(lambdaDois, 1, 0)[0].valor).toBe('1,21 kN·m/m'); // 1,204065
    expect(resultado(acimaDois, 1, 0)[0].valor).toBe('1,52 kN·m/m'); // 1,51875
  });

  it('não aumenta a resistência quando a armadura mínima já atende', () => {
    const laje = criarLaje(0.15, [{ largura: 4, profundidade: 3, inicioX: 0, inicioZ: -3 }]);
    const [, resistencia] = resultado(laje, 5);
    expect(resistencia.valor).toBe('12,50 kN·m/m (armadura de referência)');
    expect(resistencia.rastreabilidade.entrada).toContain('a cada 20 cm');
  });

  it('reduz o espaçamento máximo em laje de 9 cm e não inventa capacidade sem espaço para as camadas', () => {
    const pano = [{ largura: 3, profundidade: 3, inicioX: 0, inicioZ: -3 }];
    const [, resistencia] = resultado(criarLaje(0.09, pano), 2);
    expect(resistencia.rastreabilidade.entrada).toContain('a cada 15 cm');
    expect(
      calcularVerificacaoLajeCompartilhada(criarLaje(0.08, pano), {
        permanente: 2,
        variavel: 1.5,
        fck: 25,
      }),
    ).toBeNull();
  });

  it('recusa entradas incompletas e não finitas sem publicar comparação numérica', () => {
    expect(calcularVerificacaoLajeCompartilhada(doisPanos, null)).toBeNull();
    expect(
      calcularVerificacaoLajeCompartilhada(doisPanos, { permanente: 4, variavel: 1.5, fck: 27 }),
    ).toBeNull();
    expect(
      calcularVerificacaoLajeCompartilhada(doisPanos, {
        permanente: Infinity,
        variavel: 1.5,
        fck: 25,
      }),
    ).toBeNull();
    expect(
      calcularVerificacaoLajeCompartilhada(criarLaje(0.1, []), {
        permanente: 4,
        variavel: 1.5,
        fck: 25,
      }),
    ).toBeNull();
  });
});
