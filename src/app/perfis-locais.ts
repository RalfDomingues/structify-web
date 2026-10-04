import { Component, ElementRef, HostListener, OnInit, computed, inject, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';

import { PerfilLocal, PerfisLocaisService, ProjetoLocal } from './core/api/perfis-locais.service';

@Component({
  selector: 'app-perfis-locais',
  imports: [FormsModule],
  template: `
    <div class="workspace-controls">
      <div class="controle-perfil">
        <button class="botao-usuario" type="button" (click)="aberto.set(!aberto())"
          [attr.aria-expanded]="aberto()" aria-controls="painel-perfis"
          [attr.aria-label]="'Dados do perfil ' + (perfilAtual()?.nome ?? 'local')"
          [title]="perfilAtual()?.nome ?? 'Perfil local'">
          <svg aria-hidden="true" viewBox="0 0 24 24" fill="none"><circle cx="12" cy="8" r="3.5"/><path d="M4.8 20c.5-3.4 3.3-5.5 7.2-5.5s6.7 2.1 7.2 5.5"/></svg>
        </button>
        @if (aberto()) {
          <div id="painel-perfis" class="painel-perfis">
            <strong>Dados do perfil</strong>
            <p>Perfis locais sem senha para este ambiente.</p>
            @if (mensagem()) { <p class="mensagem-perfil" role="status">{{ mensagem() }}</p> }
            @if (perfis().length) {
              <label for="seletor-perfil">Perfil ativo</label>
              <select id="seletor-perfil" [ngModel]="perfilAtualId()" (ngModelChange)="selecionar($event)">
                @for (perfil of perfis(); track perfil.id) { <option [value]="perfil.id">{{ perfil.nome }}</option> }
              </select>
            }
            <form (ngSubmit)="criar()">
              <label for="novo-perfil">Novo perfil</label>
              <div class="linha-perfil">
                <input id="novo-perfil" name="nomeNovo" [(ngModel)]="nomeNovo" maxlength="80" required />
                <button type="submit" [disabled]="salvando() || !nomeNovo.trim()">Criar</button>
              </div>
            </form>
            @if (perfilAtual()) {
              <form (ngSubmit)="renomear()">
                <label for="renomear-perfil">Nome do perfil</label>
                <div class="linha-perfil">
                  <input id="renomear-perfil" name="nomeEditado" [(ngModel)]="nomeEditado" maxlength="80" required />
                  <button type="submit" [disabled]="salvando() || !nomeEditado.trim()">Salvar</button>
                </div>
              </form>
              <button class="botao-excluir" type="button" (click)="pedirExclusaoPerfil()" [disabled]="salvando()">
                Excluir perfil
              </button>
            }
          </div>
        }
      </div>
      <div class="controle-projetos">
        <label class="sr-only" for="seletor-projeto">Projeto</label>
        <select id="seletor-projeto" [ngModel]="projetoAtualId()" (ngModelChange)="selecionarProjeto($event)"
          [disabled]="!perfilAtualId()" aria-label="Projeto atual">
          <option [ngValue]="null">Sem projeto</option>
          @for (projeto of projetos(); track projeto.id) { <option [ngValue]="projeto.id">{{ projeto.nome }}</option> }
        </select>
        <button class="botao-excluir-projeto" type="button" (click)="pedirExclusaoProjeto()"
          [disabled]="!projetoAtualId() || salvando()" aria-label="Excluir projeto atual" title="Excluir projeto atual">
          Excluir
        </button>
        <button class="botao-salvar" type="button" (click)="solicitarSalvamento()"
          [disabled]="estadoSalvar() === 'salvando'">
          {{ estadoSalvar() === 'salvando' ? 'Salvando…' : 'Salvar' }}
        </button>
        @if (estadoSalvar() === 'sucesso') { <span class="estado-salvar" role="status">OK — projeto salvo.</span> }
        @if (estadoSalvar() === 'erro') { <span class="estado-salvar erro" role="alert">Não foi possível salvar.</span> }
      </div>
      @if (modalSalvarAberto()) {
        <div class="fundo-modal" (click)="cancelarModal($event)">
          <section class="modal-salvar" role="dialog" aria-modal="true" aria-labelledby="titulo-modal-salvar">
            <h2 id="titulo-modal-salvar">Salvar projeto</h2>
            <p>Este projeto ainda não foi criado. Escolha um nome para salvá-lo.</p>
            <form (ngSubmit)="confirmarNovoProjeto()">
              <label for="nome-do-projeto">Nome do projeto</label>
              <input id="nome-do-projeto" name="nomeProjeto" [(ngModel)]="nomeProjeto" maxlength="100" required autofocus />
              @if (mensagem()) { <p class="mensagem-perfil" role="alert">{{ mensagem() }}</p> }
              <div class="acoes-modal">
                <button type="button" class="botao-cancelar" (click)="modalSalvarAberto.set(false)">Cancelar</button>
                <button type="submit" class="botao-salvar" [disabled]="salvando() || !nomeProjeto.trim()">{{ salvando() ? 'Salvando…' : 'Criar e salvar' }}</button>
              </div>
            </form>
          </section>
        </div>
      }
      @if (confirmacaoExclusao()) {
        <div class="fundo-modal" (click)="cancelarExclusao($event)">
          <section class="modal-salvar" role="dialog" aria-modal="true" aria-labelledby="titulo-exclusao">
            <h2 id="titulo-exclusao">Excluir {{ confirmacaoExclusao()?.tipo === 'perfil' ? 'perfil' : 'projeto' }}?</h2>
            <p><strong>{{ confirmacaoExclusao()?.nome }}</strong> será removido das listas. Os dados e o histórico serão preservados.</p>
            @if (mensagem()) { <p class="mensagem-perfil" role="alert">{{ mensagem() }}</p> }
            <div class="acoes-modal">
              <button type="button" class="botao-cancelar" (click)="confirmacaoExclusao.set(null)" [disabled]="salvando()">Cancelar</button>
              <button type="button" class="botao-perigo" (click)="confirmarExclusao()" [disabled]="salvando()">
                {{ salvando() ? 'Excluindo…' : 'Excluir' }}
              </button>
            </div>
          </section>
        </div>
      }
    </div>
  `,
  styles: [`
    .workspace-controls, .controle-projetos { display: flex; align-items: center; gap: .55rem; }
    .workspace-controls { position: relative; flex-direction: row-reverse; }
    .controle-projetos { flex-direction: row-reverse; }
    .controle-perfil { position: relative; }
    .botao-usuario { display: grid; width: 2.65rem; height: 2.65rem; place-items: center;
      border: 1px solid #b8c4ca; border-radius: 50%; background: #fffdf8; color: #0c2f4a; cursor: pointer; }
    .botao-usuario:hover, .botao-usuario[aria-expanded="true"] { background: #eaf1f4; }
    .botao-usuario svg { width: 1.4rem; height: 1.4rem; stroke: currentColor; stroke-width: 1.7; }
    .painel-perfis { position: absolute; right: 0; top: calc(100% + .65rem); z-index: 20;
      width: min(20rem, calc(100vw - 1.5rem)); max-width: calc(100vw - 1.5rem); padding: 1rem; border: 1px solid #d9d5ca; border-radius: .65rem;
      background: #fffdf8; box-shadow: 0 .75rem 2rem #17242c24; color: #17242c; }
    .painel-perfis p { margin: .35rem 0 .8rem; color: #5b6870; font-size: .78rem; line-height: 1.4; }
    .painel-perfis .mensagem-perfil { color: #8c3a32; }
    .painel-perfis label, .painel-perfis select, .painel-perfis input { display: block; width: 100%; }
    .painel-perfis label { margin: .75rem 0 .25rem; font-size: .78rem; font-weight: 700; }
    .painel-perfis select, .painel-perfis input { min-width: 0; padding: .45rem;
      border: 1px solid #b8c4ca; border-radius: .35rem; background: white; font: inherit; }
    .linha-perfil { display: flex; gap: .4rem; }
    .linha-perfil input { flex: 1; }
    .linha-perfil button { border: 0; border-radius: .35rem; padding: .45rem .6rem;
      background: #154a72; color: white; cursor: pointer; }
    .linha-perfil button:disabled { opacity: .5; cursor: default; }
    .botao-excluir, .botao-excluir-projeto { border: 1px solid #d5aaa3; border-radius: .35rem; padding: .45rem .6rem;
      background: #fff8f6; color: #8c3a32; font: inherit; cursor: pointer; }
    .botao-excluir { margin-top: .8rem; }
    .botao-excluir:disabled, .botao-excluir-projeto:disabled { opacity: .5; cursor: default; }
    .botao-perigo { min-height: 2.65rem; padding: .5rem .9rem; border: 0; border-radius: .45rem;
      background: #8c3a32; color: white; font: inherit; font-weight: 700; cursor: pointer; }
    .botao-perigo:disabled { opacity: .55; cursor: wait; }
    .controle-projetos select { width: min(15rem, 33vw); min-width: 8rem; height: 2.65rem; padding: 0 .65rem;
      border: 1px solid #b8c4ca; border-radius: .45rem; background: #fffdf8; color: #17242c; font: inherit; }
    .botao-salvar, .botao-cancelar { min-height: 2.65rem; padding: .5rem .9rem; border: 0; border-radius: .45rem;
      background: #154a72; color: white; font: inherit; font-weight: 700; cursor: pointer; }
    .botao-salvar:disabled { opacity: .55; cursor: wait; }
    .botao-cancelar { border: 1px solid #b8c4ca; background: #fffdf8; color: #0c2f4a; }
    .estado-salvar { position: absolute; top: calc(100% + .15rem); right: 0; z-index: 5;
      padding: .45rem .7rem; border: 1px solid #b6d7ca; border-radius: .45rem;
      background: #f0faf5; box-shadow: 0 .35rem 1rem #17242c18; color: #176b5b;
      font-size: .78rem; white-space: nowrap; animation: aparecer-mensagem .18s ease-out; }
    .estado-salvar.erro { color: #8c3a32; }
    @keyframes aparecer-mensagem { from { opacity: 0; transform: translateY(-.35rem); } to { opacity: 1; transform: translateY(0); } }
    .fundo-modal { position: fixed; inset: 0; z-index: 100; display: grid; place-items: center; padding: 1rem; background: #17242c80; }
    .modal-salvar { width: min(27rem, 100%); padding: 1.35rem 1.6rem; border: 1px solid #d9d5ca; border-radius: .8rem;
      background: #fffdf8; box-shadow: 0 1.5rem 4rem #17242c40; color: #17242c; }
    .modal-salvar h2 { margin-bottom: .45rem; color: #0c2f4a; }
    .modal-salvar p { color: #5b6870; font-size: .9rem; line-height: 1.45; }
    .modal-salvar label { display: block; margin: .8rem 0 .25rem; font-weight: 700; font-size: .82rem; }
    .modal-salvar input { display: block; box-sizing: border-box; width: 100%; max-width: 100%; margin-inline: auto; padding: .65rem; border: 1px solid #b8c4ca; border-radius: .35rem; font: inherit; }
    .acoes-modal { display: flex; justify-content: flex-end; gap: .5rem; margin-top: 1rem; }
    .sr-only { position: absolute; width: 1px; height: 1px; padding: 0; margin: -1px; overflow: hidden; clip: rect(0, 0, 0, 0); white-space: nowrap; border: 0; }
  `],
})
export class PerfisLocaisComponent implements OnInit {
  private readonly elemento = inject(ElementRef<HTMLElement>);
  private readonly service = inject(PerfisLocaisService);
  readonly perfilAtualId = this.service.perfilAtualId;
  readonly perfis = signal<PerfilLocal[]>([]);
  readonly aberto = signal(false);
  readonly salvando = signal(false);
  readonly mensagem = signal('');
  readonly projetos = signal<ProjetoLocal[]>([]);
  readonly projetoAtualId = signal<string | null>(null);
  readonly projetoSelecionado = output<ProjetoLocal | null>();
  readonly salvarSolicitado = output<{ projeto: ProjetoLocal; recemCriado: boolean }>();
  readonly estadoSalvar = input<'ocioso' | 'salvando' | 'sucesso' | 'erro'>('ocioso');
  readonly modalSalvarAberto = signal(false);
  readonly confirmacaoExclusao = signal<{ tipo: 'perfil' | 'projeto'; id: string; nome: string } | null>(null);
  readonly perfilAtual = computed(() => this.perfis().find(p => p.id === this.perfilAtualId()) ?? null);
  nomeNovo = '';
  nomeEditado = '';
  nomeProjeto = '';

  @HostListener('document:pointerdown', ['$event'])
  fecharAoClicarFora(evento: PointerEvent): void {
    const alvo = evento.target as Node;
    const painel = this.elemento.nativeElement.querySelector('.painel-perfis');
    const botao = this.elemento.nativeElement.querySelector('.botao-usuario');
    if (this.aberto() && !painel?.contains(alvo) && !botao?.contains(alvo)) {
      this.aberto.set(false);
    }
  }

  @HostListener('document:keydown.escape')
  fecharComEscape(): void {
    if (this.confirmacaoExclusao()) this.confirmacaoExclusao.set(null);
    else if (this.modalSalvarAberto()) this.modalSalvarAberto.set(false);
    else this.aberto.set(false);
  }

  ngOnInit(): void {
    this.service.listar().subscribe({
      next: perfis => {
        this.perfis.set(perfis);
        const selecionado = perfis.find(p => p.id === this.perfilAtualId()) ?? perfis[0];
        this.selecionar(selecionado?.id ?? null);
      },
      error: () => this.mensagem.set('Perfis locais indisponíveis. Ative LOCAL_PROFILES_ENABLED na API local.'),
    });
  }

  selecionar(id: string | null): void {
    this.service.selecionar(id);
    this.nomeEditado = this.perfis().find(p => p.id === id)?.nome ?? '';
    this.mensagem.set('');
    this.projetoAtualId.set(null);
    this.projetos.set([]);
    this.projetoSelecionado.emit(null);
    if (!id) return;
    this.service.listarProjetos(id).subscribe({
      next: projetos => {
        this.projetos.set(projetos);
        const idSalvo = this.lerProjetoSelecionado(id);
        const selecionado = projetos.find(projeto => projeto.id === idSalvo) ?? projetos[0] ?? null;
        this.definirProjetoSelecionado(selecionado);
      },
      error: () => this.mensagem.set('Não foi possível carregar os projetos deste perfil.'),
    });
  }

  selecionarProjeto(id: string): void {
    this.definirProjetoSelecionado(this.projetos().find(projeto => projeto.id === id) ?? null);
  }

  solicitarSalvamento(): void {
    const projeto = this.projetos().find(item => item.id === this.projetoAtualId());
    if (projeto) {
      this.salvarSolicitado.emit({ projeto, recemCriado: false });
      return;
    }
    if (!this.perfilAtualId()) {
      this.mensagem.set('Crie ou selecione um perfil antes de salvar um projeto.');
      this.aberto.set(true);
      return;
    }
    this.mensagem.set('');
    this.nomeProjeto = '';
    this.modalSalvarAberto.set(true);
  }

  confirmarNovoProjeto(): void {
    const perfilId = this.perfilAtualId();
    const nome = this.nomeProjeto.trim();
    if (!perfilId || !nome || this.salvando()) return;
    this.salvando.set(true);
    this.service.criarProjeto(perfilId, nome).subscribe({
      next: projeto => {
        this.projetos.update(projetos => [...projetos, projeto].sort((a, b) => a.nome.localeCompare(b.nome)));
        this.definirProjetoSelecionado(projeto, false);
        this.nomeProjeto = '';
        this.modalSalvarAberto.set(false);
        this.salvando.set(false);
        this.salvarSolicitado.emit({ projeto, recemCriado: true });
      },
      error: () => { this.mensagem.set('Não foi possível criar o projeto. Confira se o nome já existe.'); this.salvando.set(false); },
    });
  }

  cancelarModal(evento: MouseEvent): void {
    if (evento.target === evento.currentTarget) this.modalSalvarAberto.set(false);
  }

  pedirExclusaoPerfil(): void {
    const perfil = this.perfilAtual();
    if (perfil) {
      this.mensagem.set('');
      this.confirmacaoExclusao.set({ tipo: 'perfil', id: perfil.id, nome: perfil.nome });
    }
  }

  pedirExclusaoProjeto(): void {
    const projeto = this.projetos().find(item => item.id === this.projetoAtualId());
    if (projeto) {
      this.mensagem.set('');
      this.confirmacaoExclusao.set({ tipo: 'projeto', id: projeto.id, nome: projeto.nome });
    }
  }

  confirmarExclusao(): void {
    const exclusao = this.confirmacaoExclusao();
    if (!exclusao || this.salvando()) return;
    this.salvando.set(true);
    const requisicao = exclusao.tipo === 'perfil'
      ? this.service.excluirPerfil(exclusao.id)
      : this.service.excluirProjeto(this.perfilAtualId()!, exclusao.id);
    requisicao.subscribe({
      next: () => {
        this.confirmacaoExclusao.set(null);
        this.salvando.set(false);
        this.mensagem.set('');
        if (exclusao.tipo === 'perfil') {
          this.perfis.update(perfis => perfis.filter(perfil => perfil.id !== exclusao.id));
          const proximo = this.perfis()[0] ?? null;
          this.selecionar(proximo?.id ?? null);
          return;
        }
        this.projetos.update(projetos => projetos.filter(projeto => projeto.id !== exclusao.id));
        const proximo = this.projetos()[0] ?? null;
        this.definirProjetoSelecionado(proximo);
      },
      error: () => {
        this.mensagem.set('Não foi possível excluir. Tente novamente.');
        this.salvando.set(false);
      },
    });
  }

  cancelarExclusao(evento: MouseEvent): void {
    if (evento.target === evento.currentTarget && !this.salvando()) this.confirmacaoExclusao.set(null);
  }

  private definirProjetoSelecionado(projeto: ProjetoLocal | null, emitir = true): void {
    const perfilId = this.perfilAtualId();
    this.projetoAtualId.set(projeto?.id ?? null);
    if (emitir) this.projetoSelecionado.emit(projeto);
    if (!perfilId) return;
    try {
      if (projeto) globalThis.localStorage?.setItem(`structify.projetoLocalId.${perfilId}`, projeto.id);
      else globalThis.localStorage?.removeItem(`structify.projetoLocalId.${perfilId}`);
    } catch { /* A seleção continua válida durante esta sessão. */ }
  }

  private lerProjetoSelecionado(perfilId: string): string | null {
    try { return globalThis.localStorage?.getItem(`structify.projetoLocalId.${perfilId}`) ?? null; }
    catch { return null; }
  }

  criar(): void {
    const nome = this.nomeNovo.trim();
    if (!nome || this.salvando()) return;
    this.salvando.set(true);
    this.service.criar(nome).subscribe({
      next: perfil => {
        this.perfis.update(atuais => [...atuais, perfil].sort((a, b) => a.nome.localeCompare(b.nome)));
        this.selecionar(perfil.id);
        this.nomeNovo = '';
        this.salvando.set(false);
      },
      error: () => { this.mensagem.set('Não foi possível criar o perfil. Confira se o nome já existe.'); this.salvando.set(false); },
    });
  }

  renomear(): void {
    const id = this.perfilAtualId();
    const nome = this.nomeEditado.trim();
    if (!id || !nome || this.salvando()) return;
    this.salvando.set(true);
    this.service.renomear(id, nome).subscribe({
      next: perfil => {
        this.perfis.update(atuais => atuais.map(p => p.id === id ? perfil : p)
          .sort((a, b) => a.nome.localeCompare(b.nome)));
        this.nomeEditado = perfil.nome;
        this.salvando.set(false);
      },
      error: () => { this.mensagem.set('Não foi possível renomear o perfil. Confira se o nome já existe.'); this.salvando.set(false); },
    });
  }
}
