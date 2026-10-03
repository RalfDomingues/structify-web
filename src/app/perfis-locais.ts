import { Component, ElementRef, HostListener, OnInit, computed, inject, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';

import { PerfilLocal, PerfisLocaisService, ProjetoLocal } from './core/api/perfis-locais.service';

@Component({
  selector: 'app-perfis-locais',
  imports: [FormsModule],
  template: `
    <div class="perfis-locais">
      <button class="botao-perfil" type="button" (click)="aberto.set(!aberto())"
        [attr.aria-expanded]="aberto()" aria-controls="painel-perfis">
        Perfil: {{ perfilAtual()?.nome ?? 'selecionar' }}
      </button>
      @if (aberto()) {
        <div id="painel-perfis" class="painel-perfis">
          <strong>Perfis locais</strong>
          <p>Troque de espaço de trabalho sem senha neste ambiente local.</p>
          @if (mensagem()) { <p class="mensagem-perfil" role="status">{{ mensagem() }}</p> }
          @if (perfis().length) {
            <label for="seletor-perfil">Perfil ativo</label>
            <select id="seletor-perfil" [ngModel]="perfilAtualId()" (ngModelChange)="selecionar($event)">
              @for (perfil of perfis(); track perfil.id) {
                <option [value]="perfil.id">{{ perfil.nome }}</option>
              }
            </select>
          }
          @if (perfilAtual()) {
            <label for="seletor-projeto">Projeto ativo</label>
            <p>O rascunho de cada projeto fica salvo neste navegador.</p>
            <select id="seletor-projeto" [ngModel]="projetoAtualId()" (ngModelChange)="selecionarProjeto($event)">
              @for (projeto of projetos(); track projeto.id) { <option [value]="projeto.id">{{ projeto.nome }}</option> }
            </select>
            <form (ngSubmit)="criarProjeto()">
              <label for="novo-projeto">Novo projeto</label>
              <div class="linha-perfil">
                <input id="novo-projeto" name="nomeProjeto" [(ngModel)]="nomeProjeto" maxlength="100" required />
                <button type="submit" [disabled]="salvando() || !nomeProjeto.trim()">Criar</button>
              </div>
            </form>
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
              <label for="renomear-perfil">Renomear perfil ativo</label>
              <div class="linha-perfil">
                <input id="renomear-perfil" name="nomeEditado" [(ngModel)]="nomeEditado" maxlength="80" required />
                <button type="submit" [disabled]="salvando() || !nomeEditado.trim()">Salvar</button>
              </div>
            </form>
          }
        </div>
      }
    </div>
  `,
  styles: [`
    .perfis-locais { position: relative; }
    .botao-perfil { border: 1px solid #b8c4ca; border-radius: .45rem; padding: .45rem .7rem;
      background: #fffdf8; color: #0c2f4a; cursor: pointer; font: inherit; font-size: .82rem; }
    .painel-perfis { position: absolute; right: 0; top: calc(100% + .65rem); z-index: 20;
      width: min(20rem, 90vw); padding: 1rem; border: 1px solid #d9d5ca; border-radius: .65rem;
      background: #fffdf8; box-shadow: 0 .75rem 2rem #17242c24; color: #17242c; }
    .painel-perfis p { margin: .35rem 0 .8rem; color: #5b6870; font-size: .78rem; line-height: 1.4; }
    .painel-perfis .mensagem-perfil { color: #8c3a32; }
    .painel-perfis label, .painel-perfis select { display: block; width: 100%; }
    .painel-perfis label { margin: .75rem 0 .25rem; font-size: .78rem; font-weight: 700; }
    .painel-perfis select, .painel-perfis input { min-width: 0; padding: .45rem;
      border: 1px solid #b8c4ca; border-radius: .35rem; background: white; font: inherit; }
    .linha-perfil { display: flex; gap: .4rem; }
    .linha-perfil input { flex: 1; }
    .linha-perfil button { border: 0; border-radius: .35rem; padding: .45rem .6rem;
      background: #154a72; color: white; cursor: pointer; }
    .linha-perfil button:disabled { opacity: .5; cursor: default; }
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
  readonly perfilAtual = computed(() => this.perfis().find(p => p.id === this.perfilAtualId()) ?? null);
  nomeNovo = '';
  nomeEditado = '';
  nomeProjeto = '';

  @HostListener('document:pointerdown', ['$event'])
  fecharAoClicarFora(evento: PointerEvent): void {
    if (this.aberto() && !this.elemento.nativeElement.contains(evento.target as Node)) {
      this.aberto.set(false);
    }
  }

  @HostListener('document:keydown.escape')
  fecharComEscape(): void {
    this.aberto.set(false);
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
    if (!id) { this.projetoSelecionado.emit(null); return; }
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

  criarProjeto(): void {
    const perfilId = this.perfilAtualId();
    const nome = this.nomeProjeto.trim();
    if (!perfilId || !nome || this.salvando()) return;
    this.salvando.set(true);
    this.service.criarProjeto(perfilId, nome).subscribe({
      next: projeto => {
        this.projetos.update(projetos => [...projetos, projeto].sort((a, b) => a.nome.localeCompare(b.nome)));
        this.definirProjetoSelecionado(projeto);
        this.nomeProjeto = '';
        this.salvando.set(false);
      },
      error: () => { this.mensagem.set('Não foi possível criar o projeto. Confira se o nome já existe.'); this.salvando.set(false); },
    });
  }

  private definirProjetoSelecionado(projeto: ProjetoLocal | null): void {
    const perfilId = this.perfilAtualId();
    this.projetoAtualId.set(projeto?.id ?? null);
    this.projetoSelecionado.emit(projeto);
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
