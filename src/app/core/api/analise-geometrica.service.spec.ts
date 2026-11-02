import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { AnaliseGeometricaService } from './analise-geometrica.service';
import { obterConfiguracaoStructify } from './configuracao-api';
import type {
  AnaliseGeometricaRequest,
  AnaliseGeometricaResponse,
  MaterialDisponivel,
  PilarCompartilhadoRequest,
  ResultadoPilar,
  SolicitacoesVigasCompartilhadasRequest,
  SolicitacoesVigasCompartilhadasResponse,
} from './analise-geometrica.models';

function respostaAnaliseCompleta(): AnaliseGeometricaResponse {
  return {
    area: 18,
    volume: 2.52,
    areaBruta: 18,
    areaPortas: 0,
    areaJanelas: 1.2,
    areaAberturas: 1.2,
    areaLiquida: 16.8,
    memoriaCalculoAberturas: '18 - 1,2 = 16,8 m²',
    estimativaMaterial: {
      codigoMaterial: 'BLOCO_CERAMICO',
      nomeMaterial: 'Bloco cerâmico',
      quantidade: 240,
      unidade: 'un',
      percentualPerda: 5,
      memoriaCalculo: 'Área líquida × consumo.',
      aplicavel: true,
      motivoNaoAplicabilidade: '',
      aviso: '',
      espessuraReferenciaMetros: 0.14,
    },
    resultadosRegrasTecnicas: [],
    distribuicaoEstrutural: null,
    avaliacaoConfiguracao: null,
    elementosVao: [],
    consolidacaoMateriais: { totais: [], volumesSemComposicao: [], limitacao: '' },
    casaAraucaria: null,
  };
}

function respostaVigasCompleta(): SolicitacoesVigasCompartilhadasResponse {
  const solicitacao = {
    cargaTotal: 20,
    reacaoA: 10,
    reacaoB: 10,
    momentoMaximo: 10,
    cortanteMaximo: 10,
  };
  return {
    tramos: [
      {
        identificador: 'V27',
        permanente: solicitacao,
        variavel: solicitacao,
        total: { cargaTotal: 28, reacaoA: 14, reacaoB: 14, momentoMaximo: 14, cortanteMaximo: 14 },
        resistenciaFlexao: {
          versaoMetodo: 'CA50_MD_DUAS_CAMADAS_1',
          estado: 'CALCULADO_COMPARAVEL',
          perfil: 'CA50',
          momentoSolicitanteKNm: 14,
          momentoResistenteKNm: 18.35,
          areaAcoMm2: 785.4,
          diametroBarrasMm: 10,
          quantidadeBarras: 4,
          camadas: 1,
          profundidadeEfetivaMm: 320,
          fcdMPa: 17.86,
          fydMPa: 434.78,
          areaMinimaMm2: 288,
          profundidadeLinhaNeutraMm: 28.12,
          secaoAtende: true,
          cargaSolicitanteEquivalenteKN: 28,
          limiteCargaEquivalenteKN: 36,
          fonte: 'Método de referência.',
          limitacoes: 'Pré-dimensionamento.',
        },
      },
    ],
  };
}

function respostaPilarCompleta(): ResultadoPilar {
  return {
    codigoRegra: 'PILAR-GEO-001',
    alturaLivre: 2.8,
    posicao: 'CANTO',
    menorDimensao: 0.19,
    maiorDimensao: 0.25,
    areaTeorica: 0.04,
    areaAdotada: 0.0475,
    coeficienteCorrecaoPosicao: 1.5,
    coeficienteAdicionalGammaN: 1,
    solicitacaoVigaDeCalculo: 28,
    pesoProprioPilarCaracteristico: 3,
    solicitacaoTotalDeCalculo: 32.2,
    parcelasSolicitacao: [],
    estadoVerificacaoEstrutural: 'NAO_VERIFICADO',
    memoriaCalculo: 'Reação e peso próprio.',
    fonte: 'Método de referência.',
    limitacoes: 'Pré-dimensionamento.',
  };
}

