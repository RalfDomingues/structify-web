import { signal } from '@angular/core';
import type { ProjetoLocal } from '../../core/api/perfis-locais.service';
import type { FluxoPerfisLocais } from './fluxo-perfis-locais';
import type { FluxoProjetosLocais } from './fluxo-projetos-locais';

export interface TrocaPerfilProjetoPendente {
  tipo: 'perfil' | 'projeto';
  id: string | null;
  nome: string;
}

/** Coordena seleção e confirmação ao navegar entre perfis e projetos locais. */
export class FluxoNavegacaoPerfisProjetos {
  readonly trocaPendente = signal<TrocaPerfilProjetoPendente | null>(null);

  constructor(
    private readonly perfis: FluxoPerfisLocais,
    private readonly projetos: FluxoProjetosLocais,
    private readonly selecionarPerfilPersistido: (id: string | null) => void,
    private readonly haAlteracoesNaoSalvas: () => boolean,
    private readonly sincronizarPerfilNoControle: (id: string | null) => void,
    private readonly aoSelecionarPerfil: (id: string | null) => void,
    private readonly emitirProjeto: (projeto: ProjetoLocal | null) => void,
  ) {}

  carregarPerfis(): void {
    this.perfis.carregar((id) => this.aplicarSelecaoPerfil(id));
  }

  /** Seleciona sem confirmação para fluxos de criação, exclusão e carregamento inicial. */
  selecionarPerfil(id: string | null): void {
    this.aplicarSelecaoPerfil(id);
  }

  solicitarTrocaPerfil(id: string | null): void {
    if (id === this.perfis.perfilAtualId()) {
      this.sincronizarPerfilNoControle(id);
      return;
    }
    if (this.haAlteracoesNaoSalvas()) {
      const nome = this.perfis.perfis().find((perfil) => perfil.id === id)?.nome ?? 'outro perfil';
      this.trocaPendente.set({ tipo: 'perfil', id, nome });
      return;
    }
    this.aplicarSelecaoPerfil(id);
  }

  solicitarTrocaProjeto(id: string | null): void {
    if (id === this.projetos.projetoAtualId()) return;
    if (this.haAlteracoesNaoSalvas()) {
      const nome =
        this.projetos.projetos().find((projeto) => projeto.id === id)?.nome ?? 'Sem projeto';
      this.trocaPendente.set({ tipo: 'projeto', id, nome });
      return;
    }
    this.selecionarProjeto(id);
  }

  confirmarTroca(): void {
    const troca = this.trocaPendente();
    if (!troca) return;
    this.trocaPendente.set(null);
    if (troca.tipo === 'perfil') this.aplicarSelecaoPerfil(troca.id);
    else this.selecionarProjeto(troca.id);
  }

  cancelarTroca(): void {
    const troca = this.trocaPendente();
    this.trocaPendente.set(null);
    if (troca?.tipo === 'perfil') this.sincronizarPerfilNoControle(this.perfis.perfilAtualId());
  }

  private aplicarSelecaoPerfil(id: string | null): void {
    this.selecionarPerfilPersistido(id);
    this.aoSelecionarPerfil(id);
    this.projetos.carregar(id, this.emitirProjeto);
  }

  private selecionarProjeto(id: string | null): void {
    this.projetos.selecionar(this.perfis.perfilAtualId(), id, this.emitirProjeto);
  }
}
