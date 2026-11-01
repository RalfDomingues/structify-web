import {
  Component,
  ElementRef,
  HostListener,
  OnInit,
  effect,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { DatePipe } from '@angular/common';
import { FormsModule, NgForm } from '@angular/forms';
import { MatTooltipModule } from '@angular/material/tooltip';
import { finalize } from 'rxjs';

import {
  PerfisLocaisService,
  ProjetoLocal,
  VersaoProjeto,
} from '../../core/api/perfis-locais.service';
import { SessaoService } from '../../core/api/sessao.service';
import { FluxoPerfisLocais } from './fluxo-perfis-locais';
import { FluxoProjetosLocais } from './fluxo-projetos-locais';
import { FluxoNavegacaoPerfisProjetos } from './fluxo-navegacao-perfis-projetos';

export interface LinhaVersaoArvore {
  versao: VersaoProjeto;
  nivel: number;
}

@Component({
  selector: 'app-perfis-locais',
  imports: [DatePipe, FormsModule, MatTooltipModule],
  templateUrl: './perfis-locais.html',
  styleUrl: './perfis-locais.scss',
})
export class PerfisLocaisComponent implements OnInit {
  readonly sessao = inject(SessaoService);
  private readonly elemento = inject(ElementRef<HTMLElement>);
  private readonly service = inject(PerfisLocaisService);
  readonly salvando = signal(false);
  readonly mensagem = signal('');
  private readonly fluxoPerfis = new FluxoPerfisLocais(this.service, this.salvando, this.mensagem);
  private readonly fluxoProjetos = new FluxoProjetosLocais(
    this.service,
    () => this.perfilAtualId(),
    this.salvando,
    this.mensagem,
  );
  private readonly fluxoNavegacao = new FluxoNavegacaoPerfisProjetos(
    this.fluxoPerfis,
    this.fluxoProjetos,
    (id) => this.service.selecionar(id),
    () => this.alteracoesNaoSalvas(),
    (id) => this.perfilSelecionadoNoControle.set(id ?? ''),
    (id) => {
      this.perfilSelecionadoNoControle.set(id ?? '');
      this.nomeEditado = this.perfis().find((perfil) => perfil.id === id)?.nome ?? '';
      this.mensagem.set('');
    },
    (projeto) => this.projetoSelecionado.emit(projeto),
  );
  readonly perfilAtualId = this.fluxoPerfis.perfilAtualId;
  readonly perfis = this.fluxoPerfis.perfis;
  readonly aberto = signal(false);
  readonly trocandoSenha = signal(false);
  readonly menuProjetosAberto = signal(false);
  readonly projetos = this.fluxoProjetos.projetos;
  readonly projetoAtualId = this.fluxoProjetos.projetoAtualId;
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
  readonly confirmacaoExclusao = signal<{
    tipo: 'perfil' | 'projeto';
    id: string;
    nome: string;
  } | null>(null);
  readonly trocaPendente = this.fluxoNavegacao.trocaPendente;
  readonly perfilAtual = this.fluxoPerfis.perfilAtual;
  nomeNovo = '';
  nomeEditado = '';
  nomeProjeto = '';
  senhaAtual = '';
  novaSenha = '';

  constructor() {
    effect(() => {
      const projeto = this.projetoImportado();
      if (projeto)
        this.fluxoProjetos.adicionarImportado(projeto, (item) =>
          this.projetoSelecionado.emit(item),
        );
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
    if (
      this.menuProjetosAberto() &&
      !menuProjetos?.contains(alvo) &&
      !botaoProjeto?.contains(alvo)
    ) {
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
    this.fluxoNavegacao.carregarPerfis();
  }

  alternarTrocaSenha(): void {
    this.trocandoSenha.update((aberta) => !aberta);
    this.senhaAtual = '';
    this.novaSenha = '';
    this.mensagem.set('');
  }

  trocarSenha(formulario: NgForm): void {
    if (formulario.valid !== true || this.salvando()) return;
    this.salvando.set(true);
    this.mensagem.set('');
    this.sessao
      .trocarSenha(this.senhaAtual, this.novaSenha)
      .pipe(finalize(() => this.salvando.set(false)))
      .subscribe({
        next: () => {
          this.senhaAtual = '';
          this.novaSenha = '';
          this.trocandoSenha.set(false);
          this.mensagem.set('Senha alterada.');
        },
        error: (erro) =>
          this.mensagem.set(
            erro.status === 400 ? 'Senha atual incorreta.' : 'Não foi possível trocar a senha.',
          ),
      });
  }

  sair(): void {
    if (this.salvando()) return;
    this.salvando.set(true);
    this.mensagem.set('');
    this.sessao
      .sair()
      .pipe(finalize(() => this.salvando.set(false)))
      .subscribe({
        next: () => {
          this.aberto.set(false);
          this.fluxoNavegacao.carregarPerfis();
        },
        error: () =>
          this.mensagem.set(
            'A sessão foi encerrada localmente. Confira a conexão antes de entrar novamente.',
          ),
      });
  }

  selecionar(id: string | null): void {
    this.fluxoNavegacao.selecionarPerfil(id);
  }

  solicitarTrocaPerfil(evento: Event): void {
    const seletor = evento.target as HTMLSelectElement;
    const id = seletor.value || null;
    this.fluxoNavegacao.solicitarTrocaPerfil(id);
    if (this.trocaPendente()) {
      seletor.value = this.perfilAtualId() ?? '';
    }
  }

  solicitarTrocaProjeto(evento: Event): void {
    const seletor = evento.target as HTMLSelectElement;
    const id = seletor.value || null;
    seletor.value = this.projetoAtualId() ?? '';
    this.selecionarProjeto(id);
  }

  selecionarProjeto(id: string | null): void {
    this.fluxoNavegacao.solicitarTrocaProjeto(id);
  }

  alternarMenuProjetos(): void {
    this.menuProjetosAberto.update((aberto) => !aberto);
  }

  selecionarVersao(linha: LinhaVersaoArvore): void {
    this.menuProjetosAberto.set(false);
    this.versaoSelecionada.emit(linha.versao);
  }

  confirmarTroca(): void {
    this.fluxoNavegacao.confirmarTroca();
  }

  cancelarTroca(): void {
    this.fluxoNavegacao.cancelarTroca();
  }

  cancelarTrocaAoClicarFora(evento: MouseEvent): void {
    if (evento.target === evento.currentTarget) this.cancelarTroca();
  }

  solicitarSalvamento(): void {
    const projeto = this.projetos().find((item) => item.id === this.projetoAtualId());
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
    const projeto = this.projetos().find((item) => item.id === this.projetoAtualId());
    if (projeto) this.descartarRascunhoSolicitado.emit(projeto);
  }

  confirmarNovoProjeto(): void {
    const perfilId = this.perfilAtualId();
    const nome = this.nomeProjeto.trim();
    if (!perfilId || !nome || this.salvando()) return;
    this.fluxoProjetos.criar(perfilId, nome, (projeto) => {
      this.nomeProjeto = '';
      this.modalSalvarAberto.set(false);
      this.salvarSolicitado.emit({ projeto, recemCriado: true });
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
    const projeto = this.projetos().find((item) => item.id === this.projetoAtualId());
    if (projeto) {
      this.mensagem.set('');
      this.confirmacaoExclusao.set({ tipo: 'projeto', id: projeto.id, nome: projeto.nome });
    }
  }

  confirmarExclusao(): void {
    const exclusao = this.confirmacaoExclusao();
    if (!exclusao) return;
    if (exclusao.tipo === 'perfil') {
      this.fluxoPerfis.excluir(
        exclusao.id,
        (id) => this.selecionar(id),
        () => this.confirmacaoExclusao.set(null),
      );
      return;
    }
    const perfilId = this.perfilAtualId();
    if (!perfilId) return;
    this.fluxoProjetos.excluir(
      perfilId,
      exclusao.id,
      (projeto) => this.projetoSelecionado.emit(projeto),
      () => this.confirmacaoExclusao.set(null),
    );
  }

  cancelarExclusao(evento: MouseEvent): void {
    if (evento.target === evento.currentTarget && !this.salvando())
      this.confirmacaoExclusao.set(null);
  }

  criar(): void {
    const nome = this.nomeNovo.trim();
    this.fluxoPerfis.criar(nome, (perfil) => {
      this.selecionar(perfil.id);
      this.nomeNovo = '';
    });
  }

  renomear(): void {
    const id = this.perfilAtualId();
    const nome = this.nomeEditado.trim();
    if (!id) return;
    this.fluxoPerfis.renomear(id, nome, (perfil) => (this.nomeEditado = perfil.nome));
  }
}
