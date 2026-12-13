import { signal, type Signal, type WritableSignal } from '@angular/core';
import { TestBed, type ComponentFixture } from '@angular/core/testing';
import type { FormArray } from '@angular/forms';
import { map, of } from 'rxjs';

import type {
  AnaliseGeometricaRequest,
  AnaliseGeometricaResponse,
  ResultadoPilar,
  SolicitacoesVigasCompartilhadasResponse,
} from './core/api/analise-geometrica.models';
import { AnaliseGeometricaService } from './core/api/analise-geometrica.service';
import { App } from './app';
import type {
  ParedeAdicionalProjeto,
  ProjetoLocal,
  SnapshotCasaProjeto,
  SnapshotParedeProjeto,
  SnapshotParedesLivresProjeto,
  SnapshotProjeto,
  VersaoProjeto,
} from './core/api/perfis-locais.service';
import type {
  ConfiguracaoAnalisada,
  AnaliseParedeConjunto,
} from './features/analise/modelos-analise';
import type { ConfirmacaoPagina } from './features/analise/confirmacao-pagina';
import type { EditorAberturas } from './features/analise/geometria-aberturas/editor-aberturas';
import type { ApresentacaoFormularioAnalise } from './features/analise/formulario-analise/apresentacao-formulario-analise';
import type { FormularioAnalise } from './features/analise/formulario-analise/formulario-analise';
import type { LinhaVersaoArvore } from './features/analise/persistencia/historico-projeto';
import { PerfisLocaisService } from './core/api/perfis-locais.service';

type SinalTeste<T> = WritableSignal<T>;

