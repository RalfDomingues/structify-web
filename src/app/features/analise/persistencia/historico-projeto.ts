import { computed, signal } from '@angular/core';
import {
  type ProjetoLocal,
  type VersaoProjeto,
  PerfisLocaisService,
} from '../../../core/api/perfis-locais.service';

export interface LinhaVersaoArvore {
  versao: VersaoProjeto;
  nivel: number;
}

export class HistoricoProjeto {
  readonly versoes = signal<VersaoProjeto[]>([]);
  readonly versaoAtualId = signal<string | null>(null);
  readonly arvoreVersoes = computed<LinhaVersaoArvore[]>(() =>
    [...this.versoes()]
      .sort((a, b) => b.numeroVersao - a.numeroVersao)
      .map((versao) => ({ versao, nivel: 0 })),
  );

  private sequenciaAtualizacao = 0;

  constructor(
    private readonly service: PerfisLocaisService,
    private readonly aoFalharListagem: (mensagem: string) => void,
  ) {}

  limpar(): void {
    this.sequenciaAtualizacao++;
    this.versoes.set([]);
    this.versaoAtualId.set(null);
  }

  atualizar(projeto: ProjetoLocal | null): void {
    if (!projeto) return;
    const sequencia = ++this.sequenciaAtualizacao;
    this.service.listarVersoes(projeto).subscribe({
      next: (versoes) => {
        if (sequencia === this.sequenciaAtualizacao) this.versoes.set(versoes);
      },
      error: () => {
        if (sequencia === this.sequenciaAtualizacao)
          this.aoFalharListagem('Não foi possível atualizar o histórico deste projeto.');
      },
    });
    this.service.obterVersaoAtual(projeto).subscribe({
      next: (versao) => {
        if (sequencia === this.sequenciaAtualizacao) this.versaoAtualId.set(versao.id);
      },
      error: () => {
        if (sequencia === this.sequenciaAtualizacao) this.versaoAtualId.set(null);
      },
    });
  }

  marcarVersaoAtual(id: string): void {
    this.versaoAtualId.set(id);
  }
}
