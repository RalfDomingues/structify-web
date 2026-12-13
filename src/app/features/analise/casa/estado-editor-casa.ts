import { signal } from '@angular/core';
import type {
  ParedeAdicionalProjeto,
  ParedeCasaProjeto,
  SnapshotCasaProjeto,
  SnapshotParedeProjeto,
  SnapshotProjeto,
} from '../../../core/api/perfis-locais.service';
import type { ModeloFachadaPreview } from '../modelo-fachada-preview';
import { criarCasaRetangular, atualizarParedeCasa } from './modelo-casa';
import { adaptarSnapshotProjeto } from './adaptar-snapshot-casa';
import {
  atualizarParedeAdicionalComSnapshot,
  normalizarParedeAdicional,
  semLajeSecundaria,
} from './normalizar-parede-adicional';
import { promoverParedeAdicional } from './promover-parede-adicional';

export interface ParedeEditadaCasa {
  valores: Record<string, unknown>;
  aberturas: Array<Record<string, unknown>>;
}

export type ResultadoCriarCasa =
  | { tipo: 'criada'; casa: SnapshotCasaProjeto }
  | { tipo: 'invalida'; mensagem: string }
  | { tipo: 'existente' };

export type ResultadoExcluirParedePrincipal =
  | { tipo: 'limpar' }
  | {
      tipo: 'promovida';
      valores: Record<string, unknown>;
      aberturas: Array<Record<string, unknown>>;
    };

/** Mantém o estado e as transições geométricas da casa e das paredes adicionais do editor. */
export class EstadoEditorCasa {
  readonly casa = signal<SnapshotCasaProjeto | null>(null);
  readonly paredesAdicionais = signal<ParedeAdicionalProjeto[]>([]);
  readonly paredeLivreAtivaId = signal<number | null>(null);
  readonly modeloParedePrincipal3d = signal<ModeloFachadaPreview | null>(null);
  profundidadeCasa: number | null = null;
  private paredePrincipalLivre: SnapshotParedeProjeto | null = null;

  limpar(preservarProfundidade = false): void {
    this.casa.set(null);
    if (!preservarProfundidade) this.profundidadeCasa = null;
    this.limparParedesAdicionais();
  }

  limparParedesAdicionais(): void {
    this.paredesAdicionais.set([]);
    this.paredeLivreAtivaId.set(null);
    this.modeloParedePrincipal3d.set(null);
    this.paredePrincipalLivre = null;
  }

  criarCasa(
    paredeInicial: SnapshotParedeProjeto,
    profundidade: number,
    formularioValido: boolean,
  ): ResultadoCriarCasa {
    if (this.casa()) return { tipo: 'existente' };
    if (!Number.isFinite(profundidade) || profundidade <= 0 || !formularioValido)
      return {
        tipo: 'invalida',
        mensagem: 'Informe uma parede válida e uma profundidade positiva para criar a casa.',
      };
    try {
      return { tipo: 'criada', casa: criarCasaRetangular(paredeInicial, profundidade) };
    } catch (erro) {
      return {
        tipo: 'invalida',
        mensagem: erro instanceof Error ? erro.message : 'Não foi possível criar a casa.',
      };
    }
  }

  registrarCasaCriada(casa: SnapshotCasaProjeto): void {
    this.paredesAdicionais.set([]);
    this.casa.set(casa);
  }

  selecionarParedeCasa(id: string): ParedeCasaProjeto | null {
    const casa = this.casa();
    const parede = casa?.paredes.find((item) => item.id === id);
    if (!casa || !parede || id === casa.paredeAtivaId) return null;
    const materialPrincipal =
      casa.paredes.find((item) => item.id === 'frente')?.valores['codigoMaterial'] ??
      parede.valores['codigoMaterial'];
    const paredes = casa.paredes.map((item) =>
      item.id === 'frente'
        ? item
        : { ...item, valores: { ...item.valores, codigoMaterial: materialPrincipal } },
    );
    this.casa.set({ ...casa, paredeAtivaId: id, paredes });
    return {
      ...parede,
      valores: { ...parede.valores, codigoMaterial: materialPrincipal },
    };
  }

  atualizarParedesAdicionais(
    paredes: ParedeAdicionalProjeto[],
    paredeAtual: SnapshotParedeProjeto,
  ): void {
    const base = this.paredePrincipalLivre ?? paredeAtual;
    this.paredesAdicionais.set(paredes.map((parede) => normalizarParedeAdicional(parede, base)));
  }

  removerAberturaParedeAdicional(id: number, indice: number): boolean {
    const parede = this.paredesAdicionais().find((item) => item.id === id);
    if (!parede?.aberturas || indice < 0 || indice >= parede.aberturas.length) return false;
    this.paredesAdicionais.update((paredes) =>
      paredes.map((item) =>
        item.id === id
          ? { ...item, aberturas: item.aberturas?.filter((_, indiceAbertura) => indiceAbertura !== indice) }
          : item,
      ),
    );
    return true;
  }

