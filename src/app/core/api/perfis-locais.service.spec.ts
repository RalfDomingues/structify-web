import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';

import { PerfisLocaisService, type ProjetoLocal, type SnapshotProjeto } from './perfis-locais.service';

describe('PerfisLocaisService', () => {
  it('envia a versao de base junto do snapshot ao salvar', () => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    const service = TestBed.inject(PerfisLocaisService);
    const http = TestBed.inject(HttpTestingController);
    const projeto: ProjetoLocal = {
      id: 'projeto-id', usuarioId: 'perfil-id', nome: 'Parede', arquivado: false, criadoEm: '', atualizadoEm: '',
    };
    const snapshot: SnapshotProjeto = { schemaVersion: 1, valores: { comprimento: 4 }, aberturas: [] };

    service.salvarVersao(projeto, snapshot, 'versao-1').subscribe();

    const requisicao = http.expectOne(chamada => chamada.url.endsWith('/api/perfis-locais/perfil-id/projetos/projeto-id/versoes'));
    expect(requisicao.request.method).toBe('POST');
    expect(requisicao.request.body).toEqual({ snapshot, versaoBaseId: 'versao-1' });
    requisicao.flush({ id: 'versao-2' });
    http.verify();
  });

  it('lista e seleciona versões pelo projeto local', () => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    const service = TestBed.inject(PerfisLocaisService);
    const http = TestBed.inject(HttpTestingController);
    const projeto: ProjetoLocal = { id: 'projeto-id', usuarioId: 'perfil-id', nome: 'Parede', arquivado: false, criadoEm: '', atualizadoEm: '' };

    service.listarVersoes(projeto).subscribe();
    const lista = http.expectOne(chamada => chamada.url.endsWith('/projetos/projeto-id/versoes'));
    expect(lista.request.method).toBe('GET');
    lista.flush([]);

    service.selecionarVersao(projeto, 'versao-2').subscribe();
    const selecao = http.expectOne(chamada => chamada.url.endsWith('/projetos/projeto-id/versoes/versao-2/atual'));
    expect(selecao.request.method).toBe('PUT');
    selecao.flush({ id: 'versao-2' });
    http.verify();
  });
});
