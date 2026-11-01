import type {
  ParedeAdicionalProjeto,
  SnapshotParedeProjeto,
} from '../../../core/api/perfis-locais.service';
import { valoresFormularioLimpo } from '../formulario-analise/cenarios-formulario';
import { promoverParedeAdicional } from '../casa/promover-parede-adicional';

describe('promoção de parede adicional', () => {
  const valoresBase = valoresFormularioLimpo('BLOCO_CERAMICO') as unknown as Record<
    string,
    unknown
  >;
  const paredeBase = (larguraLaje: number, unidadeLarguraLaje: 'm' | 'cm') =>
    ({
      schemaVersion: 1 as const,
      valores: {
        ...valoresBase,
        comprimento: 8,
        unidadeComprimento: 'm',
        viga: {
          ...(valoresBase['viga'] as Record<string, unknown>),
          larguraLaje,
          unidadeLarguraLaje,
          espessuraLaje: 10,
          unidadeEspessuraLaje: 'cm',
          cargaLajePorArea: 2.5,
          tipoUsoLaje: 'PERSONALIZADO',
          sobrecargaPersonalizadaLaje: 1.25,
        },
      },
      aberturas: [],
    }) satisfies SnapshotParedeProjeto;

  const parede = (eixo: 'X' | 'Z'): ParedeAdicionalProjeto => ({
    id: 1,
    eixo,
    inicioX: 0,
    inicioZ: 0,
    fimX: eixo === 'Z' ? 4 : 0,
    fimZ: eixo === 'X' ? -5 : 0,
    baseY: 0,
    altura: 2.8,
    espessura: 0.09,
    sentido: 1,
    valores: {
      ...valoresBase,
      viga: {
        ...(valoresBase['viga'] as Record<string, unknown>),
        larguraLaje: 6,
        espessuraLaje: 5,
      },
    },
    aberturas: [],
  });

  it('usa o comprimento principal como largura compartilhada para parede no eixo X', () => {
    const promovida = parede('X');
    const resultado = promoverParedeAdicional(promovida, [], paredeBase(2, 'm'));
    const viga = resultado.valores['viga'] as Record<string, unknown>;

    expect(viga).toMatchObject({
      larguraLaje: 8,
      unidadeLarguraLaje: 'm',
      espessuraLaje: 10,
      cargaLajePorArea: 2.5,
      tipoUsoLaje: 'PERSONALIZADO',
      sobrecargaPersonalizadaLaje: 1.25,
    });
    expect(resultado.aberturas).toEqual([]);
  });

  it('usa a profundidade da laje convertida para metros no eixo Z', () => {
    const resultado = promoverParedeAdicional(parede('Z'), [], paredeBase(200, 'cm'));
    const viga = resultado.valores['viga'] as Record<string, unknown>;

    expect(viga['larguraLaje']).toBe(2);
    expect(viga['unidadeLarguraLaje']).toBe('m');
  });

  it('rebasa as paredes restantes após promover a parede mais antiga', () => {
    const promovida = parede('Z');
    const restante = { ...parede('X'), id: 2 };
    const resultado = promoverParedeAdicional(promovida, [restante], paredeBase(2, 'm'));

    expect(resultado.paredesAdicionais[0]).not.toBe(restante);
    expect(resultado.paredesAdicionais).toHaveLength(1);
    expect(resultado.paredesAdicionais[0]).toMatchObject({
      id: 2,
      eixo: 'X',
      inicioX: 0,
      inicioZ: 0,
      fimX: 0,
      fimZ: -5,
    });
  });
});
