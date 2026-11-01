import { computed, signal } from '@angular/core';
import type { WritableSignal } from '@angular/core';
import type { PerfilLocal } from '../../core/api/perfis-locais.service';
import type { PerfisLocaisService } from '../../core/api/perfis-locais.service';

/** Coordena carregamento e operações CRUD dos perfis locais. */
export class FluxoPerfisLocais {
  get perfilAtualId() {
    return this.service.perfilAtualId;
  }
  readonly perfis = signal<PerfilLocal[]>([]);
  readonly perfilAtual = computed(
    () => this.perfis().find((perfil) => perfil.id === this.perfilAtualId()) ?? null,
  );

  constructor(
    private readonly service: PerfisLocaisService,
    readonly salvando: WritableSignal<boolean>,
    readonly mensagem: WritableSignal<string>,
  ) {}

  carregar(selecionar: (id: string | null) => void): void {
    this.service.listar().subscribe({
      next: (perfis) => {
        this.perfis.set(perfis);
        const selecionado =
          perfis.find((perfil) => perfil.id === this.perfilAtualId()) ?? perfis[0];
        selecionar(selecionado?.id ?? null);
      },
      error: () =>
        this.mensagem.set(
          'Perfis locais indisponíveis. Ative LOCAL_PROFILES_ENABLED na API local.',
        ),
    });
  }

  criar(nome: string, aoCriar: (perfil: PerfilLocal) => void): void {
    if (!nome || this.salvando()) return;
    this.salvando.set(true);
    this.service.criar(nome).subscribe({
      next: (perfil) => {
        this.perfis.update((atuais) =>
          [...atuais, perfil].sort((a, b) => a.nome.localeCompare(b.nome)),
        );
        aoCriar(perfil);
        this.salvando.set(false);
      },
      error: () => {
        this.mensagem.set('Não foi possível criar o perfil. Confira se o nome já existe.');
        this.salvando.set(false);
      },
    });
  }

  renomear(id: string, nome: string, aoRenomear: (perfil: PerfilLocal) => void): void {
    if (!nome || this.salvando()) return;
    this.salvando.set(true);
    this.service.renomear(id, nome).subscribe({
      next: (perfil) => {
        this.perfis.update((atuais) =>
          atuais
            .map((atual) => (atual.id === id ? perfil : atual))
            .sort((a, b) => a.nome.localeCompare(b.nome)),
        );
        aoRenomear(perfil);
        this.salvando.set(false);
      },
      error: () => {
        this.mensagem.set('Não foi possível renomear o perfil. Confira se o nome já existe.');
        this.salvando.set(false);
      },
    });
  }

  excluir(id: string, selecionar: (id: string | null) => void, aoConcluir: () => void): void {
    if (this.salvando()) return;
    this.salvando.set(true);
    this.service.excluirPerfil(id).subscribe({
      next: () => {
        this.perfis.update((perfis) => perfis.filter((perfil) => perfil.id !== id));
        aoConcluir();
        selecionar(this.perfis()[0]?.id ?? null);
        this.salvando.set(false);
        this.mensagem.set('');
      },
      error: () => {
        this.mensagem.set('Não foi possível excluir. Tente novamente.');
        this.salvando.set(false);
      },
    });
  }
}
