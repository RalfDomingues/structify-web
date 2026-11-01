import type { SnapshotProjeto } from '../../../core/api/perfis-locais.service';
import { validarSnapshotProjeto } from '../casa/validar-snapshot-projeto';

export interface DocumentoImportacao {
  schemaVersion: number;
  snapshot: SnapshotProjeto;
  numeroVersao?: number;
  nomeProjeto?: string;
}

export function validarDocumentoImportado(valor: unknown): valor is DocumentoImportacao {
  if (!valor || typeof valor !== 'object') return false;
  const documento = valor as Record<string, unknown>;
  const snapshot = documento['snapshot'] as SnapshotProjeto | undefined;
  return (
    documento['schemaVersion'] === 1 &&
    !!snapshot &&
    validarSnapshotProjeto(snapshot) &&
    (documento['nomeProjeto'] === undefined || typeof documento['nomeProjeto'] === 'string')
  );
}
