import { HttpErrorResponse } from '@angular/common/http';
import { signal } from '@angular/core';
import {
  PerfisLocaisService,
  ProjetoLocal,
  SnapshotProjeto,
  VersaoProjeto,
} from '../../../core/api/perfis-locais.service';
import {
  lerRascunhoProjeto,
  removerRascunhoProjeto,
  rascunhoIgualAoSnapshot,
  RascunhoAbertura,
} from './rascunhos-projeto';
import { validarSnapshotProjeto } from '../casa/validar-snapshot-projeto';
import type { ConteudoProjeto } from '../formulario-analise/conteudo-projeto';
import type { OperacoesFormularioProjeto } from './operacoes-formulario-projeto';

export type { ConteudoProjeto } from '../formulario-analise/conteudo-projeto';

export class ProjetosEditor {
  readonly estadoSalvar = signal<'ocioso' | 'salvando' | 'sucesso' | 'erro' | 'conflito'>('ocioso');
  readonly alteracoesNaoSalvas = signal(false);
  projetoAtivoId: string | null = null;
  private versaoBaseId: string | null = null;
  private sequenciaCarregamento = 0;
  private temporizadorMensagemSalva: ReturnType<typeof setTimeout> | null = null;
  private projetoSelecionado: ProjetoLocal | null = null;

  constructor(
    private readonly service: PerfisLocaisService,
    private readonly formulario: OperacoesFormularioProjeto,
    private readonly obterRevisao: () => number,
    private readonly restaurar: (conteudo: ConteudoProjeto, recalcular: boolean) => void,
    private readonly mensagem: (texto: string) => void,
    private readonly limpar: () => void,
    private readonly salvo: () => void = () => {},
    private readonly criarSnapshot?: () => SnapshotProjeto,
    private readonly restaurarSnapshot?: (snapshot: SnapshotProjeto, recalcular: boolean) => void,
  ) {}

  selecionar(projeto: ProjetoLocal | null): void {
    this.limparTemporizador();
    const carregamento = ++this.sequenciaCarregamento;
    this.projetoAtivoId = projeto?.id ?? null;
    this.projetoSelecionado = projeto;
    this.versaoBaseId = null;
    this.estadoSalvar.set('ocioso');
    this.alteracoesNaoSalvas.set(false);
    if (!projeto) {
      this.limpar();
      this.alteracoesNaoSalvas.set(false);
      return;
    }
    this.formulario.controls.aberturas.clear({ emitEvent: false });
    this.service.obterVersaoAtual(projeto).subscribe({
      next: (versao) => {
        if (this.projetoAtivoId !== projeto.id || carregamento !== this.sequenciaCarregamento)
          return;
        if (!validarSnapshotProjeto(versao.snapshot)) {
          this.estadoSalvar.set('erro');
          this.mensagem('A versão salva contém dados incompatíveis e não foi carregada.');
          return;
        }
        this.versaoBaseId = versao.id;
        const rascunhoAntigo = lerRascunhoProjeto(projeto.id, projeto.usuarioId);
        if (
          versao.snapshot.schemaVersion === 1 &&
          rascunhoAntigo &&
          !rascunhoIgualAoSnapshot(rascunhoAntigo, versao.snapshot)
        ) {
          this.restaurar(rascunhoAntigo, false);
          this.alteracoesNaoSalvas.set(true);
          this.mensagem(
            'Rascunho antigo do navegador recuperado. Salve o projeto para gravá-lo no banco de dados.',
          );
          if (rascunhoAntigo.versaoBaseId !== versao.id) {
            this.versaoBaseId = rascunhoAntigo.versaoBaseId;
            this.estadoSalvar.set('conflito');
          }
        } else {
          this.restaurarVersao(versao.snapshot);
          removerRascunhoProjeto(projeto.id, projeto.usuarioId);
          this.alteracoesNaoSalvas.set(false);
        }
      },
      error: (erro: unknown) => {
        if (this.projetoAtivoId !== projeto.id || carregamento !== this.sequenciaCarregamento)
          return;
        if (!(erro instanceof HttpErrorResponse) || erro.status !== 404) {
          this.estadoSalvar.set('erro');
          this.mensagem('Não foi possível carregar a versão salva deste projeto.');
          return;
        }
        const rascunhoAntigo = lerRascunhoProjeto(projeto.id, projeto.usuarioId);
        if (rascunhoAntigo) {
          this.restaurar(rascunhoAntigo, false);
          this.alteracoesNaoSalvas.set(true);
          this.mensagem(
            'Rascunho antigo do navegador recuperado. Salve o projeto para gravá-lo no banco de dados.',
          );
        }
      },
    });
  }

