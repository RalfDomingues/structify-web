import type {
  SnapshotParedeProjeto,
  SnapshotProjeto,
} from '../../../core/api/perfis-locais.service';
import type { ConteudoProjeto } from '../formulario-analise/conteudo-projeto';

/** Operações do formulário exigidas pela edição das paredes da casa. */
export interface OperacoesFormularioCasa {
  criarSnapshotParedeAtual(): SnapshotParedeProjeto;
  criarSnapshotProjetoAtual(): SnapshotProjeto;
  restaurarRascunho(conteudo: ConteudoProjeto, recalcular: boolean): void;
  limparFormulario(): void;
}
