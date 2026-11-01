import {
  aberturasParedeAdicional,
  coordenadaFaceParede,
  limitarRetanguloNaFace,
  posicionarRetanguloForaDasReservas,
  contextoAberturasParedeAdicional,
  pilarInicialCompartilhado,
  posicaoValidaParedeAdicional,
  reservaAberturaParedeAdicional,
  projetarParedePerpendicular,
  rebasearParedesAposPromocao,
} from './geometria-parede-adicional';

describe('geometria da parede adicional', () => {
  it('usa as reservas de verga e contraverga e rejeita pilares e colisões', () => {
    const parede = {
      id: 1,
      eixo: 'Z' as const,
      inicioX: 0,
      inicioZ: 0,
      fimX: 8,
      fimZ: 0,
      baseY: 0,
      altura: 2.8,
      espessura: 0.15,
      sentido: 1 as const,
      valores: {
        codigoMaterial: 'BLOCO_CERAMICO',
        pilar: { incluir: true, menorDimensao: 20, unidadeMenorDimensao: 'cm' },
      },
      aberturas: [
        {
          tipo: 'JANELA',
          largura: 0.8,
          unidadeLargura: 'm',
          altura: 1,
          unidadeAltura: 'm',
          centroHorizontal: 2,
          distanciaPiso: 0.8,
          unidadeDistanciaPiso: 'm',
        },
        {
          tipo: 'JANELA',
          largura: 0.8,
          unidadeLargura: 'm',
          altura: 1,
          unidadeAltura: 'm',
          centroHorizontal: 5,
          distanciaPiso: 0.8,
          unidadeDistanciaPiso: 'm',
        },
      ],
    };
    const contexto = contextoAberturasParedeAdicional(parede);
    const reserva = reservaAberturaParedeAdicional(aberturasParedeAdicional(parede)[0], contexto);
    expect(reserva.esquerda).toBeCloseTo(1.2);
    expect(reserva.base).toBeCloseTo(0.7);
    expect(reserva.topo).toBeCloseTo(1.9);
    expect(posicaoValidaParedeAdicional(parede, 0, 3.5, 0.8)).toBeNull();
    expect(posicaoValidaParedeAdicional(parede, 0, 7.2, 0.8)).toBeNull();
    expect(posicaoValidaParedeAdicional(parede, 0, 2.2, 0.8)?.centro).toBeCloseTo(2.2);
  });

  it('usa o pilar principal no encontro em vez de desenhar outro ao lado', () => {
    const parede = {
      id: 1,
      eixo: 'X' as const,
      inicioX: 2,
      inicioZ: 0.075,
      fimX: 2,
      fimZ: 4.075,
      baseY: 0,
      altura: 2.8,
      espessura: 0.15,
      sentido: 1 as const,
    };
    expect(pilarInicialCompartilhado(parede, 8, 0.15, [{ inicio: 1.9, fim: 2.1 }])).toBe(true);
    expect(pilarInicialCompartilhado(parede, 8, 0.15, [{ inicio: 3.9, fim: 4.1 }])).toBe(false);
  });
  it('projeta portas e janelas cadastradas na nova parede para o desenho', () => {
    const parede = {
      id: 1,
      eixo: 'Z' as const,
      inicioX: 0,
      inicioZ: 0,
      fimX: 4,
      fimZ: 0,
      baseY: 0,
      altura: 2.8,
      espessura: 0.15,
      sentido: 1 as const,
      aberturas: [
        {
          tipo: 'PORTA',
          largura: 90,
          unidadeLargura: 'cm',
          altura: 2.1,
          unidadeAltura: 'm',
          centroHorizontal: 1,
          distanciaPiso: 0,
        },
        {
          tipo: 'JANELA',
          largura: 1,
          unidadeLargura: 'm',
          altura: 1,
          unidadeAltura: 'm',
          centroHorizontal: 3,
          distanciaPiso: 80,
          unidadeDistanciaPiso: 'cm',
        },
      ],
    };

    expect(aberturasParedeAdicional(parede)).toEqual([
      {
        indiceControle: 0,
        tipo: 'PORTA',
        largura: 0.9,
        altura: 2.1,
        centroHorizontal: 1,
        distanciaPiso: 0,
      },
      {
        indiceControle: 1,
        tipo: 'JANELA',
        largura: 1,
        altura: 1,
        centroHorizontal: 3,
        distanciaPiso: 0.8,
      },
    ]);
  });
  it('mantém a posição relativa ao promover uma parede perpendicular à principal', () => {
    const promovida = {
      id: 1,
      eixo: 'X' as const,
      inicioX: 2,
      inicioZ: 0.1,
      fimX: 2,
      fimZ: 3.1,
      baseY: 0,
      altura: 2.8,
      espessura: 0.15,
      sentido: 1 as const,
    };
    const restante = {
      ...promovida,
      id: 2,
      eixo: 'Z' as const,
      inicioX: 2,
      inicioZ: 3.1,
      fimX: 6,
      fimZ: 3.1,
    };

    expect(rebasearParedesAposPromocao(promovida, [restante])).toMatchObject([
      {
        id: 2,
        eixo: 'X',
        inicioX: 3,
        inicioZ: 0,
        fimX: 3,
        fimZ: -4,
        sentido: -1,
      },
    ]);
  });

  it('preserva também a orientação quando a parede promovida aponta para trás', () => {
    const promovida = {
      id: 1,
      eixo: 'Z' as const,
      inicioX: 5,
      inicioZ: 2,
      fimX: 2,
      fimZ: 2,
      baseY: 0,
      altura: 2.8,
      espessura: 0.15,
      sentido: -1 as const,
    };
    const restante = {
      ...promovida,
      id: 2,
      eixo: 'X' as const,
      inicioX: 2,
      inicioZ: 2,
      fimX: 2,
      fimZ: 5,
    };

    expect(rebasearParedesAposPromocao(promovida, [restante])).toMatchObject([
      {
        id: 2,
        eixo: 'X',
        inicioX: 3,
        inicioZ: 0,
        fimX: 3,
        fimZ: -3,
        sentido: -1,
      },
    ]);
  });

  it('projeta a parede perpendicular à face clicada nos dois sentidos', () => {
    expect(projetarParedePerpendicular('Z', 2, 0.075, 1, 3)).toEqual({
      eixo: 'X',
      fimX: 2,
      fimZ: 3.075,
    });
    expect(projetarParedePerpendicular('X', 8, 0, -1, 4)).toEqual({
      eixo: 'Z',
      fimX: 4,
      fimZ: 0,
    });
  });

  it('prende toda a seção do retângulo aos limites da face', () => {
    expect(limitarRetanguloNaFace(-1, 0.15, 0, 8)).toBe(0.075);
    expect(limitarRetanguloNaFace(9, 0.15, 0, 8)).toBe(7.925);
    expect(limitarRetanguloNaFace(4, 0.15, 0, 8)).toBe(4);
  });

  it('impede que a seção atravesse as reservas laterais das aberturas', () => {
    const reservas = [
      { inicio: 1.1, fim: 2.9 },
      { inicio: 4, fim: 5 },
    ];
    expect(posicionarRetanguloForaDasReservas(2, 0.1, 0, 8, reservas)).toBeCloseTo(2.95);
    expect(posicionarRetanguloForaDasReservas(3.5, 0.1, 0, 8, reservas)).toBe(3.5);
    expect(posicionarRetanguloForaDasReservas(4.5, 0.1, 0, 8, reservas)).toBeCloseTo(3.95);
  });

  it('permite sair de um trecho e chegar ao pilar sem ocupar a abertura', () => {
    const reservas = [
      { inicio: 1.1, fim: 2.9 },
      { inicio: 4, fim: 5 },
    ];
    expect(posicionarRetanguloForaDasReservas(1.5, 0.1, 0, 8, reservas)).toBeCloseTo(1.05);
    expect(posicionarRetanguloForaDasReservas(3.5, 0.1, 0, 8, reservas)).toBe(3.5);
    expect(posicionarRetanguloForaDasReservas(7.9, 0.1, 0, 8, reservas)).toBe(7.9);
  });

  it('alinha a seção às duas faces reais da parede e dos pilares', () => {
    expect(coordenadaFaceParede(0.09, 1)).toBeCloseTo(0.045);
    expect(coordenadaFaceParede(0.09, -1)).toBeCloseTo(-0.045);
    expect(coordenadaFaceParede(0.19, 1)).toBeCloseTo(0.095);
    expect(coordenadaFaceParede(0.19, -1)).toBeCloseTo(-0.095);
  });

  it('aceita uma face estreita de pilar e rejeita a face ocupada por reserva', () => {
    expect(posicionarRetanguloForaDasReservas(0.1, 0.09, 0, 0.14, [])).toBeCloseTo(0.095);
    expect(
      posicionarRetanguloForaDasReservas(1.5, 0.1, 1.4, 1.6, [{ inicio: 1.35, fim: 1.65 }]),
    ).toBeNull();
  });
});
