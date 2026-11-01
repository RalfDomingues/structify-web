import type { ProjetoLocal, VersaoProjeto } from '../../../core/api/perfis-locais.service';
import { criarDocumentoExportacaoProjeto } from './documento-exportacao-projeto';

describe('documento de exportação do projeto', () => {
  it('preserva os metadados da versão e o snapshot no formato de arquivo v1', () => {
    const projeto: ProjetoLocal = {
      id: 'projeto-1',
      usuarioId: 'perfil-1',
      nome: 'Casa de teste',
      arquivado: false,
      criadoEm: '2026-10-17T10:00:00Z',
      atualizadoEm: '2026-10-17T11:00:00Z',
    };
    const snapshot: VersaoProjeto['snapshot'] = {
      schemaVersion: 3,
      valores: { codigoMaterial: 'BLOCO_CERAMICO' },
      aberturas: [],
      paredesAdicionais: [
        {
          id: 1,
          eixo: 'X',
          inicioX: 0,
          inicioZ: 0,
          fimX: 0,
          fimZ: 3,
          baseY: 0,
          altura: 2.8,
          espessura: 0.09,
          sentido: 1,
        },
      ],
    };
    const versao: VersaoProjeto = {
      id: 'versao-2',
      cenarioId: projeto.id,
      numeroVersao: 2,
      versaoPaiId: 'versao-1',
      autorId: projeto.usuarioId,
      formatoVersao: 1,
      criadoEm: '2026-10-17T12:00:00Z',
      snapshot,
    };

    expect(criarDocumentoExportacaoProjeto(projeto, versao)).toEqual({
      schemaVersion: 1,
      nomeProjeto: projeto.nome,
      criadoEm: versao.criadoEm,
      numeroVersao: 2,
      versaoPaiId: 'versao-1',
      snapshot,
    });
  });
});
