import { DOCUMENT } from '@angular/common';
import { Component, OnDestroy, OnInit, effect, inject, signal } from '@angular/core';
import { FormsModule, NgForm } from '@angular/forms';
import { finalize } from 'rxjs';
import { App } from '../../app';
import { PerfisLocaisService } from '../../core/api/perfis-locais.service';
import { SessaoService } from '../../core/api/sessao.service';

@Component({
  selector: 'app-root',
  imports: [FormsModule, App],
  templateUrl: './entrada-app.html',
  styleUrl: './entrada-app.scss',
})
export class EntradaAppComponent implements OnInit, OnDestroy {
  readonly sessao = inject(SessaoService);
  private readonly perfis = inject(PerfisLocaisService);
  private readonly documento = inject(DOCUMENT);
  readonly modo = signal<'login' | 'cadastro'>('login');
  readonly enviando = signal(false);
  readonly erro = signal('');
  nome = '';
  email = '';
  senha = '';
  private verificacao?: ReturnType<typeof setInterval>;
  private atividadeDesdeVerificacao = false;
  private ultimoId: string | null = null;
  private readonly registrarAtividade = () => {
    this.atividadeDesdeVerificacao = true;
  };

  constructor() {
    effect(() => {
      const atual = this.sessao.conta()?.id ?? null;
      if (this.ultimoId && this.ultimoId !== atual) this.perfis.limparConta(this.ultimoId);
      this.ultimoId = atual;
    });
  }

  ngOnInit(): void {
    for (const evento of ['pointerdown', 'keydown', 'touchstart', 'wheel']) {
      this.documento.addEventListener(evento, this.registrarAtividade, { passive: true });
    }
    this.sessao.restaurar().subscribe();
    this.verificacao = setInterval(() => {
      const houveAtividade = this.atividadeDesdeVerificacao;
      this.atividadeDesdeVerificacao = false;
      if (this.sessao.conta() && houveAtividade) this.sessao.restaurar().subscribe();
    }, 60_000);
  }

  ngOnDestroy(): void {
    if (this.verificacao) clearInterval(this.verificacao);
    for (const evento of ['pointerdown', 'keydown', 'touchstart', 'wheel']) {
      this.documento.removeEventListener(evento, this.registrarAtividade);
    }
  }

  alternarModo(): void {
    this.modo.update((atual) => (atual === 'login' ? 'cadastro' : 'login'));
    this.erro.set('');
    this.senha = '';
  }

  enviar(formulario: NgForm): void {
    if (formulario.valid !== true || this.enviando()) return;
    this.enviando.set(true);
    this.erro.set('');
    const requisicao =
      this.modo() === 'cadastro'
        ? this.sessao.cadastrar(this.nome.trim(), this.email.trim(), this.senha)
        : this.sessao.entrar(this.email.trim(), this.senha);
    requisicao.pipe(finalize(() => this.enviando.set(false))).subscribe({
      next: () => {
        this.senha = '';
        this.perfis.limparConta();
      },
      error: (erro) =>
        this.erro.set(
          erro.status === 401
            ? 'E-mail ou senha inválidos.'
            : erro.status === 409
              ? 'Este e-mail já está cadastrado.'
              : 'Não foi possível concluir. Confira os dados e tente novamente.',
        ),
    });
  }
}
