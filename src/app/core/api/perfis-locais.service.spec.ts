import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';

import { obterConfiguracaoStructify } from './configuracao-api';
import {
  PerfisLocaisService,
  type ProjetoLocal,
  type SnapshotProjeto,
} from './perfis-locais.service';

describe('PerfisLocaisService', () => {
  it('lista, cria, renomeia e exclui perfil pelas rotas e verbos documentados', () => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    const service = TestBed.inject(PerfisLocaisService);
    const http = TestBed.inject(HttpTestingController);
    const raiz = `${obterConfiguracaoStructify().apiUrl}/api/perfis-locais`;
    const perfil = { id: 'perfil-1', nome: 'Ana', criadoEm: '', atualizadoEm: '' };

    service.listar().subscribe((resposta) => expect(resposta).toEqual([perfil]));
    const lista = http.expectOne(raiz);
    expect(lista.request.method).toBe('GET');
    lista.flush([perfil]);

    service.criar('Ana').subscribe((resposta) => expect(resposta).toEqual(perfil));
    const criacao = http.expectOne(raiz);
    expect(criacao.request.method).toBe('POST');
    expect(criacao.request.body).toEqual({ nome: 'Ana' });
    criacao.flush(perfil);

    service
      .renomear('perfil-1', 'Ana Silva')
      .subscribe((resposta) => expect(resposta.nome).toBe('Ana Silva'));
    const renomeacao = http.expectOne(`${raiz}/perfil-1`);
    expect(renomeacao.request.method).toBe('PUT');
    expect(renomeacao.request.body).toEqual({ nome: 'Ana Silva' });
    renomeacao.flush({ ...perfil, nome: 'Ana Silva' });

    service.excluirPerfil('perfil-1').subscribe();
    const exclusao = http.expectOne(`${raiz}/perfil-1`);
    expect(exclusao.request.method).toBe('DELETE');
    exclusao.flush(null);
    http.verify();
  });

  it('cobre criar, renomear, arquivar, excluir e carregar versão atual de projeto', () => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    const service = TestBed.inject(PerfisLocaisService);
    const http = TestBed.inject(HttpTestingController);
    const raiz = `${obterConfiguracaoStructify().apiUrl}/api/perfis-locais/perfil-1/projetos`;
    const projeto: ProjetoLocal = {
      id: 'projeto-1',
      usuarioId: 'perfil-1',
      nome: 'Parede',
      arquivado: false,
      criadoEm: '',
      atualizadoEm: '',
    };

    service.listarProjetos('perfil-1').subscribe((resposta) => expect(resposta).toEqual([projeto]));
    const lista = http.expectOne(raiz);
    expect(lista.request.method).toBe('GET');
    lista.flush([projeto]);

    service
      .criarProjeto('perfil-1', 'Parede')
      .subscribe((resposta) => expect(resposta).toEqual(projeto));
    const criacao = http.expectOne(raiz);
    expect(criacao.request.method).toBe('POST');
    expect(criacao.request.body).toEqual({ nome: 'Parede' });
    criacao.flush(projeto);

    service
      .renomearProjeto('perfil-1', 'projeto-1', 'Parede nova')
      .subscribe((resposta) => expect(resposta.nome).toBe('Parede nova'));
    const renomeacao = http.expectOne(`${raiz}/projeto-1`);
    expect(renomeacao.request.method).toBe('PUT');
    expect(renomeacao.request.body).toEqual({ nome: 'Parede nova' });
    renomeacao.flush({ ...projeto, nome: 'Parede nova' });

    service.arquivarProjeto('perfil-1', 'projeto-1').subscribe();
    const arquivamento = http.expectOne(`${raiz}/projeto-1/arquivar`);
    expect(arquivamento.request.method).toBe('POST');
    expect(arquivamento.request.body).toEqual({});
    arquivamento.flush(null);

    service.excluirProjeto('perfil-1', 'projeto-1').subscribe();
    const exclusao = http.expectOne(`${raiz}/projeto-1`);
    expect(exclusao.request.method).toBe('DELETE');
    exclusao.flush(null);

    service.obterVersaoAtual(projeto).subscribe((resposta) => expect(resposta.id).toBe('versao-3'));
    const versaoAtual = http.expectOne(`${raiz}/projeto-1/versoes/atual`);
    expect(versaoAtual.request.method).toBe('GET');
    versaoAtual.flush({ id: 'versao-3' });
    http.verify();
  });

  it('envia a versao de base junto do snapshot ao salvar', () => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    const service = TestBed.inject(PerfisLocaisService);
    const http = TestBed.inject(HttpTestingController);
    const projeto: ProjetoLocal = {
      id: 'projeto-id',
      usuarioId: 'perfil-id',
      nome: 'Parede',
      arquivado: false,
      criadoEm: '',
      atualizadoEm: '',
    };
    const snapshot: SnapshotProjeto = {
      schemaVersion: 1,
      valores: { comprimento: 4 },
      aberturas: [],
    };

    service.salvarVersao(projeto, snapshot, 'versao-1').subscribe();

    const requisicao = http.expectOne((chamada) =>
      chamada.url.endsWith('/api/perfis-locais/perfil-id/projetos/projeto-id/versoes'),
    );
    expect(requisicao.request.method).toBe('POST');
    expect(requisicao.request.body).toEqual({ snapshot, versaoBaseId: 'versao-1' });
    requisicao.flush({ id: 'versao-2' });
    http.verify();
  });

  it('lista e seleciona versões pelo projeto local', () => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    const service = TestBed.inject(PerfisLocaisService);
    const http = TestBed.inject(HttpTestingController);
    const projeto: ProjetoLocal = {
      id: 'projeto-id',
      usuarioId: 'perfil-id',
      nome: 'Parede',
      arquivado: false,
      criadoEm: '',
      atualizadoEm: '',
    };

    service.listarVersoes(projeto).subscribe();
    const lista = http.expectOne((chamada) => chamada.url.endsWith('/projetos/projeto-id/versoes'));
    expect(lista.request.method).toBe('GET');
    lista.flush([]);

    service.selecionarVersao(projeto, 'versao-2').subscribe();
    const selecao = http.expectOne((chamada) =>
      chamada.url.endsWith('/projetos/projeto-id/versoes/versao-2/atual'),
    );
    expect(selecao.request.method).toBe('PUT');
    selecao.flush({ id: 'versao-2' });
    http.verify();
  });

  it('mantém o perfil selecionado em memória quando localStorage não permite gravar', () => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    const service = TestBed.inject(PerfisLocaisService);
    const setItem = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('Armazenamento indisponível');
    });

    try {
      expect(() => service.selecionar('perfil-1')).not.toThrow();
      expect(service.perfilAtualId()).toBe('perfil-1');
    } finally {
      setItem.mockRestore();
    }
  });

  it('inicia sem perfil selecionado quando localStorage não permite ler', () => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    const getItem = vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('Armazenamento indisponível');
    });

    try {
      const service = TestBed.inject(PerfisLocaisService);
      expect(service.perfilAtualId()).toBeNull();
    } finally {
      getItem.mockRestore();
    }
  });

  it('limpa a seleção em memória mesmo quando localStorage não permite remover', () => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    const service = TestBed.inject(PerfisLocaisService);
    const removeItem = vi.spyOn(Storage.prototype, 'removeItem').mockImplementation(() => {
      throw new Error('Armazenamento indisponível');
    });

    try {
      expect(() => service.selecionar(null)).not.toThrow();
      expect(service.perfilAtualId()).toBeNull();
    } finally {
      removeItem.mockRestore();
    }
  });

  it('limpa apenas os rascunhos legados da conta encerrada', () => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    const service = TestBed.inject(PerfisLocaisService);
    const rascunhoA = 'structify.rascunho.conta-a.projeto-1';
    const rascunhoB = 'structify.rascunho.conta-b.projeto-1';
    localStorage.setItem(rascunhoA, '{"ficticio":true}');
    localStorage.setItem(rascunhoB, '{"ficticio":true}');

    service.limparConta('conta-a');

    expect(localStorage.getItem(rascunhoA)).toBeNull();
    expect(localStorage.getItem(rascunhoB)).not.toBeNull();
    localStorage.removeItem(rascunhoB);
  });
});
