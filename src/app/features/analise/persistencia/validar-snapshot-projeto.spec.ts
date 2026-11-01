import { criarCasaRetangular } from '../casa/modelo-casa';
import { valoresFormularioLimpo } from '../formulario-analise/cenarios-formulario';
import { validarSnapshotProjeto } from '../casa/validar-snapshot-projeto';

describe('validação dos snapshots de casa e parede única', () => {
  const parede = {
    schemaVersion: 1 as const,
    valores: {
      ...valoresFormularioLimpo('BLOCO_CERAMICO'),
      comprimento: 8,
      altura: 2.8,
      espessura: 9,
    },
    aberturas: [],
  };

  it('aceita o formato antigo e a casa retangular gerada pelo editor', () => {
    expect(validarSnapshotProjeto(parede)).toBe(true);
    expect(validarSnapshotProjeto(criarCasaRetangular(parede, 6))).toBe(true);
  });

  it('recusa casa com canto desconectado, lado oposto desigual ou orientação trocada', () => {
    const base = criarCasaRetangular(parede, 6);
    const alterar = (indice: number, mudanca: Record<string, unknown>) => ({
      ...base,
      paredes: base.paredes.map((lado, atual) =>
        atual === indice ? { ...lado, ...mudanca } : lado,
      ),
    });
    expect(validarSnapshotProjeto(alterar(2, { origemX: 9 }))).toBe(false);
    expect(
      validarSnapshotProjeto(
        alterar(3, { valores: { ...base.paredes[3].valores, comprimento: 7 } }),
      ),
    ).toBe(false);
    expect(validarSnapshotProjeto(alterar(1, { orientacao: 180 }))).toBe(false);
    expect(validarSnapshotProjeto(alterar(3, { id: 'outro' }))).toBe(false);
  });

  it('aceita o limite de 100 paredes adicionais e recusa a centésima primeira', () => {
    const paredeAdicional = {
      eixo: 'Z',
      inicioX: 1,
      inicioZ: 0,
      fimX: 5,
      fimZ: 0,
      baseY: 0,
      altura: 2.8,
      espessura: 0.15,
      sentido: 1,
    };
    const snapshot = (quantidade: number) => ({
      ...parede,
      schemaVersion: 3,
      paredesAdicionais: Array.from({ length: quantidade }, (_, indice) => ({
        id: indice + 1,
        ...paredeAdicional,
      })),
    });

    expect(validarSnapshotProjeto(snapshot(100))).toBe(true);
    expect(validarSnapshotProjeto(snapshot(101))).toBe(false);
  });
  it('aceita paredes livres ortogonais e recusa geometria diagonal ou espessura inválida', () => {
    const livre = {
      ...parede,
      schemaVersion: 3,
      paredesAdicionais: [
        {
          id: 1,
          eixo: 'Z',
          inicioX: 1,
          inicioZ: 0,
          fimX: 5,
          fimZ: 0,
          baseY: 0,
          altura: 2.8,
          espessura: 0.15,
          sentido: 1,
        },
      ],
    };
    expect(validarSnapshotProjeto(livre)).toBe(true);
    expect(
      validarSnapshotProjeto({
        ...livre,
        paredesAdicionais: [
          {
            ...livre.paredesAdicionais[0],
            valores: parede.valores,
            aberturas: [],
          },
        ],
      }),
    ).toBe(true);
    expect(
      validarSnapshotProjeto({
        ...livre,
        paredesAdicionais: [
          {
            ...livre.paredesAdicionais[0],
            valores: { ...parede.valores, codigoMaterial: 'INVALIDO' },
            aberturas: [],
          },
        ],
      }),
    ).toBe(false);
    expect(
      validarSnapshotProjeto({
        ...livre,
        paredesAdicionais: [{ ...livre.paredesAdicionais[0], fimZ: 1 }],
      }),
    ).toBe(false);
    expect(
      validarSnapshotProjeto({
        ...livre,
        paredesAdicionais: [{ ...livre.paredesAdicionais[0], espessura: 0 }],
      }),
    ).toBe(false);
  });
});
