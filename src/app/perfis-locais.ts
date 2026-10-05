import { Component, ElementRef, HostListener, OnInit, computed, effect, inject, input, output, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatTooltipModule } from '@angular/material/tooltip';

import { PerfilLocal, PerfisLocaisService, ProjetoLocal, VersaoProjeto } from './core/api/perfis-locais.service';

export interface LinhaVersaoArvore { versao: VersaoProjeto; nivel: number; }

@Component({
  selector: 'app-perfis-locais',
  imports: [DatePipe, FormsModule, MatTooltipModule],
  templateUrl: './perfis-locais.html',
  styleUrl: './perfis-locais.scss',
})
export class PerfisLocaisComponent implements OnInit {
  private readonly elemento = inject(ElementRef<HTMLElement>);
  private readonly service = inject(PerfisLocaisService);
  readonly perfilAtualId = this.service.perfilAtualId;
  readonly perfis = signal<PerfilLocal[]>([]);
  readonly aberto = signal(false);
  readonly menuProjetosAberto = signal(false);
  readonly salvando = signal(false);
  readonly mensagem = signal('');
  readonly projetos = signal<ProjetoLocal[]>([]);
  readonly projetoAtualId = signal<string | null>(null);
  readonly perfilSelecionadoNoControle = signal('');
  readonly projetoSelecionado = output<ProjetoLocal | null>();
  readonly versaoSelecionada = output<VersaoProjeto>();
  readonly salvarSolicitado = output<{ projeto: ProjetoLocal; recemCriado: boolean }>();
  readonly descartarRascunhoSolicitado = output<ProjetoLocal>();
  readonly exportarSolicitado = output<void>();
  readonly importarSolicitado = output<Event>();
  readonly versaoAtualId = input<string | null>(null);
  readonly arvoreVersoes = input<LinhaVersaoArvore[]>([]);
  readonly mensagemHistorico = input('');
  readonly projetoImportado = input<ProjetoLocal | null>(null);
  readonly estadoSalvar = input<'ocioso' | 'salvando' | 'sucesso' | 'erro' | 'conflito'>('ocioso');
  readonly alteracoesNaoSalvas = input(false);
  readonly modalSalvarAberto = signal(false);
  readonly confirmacaoExclusao = signal<{ tipo: 'perfil' | 'projeto'; id: string; nome: string } | null>(null);
  readonly trocaPendente = signal<{ tipo: 'perfil' | 'projeto'; id: string | null; nome: string } | null>(null);
  readonly perfilAtual = computed(() => this.perfis().find(p => p.id === this.perfilAtualId()) ?? null);
  nomeNovo = '';
  nomeEditado = '';
  nomeProjeto = '';

  constructor() {
    effect(() => {
      const projeto = this.projetoImportado();
      if (!projeto || this.projetos().some(atual => atual.id === projeto.id)) return;
      this.projetos.update(projetos => [...projetos, projeto].sort((a, b) => a.nome.localeCompare(b.nome)));
      this.definirProjetoSelecionado(projeto);
    });
  }

  @HostListener('document:pointerdown', ['$event'])
  fecharAoClicarFora(evento: PointerEvent): void {
    const alvo = evento.target as Node;
    const painel = this.elemento.nativeElement.querySelector('.painel-perfis');
    const botao = this.elemento.nativeElement.querySelector('.botao-usuario');
    if (this.aberto() && !painel?.contains(alvo) && !botao?.contains(alvo)) {
      this.aberto.set(false);
    }
    const menuProjetos = this.elemento.nativeElement.querySelector('.menu-projetos');
    const botaoProjeto = this.elemento.nativeElement.querySelector('.botao-projeto-atual');
    if (this.menuProjetosAberto() && !menuProjetos?.contains(alvo) && !botaoProjeto?.contains(alvo)) {
      this.menuProjetosAberto.set(false);
    }
  }