/** Superfície tipada de acesso aos comandos e estados da página nos testes de integração. */
export interface AppTeste {
  formularioDimensoes: FormularioAnalise;
  revisaoAberturas: SinalTeste<number>;
  aberturas: FormArray;
  editorAberturas: EditorAberturas;
  casa: SinalTeste<SnapshotCasaProjeto | null>;
  paredesAdicionais: SinalTeste<ParedeAdicionalProjeto[]>;
  paredeLivreAtivaId: SinalTeste<number | null>;
  profundidadeCasa: number | null;
  resultadoAnalise: SinalTeste<AnaliseGeometricaResponse | null> & {
    set(valor: Partial<AnaliseGeometricaResponse> | null): void;
  };
  analisesConjunto: SinalTeste<AnaliseParedeConjunto[]>;
  resultadoLajeConjunto: SinalTeste<AnaliseGeometricaResponse | null>;
  solicitacoesVigasCompartilhadas: SinalTeste<SolicitacoesVigasCompartilhadasResponse | null>;
  resultadosPilaresCompartilhados: SinalTeste<ReadonlyMap<string, ResultadoPilar>>;
  configuracaoAnalisada: SinalTeste<ConfiguracaoAnalisada | null> & {
    set(valor: Partial<ConfiguracaoAnalisada> | null): void;
  };
  enviandoAnalise: SinalTeste<boolean>;
  mensagemAnalise: SinalTeste<string>;
  mensagemCasa: SinalTeste<string>;
  mensagemAberturas: SinalTeste<string>;
  secaoAberturasAberta: SinalTeste<boolean>;
  secaoVigaAberta: SinalTeste<boolean>;
  secaoLajeAberta: SinalTeste<boolean>;
  secaoPilarAberta: SinalTeste<boolean>;
  alteracoesNaoSalvas: SinalTeste<boolean>;
  estadoSalvarProjeto: SinalTeste<'ocioso' | 'salvando' | 'sucesso' | 'erro' | 'conflito'>;
  confirmacaoPagina: Signal<ConfirmacaoPagina | null>;
  versoesProjeto: SinalTeste<VersaoProjeto[]>;
  historicoProjeto: Signal<LinhaVersaoArvore[]>;
  identificacaoAbertura: ApresentacaoFormularioAnalise['identificacaoAbertura'];
  modeloFachadaPreview: ApresentacaoFormularioAnalise['modeloFachadaPreview'];
  aberturasParaVisualizacao: ApresentacaoFormularioAnalise['aberturasParaVisualizacao'];
  pilaresParaVisualizacao: ApresentacaoFormularioAnalise['pilaresParaVisualizacao'];
  mensagemConflitoAberturas: ApresentacaoFormularioAnalise['mensagemConflitoAberturas'];
  proporcaoVisualParede: ApresentacaoFormularioAnalise['proporcaoVisualParede'];
  mensagemConfiguracaoLaje: ApresentacaoFormularioAnalise['mensagemConfiguracaoLaje'];
  mensagemConfiguracaoViga: ApresentacaoFormularioAnalise['mensagemConfiguracaoViga'];
  mensagemConfiguracaoPilar: ApresentacaoFormularioAnalise['mensagemConfiguracaoPilar'];
  lajeConfigurada: ApresentacaoFormularioAnalise['lajeConfigurada'];
  vigaConfigurada: ApresentacaoFormularioAnalise['vigaConfigurada'];
  carregarCenarioDemonstracao(): void;
  carregarCasaDemonstracao(): void;
  carregarModelo3dDemonstracao(): void;
  adicionarAbertura(tipo: 'PORTA' | 'JANELA'): void;
  inserirAberturaNaPosicao(evento: {
    tipo: 'PORTA' | 'JANELA';
    centroHorizontal: number;
    centroVertical: number;
  }): void;
  removerAbertura(indice: number): void;
  removerAberturaParedeAdicional(evento: { paredeId: number; indice: number }): void;
  aplicarAlteracaoDimensoes(evento: {
    alvo: 'PAREDE' | 'ABERTURA';
    indice: number | null;
    largura: number;
    altura: number;
    relativo?: boolean;
  }): void;
  definirPosicaoAbertura(indice: number, centro: number, base: number): void;
  analisarParede(): void;
  criarSnapshotAtual(): SnapshotProjeto;
  criarCasa(): void;
  selecionarParedeCasa(id: string): void;
  selecionarParedeLivre(id: number | null): void;
  atualizarParedesAdicionais(paredes: ParedeAdicionalProjeto[]): void;
  excluirParedePrincipal(): void;
  selecionarProjeto(projeto: ProjetoLocal | null): void;
  descartarRascunhoProjeto(projeto: ProjetoLocal): void;
  salvarProjeto(solicitacao: { projeto: ProjetoLocal; recemCriado: boolean }): void;
  restaurarSnapshotProjeto(snapshot: SnapshotProjeto, recalcular: boolean): void;
  executarConfirmacaoPagina(): void;
  cancelarConfirmacaoPagina(): void;
  importarArquivo(evento: Event): Promise<void>;
  limparPeloUsuario(): void;
  limparFormulario(): void;
  removerDadosViga(): void;
  removerDadosLaje(): void;
  removerDadosPilar(): void;
}

export function acessarAppParaTeste(fixture: ComponentFixture<App>): AppTeste {
  return fixture.componentInstance as unknown as AppTeste;
}

export function exigirSnapshotParedesLivres(
  snapshot: SnapshotProjeto,
): asserts snapshot is SnapshotParedesLivresProjeto {
  if (snapshot.schemaVersion !== 3) throw new Error('Era esperado um snapshot de paredes livres.');
}

export function criarSnapshotParedeTeste(): SnapshotParedeProjeto {
  return { schemaVersion: 1, valores: {}, aberturas: [] };
}

class IntersectionObserverTeste implements IntersectionObserver {
  readonly root = null;
  readonly rootMargin = '0px';
  readonly scrollMargin = '0px';
  readonly thresholds: readonly number[] = [];

  constructor(private readonly callback: IntersectionObserverCallback) {}

  observe(alvo: Element): void {
    setTimeout(
      () =>
        this.callback([{ target: alvo, isIntersecting: true } as IntersectionObserverEntry], this),
      0,
    );
  }

  unobserve(): void {}
  disconnect(): void {}
  takeRecords(): IntersectionObserverEntry[] {
    return [];
  }
}

function prepararIntersectionObserver(): void {
  if (typeof globalThis.IntersectionObserver === 'undefined') {
    globalThis.IntersectionObserver = IntersectionObserverTeste;
  }
}

export function prepararIntersectionObserverTeste(): void {
  prepararIntersectionObserver();
}

