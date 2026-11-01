import type {
  ParedeAdicionalProjeto,
  SnapshotParedeProjeto,
} from '../../../core/api/perfis-locais.service';
import { converterParaMetros } from '../../../shared/unidades/comprimento';
import { rebasearParedesAposPromocao } from './geometria-parede-adicional';
import { normalizarParedeAdicional } from './normalizar-parede-adicional';

export interface PromocaoParedePrincipal {
  paredesAdicionais: ParedeAdicionalProjeto[];
  valores: Record<string, unknown>;
  aberturas: Array<Record<string, unknown>>;
}

/** Transfere para a parede promovida a configuração compartilhada da laje principal. */
export function promoverParedeAdicional(
  promovida: ParedeAdicionalProjeto,
  restantes: ParedeAdicionalProjeto[],
  paredePrincipal: SnapshotParedeProjeto,
): PromocaoParedePrincipal {
  const configurada = normalizarParedeAdicional(promovida, paredePrincipal);
  const vigaPrincipal = paredePrincipal.valores['viga'] as Record<string, unknown> | undefined;
  const vigaPromovida = configurada.valores?.['viga'] as Record<string, unknown> | undefined;
  const comprimentoPrincipal = converterParaMetros(
    paredePrincipal.valores['comprimento'] as number,
    paredePrincipal.valores['unidadeComprimento'] as 'm' | 'cm' | 'mm',
  );
  const profundidadeCompartilhada =
    vigaPrincipal?.['larguraLaje'] == null
      ? null
      : converterParaMetros(
          vigaPrincipal['larguraLaje'] as number,
          vigaPrincipal['unidadeLarguraLaje'] as 'm' | 'cm' | 'mm',
        );
  const valores =
    profundidadeCompartilhada !== null && vigaPromovida
      ? {
          ...configurada.valores,
          viga: {
            ...vigaPromovida,
            larguraLaje: promovida.eixo === 'X' ? comprimentoPrincipal : profundidadeCompartilhada,
            unidadeLarguraLaje: 'm',
            espessuraLaje: vigaPrincipal?.['espessuraLaje'] ?? null,
            unidadeEspessuraLaje: vigaPrincipal?.['unidadeEspessuraLaje'] ?? 'cm',
            cargaLajePorArea: vigaPrincipal?.['cargaLajePorArea'] ?? null,
            tipoUsoLaje: vigaPrincipal?.['tipoUsoLaje'] ?? null,
            sobrecargaPersonalizadaLaje: vigaPrincipal?.['sobrecargaPersonalizadaLaje'] ?? null,
          },
        }
      : (configurada.valores ?? {});

  return {
    paredesAdicionais: rebasearParedesAposPromocao(promovida, restantes),
    valores,
    aberturas: configurada.aberturas ?? [],
  };
}
