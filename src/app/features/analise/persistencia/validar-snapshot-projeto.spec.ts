import { criarCasaRetangular } from '../casa/modelo-casa';
import { valoresFormularioLimpo } from '../formulario-analise/cenarios-formulario';
import { validarSnapshotProjeto } from './validar-snapshot-projeto';

describe('validação dos snapshots de casa e parede única', () => {
  const parede = {
    schemaVersion: 1 as const,
    valores: { ...valoresFormularioLimpo('BLOCO_CERAMICO'), comprimento: 8, altura: 2.8,
      espessura: 9 },
    aberturas: [],
  };

  it('aceita o formato antigo e a casa retangular gerada pelo editor', () => {
    expect(validarSnapshotProjeto(parede)).toBe(true);
    expect(validarSnapshotProjeto(criarCasaRetangular(parede, 6))).toBe(true);
  });

  it('recusa casa com canto desconectado, lado oposto desigual ou orientação trocada', () => {
    const base = criarCasaRetangular(parede, 6);
    const alterar = (indice: number, mudanca: Record<string, unknown>) => ({ ...base,
      paredes: base.paredes.map((lado, atual) => atual === indice ? { ...lado, ...mudanca } : lado),
    });
    expect(validarSnapshotProjeto(alterar(2, { origemX: 9 }))).toBe(false);
    expect(validarSnapshotProjeto(alterar(3, { valores: { ...base.paredes[3].valores,
      comprimento: 7 } }))).toBe(false);
    expect(validarSnapshotProjeto(alterar(1, { orientacao: 180 }))).toBe(false);
    expect(validarSnapshotProjeto(alterar(3, { id: 'outro' }))).toBe(false);
  });
});
