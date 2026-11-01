import { signal } from '@angular/core';
import type { WritableSignal } from '@angular/core';
import type { ProjetoLocal } from '../../core/api/perfis-locais.service';
import type { PerfisLocaisService } from '../../core/api/perfis-locais.service';

/** Coordena carregamento, seleção e operações CRUD dos projetos de um perfil local. */
export class FluxoProjetosLocais {
  readonly projetos = signal<ProjetoLocal[]>([]);
  readonly projetoAtualId = signal<string | null>(null);

  constructor(
    private readonly service: PerfisLocaisService,
    private readonly perfilAtualId: () => string | null,
    readonly salvando: WritableSignal<boolean>,
    readonly mensagem: WritableSignal<string>,
  ) {}

  carregar(perfilId: string | null, emitirSelecao: (projeto: ProjetoLocal | null) => void): void {
    this.projetoAtualId.set(null);
    this.projetos.set([]);
    emitirSelecao(null);
    if (!perfilId) return;
    this.service.listarProjetos(perfilId).subscribe({
      next: (projetos) => {
        if (this.perfilAtualId() !== perfilId) return;
        this.projetos.set(projetos);
        const idSalvo = this.lerProjetoSelecionado(perfilId);
        const selecionado =
          projetos.find((projeto) => projeto.id === idSalvo) ?? projetos[0] ?? null;
        this.definirProjetoSelecionado(perfilId, selecionado, emitirSelecao);
      },
      error: () => {
        if (this.perfilAtualId() === perfilId)
          this.mensagem.set('Não foi possível carregar os projetos deste perfil.');
      },
    });
  }

  selecionar(
    perfilId: string | null,
    id: string | null,
    emitirSelecao: (projeto: ProjetoLocal | null) => void,
  ): void {
    const projeto = this.projetos().find((item) => item.id === id) ?? null;
    this.definirProjetoSelecionado(perfilId, projeto, emitirSelecao);
  }

  adicionarImportado(
    projeto: ProjetoLocal,
    emitirSelecao: (projeto: ProjetoLocal | null) => void,
  ): void {
    if (this.projetos().some((atual) => atual.id === projeto.id)) return;
    this.projetos.update((projetos) =>
      [...projetos, projeto].sort((a, b) => a.nome.localeCompare(b.nome)),
    );
    this.definirProjetoSelecionado(this.perfilAtualId(), projeto, emitirSelecao);
  }

  criar(perfilId: string, nome: string, aoCriar: (projeto: ProjetoLocal) => void): void {
    if (!nome || this.salvando()) return;
    this.salvando.set(true);
    this.service.criarProjeto(perfilId, nome).subscribe({
      next: (projeto) => {
        this.projetos.update((projetos) =>
          [...projetos, projeto].sort((a, b) => a.nome.localeCompare(b.nome)),
        );
        this.definirProjetoSelecionado(perfilId, projeto, () => undefined, false);
        aoCriar(projeto);
        this.salvando.set(false);
      },
      error: () => {
        this.mensagem.set('Não foi possível criar o projeto. Confira se o nome já existe.');
        this.salvando.set(false);
      },
    });
  }

  excluir(
    perfilId: string,
    projetoId: string,
    emitirSelecao: (projeto: ProjetoLocal | null) => void,
    aoExcluir: () => void,
  ): void {
    if (this.salvando()) return;
    this.salvando.set(true);
    this.service.excluirProjeto(perfilId, projetoId).subscribe({
      next: () => {
        this.projetos.update((projetos) => projetos.filter((projeto) => projeto.id !== projetoId));
        aoExcluir();
        this.mensagem.set('');
        this.definirProjetoSelecionado(perfilId, this.projetos()[0] ?? null, emitirSelecao);
        this.salvando.set(false);
      },
      error: () => {
        this.mensagem.set('Não foi possível excluir. Tente novamente.');
        this.salvando.set(false);
      },
    });
  }

  private definirProjetoSelecionado(
    perfilId: string | null,
    projeto: ProjetoLocal | null,
    emitirSelecao: (projeto: ProjetoLocal | null) => void,
    emitir = true,
  ): void {
    this.projetoAtualId.set(projeto?.id ?? null);
    if (emitir) emitirSelecao(projeto);
    if (!perfilId) return;
    try {
      if (projeto)
        globalThis.localStorage?.setItem(`structify.projetoLocalId.${perfilId}`, projeto.id);
      else globalThis.localStorage?.removeItem(`structify.projetoLocalId.${perfilId}`);
    } catch {
      /* A seleção segue válida durante esta sessão. */
    }
  }

  private lerProjetoSelecionado(perfilId: string): string | null {
    try {
      return globalThis.localStorage?.getItem(`structify.projetoLocalId.${perfilId}`) ?? null;
    } catch {
      return null;
    }
  }
}
