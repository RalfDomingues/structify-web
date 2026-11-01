import { signal } from '@angular/core';
import { PerfisLocaisService, type ProjetoLocal } from '../../../core/api/perfis-locais.service';
import type { MaterialDisponivel } from '../../../core/api/analise-geometrica.models';
import {
  validarDocumentoImportado,
  type DocumentoImportacao,
} from './validar-documento-importacao';

export type ResultadoPreparacaoImportacao =
  | { tipo: 'pronto' }
  | { tipo: 'confirmar-material'; codigoMaterial: string }
  | { tipo: 'erro'; mensagem: string };

export class ImportadorProjeto {
  readonly aberto = signal(false);
  readonly importando = signal(false);
  readonly mensagem = signal('');
  readonly nomeProjeto = signal('');

  private documento: DocumentoImportacao | null = null;
  private documentoAguardandoMaterial: DocumentoImportacao | null = null;

  constructor(private readonly perfisLocaisService: PerfisLocaisService) {}

  async prepararArquivo(
    arquivo: Pick<File, 'size' | 'text'> | undefined,
    materiais: readonly MaterialDisponivel[],
    materialAtual: string | null,
  ): Promise<ResultadoPreparacaoImportacao> {
    this.documentoAguardandoMaterial = null;
    if (!arquivo || arquivo.size > 1_000_000) {
      return { tipo: 'erro', mensagem: 'Selecione um JSON válido de até 1 MB.' };
    }

    try {
      const documento: unknown = JSON.parse(await arquivo.text());
      if (!validarDocumentoImportado(documento)) return this.erroArquivoIncompativel();

      const codigosMateriais = new Set(materiais.map((material) => material.codigo));
      const snapshot = documento.snapshot;
      if (
        snapshot.schemaVersion === 2 &&
        snapshot.paredes.some(
          (parede) => !codigosMateriais.has(String(parede.valores['codigoMaterial'])),
        )
      ) {
        return { tipo: 'erro', mensagem: 'O arquivo contém um material indisponível.' };
      }

      if (snapshot.schemaVersion !== 2) {
        const codigoMaterial = snapshot.valores['codigoMaterial'];
        if (typeof codigoMaterial !== 'string' || !codigosMateriais.has(codigoMaterial)) {
          if (!materialAtual) {
            return {
              tipo: 'erro',
              mensagem: 'Importação cancelada. Escolha um material disponível e tente novamente.',
            };
          }
          this.documentoAguardandoMaterial = documento;
          return { tipo: 'confirmar-material', codigoMaterial: materialAtual };
        }
      }

      this.abrir(documento);
      return { tipo: 'pronto' };
    } catch {
      return this.erroArquivoIncompativel();
    }
  }

  confirmarSubstituicaoMaterial(codigoMaterial: string): void {
    const documento = this.documentoAguardandoMaterial;
    if (!documento || documento.snapshot.schemaVersion === 2) return;
    this.documentoAguardandoMaterial = null;
    this.abrir({
      ...documento,
      snapshot: {
        ...documento.snapshot,
        valores: { ...documento.snapshot.valores, codigoMaterial },
      },
    });
  }

  cancelar(): void {
    if (!this.importando()) this.aberto.set(false);
  }

  confirmar(
    nomeInformado: string,
    perfilId: string | null,
    aoImportar: (projeto: ProjetoLocal) => void,
  ): void {
    const documento = this.documento;
    const nome = nomeInformado.trim();
    if (!documento || !perfilId || !nome || this.importando()) return;

    this.importando.set(true);
    this.mensagem.set('');
    this.perfisLocaisService.criarProjeto(perfilId, nome).subscribe({
      next: (projeto) =>
        this.perfisLocaisService.salvarVersao(projeto, documento.snapshot, null).subscribe({
          next: () => {
            this.importando.set(false);
            this.aberto.set(false);
            this.documento = null;
            aoImportar(projeto);
          },
          error: () =>
            this.perfisLocaisService.arquivarProjeto(perfilId, projeto.id).subscribe({
              complete: () => {
                this.importando.set(false);
                this.mensagem.set(
                  'A API recusou os dados do arquivo. Revise o arquivo e tente novamente.',
                );
              },
              error: () => {
                this.importando.set(false);
                this.mensagem.set(
                  'A API recusou os dados e não foi possível arquivar o projeto incompleto.',
                );
              },
            }),
        }),
      error: () => {
        this.importando.set(false);
        this.mensagem.set('Não foi possível criar o projeto. Confira se o nome já existe.');
      },
    });
  }

  private abrir(documento: DocumentoImportacao): void {
    this.documentoAguardandoMaterial = null;
    this.documento = documento;
    this.nomeProjeto.set(
      documento.nomeProjeto?.trim() ||
        `Projeto importado${documento.numeroVersao ? ` da V${documento.numeroVersao}` : ''}`,
    );
    this.mensagem.set('');
    this.aberto.set(true);
  }

  private erroArquivoIncompativel(): ResultadoPreparacaoImportacao {
    this.documentoAguardandoMaterial = null;
    return { tipo: 'erro', mensagem: 'O arquivo JSON é inválido ou incompatível.' };
  }
}