export async function aguardarAppPronta(fixture: ComponentFixture<App>): Promise<void> {
  await fixture.whenStable();
  for (let tentativa = 0; tentativa < 3; tentativa++) {
    await new Promise<void>((resolver) => setTimeout(resolver, 0));
    fixture.detectChanges();
    await fixture.whenStable();
  }
}

const analisarGeometriaMock = vi.fn();

export const analiseGeometricaServiceMock = {
  analisar: analisarGeometriaMock,
  analisarLote: vi.fn((requests: AnaliseGeometricaRequest[]) =>
    analisarGeometriaMock.mock.results[0].value.pipe(
      map((resultado: AnaliseGeometricaResponse) =>
        requests.map(() => ({ status: 200, mensagem: null, resultado, campos: [] })),
      ),
    ),
  ),
  listarMateriais: vi.fn(),
};

export const perfisLocaisServiceMock = {
  perfilAtualId: signal<string | null>(null),
  listar: vi.fn().mockReturnValue(of([])),
  criar: vi.fn(),
  renomear: vi.fn(),
  selecionar: vi.fn(),
  obterVersaoAtual: vi.fn(),
  salvarVersao: vi.fn(),
};

export async function prepararAppTeste(): Promise<void> {
  prepararIntersectionObserver();
  analiseGeometricaServiceMock.analisar.mockReturnValue(
    of({
      area: 12,
      volume: 1.8,
      areaBruta: 12,
      areaPortas: 0,
      areaJanelas: 0,
      areaAberturas: 0,
      areaLiquida: 12,
      memoriaCalculoAberturas:
        'área total de aberturas = largura x altura x quantidade; área líquida = área bruta - área total de aberturas',
      estimativaMaterial: {
        codigoMaterial: 'BLOCO_CERAMICO',
        nomeMaterial: 'Bloco cerâmico 9 x 19 x 19 cm',
        quantidade: 336,
        unidade: 'un',
        percentualPerda: 0,
        memoriaCalculo: 'Composição controlada SINAPI 87503',
        aplicavel: true,
        motivoNaoAplicabilidade: '',
        aviso: '',
        componentes: [
          {
            componente: 'Blocos cerâmicos 9 x 19 x 19 cm',
            quantidade: 336,
            unidade: 'un',
            memoriaCalculo: 'coeficiente SINAPI já considera perdas',
            metodoPerda: 'PERDA_INCORPORADA_NO_COEFICIENTE',
            percentualPerda: null,
            fontePerda: 'SINAPI',
            incidenciaPerda: 'Coeficiente dos blocos',
          },
          {
            componente: 'Argamassa de assentamento 1:2:8',
            quantidade: 0.1176,
            unidade: 'm³',
            memoriaCalculo: 'área líquida x coeficiente SINAPI',
            metodoPerda: 'INFORMACAO_DESCONHECIDA',
            percentualPerda: null,
            fontePerda: 'Não confirmada',
            incidenciaPerda: 'Sem adicional do Structify',
          },
        ],
      },
      resultadosRegrasTecnicas: [
        {
          codigoRegra: 'CARGA_LINEAR_PAREDE_001',
          nome: 'Ação linear preliminar da parede sobre eventual viga',
          nivel: 'INFORMACAO',
          aplicavel: true,
          mensagem: 'Ação linear preliminar calculada para a combinação coberta pela NBR 6120.',
          valor: 2.1,
          unidade: 'kN/m',
          memoriaCalculo: 'q_PAR = q_p x H_p = 0.7 kN/m² x 3 m',
          fonte: 'ABNT NBR 6120:2019, Tabela 2 — Alvenarias, p. 11',
          limitacoes: 'Não dimensiona ou verifica a viga.',
          versao: '2.2.0',
          interpretacao: 'O valor é uma ação permanente preliminar.',
          motivoAplicabilidade: 'A combinação possui peso por área explícito na NBR 6120.',
          referenciaAtualRelacionada: 'Melo (2013) apresenta a relação de cálculo.',
          confiabilidadeRegra: 'APLICÁVEL COM REFERÊNCIA EXATA',
          estadoVerificacaoEstrutural: 'NÃO VERIFICADO',
          grandeza: 'Ação permanente linear média',
          elementoAnalisado: 'Parede como carga sobre eventual viga',
          trechoAtuacao: 'Comprimento total da parede',
          naturezaResultado: 'SOLICITAÇÃO — PARCELA DO PESO PRÓPRIO DA VEDAÇÃO',
        },
      ],
      distribuicaoEstrutural: {
        codigoRegra: 'PAINEL-GEO-001',
        quantidadePaineis: 1,
        quantidadePilares: 0,
        comprimentoAlvo: 4.5,
        comprimentoMinimoReferencia: 3,
        comprimentoMaximoReferencia: 7,
        paineis: [
          {
            indice: 1,
            inicio: 0,
            fim: 4,
            comprimento: 4,
            resultadoViga: {
              codigoRegraGeometrica: 'VIGA-GEO-001',
              codigoRegraCarga: 'VIGA-CARGA-001',
              vao: 4,
              largura: 0.12,
              alturaEstimadaSemArredondamento: 0.4,
              alturaAdotada: 0.4,
              fck: 25,
              parcelasCarga: [
                {
                  codigo: 'PESO_PROPRIO_VIGA',
                  descricao: 'Peso próprio da viga',
                  valor: 1.2,
                  unidade: 'kN/m',
                  memoriaCalculo: 'q_pp = b x h x 25',
                },
              ],
              cargaCaracteristicaTotal: 3.3,
              momentoFletorCaracteristicoMaximo: 6.6,
              cortanteCaracteristicoMaximo: 6.6,
              reacaoApoioA: 6.6,
              reacaoApoioB: 6.6,
              avisoCargaLaje: null,
              estadoVerificacaoEstrutural: 'NAO_VERIFICADO',
              memoriaCalculo: 'M_k = qL²/8',
              fonte: 'Melo (2013); ABNT NBR 6118:2023; ABNT NBR 6120:2019',
              limitacoes: 'Sem combinação ELU/ELS nem verificação resistente.',
            },
          },
        ],
        pilares: [],
        estadoVerificacaoEstrutural: 'NAO_VERIFICADO',
        memoriaCalculo: 'Parede mantida como trecho único.',
        fonte: 'Melo (2013).',
        limitacoes: 'Preliminar.',
      },
      avaliacaoConfiguracao: {
        estado: 'CONFIGURACAO_COM_RESSALVAS',
        titulo: 'Configuração com ressalvas',
        resumo: 'A análise foi concluída, mas existem pontos que merecem atenção.',
        impedimentos: [],
        ressalvas: [
          'A viga foi calculada como um único trecho preliminar, mas não possui pilares configurados para materializar seus apoios.',
        ],
        criteriosAtendidos: ['Geometria da parede e das aberturas calculada sem conflitos.'],
      },
    }),
  );
  analiseGeometricaServiceMock.listarMateriais.mockReturnValue(
    of([
      {
        codigo: 'BLOCO_CERAMICO',
        nome: 'Bloco cerâmico 9 x 19 x 19 cm',
        sistemaConstrutivo: 'ALVENARIA',
        unidadeEstimativa: 'un',
        percentualPerda: 0,
        espessuraNominalMetros: 0.09,
        espessurasReferenciaMetros: [0.09, 0.115, 0.14],
      },
      {
        codigo: 'BLOCO_CONCRETO',
        nome: 'Bloco de concreto 9 x 19 x 39 cm',
        sistemaConstrutivo: 'ALVENARIA',
        unidadeEstimativa: 'un',
        percentualPerda: 0,
        espessuraNominalMetros: 0.09,
      },
      {
        codigo: 'TABUA_E_MATA_JUNTA',
        nome: 'Vedação de tábuas de madeira com mata-juntas nas duas faces',
        sistemaConstrutivo: 'TABUA_E_MATA_JUNTA',
        unidadeEstimativa: 'm²',
        percentualPerda: 0,
        espessuraNominalMetros: 0.1,
      },
    ]),
  );

  await TestBed.configureTestingModule({
    imports: [App],
    providers: [
      { provide: AnaliseGeometricaService, useValue: analiseGeometricaServiceMock },
      { provide: PerfisLocaisService, useValue: perfisLocaisServiceMock },
    ],
  }).compileComponents();
}
