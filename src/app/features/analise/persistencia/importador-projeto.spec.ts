import { of, throwError } from 'rxjs';
import { valoresFormularioLimpo } from '../formulario-analise/cenarios-formulario';
import { ImportadorProjeto } from './importador-projeto';

describe('ImportadorProjeto', () => {
  const projeto = {
    id: 'projeto-importado',
    usuarioId: 'perfil-1',
    nome: 'Projeto importado',
    arquivado: false,
    criadoEm: '',
    atualizadoEm: '',
  };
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

  function documentoDeCasaComMaterialIndisponivel() {
    const parede = (
      id: string,
      orientacao: 0 | 90 | 180 | 270,
      origemX: number,
      origemZ: number,
      comprimento: number,
      codigoMaterial: string,
    ) => ({
      id,
      orientacao,
      origemX,
      origemZ,
      valores: { ...valoresFormularioLimpo(codigoMaterial), comprimento },
      aberturas: [],
    });
    return {
      schemaVersion: 1,
      nomeProjeto: 'Casa mista',
      snapshot: {
        schemaVersion: 2,
        paredeAtivaId: 'frente',
        paredes: [
          parede('frente', 0, 0, 0, 4, 'BLOCO_CERAMICO'),
          parede('direita', 90, 4, 0, 5, 'BLOCO_CERAMICO'),
          parede('fundos', 180, 4, 5, 4, 'BLOCO_CONCRETO'),
          parede('esquerda', 270, 0, 5, 5, 'BLOCO_CERAMICO'),
        ],
      },
    };
  }

  function arquivo(
    conteudo: unknown,
    size = 20,
    text = async () => JSON.stringify(conteudo),
  ): File {
    return { size, text } as File;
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
    const resultado = await importador.prepararArquivo(
      arquivo(documento()),
      materiais,
      'BLOCO_CERAMICO',
    );

    expect(resultado).toEqual({ tipo: 'pronto' });
    expect(importador.aberto()).toBe(true);
    expect(importador.nomeProjeto()).toBe('Projeto da casa');
  });

  it('solicita confirmação ao trocar material indisponível e abre o documento com o material escolhido', async () => {
    const resultado = await importador.prepararArquivo(
      arquivo(documento('BLOCO_CONCRETO')),
      materiais,
      'BLOCO_CERAMICO',
    );

    expect(resultado).toEqual({ tipo: 'confirmar-material', codigoMaterial: 'BLOCO_CERAMICO' });
    expect(importador.aberto()).toBe(false);
    importador.confirmarSubstituicaoMaterial('BLOCO_CERAMICO');
    expect(importador.aberto()).toBe(true);
    expect(importador.nomeProjeto()).toBe('Projeto da casa');
  });

  it('recusa casa quando uma das paredes usa material indisponível sem propor troca global', async () => {
    const resultado = await importador.prepararArquivo(
      arquivo(documentoDeCasaComMaterialIndisponivel()),
      materiais,
      'BLOCO_CERAMICO',
    );

    expect(resultado).toEqual({
      tipo: 'erro',
      mensagem: 'O arquivo contém um material indisponível.',
    });
    expect(importador.aberto()).toBe(false);
    expect(importador.nomeProjeto()).toBe('');
  });

  it('recusa arquivo acima do limite e documento incompatível', async () => {
    const lerArquivo = vi.fn(async () => JSON.stringify(documento()));
    await expect(
      importador.prepararArquivo(
        arquivo(documento(), 1_000_001, lerArquivo),
        materiais,
        'BLOCO_CERAMICO',
      ),
    ).resolves.toEqual({ tipo: 'erro', mensagem: 'Selecione um JSON válido de até 1 MB.' });
    expect(lerArquivo).not.toHaveBeenCalled();
    await expect(
      importador.prepararArquivo(arquivo({ schemaVersion: 8 }), materiais, 'BLOCO_CERAMICO'),
    ).resolves.toEqual({ tipo: 'erro', mensagem: 'O arquivo JSON é inválido ou incompatível.' });
    expect(importador.aberto()).toBe(false);
  });

  it('aceita documento válido exatamente no limite de 1.000.000 bytes', async () => {
    const resultado = await importador.prepararArquivo(
      arquivo(documento(), 1_000_000),
      materiais,
      'BLOCO_CERAMICO',
    );

    expect(resultado).toEqual({ tipo: 'pronto' });
    expect(importador.aberto()).toBe(true);
    expect(importador.nomeProjeto()).toBe('Projeto da casa');
  });

  it('trata JSON malformado e falha de leitura sem substituir o documento já aberto', async () => {
    await importador.prepararArquivo(arquivo(documento()), materiais, 'BLOCO_CERAMICO');
    const lerJsonTruncado = vi.fn(async () => '{"schemaVersion":');
    const lerArquivoComFalha = vi.fn(async () => {
      throw new Error('falha de leitura');
    });

    await expect(
      importador.prepararArquivo(arquivo({}, 20, lerJsonTruncado), materiais, 'BLOCO_CERAMICO'),
    ).resolves.toEqual({ tipo: 'erro', mensagem: 'O arquivo JSON é inválido ou incompatível.' });
    await expect(
      importador.prepararArquivo(arquivo({}, 20, lerArquivoComFalha), materiais, 'BLOCO_CERAMICO'),
    ).resolves.toEqual({ tipo: 'erro', mensagem: 'O arquivo JSON é inválido ou incompatível.' });

    expect(lerJsonTruncado).toHaveBeenCalledOnce();
    expect(lerArquivoComFalha).toHaveBeenCalledOnce();
    expect(importador.aberto()).toBe(true);
    expect(importador.nomeProjeto()).toBe('Projeto da casa');
  });

  it('descarta confirmação de material antiga quando o novo arquivo excede o limite', async () => {
    const resultadoAnterior = await importador.prepararArquivo(
      arquivo(documento('BLOCO_CONCRETO')),
      materiais,
      'BLOCO_CERAMICO',
    );
    expect(resultadoAnterior).toEqual({
      tipo: 'confirmar-material',
      codigoMaterial: 'BLOCO_CERAMICO',
    });

    const resultadoNovo = await importador.prepararArquivo(
      arquivo(documento(), 1_000_001),
      materiais,
      'BLOCO_CERAMICO',
    );
    importador.confirmarSubstituicaoMaterial('BLOCO_CERAMICO');

    expect(resultadoNovo).toEqual({
      tipo: 'erro',
      mensagem: 'Selecione um JSON válido de até 1 MB.',
    });
    expect(importador.aberto()).toBe(false);
    expect(importador.nomeProjeto()).toBe('');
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
    expect(importador.mensagem()).toBe(
      'A API recusou os dados do arquivo. Revise o arquivo e tente novamente.',
    );
    expect(importador.aberto()).toBe(true);
  });

  it('encerra a importação quando a criação do projeto falha sem iniciar as etapas seguintes', async () => {
    service.criarProjeto.mockReturnValue(throwError(() => new Error('nome duplicado')));
    const aoImportar = vi.fn();
    await importador.prepararArquivo(arquivo(documento()), materiais, 'BLOCO_CERAMICO');

    importador.confirmar('Projeto', 'perfil-1', aoImportar);

    expect(service.salvarVersao).not.toHaveBeenCalled();
    expect(service.arquivarProjeto).not.toHaveBeenCalled();
    expect(importador.importando()).toBe(false);
    expect(importador.aberto()).toBe(true);
    expect(importador.mensagem()).toBe(
      'Não foi possível criar o projeto. Confira se o nome já existe.',
    );
    expect(aoImportar).not.toHaveBeenCalled();
  });

  it('informa quando falham o salvamento do snapshot e a compensação do projeto incompleto', async () => {
    service.criarProjeto.mockReturnValue(of(projeto));
    service.salvarVersao.mockReturnValue(throwError(() => new Error('snapshot inválido')));
    service.arquivarProjeto.mockReturnValue(throwError(() => new Error('indisponível')));
    const aoImportar = vi.fn();
    await importador.prepararArquivo(arquivo(documento()), materiais, 'BLOCO_CERAMICO');

    importador.confirmar('Projeto', 'perfil-1', aoImportar);

    expect(service.arquivarProjeto).toHaveBeenCalledWith('perfil-1', projeto.id);
    expect(importador.importando()).toBe(false);
    expect(importador.aberto()).toBe(true);
    expect(importador.mensagem()).toBe(
      'A API recusou os dados e não foi possível arquivar o projeto incompleto.',
    );
    expect(aoImportar).not.toHaveBeenCalled();
  });
});
