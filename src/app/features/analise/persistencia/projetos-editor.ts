import { HttpErrorResponse } from '@angular/common/http';
import { signal } from '@angular/core';
import { FormularioAnalise, ValoresFormularioAnalise } from '../formulario-analise/formulario-analise';
import { PerfisLocaisService, ProjetoLocal, SnapshotProjeto } from '../../../core/api/perfis-locais.service';
import {
  gravarRascunhoProjeto, lerRascunhoProjeto, removerRascunhoProjeto, rascunhoIgualAoSnapshot,
  RascunhoAbertura,
} from './rascunhos-projeto';
import { validarSnapshotProjeto } from './validar-snapshot-projeto';

export interface ConteudoProjeto {
  valores: ValoresFormularioAnalise;
  aberturas: RascunhoAbertura[];
}

export class ProjetosEditor {
  readonly estadoSalvar = signal<'ocioso' | 'salvando' | 'sucesso' | 'erro' | 'conflito'>('ocioso');
  readonly alteracoesNaoSalvas = signal(false);
  projetoAtivoId: string | null = null;
  private versaoBaseId: string | null = null;
  private temporizadorMensagemSalva: ReturnType<typeof setTimeout> | null = null;

  constructor(
    private readonly service: PerfisLocaisService,
    private readonly formulario: FormularioAnalise,
    private readonly obterRevisao: () => number,
    private readonly restaurar: (conteudo: ConteudoProjeto) => void,
    private readonly mensagem: (texto: string) => void,
    private readonly limpar: () => void,
  ) {}

  selecionar(projeto: ProjetoLocal | null): void {
    this.limparTemporizador();
    this.projetoAtivoId = projeto?.id ?? null;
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
      next: versao => {
        if (this.projetoAtivoId !== projeto.id) return;
        if (!validarSnapshotProjeto(versao.snapshot)) {
          this.estadoSalvar.set('erro');
          this.mensagem('A versão salva contém dados incompatíveis e não foi carregada.');
          return;
        }
        this.versaoBaseId = versao.id;
        const rascunho = lerRascunhoProjeto(projeto.id);
        if (rascunho && !rascunhoIgualAoSnapshot(rascunho, versao.snapshot)) {
          this.restaurar(rascunho);
          this.alteracoesNaoSalvas.set(true);
          this.mensagem('Rascunho local recuperado. Analise novamente antes de usar os resultados.');
          if (rascunho.versaoBaseId !== versao.id) {
            this.versaoBaseId = rascunho.versaoBaseId;
            this.estadoSalvar.set('conflito');
          }
        } else {
          this.restaurar({
            valores: { ...versao.snapshot.valores, aberturas: [] } as unknown as ValoresFormularioAnalise,
            aberturas: versao.snapshot.aberturas as RascunhoAbertura[],
          });
          removerRascunhoProjeto(projeto.id);
          this.alteracoesNaoSalvas.set(false);
        }
      },
      error: (erro: unknown) => {
        if (this.projetoAtivoId !== projeto.id) return;
        if (!(erro instanceof HttpErrorResponse) || erro.status !== 404) {
          this.estadoSalvar.set('erro');
          this.mensagem('Não foi possível carregar a versão salva deste projeto.');
          return;
        }
        const rascunho = lerRascunhoProjeto(projeto.id);
        if (rascunho) {
          this.restaurar(rascunho);
          this.alteracoesNaoSalvas.set(true);
        }
      },
    });
  }

  descartarRascunho(projeto: ProjetoLocal, selecionar: (projeto: ProjetoLocal) => void): void {
    if (this.projetoAtivoId !== projeto.id) return;
    removerRascunhoProjeto(projeto.id);
    selecionar(projeto);
  }

  salvar(solicitacao: { projeto: ProjetoLocal; recemCriado: boolean }): void {
    this.limparTemporizador();
    if (this.projetoAtivoId !== solicitacao.projeto.id) this.versaoBaseId = null;
    this.projetoAtivoId = solicitacao.projeto.id;
    const valores = this.formulario.getRawValue() as Record<string, unknown>;
    delete valores['aberturas'];
    const snapshot: SnapshotProjeto = {
      schemaVersion: 1,
      valores,
      aberturas: this.formulario.controls.aberturas.getRawValue() as Array<Record<string, unknown>>,
    };
    const revisaoSalva = this.obterRevisao();
    const versaoBaseId = this.versaoBaseId;
    this.salvarRascunho();
    this.estadoSalvar.set('salvando');
    this.service.salvarVersao(solicitacao.projeto, snapshot, versaoBaseId).subscribe({
      next: versao => {
        if (this.projetoAtivoId !== solicitacao.projeto.id) return;
        this.versaoBaseId = versao.id;
        if (this.obterRevisao() === revisaoSalva) {
          removerRascunhoProjeto(solicitacao.projeto.id);
          this.alteracoesNaoSalvas.set(false);
        } else this.salvarRascunho();
        this.estadoSalvar.set('sucesso');
        this.temporizadorMensagemSalva = setTimeout(() => {
          this.estadoSalvar.set('ocioso');
          this.temporizadorMensagemSalva = null;
        }, 3000);
      },
      error: (erro: unknown) => {
        if (this.projetoAtivoId === solicitacao.projeto.id)
          this.estadoSalvar.set(erro instanceof HttpErrorResponse && erro.status === 409 ? 'conflito' : 'erro');
      },
    });
  }

  salvarRascunho(): void {
    if (!this.projetoAtivoId) return;
    gravarRascunhoProjeto(this.projetoAtivoId, {
      valores: this.formulario.getRawValue(),
      aberturas: this.formulario.controls.aberturas.getRawValue() as RascunhoAbertura[],
      versaoBaseId: this.versaoBaseId,
    });
  }

  private limparTemporizador(): void {
    if (this.temporizadorMensagemSalva !== null) {
      clearTimeout(this.temporizadorMensagemSalva);
      this.temporizadorMensagemSalva = null;
    }
  }
}
