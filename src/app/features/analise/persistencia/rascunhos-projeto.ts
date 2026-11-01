import type { SnapshotProjeto } from '../../../core/api/perfis-locais.service';
import type {
  AberturaConteudoProjeto,
  ConteudoProjeto,
} from '../formulario-analise/conteudo-projeto';
import { validarSnapshotProjeto } from '../casa/validar-snapshot-projeto';

export type RascunhoAbertura = AberturaConteudoProjeto;
export type RascunhoProjeto = ConteudoProjeto & {
  versaoBaseId: string | null;
};

export function lerRascunhoProjeto(id: string, proprietarioId = 'local'): RascunhoProjeto | null {
  try {
    const texto = globalThis.localStorage?.getItem(chave(id, proprietarioId));
    if (!texto) return null;
    const valor = JSON.parse(texto) as Partial<RascunhoProjeto>;
    if (!valor.valores || !Array.isArray(valor.aberturas)) return null;
    const valores = { ...valor.valores } as Record<string, unknown>;
    delete valores['aberturas'];
    if (!validarSnapshotProjeto({ schemaVersion: 1, valores, aberturas: valor.aberturas }))
      return null;
    if (
      valor.versaoBaseId !== undefined &&
      valor.versaoBaseId !== null &&
      typeof valor.versaoBaseId !== 'string'
    )
      return null;
    return {
      valores: valor.valores,
      aberturas: valor.aberturas,
      versaoBaseId: valor.versaoBaseId ?? null,
    };
  } catch {
    return null;
  }
}

export function removerRascunhoProjeto(id: string, proprietarioId = 'local'): void {
  try {
    globalThis.localStorage?.removeItem(chave(id, proprietarioId));
  } catch {
    /* O armazenamento local pode estar indisponível. */
  }
}

export function rascunhoIgualAoSnapshot(
  rascunho: RascunhoProjeto,
  snapshot: SnapshotProjeto,
): boolean {
  if (snapshot.schemaVersion !== 1) return false;
  const valores = { ...rascunho.valores } as Record<string, unknown>;
  delete valores['aberturas'];
  return (
    JSON.stringify(ordenar({ valores, aberturas: rascunho.aberturas })) ===
    JSON.stringify(ordenar({ valores: snapshot.valores, aberturas: snapshot.aberturas }))
  );
}

function chave(id: string, proprietarioId: string): string {
  return `structify.rascunho.${encodeURIComponent(proprietarioId)}.${encodeURIComponent(id)}`;
}

function ordenar(valor: unknown): unknown {
  if (Array.isArray(valor)) return valor.map(ordenar);
  if (valor !== null && typeof valor === 'object') {
    return Object.fromEntries(
      Object.entries(valor)
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([nome, parte]) => [nome, ordenar(parte)]),
    );
  }
  return valor;
}