  carregarVersao(versao: VersaoProjeto, aoCarregar: () => void = () => {}): void {
    const projeto = this.projetoSelecionado;
    if (!projeto || projeto.id !== versao.cenarioId || !validarSnapshotProjeto(versao.snapshot))
      return;
    const carregamento = ++this.sequenciaCarregamento;
    this.service.selecionarVersao(projeto, versao.id).subscribe({
      next: (selecionada) => {
        if (this.projetoAtivoId !== projeto.id || carregamento !== this.sequenciaCarregamento)
          return;
        if (
          selecionada.id !== versao.id ||
          selecionada.cenarioId !== projeto.id ||
          !validarSnapshotProjeto(selecionada.snapshot)
        ) {
          this.estadoSalvar.set('erro');
          this.mensagem('A versão retornada contém dados incompatíveis e não foi carregada.');
          return;
        }
        this.versaoBaseId = selecionada.id;
        this.restaurarVersao(selecionada.snapshot);
        removerRascunhoProjeto(projeto.id, projeto.usuarioId);
        this.alteracoesNaoSalvas.set(false);
        this.estadoSalvar.set('ocioso');
        aoCarregar();
      },
      error: () => {
        if (this.projetoAtivoId === projeto.id && carregamento === this.sequenciaCarregamento)
          this.mensagem('Não foi possível abrir esta versão salva.');
      },
    });
  }

  descartarRascunho(projeto: ProjetoLocal, selecionar: (projeto: ProjetoLocal) => void): void {
    if (this.projetoAtivoId !== projeto.id) return;
    removerRascunhoProjeto(projeto.id, projeto.usuarioId);
    selecionar(projeto);
  }

  salvar(solicitacao: { projeto: ProjetoLocal; recemCriado: boolean }): void {
    this.limparTemporizador();
    if (this.projetoAtivoId !== solicitacao.projeto.id) this.versaoBaseId = null;
    this.projetoAtivoId = solicitacao.projeto.id;
    const snapshot = this.criarSnapshot?.() ?? this.snapshotParedeAtual();
    const revisaoSalva = this.obterRevisao();
    const versaoBaseId = this.versaoBaseId;
    this.estadoSalvar.set('salvando');
    this.service.salvarVersao(solicitacao.projeto, snapshot, versaoBaseId).subscribe({
      next: (versao) => {
        if (this.projetoAtivoId !== solicitacao.projeto.id) return;
        this.versaoBaseId = versao.id;
        if (this.obterRevisao() === revisaoSalva) {
          removerRascunhoProjeto(solicitacao.projeto.id, solicitacao.projeto.usuarioId);
          this.alteracoesNaoSalvas.set(false);
        }
        this.estadoSalvar.set('sucesso');
        this.salvo();
        this.temporizadorMensagemSalva = setTimeout(() => {
          this.estadoSalvar.set('ocioso');
          this.temporizadorMensagemSalva = null;
        }, 3000);
      },
      error: (erro: unknown) => {
        if (this.projetoAtivoId === solicitacao.projeto.id)
          this.estadoSalvar.set(
            erro instanceof HttpErrorResponse && erro.status === 409 ? 'conflito' : 'erro',
          );
      },
    });
  }

  private limparTemporizador(): void {
    if (this.temporizadorMensagemSalva !== null) {
      clearTimeout(this.temporizadorMensagemSalva);
      this.temporizadorMensagemSalva = null;
    }
  }

  private snapshotParedeAtual(): SnapshotProjeto {
    const valores = this.formulario.getRawValue() as Record<string, unknown>;
    delete valores['aberturas'];
    return {
      schemaVersion: 1,
      valores,
      aberturas: this.formulario.controls.aberturas.getRawValue() as Array<Record<string, unknown>>,
    };
  }

  private restaurarVersao(snapshot: SnapshotProjeto): void {
    if (this.restaurarSnapshot) {
      this.restaurarSnapshot(snapshot, true);
    } else if (snapshot.schemaVersion === 1) {
      this.restaurar(
        {
          valores: { ...snapshot.valores, aberturas: [] } as unknown as ConteudoProjeto['valores'],
          aberturas: snapshot.aberturas as RascunhoAbertura[],
        },
        true,
      );
    }
  }
}
