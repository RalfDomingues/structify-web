import type { TipoAbertura } from '../../../core/api/analise-geometrica.models';
import type { SnapshotProjeto } from '../../../core/api/perfis-locais.service';
import type { ValoresFormularioAnalise } from '../formulario-analise/formulario-analise';
import { validarSnapshotProjeto } from './validar-snapshot-projeto';

export type RascunhoAbertura = { tipo: TipoAbertura; [campo: string]: unknown };
export type RascunhoProjeto = {
  valores: ValoresFormularioAnalise;
  aberturas: RascunhoAbertura[];
  versaoBaseId: string | null;
};

export function gravarRascunhoProjeto(id: string, rascunho: RascunhoProjeto): void {
  try { globalThis.localStorage?.setItem(chave(id), JSON.stringify(rascunho)); }
  catch { /* O editor continua utilizável se o armazenamento local estiver indisponível. */ }
}

export function lerRascunhoProjeto(id: string): RascunhoProjeto | null {
  try {
    const texto = globalThis.localStorage?.getItem(chave(id));
    if (!texto) return null;
    const valor = JSON.parse(texto) as Partial<RascunhoProjeto>;
    if (!valor.valores || !Array.isArray(valor.aberturas)) return null;
    const valores = { ...valor.valores } as Record<string, unknown>;
    delete valores['aberturas'];
    if (!validarSnapshotProjeto({ schemaVersion: 1, valores, aberturas: valor.aberturas })) return null;
    if (valor.versaoBaseId !== undefined && valor.versaoBaseId !== null
      && typeof valor.versaoBaseId !== 'string') return null;
    return { valores: valor.valores, aberturas: valor.aberturas, versaoBaseId: valor.versaoBaseId ?? null };
  } catch { return null; }
}

export function removerRascunhoProjeto(id: string): void {
  try { globalThis.localStorage?.removeItem(chave(id)); }
  catch { /* O armazenamento local pode estar indisponível. */ }
}

export function rascunhoIgualAoSnapshot(rascunho: RascunhoProjeto, snapshot: SnapshotProjeto): boolean {
  const valores = { ...rascunho.valores } as Record<string, unknown>;
  delete valores['aberturas'];
  return JSON.stringify(ordenar({ valores, aberturas: rascunho.aberturas })) ===
    JSON.stringify(ordenar({ valores: snapshot.valores, aberturas: snapshot.aberturas }));
}

function chave(id: string): string { return `structify.rascunho.${id}`; }

function ordenar(valor: unknown): unknown {
  if (Array.isArray(valor)) return valor.map(ordenar);
  if (valor !== null && typeof valor === 'object') {
    return Object.fromEntries(Object.entries(valor).sort(([a], [b]) => a.localeCompare(b))
      .map(([nome, parte]) => [nome, ordenar(parte)]));
  }
  return valor;
}
