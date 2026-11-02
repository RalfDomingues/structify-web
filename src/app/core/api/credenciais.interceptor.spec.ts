import { HttpClient, HttpHeaders, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { credenciaisInterceptor } from './credenciais.interceptor';
import { obterConfiguracaoStructify } from './configuracao-api';

describe('credenciaisInterceptor', () => {
  afterEach(() => vi.useRealTimers());

  it('repete chamadas de cálculo após o tempo informado em Retry-After', () => {
    vi.useFakeTimers();
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([credenciaisInterceptor])),
        provideHttpClientTesting(),
      ],
    });
    const cliente = TestBed.inject(HttpClient);
    const http = TestBed.inject(HttpTestingController);
    const url = `${obterConfiguracaoStructify().apiUrl}/api/analises-geometricas`;
    let resposta: unknown;

    cliente.post(url, {}).subscribe((valor) => (resposta = valor));
    http.expectOne(url).flush(null, {
      status: 429,
      statusText: 'Too Many Requests',
      headers: new HttpHeaders({ 'Retry-After': '2' }),
    });

    vi.advanceTimersByTime(3000);
    http.expectOne(url).flush({ resultado: 'ok' });

    expect(resposta).toEqual({ resultado: 'ok' });
    http.verify();
  });
});