describe('AnaliseGeometricaService', () => {
  it('envia a análise de parede como POST e preserva request e response HTTP', () => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    const service = TestBed.inject(AnaliseGeometricaService);
    const http = TestBed.inject(HttpTestingController);
    const request: AnaliseGeometricaRequest = {
      comprimento: 6,
      altura: 3,
      espessura: 0.14,
      codigoMaterial: 'BLOCO_CERAMICO',
      aberturas: [
        {
          tipo: 'JANELA',
          largura: 1.2,
          altura: 1,
          quantidade: 1,
          centroHorizontal: 2,
          distanciaPiso: 0.9,
        },
      ],
      viga: null,
      pilar: null,
      estruturaMadeira: null,
      posicoesApoiosIntermediarios: [],
    };
    const resposta = respostaAnaliseCompleta();
    let recebida: AnaliseGeometricaResponse | undefined;

    service.analisar(request).subscribe((valor) => (recebida = valor));

    const chamada = http.expectOne(
      `${obterConfiguracaoStructify().apiUrl}/api/analises-geometricas`,
    );
    expect(chamada.request.method).toBe('POST');
    expect(chamada.request.body).toEqual(request);
    chamada.flush(resposta);
    expect(recebida).toMatchObject({
      areaBruta: 18,
      areaAberturas: 1.2,
      areaLiquida: 16.8,
      estimativaMaterial: { codigoMaterial: 'BLOCO_CERAMICO', quantidade: 240, unidade: 'un' },
    });
    http.verify();
  });

  it('envia os trechos e mantém a resposta das solicitações de vigas compartilhadas', () => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    const service = TestBed.inject(AnaliseGeometricaService);
    const http = TestBed.inject(HttpTestingController);
    const request: SolicitacoesVigasCompartilhadasRequest = {
      tramos: [
        {
          identificador: 'V27',
          comprimento: 4,
          largura: 0.19,
          altura: 0.4,
          fck: 25,
          trechos: [
            {
              inicio: 0,
              fim: 4,
              permanenteInicio: 5,
              permanenteFim: 5,
              variavelInicio: 2,
              variavelFim: 2,
            },
          ],
        },
      ],
    };
    const resposta = respostaVigasCompleta();
    let recebida: SolicitacoesVigasCompartilhadasResponse | undefined;

    service
      .calcularSolicitacoesVigasCompartilhadas(request)
      .subscribe((valor) => (recebida = valor));

    const chamada = http.expectOne(
      `${obterConfiguracaoStructify().apiUrl}/api/vigas-compartilhadas/solicitacoes`,
    );
    expect(chamada.request.method).toBe('POST');
    expect(chamada.request.body).toEqual(request);
    chamada.flush(resposta);
    expect(recebida?.tramos[0]).toMatchObject({
      identificador: 'V27',
      total: { reacaoA: 14, reacaoB: 14, cortanteMaximo: 14, momentoMaximo: 14 },
      resistenciaFlexao: {
        momentoSolicitanteKNm: 14,
        momentoResistenteKNm: 18.35,
        secaoAtende: true,
      },
    });
    http.verify();
  });

  it('consulta os materiais disponíveis por GET e devolve a lista recebida', () => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    const service = TestBed.inject(AnaliseGeometricaService);
    const http = TestBed.inject(HttpTestingController);
    const resposta: MaterialDisponivel[] = [
      {
        codigo: 'BLOCO_CERAMICO',
        nome: 'Bloco cerâmico',
        sistemaConstrutivo: 'ALVENARIA',
        unidadeEstimativa: 'un',
        percentualPerda: 5,
        espessuraNominalMetros: 0.14,
        espessurasReferenciaMetros: [0.09, 0.115, 0.14],
      },
    ];
    let recebida: MaterialDisponivel[] | undefined;

    service.listarMateriais().subscribe((valor) => (recebida = valor));

    const chamada = http.expectOne(`${obterConfiguracaoStructify().apiUrl}/api/materiais`);
    expect(chamada.request.method).toBe('GET');
    chamada.flush(resposta);
    expect(recebida).toEqual([
      expect.objectContaining({
        codigo: 'BLOCO_CERAMICO',
        sistemaConstrutivo: 'ALVENARIA',
        espessuraNominalMetros: 0.14,
        espessurasReferenciaMetros: [0.09, 0.115, 0.14],
      }),
    ]);
    http.verify();
  });

  it('envia as ações do pilar compartilhado para o endpoint de pré-dimensionamento', () => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    const service = TestBed.inject(AnaliseGeometricaService);
    const http = TestBed.inject(HttpTestingController);
    const request: PilarCompartilhadoRequest = {
      alturaLivre: 2.8,
      fck: 25,
      posicao: 'CANTO',
      acoes: [
        {
          codigo: 'LAJE_PERMANENTE',
          descricao: 'Reação permanente',
          valorCaracteristico: 12,
          natureza: 'PERMANENTE',
        },
      ],
    };
    const resultado = respostaPilarCompleta();

    let recebida: ResultadoPilar | undefined;
    service.calcularPilarCompartilhado(request).subscribe((resposta) => (recebida = resposta));

    const chamada = http.expectOne(
      `${obterConfiguracaoStructify().apiUrl}/api/pilares-compartilhados/predimensionamento`,
    );
    expect(chamada.request.method).toBe('POST');
    expect(chamada.request.body).toEqual(request);
    chamada.flush(resultado);
    expect(recebida).toMatchObject({
      codigoRegra: 'PILAR-GEO-001',
      areaAdotada: 0.0475,
      solicitacaoTotalDeCalculo: 32.2,
      estadoVerificacaoEstrutural: 'NAO_VERIFICADO',
    });
    http.verify();
  });

  it('envia vários pilares em uma única chamada de lote', () => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    const service = TestBed.inject(AnaliseGeometricaService);
    const http = TestBed.inject(HttpTestingController);
    const request: PilarCompartilhadoRequest = {
      alturaLivre: 2.8,
      fck: 25,
      posicao: 'CANTO',
      acoes: [
        {
          codigo: 'LAJE_PERMANENTE',
          descricao: 'Reação permanente',
          valorCaracteristico: 12,
          natureza: 'PERMANENTE',
        },
      ],
    };
    const resultados = [respostaPilarCompleta(), respostaPilarCompleta()];
    let recebidos: ResultadoPilar[] | undefined;

    service.calcularPilaresCompartilhadosLote([request, request]).subscribe((resposta) => {
      recebidos = resposta;
    });

    const chamada = http.expectOne(
      `${obterConfiguracaoStructify().apiUrl}/api/pilares-compartilhados/predimensionamento/lote`,
    );
    expect(chamada.request.method).toBe('POST');
    expect(chamada.request.body).toEqual({ analises: [request, request] });
    chamada.flush(resultados);
    expect(recebidos).toEqual(resultados);
    http.verify();
  });
});
