import { of, throwError } from 'rxjs';
import { valoresFormularioLimpo } from '../formulario-analise/cenarios-formulario';
import { ImportadorProjeto } from './importador-projeto';

describe('ImportadorProjeto', () => {
  const projeto = { id: 'projeto-importado', usuarioId: 'perfil-1', nome: 'Projeto importado',
    arquivado: false, criadoEm: '', atualizadoEm: '' };
  const materiais = [{ codigo: 'BLOCO_CERAMICO' }] as any[];
  let service: {
    criarProjeto: ReturnType<typeof vi.fn>;
    salvarVersao: ReturnType<typeof vi.fn>;
    arquivarProjeto: ReturnType<typeof vi.fn>;
  };
  let importador: ImportadorProjeto;

  function documento(codigoMaterial = 'BLOCO_CERAMICO') {
    return {
      schemaVersion: 1,
      nomeProjeto: '  Projeto da casa  ',
      numeroVersao: 7,
      snapshot: {
        schemaVersion: 1,
        valores: { ...valoresFormularioLimpo(codigoMaterial), codigoMaterial },
        aberturas: [],
      },
    };
  }

  function arquivo(conteudo: unknown, size = 20): File {
    return { size, text: async () => JSON.stringify(conteudo) } as File;
  }

  beforeEach(() => {
    service = {
      criarProjeto: vi.fn(),
      salvarVersao: vi.fn(),
      arquivarProjeto: vi.fn(),
    };
    importador = new ImportadorProjeto(service as any);
  });

  it('prepara documento válido e usa seu nome sem espaços externos', async () => {
    const resultado = await importador.prepararArquivo(arquivo(documento()), materiais, 'BLOCO_CERAMICO');

    expect(resultado).toEqual({ tipo: 'pronto' });
    expect(importador.aberto()).toBe(true);
    expect(importador.nomeProjeto()).toBe('Projeto da casa');
  });

  it('solicita confirmação ao trocar material indisponível e abre o documento com o material escolhido', async () => {
    const resultado = await importador.prepararArquivo(arquivo(documento('BLOCO_CONCRETO')), materiais, 'BLOCO_CERAMICO');

    expect(resultado).toEqual({ tipo: 'confirmar-material', codigoMaterial: 'BLOCO_CERAMICO' });
    expect(importador.aberto()).toBe(false);
    importador.confirmarSubstituicaoMaterial('BLOCO_CERAMICO');
    expect(importador.aberto()).toBe(true);
    expect(importador.nomeProjeto()).toBe('Projeto da casa');
  });

  it('recusa arquivo acima do limite e documento incompatível', async () => {
    await expect(importador.prepararArquivo(arquivo(documento(), 1_000_001), materiais, 'BLOCO_CERAMICO'))
      .resolves.toEqual({ tipo: 'erro', mensagem: 'Selecione um JSON válido de até 1 MB.' });
    await expect(importador.prepararArquivo(arquivo({ schemaVersion: 8 }), materiais, 'BLOCO_CERAMICO'))
      .resolves.toEqual({ tipo: 'erro', mensagem: 'O arquivo JSON é inválido ou incompatível.' });
    expect(importador.aberto()).toBe(false);
  });

  it('cria projeto e grava o snapshot antes de confirmar a importação', async () => {
    const conteudo = documento();
    service.criarProjeto.mockReturnValue(of(projeto));
    service.salvarVersao.mockReturnValue(of({ id: 'versao-1' }));
    const aoImportar = vi.fn();
    await importador.prepararArquivo(arquivo(conteudo), materiais, 'BLOCO_CERAMICO');

    importador.confirmar('  Casa nova  ', 'perfil-1', aoImportar);

    expect(service.criarProjeto).toHaveBeenCalledWith('perfil-1', 'Casa nova');
    expect(service.salvarVersao).toHaveBeenCalledWith(projeto, conteudo.snapshot, null);
    expect(importador.aberto()).toBe(false);
    expect(importador.importando()).toBe(false);
    expect(aoImportar).toHaveBeenCalledWith(projeto);
  });

  it('arquiva o projeto incompleto quando a API rejeita o snapshot', async () => {
    service.criarProjeto.mockReturnValue(of(projeto));
    service.salvarVersao.mockReturnValue(throwError(() => new Error('snapshot inválido')));
    service.arquivarProjeto.mockReturnValue(of(undefined));
    await importador.prepararArquivo(arquivo(documento()), materiais, 'BLOCO_CERAMICO');

    importador.confirmar('Projeto', 'perfil-1', vi.fn());

    expect(service.arquivarProjeto).toHaveBeenCalledWith('perfil-1', projeto.id);
    expect(importador.importando()).toBe(false);
    expect(importador.mensagem()).toBe('A API recusou os dados do arquivo. Revise o arquivo e tente novamente.');
    expect(importador.aberto()).toBe(true);
  });
});
