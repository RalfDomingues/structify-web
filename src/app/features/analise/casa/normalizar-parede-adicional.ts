import type {
  ParedeAdicionalProjeto,
  SnapshotParedeProjeto,
} from '../../../core/api/perfis-locais.service';
import { converterParaMetros } from '../../../shared/unidades/comprimento';
import { valoresFormularioLimpo } from '../formulario-analise/valores-padrao-formulario';

export function normalizarParedeAdicional(
  parede: ParedeAdicionalProjeto,
  base: SnapshotParedeProjeto,
): ParedeAdicionalProjeto {
  const configurada =
    parede.valores && parede.aberturas
      ? parede
      : {
          ...parede,
          valores: {
            ...valoresFormularioLimpo(base.valores['codigoMaterial'] as string),
            comprimento: comprimentoParedeAdicional(parede),
            altura: parede.altura,
            espessura: parede.espessura * 100,
          },
          aberturas: [],
        };

  return {
    ...configurada,
    valores: semLajeSecundaria(configurada.valores ?? {}),
  };
}

export function semLajeSecundaria(valores: Record<string, unknown>): Record<string, unknown> {
  const viga = valores['viga'];
  if (!viga || typeof viga !== 'object') return valores;

  return {
    ...valores,
    viga: {
      ...viga,
      larguraLaje: null,
      espessuraLaje: null,
      cargaLajePorArea: null,
      tipoUsoLaje: null,
      sobrecargaPersonalizadaLaje: null,
    },
  };
}

export function comprimentoParedeAdicional(parede: ParedeAdicionalProjeto): number {
  return parede.eixo === 'X'
    ? Math.abs(parede.fimZ - parede.inicioZ)
    : Math.abs(parede.fimX - parede.inicioX);
}

export function atualizarParedeAdicionalComSnapshot(
  parede: ParedeAdicionalProjeto,
  snapshot: SnapshotParedeProjeto,
): ParedeAdicionalProjeto {
  const { valores, aberturas } = snapshot;
  const comprimento = converterParaMetros(
    valores['comprimento'] as number,
    valores['unidadeComprimento'] as 'm' | 'cm' | 'mm',
  );
  const altura = converterParaMetros(
    valores['altura'] as number,
    valores['unidadeAltura'] as 'm' | 'cm' | 'mm',
  );
  const espessura = converterParaMetros(
    valores['espessura'] as number,
    valores['unidadeEspessura'] as 'm' | 'cm' | 'mm',
  );
  const sentido =
    Math.sign(parede.eixo === 'X' ? parede.fimZ - parede.inicioZ : parede.fimX - parede.inicioX) ||
    1;

  return {
    ...parede,
    valores: semLajeSecundaria(valores),
    aberturas,
    altura: Number.isFinite(altura) ? altura : parede.altura,
    espessura: Number.isFinite(espessura) ? espessura : parede.espessura,
    fimX:
      parede.eixo === 'Z' && Number.isFinite(comprimento)
        ? parede.inicioX + sentido * comprimento
        : parede.fimX,
    fimZ:
      parede.eixo === 'X' && Number.isFinite(comprimento)
        ? parede.inicioZ + sentido * comprimento
        : parede.fimZ,
  };
}
