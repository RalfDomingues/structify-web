import type { ProjetoLocal, VersaoProjeto } from '../../../core/api/perfis-locais.service';

export interface DocumentoExportacaoProjeto {
  schemaVersion: 1;
  nomeProjeto: string;
  criadoEm: string;
  numeroVersao: number;
  versaoPaiId: string | null;
  snapshot: VersaoProjeto['snapshot'];
}

export function criarDocumentoExportacaoProjeto(
  projeto: ProjetoLocal,
  versao: VersaoProjeto,
): DocumentoExportacaoProjeto {
  return {
    schemaVersion: 1,
    nomeProjeto: projeto.nome,
    criadoEm: versao.criadoEm,
    numeroVersao: versao.numeroVersao,
    versaoPaiId: versao.versaoPaiId,
    snapshot: versao.snapshot,
  };
}