  @HostListener('document:keydown.escape')
  fecharComEscape(): void {
    if (this.trocaPendente()) this.cancelarTroca();
    else if (this.confirmacaoExclusao()) this.confirmacaoExclusao.set(null);
    else if (this.modalSalvarAberto()) this.modalSalvarAberto.set(false);
    else if (this.menuProjetosAberto()) this.menuProjetosAberto.set(false);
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
    this.perfilSelecionadoNoControle.set(id ?? '');
    this.nomeEditado = this.perfis().find(p => p.id === id)?.nome ?? '';
    this.mensagem.set('');
    this.projetoAtualId.set(null);
    this.projetos.set([]);
    this.projetoSelecionado.emit(null);
    if (!id) return;
    this.service.listarProjetos(id).subscribe({
      next: projetos => {
        if (this.perfilAtualId() !== id) return;
        this.projetos.set(projetos);
        const idSalvo = this.lerProjetoSelecionado(id);
        const selecionado = projetos.find(projeto => projeto.id === idSalvo) ?? projetos[0] ?? null;
        this.definirProjetoSelecionado(selecionado);
      },
      error: () => {
        if (this.perfilAtualId() === id) this.mensagem.set('Não foi possível carregar os projetos deste perfil.');
      },
    });
  }

  solicitarTrocaPerfil(evento: Event): void {
    const seletor = evento.target as HTMLSelectElement;
    const id = seletor.value || null;
    const perfilAtualId = this.perfilAtualId();
    if (id === perfilAtualId) {
      this.perfilSelecionadoNoControle.set(id ?? '');
      return;
    }
    if (this.alteracoesNaoSalvas()) {
      this.perfilSelecionadoNoControle.set(perfilAtualId ?? '');
      seletor.value = perfilAtualId ?? '';
      this.trocaPendente.set({ tipo: 'perfil', id, nome: this.perfis().find(perfil => perfil.id === id)?.nome ?? 'outro perfil' });
      return;
    }
    this.selecionar(id);
  }

  solicitarTrocaProjeto(evento: Event): void {
    const seletor = evento.target as HTMLSelectElement;
    const id = seletor.value || null;
    seletor.value = this.projetoAtualId() ?? '';
    this.selecionarProjeto(id);
  }

  selecionarProjeto(id: string | null): void {
    if (id === this.projetoAtualId()) return;
    if (this.alteracoesNaoSalvas()) {
      this.trocaPendente.set({ tipo: 'projeto', id,
        nome: this.projetos().find(projeto => projeto.id === id)?.nome ?? 'Sem projeto' });
      return;
    }
    this.definirProjetoSelecionado(this.projetos().find(projeto => projeto.id === id) ?? null);
  }

  alternarMenuProjetos(): void { this.menuProjetosAberto.update(aberto => !aberto); }

  selecionarVersao(linha: LinhaVersaoArvore): void {
    this.menuProjetosAberto.set(false);
    this.versaoSelecionada.emit(linha.versao);
  }

  confirmarTroca(): void {
    const troca = this.trocaPendente();
    if (!troca) return;
    this.trocaPendente.set(null);
    if (troca.tipo === 'perfil') this.selecionar(troca.id);
    else {
      this.definirProjetoSelecionado(this.projetos().find(projeto => projeto.id === troca.id) ?? null);
    }
  }

  cancelarTroca(): void {
    const troca = this.trocaPendente();
    this.trocaPendente.set(null);
    if (troca?.tipo === 'perfil') this.perfilSelecionadoNoControle.set(this.perfilAtualId() ?? '');
  }

  cancelarTrocaAoClicarFora(evento: MouseEvent): void {
    if (evento.target === evento.currentTarget) this.cancelarTroca();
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

  salvarCopia(): void {
    this.mensagem.set('');
    this.nomeProjeto = '';
    this.modalSalvarAberto.set(true);
  }

  descartarRascunho(): void {
    const projeto = this.projetos().find(item => item.id === this.projetoAtualId());
    if (projeto) this.descartarRascunhoSolicitado.emit(projeto);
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
