import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { AnaliseGeometricaService } from './analise-geometrica.service';
import { obterConfiguracaoStructify } from './configuracao-api';

describe('AnaliseGeometricaService', () => {
  it('envia a análise de parede como POST e preserva request e response HTTP', () => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    const service = TestBed.inject(AnaliseGeometricaService);
    const http = TestBed.inject(HttpTestingController);
    const request = { comprimento: 6, altura: 3, espessura: 0.14, codigoMaterial: 'BLOCO_CERAMICO',
      aberturas: [], viga: null, pilar: null };
    const resposta = { areaBruta: 18, areaLiquida: 18, volume: 2.52 };
    let recebida: unknown;

    service.analisar(request).subscribe(valor => recebida = valor);

    const chamada = http.expectOne(`${obterConfiguracaoStructify().apiUrl}/api/analises-geometricas`);
    expect(chamada.request.method).toBe('POST');
    expect(chamada.request.body).toEqual(request);
    chamada.flush(resposta as never);
    expect(recebida).toEqual(resposta);
    http.verify();
  });

  it('envia os trechos e mantém a resposta das solicitações de vigas compartilhadas', () => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    const service = TestBed.inject(AnaliseGeometricaService);
    const http = TestBed.inject(HttpTestingController);
    const request = { tramos: [{ identificador: 'V27', comprimento: 4, largura: 0.19, altura: 0.4, fck: 25,
      trechos: [{ inicio: 0, fim: 4, permanenteInicio: 5, permanenteFim: 5,
        variavelInicio: 2, variavelFim: 2 }] }] };
    const resposta = { tramos: [{ identificador: 'V27',
      permanente: { cargaTotal: 20, reacaoA: 10, reacaoB: 10, momentoMaximo: 10, cortanteMaximo: 10 },
      variavel: { cargaTotal: 8, reacaoA: 4, reacaoB: 4, momentoMaximo: 4, cortanteMaximo: 4 },
      total: { cargaTotal: 28, reacaoA: 14, reacaoB: 14, momentoMaximo: 14, cortanteMaximo: 14 },
      resistenciaFlexao: { estado: 'CALCULADO_COMPARAVEL', secaoAtende: true } }] };
    let recebida: unknown;

    service.calcularSolicitacoesVigasCompartilhadas(request).subscribe(valor => recebida = valor);

    const chamada = http.expectOne(`${obterConfiguracaoStructify().apiUrl}/api/vigas-compartilhadas/solicitacoes`);
    expect(chamada.request.method).toBe('POST');
    expect(chamada.request.body).toEqual(request);
    chamada.flush(resposta as never);
    expect(recebida).toEqual(resposta);
    http.verify();
  });

  it('consulta os materiais disponíveis por GET e devolve a lista recebida', () => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    const service = TestBed.inject(AnaliseGeometricaService);
    const http = TestBed.inject(HttpTestingController);
    const resposta = [{ codigo: 'BLOCO_CERAMICO', nome: 'Bloco cerâmico', espessurasDisponiveis: [0.09, 0.115, 0.14] }];
    let recebida: unknown;

    service.listarMateriais().subscribe(valor => recebida = valor);

    const chamada = http.expectOne(`${obterConfiguracaoStructify().apiUrl}/api/materiais`);
    expect(chamada.request.method).toBe('GET');
    chamada.flush(resposta as never);
    expect(recebida).toEqual(resposta);
    http.verify();
  });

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
