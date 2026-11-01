import type {
  SnapshotCasaProjeto,
  SnapshotParedeProjeto,
  SnapshotProjeto,
} from '../../../core/api/perfis-locais.service';
import { valoresFormularioLimpo } from '../formulario-analise/cenarios-formulario';
import { adaptarSnapshotProjeto } from '../casa/adaptar-snapshot-casa';
import {
  atualizarParedeAdicionalComSnapshot,
  comprimentoParedeAdicional,
  normalizarParedeAdicional,
  semLajeSecundaria,
} from '../casa/normalizar-parede-adicional';

describe('adaptação de snapshots de projeto', () => {
  const valores = valoresFormularioLimpo('BLOCO_CERAMICO') as unknown as Record<string, unknown>;

  it('restaura o snapshot v1 como parede principal sem casa ou paredes adicionais', () => {
    const snapshot: SnapshotProjeto = { schemaVersion: 1, valores, aberturas: [] };

    expect(adaptarSnapshotProjeto(snapshot)).toEqual({
      casa: null,
      paredesAdicionais: [],
      profundidadeCasa: null,
      paredeAtiva: { valores, aberturas: [] },
    });
  });

  it('preserva casa, parede ativa e profundidade ao restaurar o snapshot v2', () => {
    const parede = (id: string, origemX: number, origemZ: number) => ({
      id,
      origemX,
      origemZ,
      orientacao: 0 as const,
      valores,
      aberturas: [],
    });
    const snapshot: SnapshotCasaProjeto = {
      schemaVersion: 2,
      paredeAtivaId: 'fundos',
      paredes: [
        parede('frente', 0, 0),
        parede('direita', 4, 0),
        parede('fundos', 4, 5),
        parede('esquerda', 0, 5),
      ],
    };

    const restaurado = adaptarSnapshotProjeto(snapshot);

    expect(restaurado.casa).toBe(snapshot);
    expect(restaurado.paredesAdicionais).toEqual([]);
    expect(restaurado.profundidadeCasa).toBe(5);
    expect(restaurado.paredeAtiva).toEqual({ valores, aberturas: [] });
  });

  it('normaliza paredes adicionais antigas e remove configuração de laje secundária', () => {
    const snapshot: SnapshotProjeto = {
      schemaVersion: 3,
      valores,
      aberturas: [],
      paredesAdicionais: [
        {
          id: 1,
          eixo: 'X',
          inicioX: 0,
          inicioZ: 0,
          fimX: 0,
          fimZ: -3,
          baseY: 0,
          altura: 2.8,
          espessura: 0.09,
          sentido: 1,
        },
      ],
    };

    const restaurado = adaptarSnapshotProjeto(snapshot);
    const parede = restaurado.paredesAdicionais[0];
    const viga = parede.valores?.['viga'] as Record<string, unknown>;

    expect(restaurado.casa).toBeNull();
    expect(restaurado.paredeAtiva.valores).toBe(valores);
    expect(parede.valores).toMatchObject({ comprimento: 3, altura: 2.8, espessura: 9 });
    expect(parede.aberturas).toEqual([]);
    expect(viga).toMatchObject({ larguraLaje: null, espessuraLaje: null, cargaLajePorArea: null });
  });

  it('mantém configurações explícitas da parede e substitui campos de laje compartilhada', () => {
    const valoresExplícitos: Record<string, unknown> = {
      ...valores,
      viga: { ...(valores['viga'] as Record<string, unknown>), larguraLaje: 4, espessuraLaje: 10 },
    };
    const parede = {
      id: 2,
      eixo: 'Z' as const,
      inicioX: 1,
      inicioZ: 0,
      fimX: 5,
      fimZ: 0,
      baseY: 0,
      altura: 2.8,
      espessura: 0.09,
      sentido: 1 as const,
      valores: valoresExplícitos,
      aberturas: [],
    };

    const normalizada = normalizarParedeAdicional(parede, {
      schemaVersion: 1,
      valores,
      aberturas: [],
    });
    const viga = normalizada.valores?.['viga'] as Record<string, unknown>;

    expect(normalizada.valores?.['comprimento']).toBe(valoresExplícitos['comprimento']);
    expect(viga['larguraLaje']).toBeNull();
    expect(viga['espessuraLaje']).toBeNull();
  });

  it('calcula comprimento pelo eixo da parede e preserva valores sem viga', () => {
    expect(
      comprimentoParedeAdicional({
        id: 1,
        eixo: 'X',
        inicioX: 0,
        inicioZ: 4,
        fimX: 0,
        fimZ: -2,
        baseY: 0,
        altura: 2.8,
        espessura: 0.09,
        sentido: 1,
      }),
    ).toBe(6);
    const valoresSemViga = { ...valores, viga: null };
    expect(semLajeSecundaria(valoresSemViga)).toBe(valoresSemViga);
  });

  it('sincroniza dimensões e conteúdo da parede adicional respeitando o eixo e o sentido', () => {
    const parede = {
      id: 4,
      eixo: 'X' as const,
      inicioX: 1,
      inicioZ: 3,
      fimX: 1,
      fimZ: -2,
      baseY: 0,
      altura: 2.8,
      espessura: 0.09,
      sentido: -1 as const,
    };
    const snapshot: SnapshotParedeProjeto = {
      schemaVersion: 1,
      valores: {
        ...valores,
        comprimento: 650,
        unidadeComprimento: 'cm',
        altura: 3,
        unidadeAltura: 'm',
        espessura: 10,
        unidadeEspessura: 'cm',
      },
      aberturas: [{ tipo: 'PORTA', largura: 0.9 }],
    };

    const sincronizada = atualizarParedeAdicionalComSnapshot(parede, snapshot);

    expect(sincronizada).toMatchObject({
      inicioZ: 3,
      fimZ: -3.5,
      altura: 3,
      espessura: 0.1,
      valores: expect.objectContaining({ comprimento: 650 }),
      aberturas: snapshot.aberturas,
    });
    expect(sincronizada.fimX).toBe(parede.fimX);
  });
});
