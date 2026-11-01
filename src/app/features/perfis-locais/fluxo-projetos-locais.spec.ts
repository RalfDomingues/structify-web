import { signal } from '@angular/core';
import { describe, expect, it, vi } from 'vitest';
import { of } from 'rxjs';
import type { PerfisLocaisService, ProjetoLocal } from '../../core/api/perfis-locais.service';
import { FluxoProjetosLocais } from './fluxo-projetos-locais';

describe('FluxoProjetosLocais', () => {
  it('mantém a seleção em memória quando o armazenamento local está indisponível', () => {
    const salvando = signal(false);
    const mensagem = signal('');
    const fluxo = new FluxoProjetosLocais(
      {} as PerfisLocaisService,
      () => 'perfil-1',
      salvando,
      mensagem,
    );
    const projeto: ProjetoLocal = {
      id: 'projeto-1',
      usuarioId: 'perfil-1',
      nome: 'Projeto ativo',
      arquivado: false,
      criadoEm: '2026-01-01T00:00:00Z',
      atualizadoEm: '2026-01-01T00:00:00Z',
    };
    const emitirSelecao = vi.fn();
    fluxo.projetos.set([projeto]);
    const setItem = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('Armazenamento indisponível');
    });

    try {
      fluxo.selecionar('perfil-1', 'projeto-1', emitirSelecao);

      expect(fluxo.projetoAtualId()).toBe('projeto-1');
      expect(emitirSelecao).toHaveBeenCalledExactlyOnceWith(projeto);
      expect(mensagem()).toBe('');
      expect(salvando()).toBe(false);
    } finally {
      setItem.mockRestore();
    }
  });

  it('seleciona o primeiro projeto quando não consegue ler a seleção salva', () => {
    const projeto: ProjetoLocal = {
      id: 'projeto-inicial',
      usuarioId: 'perfil-1',
      nome: 'Primeiro projeto',
      arquivado: false,
      criadoEm: '2026-01-01T00:00:00Z',
      atualizadoEm: '2026-01-01T00:00:00Z',
    };
    const service = {
      listarProjetos: vi.fn().mockReturnValue(of([projeto])),
    } as unknown as PerfisLocaisService;
    const fluxo = new FluxoProjetosLocais(service, () => 'perfil-1', signal(false), signal(''));
    const emitirSelecao = vi.fn();
    const getItem = vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('Armazenamento indisponível');
    });
    const setItem = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('Armazenamento indisponível');
    });

    try {
      fluxo.carregar('perfil-1', emitirSelecao);

      expect(fluxo.projetoAtualId()).toBe('projeto-inicial');
      expect(emitirSelecao).toHaveBeenNthCalledWith(1, null);
      expect(emitirSelecao).toHaveBeenNthCalledWith(2, projeto);
      expect(fluxo.projetos()).toEqual([projeto]);
    } finally {
      getItem.mockRestore();
      setItem.mockRestore();
    }
  });

  it('limpa a seleção persistida quando o perfil não possui projetos', () => {
    const service = {
      listarProjetos: vi.fn().mockReturnValue(of([])),
    } as unknown as PerfisLocaisService;
    const fluxo = new FluxoProjetosLocais(service, () => 'perfil-vazio', signal(false), signal(''));
    const emitirSelecao = vi.fn();
    const removeItem = vi
      .spyOn(Storage.prototype, 'removeItem')
      .mockImplementation(() => undefined);

    try {
      fluxo.carregar('perfil-vazio', emitirSelecao);

      expect(fluxo.projetos()).toEqual([]);
      expect(fluxo.projetoAtualId()).toBeNull();
      expect(emitirSelecao).toHaveBeenNthCalledWith(1, null);
      expect(emitirSelecao).toHaveBeenNthCalledWith(2, null);
      expect(removeItem).toHaveBeenCalledWith('structify.projetoLocalId.perfil-vazio');
    } finally {
      removeItem.mockRestore();
    }
  });
  it('usa o primeiro projeto quando a seleção salva não existe mais na lista', () => {
    const projetos: ProjetoLocal[] = [
      {
        id: 'projeto-1',
        usuarioId: 'perfil-1',
        nome: 'Primeiro',
        arquivado: false,
        criadoEm: '',
        atualizadoEm: '',
      },
      {
        id: 'projeto-2',
        usuarioId: 'perfil-1',
        nome: 'Segundo',
        arquivado: false,
        criadoEm: '',
        atualizadoEm: '',
      },
    ];
    const service = {
      listarProjetos: vi.fn().mockReturnValue(of(projetos)),
    } as unknown as PerfisLocaisService;
    const fluxo = new FluxoProjetosLocais(service, () => 'perfil-1', signal(false), signal(''));
    const emitirSelecao = vi.fn();
    const getItem = vi.spyOn(Storage.prototype, 'getItem').mockReturnValue('projeto-removido');
    const setItem = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => undefined);

    try {
      fluxo.carregar('perfil-1', emitirSelecao);

      expect(fluxo.projetoAtualId()).toBe('projeto-1');
      expect(emitirSelecao).toHaveBeenNthCalledWith(1, null);
      expect(emitirSelecao).toHaveBeenNthCalledWith(2, projetos[0]);
      expect(fluxo.projetos()).toEqual(projetos);
      expect(setItem).toHaveBeenCalledWith('structify.projetoLocalId.perfil-1', 'projeto-1');
    } finally {
      getItem.mockRestore();
      setItem.mockRestore();
    }
  });
});
