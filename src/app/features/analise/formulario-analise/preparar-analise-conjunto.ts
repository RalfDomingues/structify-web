import type {
  AnaliseGeometricaRequest,
  MaterialDisponivel,
} from '../../../core/api/analise-geometrica.models';
import type {
  ParedeAdicionalProjeto,
  SnapshotParedeProjeto,
} from '../../../core/api/perfis-locais.service';
import { converterParaMetros } from '../../../shared/unidades/comprimento';
import { detectarMalhaApoiosLaje } from '../casa/apoios-laje-casa';
import type { ConfiguracaoAnalisada } from '../modelos-analise';
import { mapearParedeAdicionalParaAnalise } from './analise-conjunto';

export interface RequisicaoParedeConjunto {
  id: number | null;
  rotulo: string;
  parede: ParedeAdicionalProjeto;
  configuracao: ConfiguracaoAnalisada;
  request: AnaliseGeometricaRequest;
}

export interface PreparacaoAnaliseConjunto {
  requisicoes: RequisicaoParedeConjunto[];
  principalRequest: AnaliseGeometricaRequest;
  malhaApoios: ReturnType<typeof detectarMalhaApoiosLaje>;
  haLaje: boolean;
}

export function prepararAnaliseConjunto(
  principal: SnapshotParedeProjeto,
  paredesAdicionais: ParedeAdicionalProjeto[],
  paredeAtivaId: number | null,
  materiais: MaterialDisponivel[],
  analiseAtiva: { configuracao: ConfiguracaoAnalisada; request: AnaliseGeometricaRequest },
): PreparacaoAnaliseConjunto {
  const comprimentoPrincipal = converterParaMetros(
    principal.valores['comprimento'] as number,
    principal.valores['unidadeComprimento'] as 'm' | 'cm' | 'mm',
  );
  const paredes: Array<{ id: number | null; rotulo: string; parede: ParedeAdicionalProjeto }> = [
    {
      id: null,
      rotulo: 'Parede principal',
      parede: {
        id: 0,
        eixo: 'Z',
        inicioX: 0,
        inicioZ: 0,
        fimX: comprimentoPrincipal,
        fimZ: 0,
        baseY: 0,
        altura: 0,
        espessura: 0,
        sentido: 1,
        valores: principal.valores,
        aberturas: principal.aberturas,
      },
    },
    ...paredesAdicionais.map((parede) => ({
      id: parede.id,
      rotulo: `Parede ${parede.id}`,
      parede: {
        ...parede,
        valores: {
          ...(parede.valores ?? {}),
          codigoMaterial: principal.valores['codigoMaterial'],
        },
      },
    })),
  ];
  const requisicoes = paredes.map((item) => {
    const material = materiais.find(
      (opcao) => opcao.codigo === item.parede.valores?.['codigoMaterial'],
    );
    const mapeada =
      item.id === paredeAtivaId
        ? analiseAtiva
        : mapearParedeAdicionalParaAnalise(
            item.parede,
            material?.nome ?? String(item.parede.valores?.['codigoMaterial'] ?? ''),
          );
    return { ...item, configuracao: mapeada.configuracao, request: mapeada.request };
  });

  const principalRequest = requisicoes.find((item) => item.id === null)!.request;
  const haLaje =
    principalRequest.viga?.areaInfluenciaLaje != null ||
    principalRequest.estruturaMadeira?.pisoSuperior != null;
  const malhaApoios = haLaje
    ? detectarMalhaApoiosLaje(
        requisicoes[0].configuracao.comprimento,
        requisicoes[0].configuracao.larguraLaje ?? 0,
        paredesAdicionais,
        principalRequest.codigoMaterial === 'TABUA_E_MATA_JUNTA',
        principalRequest.espessura,
      )
    : null;

  return { requisicoes, principalRequest, malhaApoios, haLaje };
}

export function prepararRequestReferenciaLaje(
  principalRequest: AnaliseGeometricaRequest,
  malhaApoios: NonNullable<PreparacaoAnaliseConjunto['malhaApoios']>,
): AnaliseGeometricaRequest {
  return {
    ...principalRequest,
    ...(principalRequest.viga
      ? {
          posicoesApoiosIntermediarios: malhaApoios.apoiosIntermediariosPorParede.get(null),
          viga: { ...principalRequest.viga, vaoLaje: malhaApoios.vaoMaximo },
        }
      : {}),
    ...(malhaApoios.eixoHorizontalZ !== null && principalRequest.estruturaMadeira?.pisoSuperior
      ? {
          estruturaMadeira: {
            ...principalRequest.estruturaMadeira,
            pisoSuperior: {
              ...principalRequest.estruturaMadeira.pisoSuperior,
              apoiosIntermediarios: [-malhaApoios.eixoHorizontalZ],
            },
          },
        }
      : {}),
  };
}
