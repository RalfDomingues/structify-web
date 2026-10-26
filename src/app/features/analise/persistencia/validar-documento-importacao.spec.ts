import { valoresFormularioLimpo } from '../formulario-analise/cenarios-formulario';
import { validarDocumentoImportado } from './validar-documento-importacao';

describe('validarDocumentoImportado', () => {
  const documentoExportado = {
    schemaVersion: 1,
    nomeProjeto: 'Casa exportada',
    criadoEm: '2026-10-17T12:00:00Z',
    numeroVersao: 2,
    versaoPaiId: 'versao-1',
    snapshot: {
      schemaVersion: 1,
      valores: valoresFormularioLimpo('BLOCO_CERAMICO'),
      aberturas: [],
    },
  };

  it('aceita o envelope v1 emitido pelo exportador com snapshot de parede válido', () => {
    expect(validarDocumentoImportado(documentoExportado)).toBe(true);
  });

  it('recusa versão de envelope desconhecida e nome com tipo inválido', () => {
    expect(validarDocumentoImportado({ ...documentoExportado, schemaVersion: 2 })).toBe(false);
    expect(validarDocumentoImportado({ ...documentoExportado, nomeProjeto: 42 })).toBe(false);
  });

  it('recusa valores que não são envelopes ou que não contêm snapshot suportado', () => {
    const snapshotIncompativel = {
      ...documentoExportado,
      snapshot: { schemaVersion: 99, valores: {}, aberturas: [] },
    };

    for (const valor of [null, undefined, 7, 'arquivo', true, []]) {
      expect(validarDocumentoImportado(valor)).toBe(false);
    }
    expect(validarDocumentoImportado({ schemaVersion: 1 })).toBe(false);
    expect(validarDocumentoImportado({ ...documentoExportado, snapshot: null })).toBe(false);
    expect(validarDocumentoImportado(snapshotIncompativel)).toBe(false);
  });
});
