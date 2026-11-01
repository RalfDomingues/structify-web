import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { credenciaisInterceptor } from './credenciais.interceptor';
import { obterConfiguracaoStructify } from './configuracao-api';
import { PerfisLocaisService } from './perfis-locais.service';
import { SessaoService } from './sessao.service';

describe('SessaoService', () => {
  it('restaura, cadastra e encerra sessão usando cookie e CSRF', () => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([credenciaisInterceptor])),
        provideHttpClientTesting(),
      ],
    });
    const sessao = TestBed.inject(SessaoService);
    const perfis = TestBed.inject(PerfisLocaisService);
    const cliente = TestBed.inject(HttpClient);
    const http = TestBed.inject(HttpTestingController);
    const raiz = `${obterConfiguracaoStructify().apiUrl}/api`;
    const conta = { id: 'conta-1', nome: 'Ana', email: 'ana@exemplo.com' };

    sessao.restaurar().subscribe((valor) => expect(valor).toBeNull());
    http.expectOne(`${raiz}/autenticacao/csrf`).flush({ token: 'csrf-1' });
    const consulta = http.expectOne(`${raiz}/autenticacao/sessao`);
    expect(consulta.request.withCredentials).toBe(true);
    consulta.flush(null, { status: 401, statusText: 'Não autenticado' });
    expect(sessao.carregando()).toBe(false);
    expect(sessao.conta()).toBeNull();

    sessao.cadastrar('Ana', 'ana@exemplo.com', 'senha-segura-123').subscribe();
    http.expectOne(`${raiz}/autenticacao/csrf`).flush({ token: 'csrf-2' });
    const cadastro = http.expectOne(`${raiz}/autenticacao/cadastro`);
    expect(cadastro.request.method).toBe('POST');
    expect(cadastro.request.withCredentials).toBe(true);
    expect(cadastro.request.headers.get('X-XSRF-TOKEN')).toBe('csrf-2');
    expect(cadastro.request.body).toEqual({
      nome: 'Ana',
      email: 'ana@exemplo.com',
      senha: 'senha-segura-123',
    });
    cadastro.flush(conta);
    expect(sessao.conta()).toEqual(conta);

    perfis.listarProjetos('conta-1').subscribe();
    const projetos = http.expectOne(`${raiz}/projetos`);
    expect(projetos.request.method).toBe('GET');
    projetos.flush([]);

    cliente.post(`${raiz}/analises-geometricas`, {}).subscribe();
    const calculo = http.expectOne(`${raiz}/analises-geometricas`);
    expect(calculo.request.withCredentials).toBe(true);
    expect(calculo.request.headers.get('X-XSRF-TOKEN')).toBe('csrf-2');
    calculo.flush({});

    sessao.sair().subscribe();
    const logout = http.expectOne(`${raiz}/autenticacao/logout`);
    expect(logout.request.headers.get('X-XSRF-TOKEN')).toBe('csrf-2');
    logout.flush(null);
    expect(sessao.conta()).toBeNull();
    http.verify();
  });

  it('limpa a conta quando a API informa sessão expirada', () => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([credenciaisInterceptor])),
        provideHttpClientTesting(),
      ],
    });
    const sessao = TestBed.inject(SessaoService);
    const perfis = TestBed.inject(PerfisLocaisService);
    const http = TestBed.inject(HttpTestingController);
    const raiz = `${obterConfiguracaoStructify().apiUrl}/api`;
    sessao.conta.set({ id: 'conta-1', nome: 'Ana', email: 'ana@exemplo.com' });

    perfis.listarProjetos('conta-1').subscribe({ error: () => undefined });
    http.expectOne(`${raiz}/projetos`).flush(null, { status: 401, statusText: 'Sessão expirada' });
    expect(sessao.conta()).toBeNull();
    http.verify();
  });

  it('informa logout pendente, limpa rascunhos da conta e permite tentar novamente', () => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([credenciaisInterceptor])),
        provideHttpClientTesting(),
      ],
    });
    const sessao = TestBed.inject(SessaoService);
    const http = TestBed.inject(HttpTestingController);
    const raiz = `${obterConfiguracaoStructify().apiUrl}/api`;
    const rascunhoA = 'structify.rascunho.conta-a.projeto-1';
    const rascunhoB = 'structify.rascunho.conta-b.projeto-1';
    sessao.conta.set({ id: 'conta-a', nome: 'Ana', email: 'ana@exemplo.test' });
    localStorage.setItem(rascunhoA, '{"ficticio":true}');
    localStorage.setItem(rascunhoB, '{"ficticio":true}');

    sessao.sair().subscribe({ error: () => undefined });
    http
      .expectOne(`${raiz}/autenticacao/logout`)
      .flush(null, { status: 503, statusText: 'Falha simulada' });
    expect(sessao.conta()).toBeNull();
    expect(sessao.logoutPendente()).toBe(true);
    expect(localStorage.getItem(rascunhoA)).toBeNull();
    expect(localStorage.getItem(rascunhoB)).not.toBeNull();

    sessao.sair().subscribe();
    http.expectOne(`${raiz}/autenticacao/logout`).flush(null);
    expect(sessao.logoutPendente()).toBe(false);
    http.verify();
    localStorage.removeItem(rascunhoB);
  });
});
