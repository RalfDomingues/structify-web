import { of, Subject, throwError } from 'rxjs';

import type { ProjetoLocal, VersaoProjeto } from '../../../core/api/perfis-locais.service';
import { HistoricoProjeto } from './historico-projeto';

describe('HistoricoProjeto', () => {
  const projeto: ProjetoLocal = {
    id: 'projeto-historico',
    usuarioId: 'perfil-teste',
    nome: 'Parede',
    arquivado: false,
    criadoEm: '',
    atualizadoEm: '',
  };
  const versao = (numeroVersao: number): VersaoProjeto => ({
    id: `versao-${numeroVersao}`,
    cenarioId: projeto.id,
    numeroVersao,
    versaoPaiId: null,
    autorId: projeto.usuarioId,
    formatoVersao: 1,
    criadoEm: '',
    snapshot: { schemaVersion: 1, valores: {}, aberturas: [] },
  });

  it('carrega as versões e apresenta a árvore em ordem decrescente', () => {
    const service = {
      listarVersoes: vi.fn().mockReturnValue(of([versao(1), versao(3), versao(2)])),
      obterVersaoAtual: vi.fn().mockReturnValue(of(versao(3))),
    };
    const historico = new HistoricoProjeto(service as any, vi.fn());

    historico.atualizar(projeto);

    expect(historico.arvoreVersoes().map((linha) => linha.versao.numeroVersao)).toEqual([3, 2, 1]);
    expect(historico.arvoreVersoes().every((linha) => linha.nivel === 0)).toBe(true);
    expect(historico.versaoAtualId()).toBe('versao-3');
  });

  it('ignora respostas de uma atualização anterior', () => {
    const primeiraLista = new Subject<VersaoProjeto[]>();
    const segundaLista = new Subject<VersaoProjeto[]>();
    const primeiraAtual = new Subject<VersaoProjeto>();
    const segundaAtual = new Subject<VersaoProjeto>();
    const service = {
      listarVersoes: vi.fn().mockReturnValueOnce(primeiraLista).mockReturnValueOnce(segundaLista),
      obterVersaoAtual: vi
        .fn()
        .mockReturnValueOnce(primeiraAtual)
        .mockReturnValueOnce(segundaAtual),
    };
    const historico = new HistoricoProjeto(service as any, vi.fn());

    historico.atualizar(projeto);
    historico.atualizar({ ...projeto, id: 'outro-projeto' });
    segundaLista.next([versao(2)]);
    segundaAtual.next(versao(2));
    primeiraLista.next([versao(1)]);
    primeiraAtual.next(versao(1));

    expect(historico.versoes()).toEqual([versao(2)]);
    expect(historico.versaoAtualId()).toBe('versao-2');
  });

  it('limpa o estado e invalida respostas pendentes ao desmarcar o projeto', () => {
    const lista = new Subject<VersaoProjeto[]>();
    const atual = new Subject<VersaoProjeto>();
    const service = {
      listarVersoes: vi.fn().mockReturnValue(lista),
      obterVersaoAtual: vi.fn().mockReturnValue(atual),
    };
    const historico = new HistoricoProjeto(service as any, vi.fn());
    historico.atualizar(projeto);
    historico.marcarVersaoAtual('versao-selecionada');

    historico.limpar();
    lista.next([versao(1)]);
    atual.next(versao(1));

    expect(historico.versoes()).toEqual([]);
    expect(historico.versaoAtualId()).toBeNull();
    expect(historico.arvoreVersoes()).toEqual([]);
  });

  it('notifica falha ao listar e limpa versão atual quando a API não retorna versão', () => {
    const erroListagem = vi.fn();
    const service = {
      listarVersoes: vi.fn().mockReturnValue(throwError(() => new Error('falha'))),
      obterVersaoAtual: vi.fn().mockReturnValue(throwError(() => new Error('sem versão'))),
    };
    const historico = new HistoricoProjeto(service as any, erroListagem);
    historico.marcarVersaoAtual('anterior');

    historico.atualizar(projeto);

    expect(erroListagem).toHaveBeenCalledWith(
      'Não foi possível atualizar o histórico deste projeto.',
    );
    expect(historico.versaoAtualId()).toBeNull();
  });
});
