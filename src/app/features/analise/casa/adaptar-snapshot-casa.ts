import type {
  ParedeAdicionalProjeto,
  ParedeCasaProjeto,
  SnapshotCasaProjeto,
  SnapshotParedeProjeto,
  SnapshotProjeto,
} from '../../../core/api/perfis-locais.service';
import { normalizarParedeAdicional } from './normalizar-parede-adicional';

export interface ParedeAtivaRestaurada {
  valores: Record<string, unknown>;
  aberturas: Array<Record<string, unknown>>;
}

export interface EstadoSnapshotRestaurado {
  casa: SnapshotCasaProjeto | null;
  paredesAdicionais: ParedeAdicionalProjeto[];
  profundidadeCasa: number | null;
  paredeAtiva: ParedeAtivaRestaurada;
}

/** Converte cada formato persistido no estado de projeto necessário para restaurar a tela. */
export function adaptarSnapshotProjeto(snapshot: SnapshotProjeto): EstadoSnapshotRestaurado {
  if (snapshot.schemaVersion === 1) {
    return {
      casa: null,
      paredesAdicionais: [],
      profundidadeCasa: null,
      paredeAtiva: { valores: snapshot.valores, aberturas: snapshot.aberturas },
    };
  }

  if (snapshot.schemaVersion === 3) {
    const base: SnapshotParedeProjeto = {
      schemaVersion: 1,
      valores: snapshot.valores,
      aberturas: snapshot.aberturas,
    };
    return {
      casa: null,
      paredesAdicionais: snapshot.paredesAdicionais.map((parede) =>
        normalizarParedeAdicional(parede, base),
      ),
      profundidadeCasa: null,
      paredeAtiva: { valores: snapshot.valores, aberturas: snapshot.aberturas },
    };
  }

  const paredeAtiva = snapshot.paredes.find((parede) => parede.id === snapshot.paredeAtivaId)!;
  return {
    casa: snapshot,
    paredesAdicionais: [],
    profundidadeCasa: snapshot.paredes.find((parede) => parede.id === 'fundos')?.origemZ ?? null,
    paredeAtiva: conteudoParede(paredeAtiva),
  };
}

function conteudoParede(parede: ParedeCasaProjeto): ParedeAtivaRestaurada {
  return { valores: parede.valores, aberturas: parede.aberturas };
}
