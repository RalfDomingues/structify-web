import type { TipoAbertura } from '../../../core/api/analise-geometrica.models';

interface AberturaMovel {
  indiceControle: number;
  tipo: TipoAbertura;
  centroHorizontal: number;
  distanciaPiso: number;
}

export interface PosicaoAberturaTeclado {
  indice: number;
  centro: number;
  base: number;
}

export function moverAberturaPeloTeclado(
  abertura: AberturaMovel | null | undefined,
  tecla: string,
  shift: boolean,
): PosicaoAberturaTeclado | null {
  if (!abertura || !['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(tecla))
    return null;
  if (abertura.tipo === 'PORTA' && (tecla === 'ArrowUp' || tecla === 'ArrowDown')) return null;
  const passo = shift ? 0.1 : 0.01;
  return {
    indice: abertura.indiceControle,
    centro:
      abertura.centroHorizontal +
      (tecla === 'ArrowRight' ? passo : tecla === 'ArrowLeft' ? -passo : 0),
    base:
      abertura.distanciaPiso + (tecla === 'ArrowUp' ? passo : tecla === 'ArrowDown' ? -passo : 0),
  };
}

export type CancelamentoEditor3d =
  | 'MENU'
  | 'ADICAO_PAREDE'
  | 'FERRAMENTA'
  | 'GESTO_ABERTURA'
  | 'GESTO_ABERTURA_ADICIONAL'
  | 'GESTO_PAREDE_ADICIONAL'
  | 'SELECAO_ABERTURA';

export interface EstadoCancelamentoEditor3d {
  menuAberto: boolean;
  adicionandoParede: boolean;
  ferramentaAtiva: boolean;
  gestoAbertura: boolean;
  gestoAberturaAdicional: boolean;
  gestoParedeAdicional: boolean;
  aberturaSelecionada: boolean;
}

export function decidirCancelamentoEditor3d(
  estado: EstadoCancelamentoEditor3d,
): CancelamentoEditor3d | null {
  if (estado.menuAberto) return 'MENU';
  if (estado.adicionandoParede) return 'ADICAO_PAREDE';
  if (estado.ferramentaAtiva) return 'FERRAMENTA';
  if (estado.gestoAbertura) return 'GESTO_ABERTURA';
  if (estado.gestoAberturaAdicional) return 'GESTO_ABERTURA_ADICIONAL';
  if (estado.gestoParedeAdicional) return 'GESTO_PAREDE_ADICIONAL';
  if (estado.aberturaSelecionada) return 'SELECAO_ABERTURA';
  return null;
}