  selecionarParedeLivre(
    id: number | null,
    paredeAtual: SnapshotParedeProjeto,
    modeloPrincipal: ModeloFachadaPreview,
  ): ParedeEditadaCasa | null {
    if (id === this.paredeLivreAtivaId()) return null;
    const atual = this.paredeLivreAtivaId();
    if (atual === null) {
      this.paredePrincipalLivre = paredeAtual;
      this.modeloParedePrincipal3d.set(modeloPrincipal);
    }
    const destino =
      id === null
        ? this.paredePrincipalLivre
        : this.paredesAdicionais().find((parede) => parede.id === id);
    if (!destino) return null;

    this.paredeLivreAtivaId.set(id);
    const valores =
      id === null
        ? destino.valores
        : semLajeSecundaria({ ...(destino.valores ?? {}) });
    const aberturas = destino.aberturas ?? [];
    if (id === null) {
      this.paredePrincipalLivre = null;
      this.modeloParedePrincipal3d.set(null);
    }
    return { valores: { ...valores }, aberturas };
  }

  excluirParedePrincipal(paredeAtual: SnapshotParedeProjeto): ResultadoExcluirParedePrincipal {
    if (!this.paredesAdicionais().length) {
      this.casa.set(null);
      return { tipo: 'limpar' };
    }
    const [promovida, ...restantes] = this.paredesAdicionais();
    const base = this.paredePrincipalLivre ?? paredeAtual;
    const resultado = promoverParedeAdicional(promovida, restantes, base);
    this.paredesAdicionais.set(resultado.paredesAdicionais);
    this.paredeLivreAtivaId.set(null);
    this.paredePrincipalLivre = null;
    this.modeloParedePrincipal3d.set(null);
    return { tipo: 'promovida', valores: resultado.valores, aberturas: resultado.aberturas };
  }

  sincronizarParedeAtiva(paredeAtual: SnapshotParedeProjeto): void {
    const ativaLivre = this.paredeLivreAtivaId();
    if (ativaLivre !== null) {
      this.paredesAdicionais.update((paredes) =>
        paredes.map((parede) =>
          parede.id === ativaLivre
            ? atualizarParedeAdicionalComSnapshot(parede, paredeAtual)
            : parede,
        ),
      );
      return;
    }
    const casa = this.casa();
    if (!casa) {
      const codigoMaterial = paredeAtual.valores['codigoMaterial'];
      this.paredesAdicionais.update((paredes) =>
        paredes.map((parede) => ({
          ...parede,
          valores: { ...(parede.valores ?? {}), codigoMaterial },
        })),
      );
      return;
    }
    const atual = casa.paredes.find((parede) => parede.id === casa.paredeAtivaId);
    if (!atual) return;
    const parede: ParedeCasaProjeto = {
      ...atual,
      valores: paredeAtual.valores,
      aberturas: paredeAtual.aberturas,
    };
    const casaAtualizada = atualizarParedeCasa(casa, parede);
    this.casa.set(
      atual.id === 'frente'
        ? {
            ...casaAtualizada,
            paredes: casaAtualizada.paredes.map((item) =>
              item.id === 'frente'
                ? item
                : {
                    ...item,
                    valores: {
                      ...item.valores,
                      codigoMaterial: paredeAtual.valores['codigoMaterial'],
                    },
                  },
            ),
          }
        : casaAtualizada,
    );
  }

  criarSnapshotAtual(paredeAtual: SnapshotParedeProjeto): SnapshotProjeto {
    this.sincronizarParedeAtiva(paredeAtual);
    if (this.casa()) return this.casa()!;
    const parede = this.paredePrincipalLivre ?? paredeAtual;
    return this.paredesAdicionais().length
      ? { ...parede, schemaVersion: 3, paredesAdicionais: this.paredesAdicionais() }
      : parede;
  }

  obterParedePrincipalOuAtual(paredeAtual: SnapshotParedeProjeto): SnapshotParedeProjeto {
    return this.paredePrincipalLivre ?? paredeAtual;
  }

  restaurarSnapshot(snapshot: SnapshotProjeto): ParedeEditadaCasa {
    this.paredeLivreAtivaId.set(null);
    this.paredePrincipalLivre = null;
    this.modeloParedePrincipal3d.set(null);
    const estado = adaptarSnapshotProjeto(snapshot);
    this.casa.set(estado.casa);
    this.paredesAdicionais.set(estado.paredesAdicionais);
    this.profundidadeCasa = estado.profundidadeCasa;
    return {
      valores: { ...estado.paredeAtiva.valores },
      aberturas: estado.paredeAtiva.aberturas,
    };
  }
}
