import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { AnaliseGeometricaService } from './analise-geometrica.service';
import { obterConfiguracaoStructify } from './configuracao-api';

describe('AnaliseGeometricaService', () => {
  it('envia as ações do pilar compartilhado para o endpoint de pré-dimensionamento', () => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    const service = TestBed.inject(AnaliseGeometricaService);
    const http = TestBed.inject(HttpTestingController);
    const request = { alturaLivre: 2.8, fck: 25, posicao: 'CANTO' as const,
      acoes: [{ codigo: 'LAJE_PERMANENTE', descricao: 'Reação permanente', valorCaracteristico: 12,
        natureza: 'PERMANENTE' as const }] };
    const resultado = { codigoRegra: 'PILAR-GEO-001' };

    service.calcularPilarCompartilhado(request).subscribe(resposta => expect(resposta).toEqual(resultado as never));

    const chamada = http.expectOne(`${obterConfiguracaoStructify().apiUrl}/api/pilares-compartilhados/predimensionamento`);
    expect(chamada.request.method).toBe('POST');
    expect(chamada.request.body).toEqual(request);
    chamada.flush(resultado);
    http.verify();
  });
});
